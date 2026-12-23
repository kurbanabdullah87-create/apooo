import { useState } from "react";
import { useRecords } from "@/lib/work";
import { useCustomers } from "@/lib/data";
import { formatTL, todayISO } from "@/lib/finance";
import { exportFeaturePdf } from "@/lib/feature-pdf";
import { saveFile } from "@/lib/file-transfer";
import { Button } from "@/components/ui/button";
import { distanceMeters } from "@/lib/geo";
import { toast } from "sonner";
export function Reports({ id, en }: { id: number; en: boolean }) {
  const jobs = useRecords("job", id !== 42),
    customers = useCustomers(id === 42);
  const [year, set] = useState(todayISO().slice(0, 4)),
    [focus, choose] = useState(""),
    [day, date] = useState(todayISO());
  const q = id === 42 ? customers : jobs;
  if (q.isLoading) return <progress />;
  if (q.isError)
    return <Button onClick={() => void q.refetch()}>{en ? "Retry" : "Yeniden dene"}</Button>;
  if (id === 42) {
    const points = (customers.data ?? []).flatMap((c) =>
      c.latitude != null && c.longitude != null
        ? [{ name: c.name, id: c.id, lat: c.latitude, lng: c.longitude }]
        : [],
    );
    if (!points.length) return <p>{en ? "No customer coordinates" : "Koordinatlı müşteri yok"}</p>;
    const center = points.find((p) => p.id === focus) ?? points[0]!;
    const nearby = points
      .map((p) => ({ ...p, d: distanceMeters(center, p) }))
      .sort((a, b) => a.d - b.d);
    const span = (key: "lat" | "lng") => {
      const arr = points.map((p) => p[key]);
      return (n: number) =>
        5 + (90 * (n - Math.min(...arr))) / (Math.max(...arr) - Math.min(...arr) || 1);
    };
    return (
      <div className="studio-card">
        <h2>
          {center.name} · 2 km / {nearby.filter((p) => p.d < 2000).length}
        </h2>
        <div className="relative h-72 bg-muted rounded-xl">
          {points.map((p) => (
            <button
              key={p.id}
              title={p.name}
              aria-label={p.name}
              onClick={() => choose(p.id)}
              className="absolute -translate-1/2 text-xl w-11"
              style={{ left: span("lng")(p.lng) + "%", top: 100 - span("lat")(p.lat) + "%" }}
            >
              {center.id === p.id ? "◉" : "●"}
            </button>
          ))}
        </div>
        {nearby.map((p) => (
          <div className="actions" key={p.id}>
            <button onClick={() => choose(p.id)}>
              {p.name} · {Math.round(p.d)} m
            </button>
            <a href={`https://maps.google.com/?q=${p.lat + "," + p.lng}`}>
              {en ? "Map" : "Harita"}
            </a>
          </div>
        ))}
      </div>
    );
  }
  const start = new Date(day + "T12:00:00Z");
  start.setUTCDate(start.getUTCDate() - 6);
  const rows = (jobs.data ?? [])
    .map((r) => r.payload)
    .filter(
      (p) =>
        !p.trashed_at &&
        p.status !== "İptal" &&
        (id === 37
          ? String(p.date) >= start.toISOString().slice(0, 10) && String(p.date) <= day
          : String(p.date).startsWith(year + "-")),
    );
  const done = rows.filter((p) => p.status === "Tamamlandı"),
    price = (p: (typeof rows)[number]) =>
      Number(p.price) || (Number(p.hourly_rate || 0) * Number(p.seconds || 0)) / 3600;
  const months = Array.from(
    { length: 12 },
    (_, i) => rows.filter((p) => Number(String(p.date).slice(5, 7)) === i + 1).length,
  );
  const lines = [
    (en ? "Jobs" : "İşler") + " · " + rows.length,
    (en ? "Completed" : "Tamamlanan") + " · " + done.length,
    (en ? "Completed job value" : "Tamamlanan iş bedeli") +
      " · " +
      formatTL(done.reduce((s, p) => s + price(p), 0)),
    ...(id === 37
      ? rows.map((p) => p.date + " · " + p.title + " · " + p.status)
      : [
          (en ? "Peak month" : "Rekor ay") +
            " · " +
            (rows.length ? months.indexOf(Math.max(...months)) + 1 : "—"),
        ]),
  ];
  const title = id === 37 ? day : year;
  async function image() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#101e28";
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = "#6deacb";
    ctx.font = "bold 70px system-ui";
    ctx.fillText("Yevmiyelerim · " + year, 72, 155);
    ctx.fillStyle = "white";
    ctx.font = "46px system-ui";
    lines.forEach((s, i) => ctx.fillText(s, 72, 310 + i * 105, 930));
    months.forEach((x, i) => {
      ctx.fillStyle = "#6deacb";
      ctx.fillRect(72 + i * 78, 960, 52, -Math.max(4, (225 * x) / Math.max(...months, 1)));
    });
    c.toBlob((blob) => {
      if (blob) void saveFile(blob, year + ".png");
    });
  }
  return (
    <article className="studio-card">
      {id === 37 ? (
        <input
          aria-label="Tarih"
          type="date"
          value={day}
          onChange={(e) => {
            if (e.target.value) date(e.target.value);
          }}
        />
      ) : (
        <select value={year} aria-label="Yıl" onChange={(e) => set(e.target.value)}>
          {[
            ...new Set([
              year,
              todayISO().slice(0, 4),
              ...(jobs.data ?? [])
                .map((r) => String(r.payload.date).slice(0, 4))
                .filter((s) => /^\d{4}$/.test(s)),
            ]),
          ]
            .sort()
            .reverse()
            .map((y) => (
              <option key={y}>{y}</option>
            ))}
        </select>
      )}
      {id !== 37 && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {months.map((n, i) => (
            <div
              key={i}
              className="p-3 border rounded-xl"
              style={{
                background:
                  "color-mix(in oklch,var(--primary) " +
                  (n * 36) / Math.max(...months, 1) +
                  "%,var(--card))",
              }}
            >
              {i + 1}. {en ? "month" : "ay"} · {n}
            </div>
          ))}
        </div>
      )}
      {lines.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
      <div className="actions">
        <Button
          onClick={() =>
            void exportFeaturePdf(title, lines, "ozet.pdf", true).catch(() => toast.error("PDF"))
          }
        >
          PDF
        </Button>
        <a href={`https://wa.me/?text=${encodeURIComponent([title, ...lines].join("\n"))}`}>
          WhatsApp
        </a>
        {id === 50 && <Button onClick={() => void image()}>PNG</Button>}
      </div>
    </article>
  );
}
