import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useRecords } from "@/lib/work";
import { toast } from "sonner";
import { Qr } from "./Extras";
import { photo } from "./files";
import { backend, linkTo, listSchema } from "./sharing";

export function ShareManager({ survey, en }: { survey: boolean; en: boolean }) {
  const { activeProfileId: profile } = useBusinessProfile();
  const kind = survey ? "survey" : "job";
  const [selected, choose] = useState(""),
    [amount, price] = useState(""),
    [image, set] = useState(""),
    [title, name] = useState(""),
    [days, period] = useState(1),
    [busy, wait] = useState(false);
  const jobs = useRecords("job", !survey && !!profile);
  const shares = useQuery({
    queryKey: ["workshop-shares", profile, kind],
    enabled: !!profile,
    retry: false,
    queryFn: async () => {
      const { data, error } = await backend
        .from("workshop_shares")
        .select("id,token,share_secret,title,rating,feedback,expires_at,revoked")
        .eq("profile_id", profile!)
        .eq("kind", kind)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return listSchema.parse(data);
    },
  });
  if (!profile)
    return <p>{en ? "Select an owner profile to share" : "Paylaşmak için usta profili seçin"}</p>;
  if (shares.isLoading || !navigator.onLine)
    return <p>{en ? "Requires a connection" : "Bağlantı gerekli"}</p>;
  if (shares.isError)
    return (
      <p>
        {en ? "Public links currently unavailable." : "Paylaşım hizmeti şu anda kullanılamıyor."}{" "}
        <Button type="button" variant="outline" onClick={() => void shares.refetch()}>
          {en ? "Retry" : "Tekrar dene"}
        </Button>
      </p>
    );
  const job = jobs.data?.find((r) => r.id === selected)?.payload;
  const heading = (survey ? title : String(job?.title ?? "")).trim().slice(0, 160);
  const state = survey ? null : String(job?.status ?? "").slice(0, 120);
  const scores = (shares.data ?? []).flatMap((s) => (s.rating ? [s.rating] : []));
  async function run(action: () => Promise<void>) {
    wait(true);
    try {
      await action();
      await shares.refetch();
    } catch {
      toast.error(en ? "Operation failed" : "İşlem tamamlanamadı");
    } finally {
      wait(false);
    }
  }
  async function publish() {
    const { error } = await backend.from("workshop_shares").insert({
      profile_id: profile,
      kind,
      title: heading,
      state,
      balance: !survey && amount ? Number(amount) : null,
      image: image || null,
      expires_at: new Date(Date.now() + days * 86400000).toISOString(),
    });
    if (error) throw error;
    choose("");
    set("");
    price("");
    name("");
  }
  return (
    <div className="studio-card">
      <h2>
        {survey
          ? en
            ? "One-time survey"
            : "Tek yanıtlı anket"
          : en
            ? "Share a job snapshot"
            : "İşin güncel durumunu paylaş"}
      </h2>
      <p>
        {en
          ? "Anyone with the link can see these fields until it expires or you revoke it."
          : "Bağlantıya sahip olan herkes süre dolana veya bağlantıyı iptal edene kadar bu bilgileri görebilir."}
      </p>
      {survey ? (
        <>
          <input
            aria-label="Anket"
            placeholder={en ? "Survey title" : "Anket başlığı"}
            value={title}
            maxLength={160}
            onChange={(e) => name(e.target.value)}
          />
          {scores.length > 0 && (
            <output>
              ★ {(scores.reduce((s, n) => s + n, 0) / scores.length).toFixed(1)} / 5 ·{" "}
              {scores.length}
            </output>
          )}
        </>
      ) : (
        <>
          {jobs.isLoading ? (
            <progress />
          ) : jobs.isError ? (
            <Button onClick={() => void jobs.refetch()}>{en ? "Retry" : "Yeniden dene"}</Button>
          ) : (
            <select
              value={selected}
              aria-label="İş"
              onChange={(e) => {
                choose(e.target.value);
                price("");
                set("");
              }}
            >
              <option value="">{en ? "Select job" : "İş seçin"}</option>
              {jobs.data
                ?.filter((r) => !r.payload.archived)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.payload.date} · {r.payload.title}
                  </option>
                ))}
            </select>
          )}
          {job && (
            <div key={selected}>
              <strong>
                {heading} · {state}
              </strong>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => price(e.target.value)}
                placeholder={en ? "Optional balance (TRY)" : "Bakiye (₺) · isteğe bağlı"}
              />
              <input
                type="file"
                accept="image/*"
                aria-label="Fotoğraf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    void run(async () => {
                      set("");
                      const uri = await photo(file);
                      if (uri.length >= 1500000) throw Error();
                      set(uri);
                    });
                }}
              />
              {image && <img src={image} alt={heading} />}
            </div>
          )}
        </>
      )}
      <div className="actions">
        <label>
          {en ? "Expires in days" : "Geçerlilik (gün)"}
          <select value={days} onChange={(e) => period(Number(e.target.value))}>
            {[1, 3, 7, 14, 28].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          disabled={busy || !heading || (!survey && !job)}
          onClick={() => void run(publish)}
        >
          {en ? "Create link" : "Bağlantı oluştur"}
        </Button>
      </div>
      {shares.data
        ?.filter((s) => !s.revoked && Date.parse(s.expires_at) > Date.now())
        .map((s) => (
          <details key={s.id}>
            <summary>
              {s.title} · {new Date(s.expires_at).toLocaleDateString()}{" "}
              {s.rating ? "★ " + s.rating : ""}
              {s.feedback && <span className="block text-sm">{s.feedback}</span>}
            </summary>
            <Qr text={linkTo(s.share_secret)} />
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  .writeText(linkTo(s.share_secret))
                  .then(() => toast.success(en ? "Copied" : "Kopyalandı"))
                  .catch(() => toast.error("Pano"))
              }
            >
              {en ? "Copy" : "Kopyala"}
            </Button>
            <Button
              type="button"
              disabled={busy}
              variant="destructive"
              onClick={() =>
                void run(async () => {
                  const { error } = await backend
                    .from("workshop_shares")
                    .update({ revoked: true })
                    .eq("id", s.id)
                    .select("id")
                    .single();
                  if (error) throw error;
                })
              }
            >
              {en ? "Revoke" : "İptal et"}
            </Button>
          </details>
        ))}
    </div>
  );
}
