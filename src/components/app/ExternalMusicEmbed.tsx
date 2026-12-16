import { useState, type FormEvent } from "react";
import { ExternalLink, Music2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type EmbeddedTrack = { label: string; url: string; openUrl: string; height: number };

function makeEmbed(raw: string): EmbeddedTrack | null {
  if (raw.length > 2048) return null;
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();

  if (host === "open.spotify.com") {
    const match = /^\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)\/?$/.exec(url.pathname);
    if (!match) return null;
    return { label: "Spotify", url: `https://open.spotify.com/embed/${match[1]}/${match[2]}`, openUrl: url.href, height: 152 };
  }
  if (["music.youtube.com", "www.youtube.com", "youtube.com", "youtu.be"].includes(host)) {
    const videoId = host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
    const listId = url.searchParams.get("list");
    if (videoId && !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
    if (!videoId && (!listId || !/^[A-Za-z0-9_-]{8,100}$/.test(listId))) return null;
    const embedPath = videoId ? `/embed/${videoId}` : "/embed/videoseries";
    const embedQuery = listId && videoId ? `?list=${encodeURIComponent(listId)}` : listId && !videoId ? `?list=${encodeURIComponent(listId)}` : "";
    return { label: "YouTube Music / YouTube", url: `https://www.youtube-nocookie.com${embedPath}${embedQuery}`, openUrl: url.href, height: 240 };
  }
  if (host === "soundcloud.com" || host === "www.soundcloud.com") {
    if (!/^\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) return null;
    const params = new URLSearchParams({ url: url.href, color: "#36c9a6", visual: "true" });
    return { label: "SoundCloud", url: `https://w.soundcloud.com/player/?${params}`, openUrl: url.href, height: 340 };
  }
  if (host === "music.apple.com") {
    if (!/^\/(?:[a-z]{2}\/)?(?:album|playlist|song)\/[A-Za-z0-9-]+(?:\/[^/?#]+)?$/.test(url.pathname)) return null;
    const params = new URLSearchParams();
    const item = url.searchParams.get("i");
    if (item && /^\d{5,20}$/.test(item)) params.set("i", item);
    return { label: "Apple Music", url: `https://embed.music.apple.com${url.pathname}${params.size ? `?${params}` : ""}`, openUrl: url.href, height: 450 };
  }
  return null;
}

export function ExternalMusicEmbed() {
  const [value, setValue] = useState("");
  const [track, setTrack] = useState<EmbeddedTrack | null>(null);
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = makeEmbed(value.trim());
    if (!next) { setError("Spotify, YouTube Music, SoundCloud veya Apple Music’ten geçerli, herkese açık bir parça/liste bağlantısı gir."); return; }
    setError("");
    setTrack(next);
  }

  return <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[.025] p-4" aria-label="Diğer müzik servisleri">
    <div className="flex items-center gap-2"><Music2 className="size-4 text-primary"/><div><h2 className="text-sm font-semibold">Müzik servisinden çal</h2><p className="text-[11px] text-muted-foreground">Spotify, YouTube Music, SoundCloud veya Apple Music bağlantısı</p></div></div>
    <form className="flex gap-2" onSubmit={submit}><Input aria-label="Müzik bağlantısı" type="url" inputMode="url" autoComplete="url" placeholder="Servis bağlantısını yapıştır" value={value} onChange={(event) => setValue(event.target.value)} required className="min-w-0 border-white/10 bg-black/10"/><Button type="submit" size="sm" className="shrink-0"><Play className="size-4"/>Aç</Button></form>
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    {track && <div className="space-y-2"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-primary">{track.label}</p><a href={track.openUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:bg-white/5"><ExternalLink className="size-3.5"/>Serviste aç</a></div><iframe key={track.url} title={`${track.label} müzik oynatıcı`} src={track.url} height={track.height} loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" className="w-full rounded-xl border border-white/10 bg-black/20" /></div>}
    <p className="text-[10px] leading-4 text-muted-foreground">Servis hesabına giriş ve oynatma kendi sağlayıcısında yapılır. Harici dinleme süresi servislerden alınmaz; özet yalnızca yerel dosya oynatımını ölçer.</p>
  </section>;
}
