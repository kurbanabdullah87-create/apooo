import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, ExternalLink, Music2, Pause, Play, Square } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMe } from "@/hooks/use-me";
import { pageHead } from "@/lib/work";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/muzik")({
  head: () => pageHead("Müzik", "Müzik servisleri ve kişisel dinleme özeti."),
  component: MusicPage,
});

type Session = { title: string; service: string; date: string; seconds: number };
type YouTubePlayer = { playVideo(): void; pauseVideo(): void; destroy(): void; getVideoData(): { title?: string; author?: string }; getPlayerState(): number };
type SpotifyController = { play(): void; pause(): void; destroy(): void; addListener(event: string, callback: (event: any) => void): void };
type SoundCloudWidget = { play(): void; pause(): void; bind(event: string, callback: (event?: any) => void): void; getCurrentSound(callback: (sound: { title?: string; user?: { username?: string } } | null) => void): void };
type SpotifyApi = { createController(element: HTMLElement, options: object, callback: (controller: SpotifyController) => void): void };
type SpotifyWebPlayer = { connect(): Promise<boolean>; disconnect(): void; addListener(event: string, callback: (data: any) => void): boolean; togglePlay(): Promise<void>; pause(): Promise<void>; resume(): Promise<void>; activateElement(): Promise<void> };
type MusicResult = { id: string; title: string; artist: string; image?: string; uri?: string };
declare global {
  interface Window {
    YT?: { Player: new (element: HTMLElement, options: object) => YouTubePlayer };
    onYouTubeIframeAPIReady?: () => void;
    onSpotifyIframeApiReady?: (api: { createController(element: HTMLElement, options: object, callback: (controller: SpotifyController) => void): void }) => void;
    sahaSpotifyIframeApi?: SpotifyApi;
    SC?: { Widget(iframe: HTMLIFrameElement): SoundCloudWidget; Widget: { (iframe: HTMLIFrameElement): SoundCloudWidget; Events: Record<string, string> } };
    Spotify?: { Player: new (options: { name: string; volume: number; getOAuthToken(callback: (token: string) => void): void }) => SpotifyWebPlayer };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

function loadScript(src: string, id: string, ready: () => boolean, callbackName: "onYouTubeIframeAPIReady" | "onSpotifyIframeApiReady", callback: () => void) {
  if (ready()) { callback(); return () => {}; }
  const previous = window[callbackName] as (() => void) | undefined;
  const handler = (...args: any[]) => { previous?.(...args); callback(); };
  (window as any)[callbackName] = handler;
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) { script = document.createElement("script"); script.id = id; script.src = src; document.head.appendChild(script); }
  return () => { if ((window as any)[callbackName] === handler) (window as any)[callbackName] = previous; };
}

function ControlledPlayer({ service, url, onTrack, onPlaying, onReady, playerRef }: { service: string; url: string; onTrack: (value: string) => void; onPlaying: (value: boolean) => void; onReady: (value: boolean) => void; playerRef: React.MutableRefObject<((action?: "pause" | "toggle") => void) | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    playerRef.current = null; onPlaying(false); onReady(false);
    const ytMatch = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/);
    const cleanup: Array<() => void> = [];
    if (service === "YouTube Music" && ytMatch && host.current) {
      const mount = () => {
        if (!window.YT || !host.current) return;
        const player = new window.YT.Player(host.current, {
          width: "100%", height: "315", videoId: ytMatch[1], playerVars: { playsinline: 1 },
          events: {
            onReady: (event: { target: YouTubePlayer }) => {
              playerRef.current = (action = "toggle") => action === "pause" || event.target.getPlayerState() === 1 ? event.target.pauseVideo() : event.target.playVideo();
              onReady(true);
              const data = event.target.getVideoData();
              if (data.title) onTrack([data.author, data.title].filter(Boolean).join(" — "));
            },
            onStateChange: (event: { data: number; target: YouTubePlayer }) => {
              onPlaying(event.data === 1);
              const data = event.target.getVideoData();
              if (event.data === 1 && data.title) onTrack([data.author, data.title].filter(Boolean).join(" — "));
            },
          },
        });
        cleanup.push(() => player.destroy());
      };
      cleanup.push(loadScript("https://www.youtube.com/iframe_api", "youtube-iframe-api", () => Boolean(window.YT), "onYouTubeIframeAPIReady", mount));
    } else if (service === "Spotify" && host.current && /open\.spotify\.com\/embed\//.test(url)) {
      const create = (api: { createController(element: HTMLElement, options: object, callback: (controller: SpotifyController) => void): void }) => {
        if (!host.current) return;
        api.createController(host.current, { url, width: "100%", height: 352 }, (controller) => {
          let playing = false;
          playerRef.current = (action = "toggle") => {
            if (action === "pause" || playing) controller.pause();
            else controller.play();
          };
          onReady(true);
          controller.addListener("playback_update", (event: any) => {
            playing = !event.data?.isPaused;
            onPlaying(playing);
          });
          controller.addListener("playback_started", (event: any) => {
            const uri = String(event.data?.playingURI ?? "");
            const id = uri.split(":").pop();
            if (!id) return;
            fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${id}`)}`)
              .then((response) => response.ok ? response.json() : null)
              .then((data) => { if (data?.title) onTrack([data.author_name, data.title].filter(Boolean).join(" — ")); })
              .catch(() => {});
          });
        });
      };
      const previous = window.onSpotifyIframeApiReady;
      window.onSpotifyIframeApiReady = (api) => { window.sahaSpotifyIframeApi = api; previous?.(api); create(api); };
      let script = document.getElementById("spotify-iframe-api") as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = "spotify-iframe-api";
        script.src = "https://open.spotify.com/embed/iframe-api/v1";
        document.head.appendChild(script);
      }
      if (window.sahaSpotifyIframeApi) create(window.sahaSpotifyIframeApi);
      cleanup.push(() => { if (window.onSpotifyIframeApiReady) window.onSpotifyIframeApiReady = previous; });
    } else if (service === "SoundCloud" && iframe.current) {
      const script = document.createElement("script"); script.src = "https://w.soundcloud.com/player/api.js"; script.async = true;
      script.onload = () => { if (!iframe.current || !window.SC?.Widget) return; const widget = window.SC.Widget(iframe.current); const events = window.SC!.Widget.Events; let playing = false; const metadata = () => widget.getCurrentSound((sound) => { if (sound?.title) onTrack([sound.user?.username, sound.title].filter(Boolean).join(" — ")); }); playerRef.current = (action = "toggle") => { if (action === "pause" || playing) widget.pause(); else widget.play(); }; onReady(true); widget.bind(events.READY!, metadata); widget.bind(events.PLAY!, () => { playing = true; onPlaying(true); metadata(); }); widget.bind(events.PAUSE!, () => { playing = false; onPlaying(false); }); };
      document.head.appendChild(script); cleanup.push(() => { script.remove(); });
    } else onReady(true);
    return () => { cleanup.forEach((dispose) => dispose()); playerRef.current = null; };
  }, [service, url, onTrack, onPlaying, onReady, playerRef]);
  const player = embedUrl(url, service);
  if (service === "SoundCloud" && player) return <iframe ref={iframe} title="SoundCloud müzik oynatıcı" src={player} className="h-80 w-full rounded-xl border" allow="autoplay" loading="lazy"/>;
  if (service === "Spotify" && player && /\/embed\//.test(player)) return <div ref={host} className="min-h-80 w-full overflow-hidden rounded-xl"/>;
  if (service === "YouTube Music" && player) return <div ref={host} className="h-80 w-full overflow-hidden rounded-xl"/>;
  if (player) return <iframe title={`${service} müzik oynatıcı`} src={player} className="h-80 w-full rounded-xl border" allow="autoplay; encrypted-media; clipboard-write; fullscreen" loading="lazy"/>;
  return <div className="flex h-36 items-center justify-center rounded-xl border border-dashed bg-muted/30 text-sm text-muted-foreground">Desteklenen bağlantıyı yapıştır veya {service}’i aç</div>;
}
const services = [
  { name: "Spotify", url: "https://open.spotify.com/", placeholder: "Spotify parça/album bağlantısı", color: "text-emerald-600" },
  { name: "YouTube Music", url: "https://music.youtube.com/", placeholder: "YouTube Music veya YouTube bağlantısı", color: "text-red-600" },
  { name: "Apple Music", url: "https://music.apple.com/", placeholder: "Apple Music bağlantısı", color: "text-pink-600" },
  { name: "SoundCloud", url: "https://soundcloud.com/", placeholder: "SoundCloud bağlantısı", color: "text-orange-600" },
];

