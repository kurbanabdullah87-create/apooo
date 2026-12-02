import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function run(args, env = process.env) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: "inherit" });
    child.once("error", rejectRun);
    child.once("exit", (code) => code === 0 ? resolveRun() : rejectRun(new Error(`Komut ${code ?? "hata"} koduyla tamamlandı.`)));
  });
}

try {
  await run([resolve(root, "node_modules/vite/bin/vite.js"), "build"]);
  await run([resolve(root, "node_modules/@capacitor/cli/bin/capacitor"), "sync", "android"]);
} catch (error) {
  console.error(`[android:sync] ${error instanceof Error ? error.message : "İşlem başarısız."}`);
  process.exitCode = 1;
}
