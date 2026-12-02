import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const capacitorCli = resolve(root, "node_modules/@capacitor/cli/bin/capacitor");
const child = spawn(process.execPath, [capacitorCli, "sync", "android"], {
  cwd: root,
  env: { ...process.env, CAPACITOR_USE_VERCEL: "true" },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error(`[android:sync:vercel] ${error.message}`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
