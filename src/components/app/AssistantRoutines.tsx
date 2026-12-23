import { useEffect, useState } from "react";
import { get, set } from "idb-keyval";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Routine = { id: string; name: string; command: string };
type Saved = { macros: Routine[]; queue: Routine[] };
const empty = (): Saved => ({ macros: [], queue: [] });

export function AssistantRoutines({ userId, online, run }: { userId?: string | undefined; online: boolean; run: (command: string) => void }) {
  const [saved, setSaved] = useState<Saved>(empty);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [command, setCommand] = useState("");
  const [notice, setNotice] = useState("");
  const key = userId ? `assistant-routines:${userId}` : "";
  useEffect(() => {
    let active = true;
    setReady(false); setSaved(empty());
    if (key) void get<Saved>(key).then((value) => { if (active) { setSaved(value ?? empty()); setReady(true); } }).catch(() => { if (active) setNotice("Yerel kayıt açılamadı."); });
    return () => { active = false; };
  }, [key]);
  async function store(next: Saved) {
    try { await set(key, next); setSaved(next); setNotice(""); }
    catch { setNotice("Yerel kayıt yapılamadı."); }
  }
  function add(queue: boolean) {
    if (!ready || !command.trim()) return;
    const item = { id: crypto.randomUUID(), name: name.trim() || command.trim().slice(0, 30), command: command.trim().slice(0, 600) };
    const next = queue ? { ...saved, queue: [...saved.queue, item] } : { ...saved, macros: [...saved.macros, item] };
    void store(next).then(() => { setName(""); setCommand(""); });
  }
  if (!key) return null;
  return <details className="rounded-2xl border bg-card p-4">
    <summary className="cursor-pointer text-sm font-semibold">Komut rutinleri ve bekleyenler · {saved.queue.length}</summary>
    <div className="mt-3 space-y-2">
      <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Rutin adı" maxLength={60} />
      <Input value={command} onChange={(event) => setCommand(event.target.value)} placeholder="Yerel komut" maxLength={600} />
      <div className="flex flex-wrap gap-2"><Button disabled={!ready || !command.trim()} onClick={() => add(false)}>Rutin kaydet</Button>
        <Button variant="outline" disabled={!ready || !command.trim()} onClick={() => add(true)}>Beklemeye al</Button></div>
      {(["macros", "queue"] as const).map((group) => <div key={group} className="space-y-1">
        <p className="text-xs font-medium">{group === "macros" ? "Rutinler" : "Bekleyen komutlar"}</p>
        {saved[group].map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border px-2 text-xs">
          <span className="min-w-0 truncate">{item.name}</span><div className="flex shrink-0">
            <Button variant="ghost" size="sm" disabled={!online && group === "queue"} onClick={() => run(item.command)}>Çalıştır</Button>
            <Button variant="ghost" size="sm" onClick={() => void store({ ...saved, [group]: saved[group].filter((r) => r.id !== item.id) })}>Kaldır</Button>
          </div></div>)}
      </div>)}
      {notice && <p role="status" className="text-xs">{notice}</p>}
    </div>
  </details>;
}
