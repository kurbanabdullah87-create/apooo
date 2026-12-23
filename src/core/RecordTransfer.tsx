import { useState, lazy, Suspense } from "react";
import { registerPlugin, Capacitor } from "@capacitor/core";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { inspectPacket, makePacket, receipt } from "./transfer";
import { Qr } from "./Extras";
import { tools } from "./tools";
import type { Entry } from "./archive";
const Scanner = lazy(() =>
  import("@/components/app/CodeScanner").then((m) => ({ default: m.CodeScanner })),
);
type Device = { address: string; name: string };
const printer = registerPlugin<{
  paired(): Promise<{ devices: Device[] }>;
  printReceipt(args: { address: string; text: string }): Promise<void>;
}>("ReceiptPrinter");
export function Receive({ save, en }: { save: (rows: Entry[]) => Promise<void>; en: boolean }) {
  const [camera, open] = useState(false),
    [entry, preview] = useState<Entry>(),
    [busy, wait] = useState(false);
  const tool = tools.find((t) => t.id === entry?.tool);
  return (
    <div>
      <Button
        variant="outline"
        onClick={() => {
          preview(undefined);
          open(true);
        }}
      >
        {en ? "Receive offline QR" : "Çevrimdışı QR al"}
      </Button>
      {camera && (
        <Suspense fallback={<progress />}>
          <Scanner
            onClose={() => open(false)}
            onRead={(s) => {
              open(false);
              try {
                preview(inspectPacket(s));
              } catch {
                toast.error(en ? "Invalid record" : "Geçersiz kayıt");
              }
            }}
          />
        </Suspense>
      )}
      {entry && (
        <section className="studio-card">
          <strong>
            {en ? tool?.en : tool?.name} · {entry.name}
          </strong>
          <p>{entry.day}</p>
          {Object.entries(entry.values).map(([k, v]) => (
            <p key={k}>
              {k} · {v}
            </p>
          ))}
          <Button
            disabled={busy}
            onClick={() => {
              wait(true);
              void save([entry])
                .then(() => {
                  preview(undefined);
                  toast.success(en ? "Added" : "Eklendi");
                })
                .catch(() => toast.error("QR"))
                .finally(() => wait(false));
            }}
          >
            {en ? "Save a copy" : "Kopya olarak kaydet"}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => preview(undefined)}>
            {en ? "Cancel" : "Vazgeç"}
          </Button>
        </section>
      )}
    </div>
  );
}
export function Transfer({ row, lines, en }: { row: Entry; lines: string[]; en: boolean }) {
  const [open, show] = useState(false),
    [devices, list] = useState<Device[]>([]),
    [address, choose] = useState(""),
    [busy, wait] = useState(false);
  const packet = makePacket(row);
  const android = Capacitor.getPlatform() === "android";
  if (!packet && !android) return null;
  const text = receipt(["Yevmiyelerim", row.name, row.day, ...lines]);
  return (
    <details onToggle={(e) => show(e.currentTarget.open)}>
      <summary>
        {packet ? "QR " : ""}
        {android ? (en ? "Printer" : "Yazıcı") : ""}
      </summary>
      {open && (
        <>
          {packet && (
            <>
              <p>
                {en
                  ? "Anyone scanning this QR can read this record."
                  : "QR kodunu tarayan herkes bu kaydı okuyabilir."}
              </p>
              <Qr text={packet} />
            </>
          )}
          {android && (
            <>
              <p>
                {en
                  ? "Select your paired ESC/POS printer."
                  : "Eşleştirilmiş ESC/POS yazıcınızı seçin."}
              </p>
              <pre className="whitespace-pre-wrap">{text}</pre>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  choose("");
                  void printer
                    .paired()
                    .then(({ devices }) => {
                      list(devices);
                      if (!devices.length) toast(en ? "No paired devices" : "Eşleşmiş cihaz yok");
                    })
                    .catch(() => toast.error("Bluetooth"));
                }}
              >
                Bluetooth
              </Button>
              {devices.length > 0 && (
                <>
                  <select value={address} onChange={(e) => choose(e.target.value)}>
                    <option value="">—</option>
                    {devices.map((d) => (
                      <option key={d.address} value={d.address}>
                        {d.name} · {d.address.slice(-5)}
                      </option>
                    ))}
                  </select>
                  <Button
                    disabled={!address || busy}
                    onClick={() => {
                      wait(true);
                      void printer
                        .printReceipt({ address, text })
                        .then(() => toast.success(en ? "Sent" : "Gönderildi"))
                        .catch(() => toast.error(en ? "Check printer" : "Yazıcıyı kontrol edin"))
                        .finally(() => wait(false));
                    }}
                  >
                    {en ? "Print" : "Yazdır"}
                  </Button>
                </>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
