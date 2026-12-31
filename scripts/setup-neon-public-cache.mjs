import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

// Read the owner URL only from stdin. Never print connection strings or errors.
let stage = "input";
try {
  const input = readFileSync(0, "utf8");
  const match = input.match(/postgres(?:ql)?:\/\/[^\s]+/);
  const url = new URL(match?.[0] ?? "");
  if (!url.hostname.endsWith(".neon.tech") || decodeURIComponent(url.username) !== "neondb_owner") throw new Error();
  const sql = neon(url.toString(), { fetchOptions: { signal: AbortSignal.timeout(30000) } });
  stage = "preflight";
  const [state] = await sql`SELECT current_user AS owner, EXISTS(SELECT 1 FROM pg_roles WHERE rolname = 'yevmiyelerim_rates_worker') AS role_exists`;
  if (state.owner !== "neondb_owner") throw new Error();
  if (!process.argv.includes("--apply")) {
    console.log(JSON.stringify({ connected: true, ownerVerified: true, roleExists: state.role_exists }));
  } else {
    if (state.role_exists) throw new Error();
    const password = randomBytes(32).toString("hex");
    stage = "schema";
    await sql.transaction([
      sql`CREATE TABLE IF NOT EXISTS public.fx_public_snapshots (snapshot_key text PRIMARY KEY, snapshot jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
      sql`REVOKE ALL ON public.fx_public_snapshots FROM PUBLIC`,
      sql`CREATE ROLE yevmiyelerim_rates_worker LOGIN PASSWORD ${sql.unsafe(`'${password}'`)}`,
      sql`GRANT USAGE ON SCHEMA public TO yevmiyelerim_rates_worker`,
      sql`GRANT SELECT, INSERT, UPDATE ON public.fx_public_snapshots TO yevmiyelerim_rates_worker`,
    ]);
    const restricted = new URL(url);
    restricted.username = "yevmiyelerim_rates_worker";
    restricted.password = password;
    stage = "role verification";
    const worker = neon(restricted.toString(), { fetchOptions: { signal: AbortSignal.timeout(30000) } });
    const [privileges] = await worker`SELECT current_user AS username,
      has_table_privilege(current_user, 'public.fx_public_snapshots', 'SELECT') AS can_read,
      has_table_privilege(current_user, 'public.fx_public_snapshots', 'INSERT') AS can_insert,
      has_table_privilege(current_user, 'public.fx_public_snapshots', 'UPDATE') AS can_update,
      has_table_privilege(current_user, 'public.fx_public_snapshots', 'DELETE') AS can_delete`;
    if (privileges.username !== "yevmiyelerim_rates_worker" || !privileges.can_read || !privileges.can_insert || !privileges.can_update || privileges.can_delete) throw new Error();
    stage = "seed";
    const response = await fetch("https://workorapp.com/__rates");
    const snapshot = await response.json();
    if (!response.ok || snapshot.provider !== "Frankfurter" || snapshot.base !== "USD" || !snapshot.fetchedAt || !snapshot.rates?.TRY) throw new Error();
    await worker`INSERT INTO public.fx_public_snapshots (snapshot_key, snapshot, updated_at)
      VALUES ('frankfurter-usd-v1', ${JSON.stringify(snapshot)}::jsonb, now())
      ON CONFLICT (snapshot_key) DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = now()`;
    stage = "worker secret";
    const cwd = fileURLToPath(new URL("../web-next/", import.meta.url));
    const result = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["--no-install", "wrangler", "secret", "put", "NEON_DATABASE_URL"], {
      cwd, input: restricted.toString(), encoding: "utf8", shell: process.platform === "win32", timeout: 120000,
    });
    if (result.status !== 0) throw new Error();
    console.log("Neon restricted role, snapshot and Cloudflare secret configured.");
  }
} catch {
  console.error(`Neon setup failed at ${stage}; no credentials printed.`);
  process.exitCode = 1;
}
