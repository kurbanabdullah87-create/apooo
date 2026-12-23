import { useEffect, useRef, useState } from "react";
import { saveFile } from "@/lib/file-transfer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { encode, decode, type Entry } from "./archive";
import SignaturePad from "signature_pad";
import { toast } from "sonner";
export function Archive({
  rows,
  scope,
  restore,
  en,
}: {
  rows: Entry[];
  scope: string;
  restore: (r: Entry[]) => Promise<void>;
  en: boolean;
}) {
  const [pass, password] = useState(""),
    [busy, setBusy] = useState(false),
    [pending, preview] = useState<Entry[]>([]);
  const key = "yvm-export:" + scope;
  const [last, stamp] = useState(() => Number(localStorage.getItem(key)) || 0);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch {
      toast.error(en ? "Check file and password" : "Dosyayı ve parolayı kontrol edin");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="studio-card">
      <summary>
        {en ? "Encrypted workshop backup" : "Şifreli atölye yedeği"} · {rows.length}
        {rows.length > 0 && Date.now() - last > 7 * 86400000
          ? en
            ? " · Backup due"
            : " · Yedek zamanı"
          : ""}
      </summary>
      <p>
        {en
          ? "Local workshop records only. Newer edits win."
          : "Yalnızca yerel atölye kayıtları. Çakışmalarda en yeni değişiklik korunur."}
      </p>
      <Input
        aria-label="YVM"
        type="password"
        autoComplete="new-password"
        placeholder={en ? "Passphrase (12+)" : "Parola (12+ karakter)"}
        value={pass}
        onChange={(e) => {
          password(e.target.value);
          preview([]);
        }}
      />
      <Button
        disabled={busy || pass.length < 12 || !rows.length}
        onClick={() =>
          void run(async () => {
            const blob = await encode(rows, pass);
            if (blob.size > 64 * 1024 * 1024) throw Error();
            await saveFile(blob, "atolye.yvm", true);
            localStorage.setItem(key, String(Date.now()));
            stamp(Date.now());
            password("");
          })
        }
      >
        {en ? "Export" : "Dışa aktar"}
      </Button>
      <Input
        type="file"
        accept=".yvm"
        disabled={busy || pass.length < 12}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          preview([]);
          if (file)
            void run(async () => {
              if (file.size > 64 * 1024 * 1024) throw Error();
              preview(await decode(await file.arrayBuffer(), pass));
            });
        }}
      />
      {busy && <progress />}
      {pending.length > 0 && (
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await restore(pending);
              preview([]);
              password("");
            })
          }
        >
          {pending.length} · {en ? "Merge records" : "Kayıtları birleştir"}
        </Button>
      )}
    </details>
  );
}
export function Signature({ change, en }: { change: (s: string) => void; en: boolean }) {
  const surface = useRef<HTMLCanvasElement>(null),
    pad = useRef<SignaturePad | null>(null);
  useEffect(() => {
    const el = surface.current!;
    const pen = new SignaturePad(el, { backgroundColor: "white" });
    pad.current = pen;
    function resize() {
      const lines = pen.toData();
      el.width = el.clientWidth * 2;
      el.height = el.clientHeight * 2;
      el.getContext("2d")?.scale(2, 2);
      pen.fromData(lines);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    pen.addEventListener("endStroke", () => change(pen.toDataURL()));
    return () => {
      observer.disconnect();
      pen.off();
    };
  }, [change]);
  return (
    <div>
      <canvas
        ref={surface}
        aria-label="İmza"
        className="w-full h-44 rounded-xl bg-white touch-none"
      />
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          const p = pad.current!;
          p.fromData(p.toData().slice(0, -1));
          change(p.isEmpty() ? "" : p.toDataURL());
        }}
      >
        {en ? "Undo" : "Geri al"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          pad.current?.clear();
          change("");
        }}
      >
        {en ? "Clear" : "Temizle"}
      </Button>
    </div>
  );
}
export function Qr({ text }: { text: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    setUrl("");
    void import("@zxing/library")
      .then(({ QRCodeWriter, BarcodeFormat, EncodeHintType }) => {
        const matrix = new QRCodeWriter().encode(
          text,
          BarcodeFormat.QR_CODE,
          420,
          420,
          new Map([[EncodeHintType.CHARACTER_SET, "UTF-8"]]),
        );
        const canvas = document.createElement("canvas");
        canvas.width = matrix.getWidth();
        canvas.height = matrix.getHeight();
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "black";
        for (let x = 0; x < canvas.width; x++)
          for (let y = 0; y < canvas.height; y++) if (matrix.get(x, y)) ctx.fillRect(x, y, 1, 1);
        if (active) setUrl(canvas.toDataURL());
      })
      .catch(() => {
        if (active) setUrl("error");
      });
    return () => {
      active = false;
    };
  }, [text]);
  return url === "error" ? (
    <p>QR oluşturulamadı</p>
  ) : url ? (
    <div>
      <img src={url} className="w-48 max-w-full" alt="QR" />
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          void fetch(url)
            .then((r) => r.blob())
            .then((blob) => saveFile(blob, "etiket.png"))
            .catch(() => toast.error("QR"))
        }
      >
        PNG ↓
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={(event) => {
          const image = event.currentTarget.parentElement?.querySelector("img");
          if (!image) return;
          image.classList.add("studio-print");
          window.addEventListener("afterprint", () => image.classList.remove("studio-print"), {
            once: true,
          });
          window.print();
        }}
      >
        QR ⎙
      </Button>
    </div>
  ) : (
    <progress />
  );
}
