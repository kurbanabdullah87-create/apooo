import { scheduleBreak } from "./breaks";
import { checklistForWork } from "@/lib/assistant-utilities";
import { AssistantPhotoTools } from "@/components/app/AssistantPhotoTools";
import { useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ClipboardList,
  ChartColumn,
  Users,
  CalendarDays,
  ScanLine,
  Coins,
  Camera,
  BookOpen,
  FileCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VoiceNoteButton } from "@/components/app/VoiceNoteButton";
import { useLanguage } from "@/lib/language";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useRecords, useSaveRecord } from "@/lib/work";
import { todayISO } from "@/lib/finance";
import { useMe } from "@/hooks/use-me";
import { getPosition } from "@/lib/geo";
import { nextRecurringDate } from "@/lib/recurring";
import { summarizeNote } from "@/lib/assistant-utilities";
import { taskLines } from "@/lib/assistant-routines";
import { tools, cuts, groupTotals, result, type Tool, type Values } from "./tools";
import { Archive, Signature, Qr } from "./Extras";
import { photo, pdf } from "./files";
import { journal } from "./local";
import type { Entry } from "./archive";
import { Reports } from "./Reports";
import { AdvancedReports } from "./AdvancedReports";
import { closest, measure, parseMarks } from "./points";
import { Drawing } from "./Drawing";
import "./studio.css";

