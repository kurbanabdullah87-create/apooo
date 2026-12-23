import { elapsedSeconds, type Payload } from "@/lib/work";

type Pause = { at: string; reason: string; resumed_at?: string };
function read(payload: Payload): Pause[] {
  try {
    const value: unknown = JSON.parse(String(payload.pause_log_json ?? "[]"));
    return Array.isArray(value) ? value.filter((p): p is Pause => !!p && typeof p.at === "string" && typeof p.reason === "string") : [];
  } catch { return []; }
}
export function pausePayload(payload: Payload, reason: string, now = new Date()): Payload {
  return { ...payload, seconds: elapsedSeconds(payload, now.getTime()), started_at: null, status: "Bekliyor",
    pause_log_json: JSON.stringify([...read(payload), { at: now.toISOString(), reason: reason.trim().slice(0, 200) }]) };
}
export function resumePayload(payload: Payload, now = new Date()): Payload {
  const entries = read(payload);
  const last = entries.at(-1);
  if (last && !last.resumed_at) last.resumed_at = now.toISOString();
  return { ...payload, started_at: now.toISOString(), status: "Devam Ediyor", pause_log_json: JSON.stringify(entries) };
}
export function pauseSummary(payload: Payload, now = new Date()) {
  return read(payload).map((entry) => ({ ...entry, minutes: Math.max(0, Math.round(((entry.resumed_at ? Date.parse(entry.resumed_at) : now.getTime()) - Date.parse(entry.at)) / 60000) || 0) }));
}
