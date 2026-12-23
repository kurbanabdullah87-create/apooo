import { createStore, get, update, entries as pairs } from "idb-keyval";
import { entries, type Entry } from "./archive";
const store = () => createStore("yevmiye-workshop", "records");
type Sealed = { iv: Uint8Array<ArrayBuffer>; body: ArrayBuffer; time: string };
export async function journal(scope: string) {
  const db = store(),
    prefix = scope + "/",
    name = "key:" + scope;
  let key = await get<CryptoKey>(name, db);
  if (!key) {
    const fresh = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]);
    await update<CryptoKey>(name, (old) => old ?? fresh, db);
    key = await get<CryptoKey>(name, db);
  }
  if (!key) throw Error();
  const secret = key;
  async function read() {
    const encrypted = (await pairs<string, Sealed>(db)).filter(([k]) => k.startsWith(prefix));
    return entries
      .parse(
        await Promise.all(
          encrypted.map(async ([id, { iv, body }]) => {
            const raw = await crypto.subtle.decrypt(
              { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(id) },
              secret,
              body,
            );
            return JSON.parse(new TextDecoder().decode(raw));
          }),
        ),
      )
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }
  async function save(incoming: Entry[]) {
    for (const row of entries.parse(incoming)) {
      const id = prefix + row.id,
        iv = crypto.getRandomValues(new Uint8Array(12));
      const body = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(id) },
        secret,
        new TextEncoder().encode(JSON.stringify(row)),
      );
      await update<Sealed>(
        id,
        (old) => (old && old.time >= row.updated_at ? old : { iv, body, time: row.updated_at }),
        db,
      );
    }
    return read();
  }
  return { read, save };
}