function embedUrl(value: string, service: string) {
  try {
    const url = new URL(value);
    if (service === "Spotify" && url.hostname.endsWith("spotify.com")) {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed") return url.toString();
      if (["track", "album", "playlist", "episode", "show"].includes(parts[0] ?? "") && parts[1]) return `https://open.spotify.com/embed/${parts[0]}/${parts[1]}`;
    }
    if (service === "Apple Music" && url.hostname.endsWith("music.apple.com")) return `https://embed.music.apple.com${url.pathname}${url.search}`;
    if ((service === "YouTube Music" || url.hostname.includes("youtube.com") || url.hostname === "youtu.be") && (url.hostname.endsWith("youtube.com") || url.hostname === "youtu.be")) {
      const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
      if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=0`;
      if (url.pathname.startsWith("/embed/")) return url.toString();
    }
    if (service === "SoundCloud" && url.hostname.endsWith("soundcloud.com")) return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.toString())}&auto_play=false`;
  } catch { /* Invalid URLs are opened as service links instead. */ }
  return "";
}

const spotifyClientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
const youtubeApiKey = import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined;
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const spotifyTokensKey = (userKey: string) => `saha.spotify.tokens.v1.${userKey}`;

async function readSpotifyToken(userKey: string): Promise<string | null> {
  const key = spotifyTokensKey(userKey);
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as { accessToken?: string; refreshToken?: string; expiresAt?: number } | null;
    if (!saved) return null;
    if (saved.accessToken && (saved.expiresAt ?? 0) > Date.now() + 60_000) return saved.accessToken;
    if (!saved.refreshToken || !spotifyClientId) return null;
    const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: saved.refreshToken, client_id: spotifyClientId });
    const response = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    if (!response.ok) return null;
    const next = await response.json() as { access_token: string; expires_in: number; refresh_token?: string };
    localStorage.setItem(key, JSON.stringify({ accessToken: next.access_token, refreshToken: next.refresh_token ?? saved.refreshToken, expiresAt: Date.now() + next.expires_in * 1000 }));
    return next.access_token;
  } catch { return null; }
}

