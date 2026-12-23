import { useState } from "react";
import { Button } from "@/components/ui/button";
import { pauseSummary } from "@/lib/pause-log";
import type { Payload } from "@/lib/work";

export function PauseReasonPanel({ payload, onPause }: { payload: Payload; onPause?: (reason: string) => void }) {
  const [reason, setReason] = useState("Mola");
  const [note, setNote] = useState("");
  const history = pauseSummary(payload);
  return <div className="space-y-2 rounded-xl border bg-background p-3 text-xs">
    {onPause && <><p className="font-medium">Duraklatma nedeni</p>
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-2">
        {["Mola", "Hava", "Malzeme", "Kesinti", "Diğer"].map((r) => <option key={r}>{r}</option>)}
      </select>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ek not" className="h-10 w-full rounded-lg border bg-background px-2" />
      <Button onClick={() => onPause?.(note ? reason + " · " + note : reason)}>Duraklat</Button></>}
    {history.length > 0 && <ul className="space-y-1">{history.map((entry, i) => <li key={i}>{entry.reason} · {entry.minutes} dk</li>)}</ul>}
  </div>;
}
