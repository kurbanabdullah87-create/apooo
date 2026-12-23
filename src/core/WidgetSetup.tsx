import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { summary } from "./native";
import { useRecords } from "@/lib/work";
import { todayISO } from "@/lib/finance";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
export function WidgetSetup({ count, net }: { count: number; net: string }) {
  const [open, show] = useState(false);
  const appointments = useRecords("appointment", open);
  if (Capacitor.getPlatform() !== "android") return null;
  const next = appointments.data
    ?.map((r) => r.payload)
    .filter(
      (p) =>
        !p.archived &&
        p.status !== "İptal" &&
        Date.parse(p.date + "T" + (p.time || "09:00")) > Date.now(),
    )
    .map((p) => p.date + " " + (p.time || "09:00"))
    .sort()[0];
  const text =
    todayISO() + " · " + count + " iş · Dönem neti " + net + "\nRandevu " + (next ?? "—");
  return (
    <details onToggle={(e) => show(e.currentTarget.open)} className="studio-card">
      <summary>Ana ekran widget’ı</summary>
      <p>Bu özet ana ekranda bir saat görünür.</p>
      <p className="num">{text}</p>
      {[text, "Yevmiyelerim"].map((value, i) => (
        <Button
          variant="outline"
          key={i}
          disabled={i === 0 && !appointments.data}
          onClick={() =>
            void summary
              .update({ text: value })
              .then(() => toast.success("Widget güncellendi"))
              .catch(() => toast.error("Widget güncellenemedi"))
          }
        >
          {i ? "Gizle" : "Widget’a aktar"}
        </Button>
      ))}
    </details>
  );
}
