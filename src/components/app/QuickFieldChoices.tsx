import { todayISO } from "@/lib/finance";

export function DateQuickChoices({ onChange }: { onChange: (date: string) => void }) {
  function day(offset: number) {
    const now = new Date(); now.setDate(now.getDate() + offset);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  return <div className="flex flex-wrap gap-1" aria-label="Tarih kısayolları">
    {[["Bugün", todayISO()], ["Yarın", day(1)], ["Gelecek hafta", day(7)]].map(([label, value]) =>
      <button key={label} type="button" onClick={() => onChange(value!)} className="min-h-11 rounded-full border bg-muted/40 px-3 text-xs hover:bg-muted">{label}</button>)}
  </div>;
}

export function AmountQuickChoices({ value, onChange }: { value: number; onChange: (amount: number) => void }) {
  return <div className="flex flex-wrap gap-1" aria-label="Tutar kısayolları">
    {[50, 100, 500, 0].map((amount) => <button key={amount} type="button" onClick={() => onChange(amount ? Math.max(0, value || 0) + amount : 0)}
      className="min-h-11 rounded-full border bg-muted/40 px-3 text-xs tabular-nums hover:bg-muted">{amount ? `+${amount}` : "Sıfırla"}</button>)}
  </div>;
}