function MusicPage() {
  const me = useMe();
  const userKey = me.data?.id ?? "guest";
  const canUseStats = Boolean(me.data?.canUseFeature("muzik_istatistik"));
  const storageKey = `saha.music.sessions.v1.${userKey}`;
  const [service, setService] = useState(services[0]!);
  const [url, setUrl] = useState("");
  const [track, setTrack] = useState("");
  const [active, setActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [tab, setTab] = useState<"player" | "stats">("player");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const playerRef = useRef<((action?: "pause" | "toggle") => void) | null>(null);
  const handlePlaying = useCallback((playing: boolean) => { setIsPlaying(playing); setActive(playing); }, []);

  useEffect(() => {
    try { const raw = localStorage.getItem(storageKey); setSessions(raw ? JSON.parse(raw) as Session[] : []); } catch { setSessions([]); }
  }, [storageKey]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") setElapsed((seconds) => seconds + 1); }, 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  const saveSession = () => {
    if (!canUseStats) { setActive(false); setElapsed(0); return; }
    if (!elapsed || !track.trim()) { setActive(false); setElapsed(0); return; }
    const next = [{ title: track.trim(), service: service.name, date: new Date().toLocaleDateString("sv-SE"), seconds: elapsed }, ...sessions].slice(0, 500);
    setSessions(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep current-session stats visible if storage is unavailable. */ }
    setActive(false); setElapsed(0);
  };

  const stats = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today); date.setDate(today.getDate() - (6 - index));
      const key = date.toLocaleDateString("sv-SE");
      const seconds = sessions.filter((row) => row.date === key).reduce((sum, row) => sum + row.seconds, 0);
      return { key, day: date.toLocaleDateString("tr-TR", { weekday: "short" }).replace(".", ""), hours: Math.round(seconds / 36) / 100 };
    });
    const recent = sessions.filter((row) => days.some((day) => day.key === row.date));
    const counts = new Map<string, number>();
    for (const row of recent) counts.set(row.title, (counts.get(row.title) ?? 0) + row.seconds);
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    const total = recent.reduce((sum, row) => sum + row.seconds, 0);
    return { days, total, average: total / 7, top };
  }, [sessions]);

  const player = embedUrl(url, service.name);
  const duration = `${String(Math.floor(elapsed / 3600)).padStart(2, "0")}:${String(Math.floor(elapsed / 60) % 60).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return <div className="mx-auto max-w-5xl space-y-4 pb-6">
    <header className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Music2 className="size-5"/></span><div><h1 className="text-xl font-bold">Müzik alanı</h1><p className="text-xs text-muted-foreground">Müzik bağlantılarını aç ve kişisel dinleme özetini incele.</p></div></header>
    <div role="tablist" aria-label="Müzik bölümleri" className="grid grid-cols-2 rounded-xl border bg-card p-1"><button type="button" role="tab" aria-selected={tab === "player"} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === "player" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} onClick={() => setTab("player")}>Müzik çalar</button><button type="button" role="tab" aria-selected={tab === "stats"} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === "stats" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} onClick={() => setTab("stats")}><BarChart3 className="mr-1 inline size-4"/>Dinleme istatistikleri</button></div>
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,.8fr)]">
      <div hidden={tab !== "player"} className="space-y-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap gap-2">{services.map((item) => <Button key={item.name} variant={service.name === item.name ? "default" : "outline"} size="sm" onClick={() => { setService(item); setUrl(""); }}>{item.name}</Button>)}</div>
        <label className="block text-xs font-medium" htmlFor="music-link">Parça veya liste bağlantısı</label>
        <div className="flex gap-2"><Input id="music-link" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={service.placeholder}/><Button asChild variant="outline" size="icon" aria-label={`${service.name} uygulamasını aç`}><a href={service.url} target="_blank" rel="noreferrer"><ExternalLink className="size-4"/></a></Button></div>
        {player ? <ControlledPlayer service={service.name} url={player} onTrack={setTrack} onPlaying={handlePlaying} onReady={setPlayerReady} playerRef={playerRef}/> : <a href={service.url} target="_blank" rel="noreferrer" className="flex h-36 items-center justify-center rounded-xl border border-dashed bg-muted/30 text-sm text-muted-foreground">Desteklenen bağlantıyı yapıştır veya {service.name}’i aç</a>}
        {player && service.name !== "Apple Music" && <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!playerReady} onClick={() => playerRef.current?.()}>{isPlaying ? <><Pause className="size-4"/>Duraklat</> : <><Play className="size-4"/>Çal</>}</Button><Button variant="outline" disabled={!isPlaying} onClick={() => playerRef.current?.("pause")}><Square className="size-4"/>Durdur</Button></div>}
        {canUseStats ? <div className="flex flex-wrap items-end gap-2"><label className="min-w-48 flex-1 text-xs font-medium">Dinlenen parça<Input className="mt-1" value={track} onChange={(event) => setTrack(event.target.value)} placeholder="Sanatçı — parça adı otomatik görünür"/></label><Button disabled={!active && !elapsed} onClick={() => { playerRef.current?.("pause"); saveSession(); }}><Square className="size-4"/>Dinlemeyi kaydet · {duration}</Button></div> : <p className="text-xs text-muted-foreground">Oynatma kullanılabilir; dinleme istatistiklerini kaydetmek için ilgili plan gerekir.</p>}
        {service.name === "Apple Music" && <p className="text-xs text-muted-foreground">Apple Music oynatma kontrolleri sağlayıcının yerleşik oynatıcısında kullanılır.</p>}
      </div>
      <div hidden={tab !== "stats" || !canUseStats} className="space-y-4 rounded-2xl border bg-card p-4">
        <div><p className="text-xs text-muted-foreground">Son 7 gün · kaydedilen oturumlar</p><p className="num mt-1 text-2xl font-bold">{(stats.total / 3600).toFixed(1)} sa</p><p className="text-xs text-muted-foreground">Günlük ortalama {(stats.average / 60).toFixed(0)} dk</p></div>
        <div className="h-44"><ResponsiveContainer width="100%" height="100%"><BarChart data={stats.days}><XAxis dataKey="day" fontSize={10} tickLine={false} axisLine={false}/><YAxis width={32} fontSize={9} tickLine={false} axisLine={false}/><Tooltip formatter={(value: number) => [`${value} saat`, "Dinleme"]}/><Bar dataKey="hours" name="Saat" fill="var(--primary)" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>
        <div className="rounded-xl border bg-background p-3"><p className="text-xs text-muted-foreground">En çok dinlenen</p><p className="mt-1 truncate text-sm font-semibold">{stats.top?.[0] ?? "Henüz kayıt yok"}</p>{stats.top && <p className="text-xs text-muted-foreground">{(stats.top[1] / 60).toFixed(0)} dk</p>}</div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">Süre, kaydı başlattığın oturumlarda bu cihazda ölçülür. Diğer uygulamaların dinleme geçmişine erişilmez.</p>
      </div>
      {!canUseStats && <div hidden={tab !== "stats"} className="rounded-2xl border bg-card p-5"><h2 className="font-semibold">Dinleme istatistikleri</h2><p className="mt-2 text-sm text-muted-foreground">Bu bölüm planında etkin değil. Plan ve erişim seçeneklerini Ayarlar’dan inceleyebilirsin.</p></div>}
    </section>
  </div>;
}
