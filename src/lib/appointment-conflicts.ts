import type { Payload } from "@/lib/work";

export function findAppointmentConflict<T extends { id: string; payload: Payload }>(rows: T[], payload: Payload, editingId?: string) {
  const range = (p: Payload) => {
    const start = Date.parse(`${p.date}T${p.time || "09:00"}:00`);
    return { start, end: start + Math.max(15, Number(p.duration_minutes) || 60) * 60_000 };
  };
  const selected = range(payload);
  return rows.find((row) => {
    if (row.id === editingId || row.payload.archived || row.payload.status !== "Bekliyor") return false;
    const other = range(row.payload);
    return selected.start < other.end && other.start < selected.end;
  });
}
