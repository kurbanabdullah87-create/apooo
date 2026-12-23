import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CodeScanner } from "@/components/app/CodeScanner";
import { useCustomers } from "@/lib/data";
import { useRecords } from "@/lib/work";

type NfcReader = { scan: (options: { signal: AbortSignal }) => Promise<void>; onreading: ((event: { message: { records: { data?: DataView; encoding?: string }[] } }) => void) | null };
export function FieldTagFinder() {
  const [open, setOpen] = useState(false); const [scan, setScan] = useState(false);
  const [message, setMessage] = useState(""); const abort = useRef<AbortController | null>(null);
  const customers = useCustomers(open); const equipment = useRecords("equipment", open);
  useEffect(() => () => abort.current?.abort(), []);
  function find(raw: string) {
    setScan(false); abort.current?.abort();
    const code = raw.trim();
    const customer = customers.data?.find((item) => item.id === code);
    const device = equipment.data?.find((item) => item.id === code || item.payload.code === code);
    if (customer) window.dispatchEvent(new CustomEvent("saha-navigate", { detail: "/cari/" + customer.id }));
    else if (device) {
      sessionStorage.setItem("saha.open-equipment", device.id);
      window.dispatchEvent(new CustomEvent("saha-navigate", { detail: "/ekipman" }));
    } else setMessage("Bu koda ait müşteri veya ekipman bulunamadı.");
  }
  async function nfc() {
    const Reader = (window as Window & { NDEFReader?: new () => NfcReader }).NDEFReader;
    if (!Reader) { setMessage("Bu cihazda NFC okuma desteklenmiyor."); return; }
    try {
      abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
      const reader = new Reader();
      reader.onreading = (event) => {
        const record = event.message.records.find((item) => item.data);
        if (record?.data) find(new TextDecoder(record.encoding || "utf-8").decode(record.data));
      };
      await reader.scan({ signal: controller.signal }); setMessage("NFC etiketini cihaza yaklaştırın.");
    } catch { setMessage("NFC okuma başlatılamadı."); }
  }
  return <details className="rounded-xl border p-3" onToggle={(e) => { setOpen(e.currentTarget.open); if (!e.currentTarget.open) { setScan(false); abort.current?.abort(); } }}>
    <summary className="cursor-pointer font-medium">QR ve NFC kart bulucu</summary>
    <div className="mt-3 space-y-2"><p className="text-xs text-muted-foreground">Etikete müşteri kimliğini veya ekipman kodunu yazın.</p>
      <div className="flex gap-2"><Button disabled={customers.isLoading || equipment.isLoading} onClick={() => setScan(true)}>QR oku</Button>
        <Button variant="outline" disabled={customers.isLoading || equipment.isLoading} onClick={() => void nfc()}>NFC oku</Button></div>
      {scan && <CodeScanner onRead={find} onClose={() => setScan(false)} />}
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
