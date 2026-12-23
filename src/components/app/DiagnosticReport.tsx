import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { APP_VERSION } from "@/config/app";
import { readNavigationTimings } from "@/lib/navigation-timing";

function browserSummary(agent: string): string {
  const browsers = [...agent.matchAll(/(Edg|Firefox|Chrome|Version)\/(\d+(?:\.\d+){0,3})/g)];
  const browser = browsers.find((match) => match[1] === "Edg") ?? browsers[0];
  const platform = /Android/i.test(agent)
    ? "Android"
    : /iPhone|iPad/i.test(agent)
      ? "iOS"
      : /Windows/i.test(agent)
        ? "Windows"
        : /Macintosh/i.test(agent)
          ? "macOS"
          : /Linux/i.test(agent)
            ? "Linux"
            : "Bilinmiyor";
  const name = browser?.[1] === "Version" ? "Safari" : (browser?.[1] ?? "Bilinmiyor");
  return `${name}${browser ? `/${browser[2]}` : ""} (${platform})`;
}

function lastCrashSummary(): string {
  try {
    const crash = JSON.parse(localStorage.getItem("saha-last-crash") || "null") as {
      kind?: unknown;
      date?: unknown;
    } | null;
    if (!crash) return "Kayıt yok";
    const kind =
      crash.kind === "empty-root" || crash.kind === "blank-content" ? crash.kind : "Diğer";
    const date =
      typeof crash.date === "string" && Number.isFinite(Date.parse(crash.date))
        ? new Date(crash.date).toISOString()
        : "Tarih bilinmiyor";
    return `${kind} · ${date}`;
  } catch {
    return "Kayıt okunamadı";
  }
}

function createReport(): string {
  const timings = readNavigationTimings();
  return [
    `Uygulama sürümü: ${APP_VERSION}`,
    `Tarayıcı: ${browserSummary(navigator.userAgent)}`,
    `Son açılış hatası: ${lastCrashSummary()}`,
    `Son gezinme süreleri (ms): ${timings.length ? timings.join(", ") : "Kayıt yok"}`,
  ].join("\n");
}

export function DiagnosticReport() {
  const [report, setReport] = useState("");
  const [message, setMessage] = useState("");
  const preview = useRef<HTMLTextAreaElement>(null);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report);
      setMessage("Rapor panoya kopyalandı.");
    } catch {
      preview.current?.focus();
      preview.current?.select();
      setMessage("Metni seçip kopyalayabilirsiniz.");
    }
  }

  async function shareReport() {
    if (!navigator.share) {
      await copyReport();
      return;
    }
    try {
      await navigator.share({ title: "Tanı raporu", text: report });
      setMessage("Rapor paylaşıldı.");
    } catch {
      setMessage("Paylaşım tamamlanmadı.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4" aria-label="Tanı raporu">
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setReport(createReport());
          setMessage("");
        }}
      >
        Tanı raporu
      </Button>
      {report && (
        <>
          <label className="block text-sm font-medium" htmlFor="diagnostic-report">
            Rapor önizlemesi
          </label>
          <textarea
            id="diagnostic-report"
            ref={preview}
            readOnly
            value={report}
            rows={5}
            className="w-full rounded-lg border bg-background p-3 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={copyReport}>
              Panoya kopyala
            </Button>
            <Button type="button" variant="outline" onClick={shareReport}>
              Paylaş
            </Button>
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        </>
      )}
    </section>
  );
}
