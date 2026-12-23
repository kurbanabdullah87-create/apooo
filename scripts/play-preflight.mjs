import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const read = (path) => readFile(path, 'utf8');
const gradle = await read('android/app/build.gradle');
const manifest = await read('android/app/src/main/AndroidManifest.xml');
const checklist = (await read('PLAY_CHECKLIST.md')).replaceAll('\r\n', '\n');
const errors = [];
const code = gradle.match(/\bversionCode\s+(\d+)/)?.[1];
const name = gradle.match(/\bversionName\s+"([^"]+)"/)?.[1];
if (!code || !name || !checklist.includes(`versionCode: ${code}\n`) || !checklist.includes(`versionName: ${name}\n`)) errors.push('Checklist version differs from Android build');
const expected = ['android.permission.BLUETOOTH','android.permission.BLUETOOTH_CONNECT','android.permission.INTERNET','android.permission.ACCESS_NETWORK_STATE','android.permission.VIBRATE','com.android.vending.BILLING','android.permission.CAMERA','android.permission.RECORD_AUDIO','android.permission.ACCESS_FINE_LOCATION','android.permission.ACCESS_COARSE_LOCATION'].sort();
const actual = [...manifest.matchAll(/<uses-permission\s+android:name="([^"]+)"/g)].map((m) => m[1]).sort();
if (JSON.stringify(actual) !== JSON.stringify(expected)) errors.push('Manifest permission list changed; review checklist');
for (const path of ['src/routes/hesap-sil.tsx','src/routes/gizlilik.tsx']) {
  try { await read(path); } catch { errors.push(`Missing public page: ${path}`); }
}
const legacy = /(?:\.rpc|\.invoke)\s*\(\s*['"](?:get_payment_instructions|set_payment_instructions|start_bank_transfer|submit_bank_transfer|admin_review_bank_transfer|admin_list_bank_transfers|list_my_bank_transfers)['"]/i;
async function scan(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === '.temp' || entry.name === 'node_modules') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (/\.[cm]?[jt]sx?$/.test(entry.name) && legacy.test(await read(path))) errors.push(`Legacy payment call: ${path}`);
  }
}
await scan('src');
await scan('supabase/functions');
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`Play ön kontrolü temiz: ${name} (${code}).`);
