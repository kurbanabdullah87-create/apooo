import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const result = spawnSync(process.env.RUSTC || 'rustc', [
  'rust/analytics.rs', '--edition=2021', '--crate-type=cdylib',
  '--target=wasm32-unknown-unknown', '-C', 'opt-level=3', '-C', 'panic=abort', '-C', 'strip=symbols',
  '-o', 'public/analytics.wasm',
], { cwd: root, stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