import { Receive, Transfer } from "./RecordTransfer";
import { ShareManager } from "./ShareManager";
const other = [
  [151, "Müşteri güven skoru", "Customer payment score"],
  [152, "Tahsilat tahmini", "Collection estimate"],
  [53, "Teklif kazanma oranı", "Offer conversion"],
  [58, "Mevsimsel plan", "Seasonal planning"],
  [59, "Malzeme fiyat geçmişi", "Material price history"],
  [60, "Malzeme fiyat alarmı", "Material price alert"],
  [6, "Müşteri portalı", "Customer portal"],
  [21, "İş yoğunluğu", "Workload"],
  [33, "Fişten gider taslağı", "Receipt to expense"],
  [37, "Haftalık rapor", "Weekly report"],
  [42, "Müşteri konumları", "Customer locations"],
  [50, "Yıl kartı", "Year card"],
] as const;
const icons = [
  ClipboardList,
  Coins,
  ScanLine,
  CalendarDays,
  Users,
  ChartColumn,
  Camera,
  BookOpen,
  FileCheck,
];
function icon(n: number) {
  const Icon = icons[n % icons.length]!;
  return <Icon size={21} strokeWidth={1.75} />;
}
export function Studio({ id }: { id: number }) {
  const me = useMe(),
    profile = useBusinessProfile(),
    { language } = useLanguage();
  const en = language === "en";
  if (me.isError)
    return <Button onClick={() => void me.refetch()}>{en ? "Retry" : "Yeniden dene"}</Button>;
  if (!me.data?.id || profile.loading) return <progress />;
  if (profile.profileError)
    return (
      <Button onClick={() => void profile.refreshProfiles()}>
        {en ? "Reload profiles" : "Profilleri yeniden yükle"}
      </Button>
    );
  if (profile.isUsta && !profile.activeProfileId)
    return <p>{en ? "Select a business profile" : "İş profili seçin"}</p>;
  const scope = me.data.id + ":" + (profile.activeProfileId ?? "team");
  return <Workspace key={scope} scope={scope} id={id} en={en} />;
}
function Workspace({ scope, id, en }: { scope: string; id: number; en: boolean }) {
  const db = useMemo(() => {
    let current: ReturnType<typeof journal> | undefined;
    return () =>
      (current ??= journal(scope).catch((err) => {
        current = undefined;
        throw err;
      }));
  }, [scope]);
  const [search, filter] = useState("");
  const query = useQuery({
    queryKey: ["studio", scope],
    networkMode: "always",
    queryFn: async () => (await db()).read(),
  });
  const rows = query.data ?? [],
    tool = tools.find((t) => t.id === id);
  async function save(incoming: Entry[]) {
    await (await db()).save(incoming);
    await query.refetch();
  }
  const menu = [...tools.map((t) => [t.id, t.name, t.en] as const), ...other].sort(
    (a, b) => a[0] - b[0],
  );
  const title = menu.find((m) => m[0] === id)?.[en ? 2 : 1];
  return (
    <section className="studio">
      <div className="actions toolsTitle">
        {title && (
          <Link to="/atolye" search={{ modul: 0 }} className="inline-flex items-center gap-2">
            <ArrowLeft size={20} />
            {en ? "All tools" : "Tümü"}
          </Link>
        )}
        <h1>{title ?? (en ? "Field workshop" : "Saha atölyesi")}</h1>
      </div>
      {id === 11 && <ShareManager survey en={en} />}
      {[151, 152, 53, 58, 59, 60].includes(id) ? (
        <AdvancedReports id={id} en={en} />
      ) : id === 33 ? (
        <AssistantPhotoTools />
      ) : id === 6 ? (
        <ShareManager survey={false} en={en} />
      ) : query.isLoading ? (
        <progress />
      ) : query.isError ? (
        <Button onClick={() => void query.refetch()}>
          {en ? "Retry opening local archive" : "Yerel arşivi yeniden aç"}
        </Button>
      ) : tool ? (
        <Editor key={id} tool={tool} rows={rows.filter((r) => r.tool === id)} en={en} save={save} />
      ) : title ? (
        <Reports key={id} id={id} en={en} />
      ) : (
        <>
          <input
            type="search"
            aria-label={en ? "Find a tool" : "Araç ara"}
            placeholder={en ? "Find a tool" : "Araç ara"}
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          <Receive save={save} en={en} />
          <Archive rows={rows} en={en} scope={scope} restore={save} />
          {rows
            .filter((r) => !r.is_deleted)
            .flatMap((r) =>
              Object.entries(r.values)
                .filter(
                  ([k, v]) => k.startsWith("@") && v && Date.parse(v) - Date.now() < 7 * 86400000,
                )
                .map(([k, v]) => (
                  <Link
                    className="studio-card"
                    key={r.id + k}
                    to="/atolye"
                    search={{ modul: r.tool }}
                  >
                    ◷ {r.name} · {label(k, en)} · {v}
                  </Link>
                )),
            )
            .slice(0, 8)}
          <nav>
            {menu
              .filter((m) =>
                m[en ? 2 : 1].toLocaleLowerCase("tr").includes(search.toLocaleLowerCase("tr")),
              )
              .map(([n, tr, eng]) => (
                <Link key={n} to="/atolye" search={{ modul: n }}>
                  {icon(n)} {en ? eng : tr}
                </Link>
              ))}
          </nav>
          <div className="actions">
            <Link to="/hesaplayici">{en ? "Photo, signature & PDF" : "Fotoğraf, imza ve PDF"}</Link>
            <Link to="/yapay-zeka">{en ? "OCR and ruler" : "OCR ve cetvel"}</Link>
            <Link to="/isler">{en ? "Timers" : "Sayaçlar"}</Link>
          </div>
        </>
      )}
    </section>
  );
}
function label(k: string, en: boolean) {
  return k.replace(/^[#%?@]/, "").split("/")[en ? 1 : 0] || k;
}
function Editor({
  tool,
  rows,
  en,
  save,
}: {
  tool: Tool;
  rows: Entry[];
  en: boolean;
  save: (a: Entry[]) => Promise<void>;
}) {
  const { id, fields } = tool;
  const [name, title] = useState(""),
    [day, date] = useState(todayISO()),
    [values, set] = useState<Values>({}),
    [editing, edit] = useState(""),
    [busy, wait] = useState(false);
  const [after, setAfter] = useState("");
  const [image, picture] = useState(""),
    [ink, sign] = useState(""),
    [term, find] = useState(""),
    [bin, trash] = useState(false);
  const [previewInk, showInk] = useState(false);
  const [reset, setReset] = useState(0);
  const shared = id === 12 || id === 38;
  const board = useRecords("field_entry", shared),
    publish = useSaveRecord("field_entry");
  const put = (k: string, v: string) => set((old) => ({ ...old, [k]: v }));
  const me = useMe();
  const get = (n: number) => values[fields[n]!] ?? "";
  const out = result(tool, values),
    unit = [4, 56].includes(id) ? tool.unit : (tool.unit.split("/")[en ? 1 : 0] ?? tool.unit);
  const live = rows.filter((r) => !r.is_deleted),
    list = rows.filter(
      (r) =>
        r.is_deleted === bin &&
        [r.name, ...Object.values(r.values)]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(term.toLocaleLowerCase("tr")),
    );
  const lines = (r: Entry) => [
    ...(r.values.sample
      ? [
          "RGB " +
            r.values.sample +
            " " +
            (closest(r.values.sample.split(",").map(Number), r.values.palette ?? "") ?? ""),
        ]
      : []),
    ...(id === 31
      ? [
          "≈ " +
            (measure(parseMarks(r.values.marks ?? ""), Number(r.values.reference)) ?? "—") +
            " cm",
        ]
      : []),
    ...fields.map((k) => label(k, en) + " · " + (r.values[k] ?? "—")),
    ...(tool.calc ? [result(tool, r.values) + " " + unit] : []),
    r.values.note ?? "",
  ];
  const plan = id === 2 ? cuts(+get(0), +get(1), get(2)) : [];
  function open(entry?: Entry) {
    title(entry?.name ?? "");
    date(entry?.day ?? todayISO());
    set(entry?.values ?? {});
    edit(entry?.id ?? "");
    setAfter(entry?.after ?? "");
    picture(entry?.image ?? "");
    sign(entry?.ink ?? "");
    showInk(Boolean(entry?.ink));
    setReset((x) => x + 1);
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    try {
      await fn();
    } catch {
      toast.error(en ? "Check storage and retry" : "Depolamayı kontrol edip tekrar deneyin");
    } finally {
      wait(false);
    }
  }
  async function store() {
    const entry = {
      name: name.trim(),
      day,
      values,
      tool: id,
      id: editing || crypto.randomUUID(),
      updated_at: new Date().toISOString(),
      is_deleted: false,
      ...(after ? { after } : {}),
      ...(image ? { image } : {}),
      ...(ink ? { ink } : {}),
    };
    if (shared)
      await publish.mutateAsync({
        payload: {
          title: entry.name,
          date: day,
          topic: get(1),
          body: get(0),
          status: get(2),
          deadline: get(3),
          module: id,
          updated_at: entry.updated_at,
          is_deleted: false,
        },
      });
    else await save([entry]);
    open();
    toast.success(en ? "Saved" : "Kaydedildi");
  }
  function toggle(r: Entry) {
    void run(async () => {
      const next = { ...r, is_deleted: !r.is_deleted, updated_at: new Date().toISOString() };
      await save([next]);
      if (editing === r.id) open();
      toast(en ? "Archive updated" : "Arşiv güncellendi", {
        duration: 5000,
        action: {
          label: en ? "Undo" : "Geri al",
          onClick: () => void run(() => save([{ ...r, updated_at: new Date().toISOString() }])),
        },
      });
    });
  }
  const number = (x: number) =>
    x.toLocaleString(en ? "en-US" : "tr-TR", { maximumFractionDigits: 2 });
  const aggregate = groupTotals(
    live.map((r) => ({
      key: id === 20 || id === 32 ? r.day : id === 24 ? (r.values[fields[0]!] ?? "") : r.name,
      value: id === 24 ? 1 : Number(result(tool, r.values)),
    })),
  );
  let total = 0;
  const tel = get(0).replace(/\D/g, "");
  const message =
    id === 16
      ? (en ? "Payment reminder · " : "Merhaba, ödeme hatırlatması · ") +
        name +
        " · " +
        get(1) +
        " ₺ · " +
        get(2)
      : get(2);
  return (
    <div className="columns">
      <form
        className="studio-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void run(store);
        }}
      >
        <small>
          {shared
            ? en
              ? "Shared with your team"
              : "Ekibinizle paylaşılır"
            : en
              ? "Private to this device and profile. Back up in All tools."
              : "Bu cihaz ve profile özel. Tümü ekranından yedekleyin."}
        </small>
        <label className="block">
          {en ? "Name or title" : "Ad veya başlık"}
          <input required maxLength={160} value={name} onChange={(e) => title(e.target.value)} />
        </label>
        <label className="block">
          {en ? "Date" : "Tarih"}
          <input required type="date" value={day} onChange={(e) => date(e.target.value)} />
        </label>
        {id === 1 && (
          <div className="actions">
            {["Çatı", "Elektrik", "Boya"].map((label, i) => (
              <Button
                type="button"
                key={label}
                variant="outline"
                onClick={() =>
                  put(
                    fields[3]!,
                    [get(3), checklistForWork(label).join(" · ")]
                      .filter(Boolean)
                      .join(" · ")
                      .slice(0, 500),
                  )
                }
              >
                {en ? ["Roof", "Electrical", "Paint"][i] : label}
              </Button>
            ))}
          </div>
        )}
        {fields.map((k, i) => (
          <label key={k} className="block">
            {label(k, en)} {k.startsWith("%") ? "%" : ""}
            {k.startsWith("?") ? (
              <input
                type="checkbox"
                className="!w-6 align-middle"
                checked={get(i) === "✓"}
                onChange={(e) => put(k, e.target.checked ? "✓" : "—")}
              />
            ) : id === 46 || (id === 45 && i === 1) || (id === 12 && i === 0) ? (
              <textarea
                required
                rows={5}
                value={get(i)}
                maxLength={4000}
                onChange={(e) => put(k, e.target.value)}
              />
            ) : (
              <input
                type={k.startsWith("@") ? "date" : /^[#%]/.test(k) ? "number" : "text"}
                step="any"
                min={/^[#%]/.test(k) ? 0 : undefined}
                max={k.startsWith("%") && id !== 40 ? 100 : undefined}
                maxLength={500}
                required={/^[#%]/.test(k) || i === 0}
                value={get(i)}
                onChange={(e) => put(k, e.target.value)}
              />
            )}
          </label>
        ))}
        {!shared && (
          <textarea
            rows={2}
            maxLength={2500}
            placeholder={en ? "Notes" : "Notlar"}
            value={values.note ?? ""}
            onChange={(e) => put("note", e.target.value)}
          />
        )}
        {id === 46 && (
          <>
            <VoiceNoteButton onText={(s) => put(fields[0]!, get(0) + " " + s)} />
            <p>{summarizeNote(get(0)).summary}</p>
            {taskLines(get(0)).map((t, i) => (
              <div key={i}>□ {t.title}</div>
            ))}
          </>
        )}
        {id === 2 &&
          plan.map((b, i) => (
            <div key={i}>
              <div className="flex h-4 bg-muted">
                {b.parts.map((x, j) => (
                  <span
                    className="bg-primary border-r border-background"
                    key={j}
                    style={{ width: (100 * x) / +get(0) + "%" }}
                  />
                ))}
              </div>
              {b.parts.join(" + ")} · {en ? "offcut" : "kalan"} {number(b.left)} mm
            </div>
          ))}
        {id === 3 && get(1) && (
          <>
            <Qr
              text={[
                "BEGIN:VCARD",
                "VERSION:3.0",
                "FN:" + name,
                "TITLE:" + get(0),
                "TEL:" + get(1),
                "ADR:;;" + get(2),
                "END:VCARD",
              ].join("\r\n")}
            />
            <div className="actions">
              <a href={"tel:" + get(1).replace(/[^+\d]/g, "")}>☎ {get(1)}</a>
              <a href={`https://wa.me/${get(1).replace(/\D/g, "")}`}>WhatsApp</a>
              <a href={`https://maps.google.com/?q=${encodeURIComponent(get(2))}`}>
                {en ? "Map" : "Harita"}
              </a>
            </div>
          </>
        )}
        {id === 44 && get(0) && <Qr text={get(0)} />}
        {[16, 25].includes(id) && tel && (
          <div className="actions">
            <p>{message}</p>
            <a href={`https://wa.me/${tel + "?text=" + encodeURIComponent(message)}`}>WhatsApp</a>
            <a href={"sms:" + tel + "?body=" + encodeURIComponent(message)}>SMS</a>
            <a href={"mailto:?body=" + encodeURIComponent(message)}>E-posta</a>
          </div>
        )}
        {id === 47 && (
          <div className="actions">
            <a href="tel:112">☎ 112</a>
            <a href={"tel:" + tel}>☎ {tel}</a>
            <Button
              type="button"
              disabled={!tel}
              onClick={() =>
                void getPosition()
                  .then((p) => {
                    window.location.href =
                      "sms:" +
                      tel +
                      "?body=" +
                      encodeURIComponent("https://maps.google.com/?q=" + p.lat + "," + p.lng);
                  })
                  .catch(() => toast.error("GPS"))
              }
            >
              GPS → SMS
            </Button>
          </div>
        )}
        {[1, 7, 9, 10, 22, 23, 30, 31, 51, 66, 85].includes(id) && (
          <>
            <input
              key={reset}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void run(async () => {
                    picture(await photo(f));
                    put("marks", "[]");
                    put("sample", "");
                    setReset((n) => n + 1);
                  });
              }}
            />
            {image && <img alt={name} src={image} className="max-h-44" />}
          </>
        )}
        {[9, 30, 31, 34].includes(id) && (
          <Drawing key={reset} id={id} en={en} image={image} put={put} values={values} />
        )}
        {id === 10 && (
          <label>
            {en ? "After" : "Sonrası"}
            <input
              type="file"
              key={reset}
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void run(async () => {
                    setAfter(await photo(f));
                  });
              }}
            />
            {after && <img src={after} alt={en ? "After" : "Sonra"} />}
          </label>
        )}
        {[1, 23, 66].includes(id) &&
          (previewInk && ink ? (
            <>
              <img alt="İmza" src={ink} />
              <Button
                type="button"
                onClick={() => {
                  showInk(false);
                  sign("");
                }}
              >
                {en ? "Replace signature" : "İmzayı değiştir"}
              </Button>
            </>
          ) : (
            <Signature key={reset} en={en} change={sign} />
          ))}
        {id === 36 && (
          <div className="actions">
            <p>{en ? "Shown when the app is open" : "Uygulama açıkken hatırlatılır"}</p>
            {[true, false].map((start) => (
              <Button
                type="button"
                key={String(start)}
                variant="outline"
                disabled={start && !(+get(2) > 0 && +get(2) <= 1440)}
                onClick={() => {
                  if (scheduleBreak(me.data?.id ?? "", start ? +get(2) : 0))
                    toast.success(
                      start
                        ? en
                          ? "Break scheduled"
                          : "Mola ayarlandı"
                        : en
                          ? "Cancelled"
                          : "Hatırlatma iptal edildi",
                    );
                  else toast.error("Mola ayarlanamadı");
                }}
              >
                {start ? (en ? "Set reminder" : "Mola hatırlat") : en ? "Cancel" : "İptal"}
              </Button>
            ))}
          </div>
        )}
        {id === 96 && (
          <p>
            {en
              ? "Nominal projection using your assumed return. Inflation, fees and state contribution excluded."
              : "Girdiğiniz getiri varsayımıyla nominal hesap. Enflasyon, ücret ve devlet katkısı hesaba katılmaz."}
          </p>
        )}
        {id === 62 && out !== null && (
          <output>
            {en ? "Other partner" : "Diğer ortak"} · {number(+get(0) - +get(1) - out)} ₺
          </output>
        )}
        {id === 98 && out !== null && out > 0 && (
          <p role="status">{en ? "Stock below minimum" : "Stok asgari miktarın altında"}</p>
        )}
        {id === 5 && out !== null && +get(0) > 0 && (
          <label>
            {en ? "Progress" : "İlerleme"} · %{number((out * 100) / +get(0))}
            <progress className="w-full" value={out} max={+get(0)} />
          </label>
        )}
        {id === 28 && (
          <label>
            {en ? "Target net pay" : "Hedef net ücret"}
            <input
              min="0"
              type="number"
              step="any"
              value={values.target ?? ""}
              onChange={(e) => put("target", e.target.value)}
            />
            {values.target &&
              get(1) &&
              get(2) &&
              +get(1) < 100 &&
              +get(1) >= 0 &&
              Number(values.target) >= +get(2) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    put(
                      fields[0]!,
                      ((Number(values.target) - +get(2)) / (1 - +get(1) / 100)).toFixed(2),
                    )
                  }
                >
                  {en ? "Calculate gross pay" : "Brütü hesapla"}
                </Button>
              )}
          </label>
        )}
        {tool.calc && out !== null && (
          <output>
            {number(out)} {unit}
            {id === 4 && " · " + number((100 * +get(1)) / +get(0)) + " L/100 km"}
            {id === 27 && (out >= 90 ? " ★★★" : out >= 70 ? " ★★" : " ★")}
            {id === 43 && " · Δ " + number(out - +get(1) * +get(2))}
          </output>
        )}
        {id === 41 && out !== null && day && (
          <output>{nextRecurringDate(day, "monthly", +get(1))}</output>
        )}
        <div className="actions">
          <Button
            disabled={
              busy ||
              !name.trim() ||
              out === null ||
              (id === 2 && !plan.length) ||
              ([9, 10, 30, 31].includes(id) && !image) ||
              (id === 10 && !after)
            }
          >
            {shared
              ? en
                ? "Post"
                : "Yayımla"
              : editing
                ? en
                  ? "Update"
                  : "Güncelle"
                : en
                  ? "Save"
                  : "Kaydet"}
          </Button>
          <Button variant="outline" type="button" onClick={() => open()}>
            {en ? "Reset" : "Sıfırla"}
          </Button>
        </div>
      </form>
      {shared ? (
        <div className="studio-card">
          {board.isLoading ? (
            <progress />
          ) : board.isError ? (
            <button onClick={() => void board.refetch()}>{en ? "Retry" : "Tekrar dene"}</button>
          ) : (
            <>
              <h2>
                {en ? "Team" : "Ekip"} ·{" "}
                {board.data?.filter((r) => r.payload.module === id).length ?? 0}
              </h2>
              {board.data
                ?.filter((r) => r.payload.module === id)
                .map((r) => (
                  <article className="studio-card" key={r.id}>
                    <small>
                      {r.payload.date} · {r.payload.topic}
                    </small>
                    <h2>{r.payload.title}</h2>
                    <p>{r.payload.body}</p>
                    {r.payload.status} {r.payload.deadline}
                  </article>
                ))}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3 min-w-0">
          {id === 11 && live.length > 0 && (
            <output>
              ★ {number(live.reduce((n, r) => n + Number(r.values[fields[0]!]), 0) / live.length)} /
              5
            </output>
          )}
          {[5, 20, 24, 32, 43].includes(id) && live.length > 0 && (
            <div className="studio-card">
              {aggregate.map(([k, v]) => {
                total += v;
                return (
                  <div key={k}>
                    {k} · {number(v)} {id === 20 && " → " + number(total)}
                    <progress
                      className="w-full"
                      max={Math.max(1, ...aggregate.map((a) => Math.abs(a[1])))}
                      value={Math.abs(v)}
                    />
                  </div>
                );
              })}
            </div>
          )}
          <input
            placeholder={en ? "Search entries" : "Kayıtlarda ara"}
            value={term}
            onChange={(e) => find(e.target.value)}
          />
          <Button variant="outline" onClick={() => trash(!bin)}>
            {bin ? (en ? "Active" : "Aktif") : en ? "Trash" : "Çöp kutusu"} · {list.length}
          </Button>
          {!list.length && (
            <div className="studio-card">
              <BookOpen />
              {en ? "No entries" : "Kayıt yok"}
            </div>
          )}
          {list.map((r) => (
            <article key={r.id} className="studio-card">
              <small>{r.day}</small>
              <h2>{r.name}</h2>
              {lines(r)
                .filter(Boolean)
                .map((s, i) => (
                  <div key={i}>{s}</div>
                ))}
              {r.image && <img alt={r.name} src={r.image} />}
              {r.after && <img alt={en ? "After" : "Sonra"} src={r.after} />}
              <div className="actions">
                {!bin && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        open(r);
                        window.scrollTo(0, 0);
                      }}
                    >
                      {en ? "Edit" : "Düzenle"}
                    </Button>
                    <Button variant="outline" onClick={() => void run(() => pdf(r, lines(r)))}>
                      PDF
                    </Button>
                    <Transfer row={r} en={en} lines={lines(r)} />
                  </>
                )}
                <Button disabled={busy} variant="ghost" onClick={() => toggle(r)}>
                  {bin ? (en ? "Restore" : "Geri yükle") : en ? "Remove" : "Kaldır"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
