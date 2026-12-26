import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Payload } from "@/lib/work";

export function CustomerJobPhotos({ jobs }: { jobs: { id: string; payload: Payload }[] }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const photos = jobs.flatMap(job => (["before", "after"] as const).flatMap(key => {
    const path = job.payload[key];
    return typeof path === "string" && path ? [{ path, label: key === "before" ? "Önce" : "Sonra", title: String(job.payload.title ?? "İş") }] : [];
  }));
  const visible = photos.slice(page * 12, page * 12 + 12);
  const query = useQuery({
    queryKey: ["customer-job-photos", visible.map(photo => photo.path)],
    enabled: open && visible.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("saha-media").createSignedUrls(visible.map(photo => photo.path), 3600);
      if (error) throw error;
      return data;
    },
  });
  if (!photos.length) return null;
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer py-2 text-sm font-semibold">İş fotoğrafları · {photos.length}</summary>
    {query.isLoading && <p className="text-xs text-muted-foreground">Fotoğraflar yükleniyor…</p>}
    {query.isError && <button type="button" className="text-sm text-destructive" onClick={() => void query.refetch()}>Fotoğraflar alınamadı · yeniden dene</button>}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{visible.map(photo => {
      const url = query.data?.find(item => item.path === photo.path)?.signedUrl;
      return url ? <a key={photo.path} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border">
        <img src={url} loading="lazy" alt={photo.title + " · " + photo.label} className="aspect-video w-full object-cover"/>
        <span className="block truncate p-2 text-xs">{photo.title} · {photo.label}</span>
      </a> : query.isSuccess ? <p key={photo.path} className="rounded-xl border p-3 text-xs text-muted-foreground">{photo.title} · fotoğraf açılamadı</p> : null;
    })}</div>
    {photos.length > 12 && <div className="mt-2 flex items-center gap-3 text-sm"><button type="button" disabled={!page} onClick={() => setPage(page - 1)}>Önceki</button><span>{page + 1} / {Math.ceil(photos.length / 12)}</span><button type="button" disabled={(page + 1) * 12 >= photos.length} onClick={() => setPage(page + 1)}>Sonraki</button></div>}
  </details>;
}
