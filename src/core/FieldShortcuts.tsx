import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";

function write(el: HTMLInputElement, value: string) {
  if (!el.isConnected || el.disabled || el.readOnly) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
function localDate(delta: number) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function FieldShortcuts({ field }: { field: HTMLInputElement }) {
  const { language } = useLanguage(),
    en = language === "en";
  const [buffer, set] = useState<string | null>(null);
  const context = [
    field.id,
    field.name,
    field.placeholder,
    field.getAttribute("aria-label"),
    ...Array.from(field.labels ?? []).map((l) => l.textContent),
    field.parentElement?.querySelector("label")?.textContent,
  ]
    .join(" ")
    .toLocaleLowerCase("tr");
  if (field.type === "date")
    return (
      <div className="grid grid-cols-4 gap-1">
        {[-1, 0, 1, 7].map((n, i) => {
          const date = localDate(n);
          return (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 px-1 text-xs"
              disabled={!!((field.min && date < field.min) || (field.max && date > field.max))}
              key={n}
              onClick={() => write(field, date)}
            >
              {
                (en
                  ? ["Yesterday", "Today", "Tomorrow", "+7 days"]
                  : ["Dün", "Bugün", "Yarın", "+7 gün"])[i]
              }
            </Button>
          );
        })}
      </div>
    );
  const money = /tutar|fiyat|ücret|bedel|para|maliyet|amount|price|cost|₺|\btl\b/.test(context);
  const steps = money
    ? [100, 500, 1000]
    : /saat|süre|hours|duration/.test(context) && field.step !== "1"
      ? [0.5, 1, 2]
      : [1, 2, 5];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1">
        {steps.map((n) => (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-1"
            key={n}
            onClick={() => {
              const next = Math.round((Number(field.value) + n) * 1e6) / 1e6;
              if (field.max && next > Number(field.max)) return;
              write(field, String(next));
              set(null);
            }}
          >
            +{n}
            {money ? " ₺" : ""}
          </Button>
        ))}
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          aria-expanded={buffer !== null}
          aria-label={en ? "Keypad" : "Tuş takımı"}
          onClick={() => set(buffer === null ? field.value : null)}
        >
          123
        </Button>
      </div>
      {buffer !== null && (
        <div className="grid grid-cols-3 gap-1">
          <output className="col-span-3 text-right text-xl tabular-nums">{buffer || "0"}</output>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"].map((k) => (
            <Button
              key={k}
              type="button"
              variant="outline"
              className="h-11 text-lg"
              onClick={() => {
                if (k === "⌫") set(buffer.slice(0, -1));
                else if (buffer.length < 16 && !(k === "." && buffer.includes(".")))
                  set(buffer === "" && k === "." ? "0." : buffer + k);
              }}
            >
              {k}
            </Button>
          ))}
          <Button type="button" variant="outline" onClick={() => set("")}>
            {en ? "Clear" : "Temizle"}
          </Button>
          <Button
            type="button"
            className="col-span-2"
            onClick={() => {
              write(field, buffer.replace(/\.$/, ""));
              set(null);
            }}
          >
            {en ? "Apply" : "Uygula"}
          </Button>
        </div>
      )}
    </div>
  );
}
