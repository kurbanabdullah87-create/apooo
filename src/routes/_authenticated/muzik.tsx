import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, AudioLines, Heart, ListMusic, Music2, Pause, Play, Plus, SkipBack, SkipForward, Upload, Search, PanelLeftClose, PanelLeftOpen, Shuffle, Repeat, Volume2, Sun, Moon, LayoutGrid, Rows3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/work";
import { toast } from "sonner";
import { feedback } from "@/utils/feedback";
import { ExternalMusicEmbed } from "@/components/app/ExternalMusicEmbed";

export const Route = createFileRoute("/_authenticated/muzik")({
  head: () => pageHead("Müzik", "Cihazındaki parçalar için özel çalma listesi."),
  component: MusicPage,
});

type LocalTrack = { id: string; name: string; url: string; fileSize: number };
type MusicStat = { id: string; name: string; seconds: number; starts: number; days: Record<string, number> };
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
function dayKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function durationLabel(seconds: number) { const minutes = Math.floor(seconds / 60); return minutes >= 60 ? `${Math.floor(minutes / 60)} sa ${minutes % 60} dk` : `${minutes} dk`; }
function readMusicStats(): Record<string, MusicStat> {
  try {
    const raw = JSON.parse(localStorage.getItem("saha.music.listenStats.v1") || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).flatMap(([id, value]) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return [];
      const stat = value as Partial<MusicStat>;
      const days = stat.days && typeof stat.days === "object" && !Array.isArray(stat.days) ? Object.fromEntries(Object.entries(stat.days).filter(([key, seconds]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0)) : {};
      return [[id, { id, name: typeof stat.name === "string" ? stat.name.slice(0, 180) : "Ses dosyası", seconds: Number.isFinite(stat.seconds) ? Math.max(0, Number(stat.seconds)) : 0, starts: Number.isFinite(stat.starts) ? Math.max(0, Number(stat.starts)) : 0, days } satisfies MusicStat]];
    }));
  } catch { return {}; }
}

function MusicPage() {
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [currentId, setCurrentId] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [filter, setFilter] = useState<"all" | "favorites">("all");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [nightMode, setNightMode] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [musicTab, setMusicTab] = useState<"library" | "insights">("library");
  const [musicStats, setMusicStats] = useState<Record<string, MusicStat>>(readMusicStats);
  const audio = useRef<HTMLAudioElement>(null);
  const lastTick = useRef<{ id: string; position: number } | null>(null);
  const objectUrls = useRef<string[]>([]);
  const current = tracks.find((track) => track.id === currentId) ?? tracks[0];
  const visibleTracks = useMemo(() => {
    const source = filter === "favorites" ? tracks.filter((track) => favorites.includes(track.id)) : tracks;
    return source.filter((track) => track.name.toLocaleLowerCase("tr-TR").includes(search.trim().toLocaleLowerCase("tr-TR")));
  }, [tracks, favorites, filter, search]);

  useEffect(() => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  useEffect(() => { try { localStorage.setItem("saha.music.listenStats.v1", JSON.stringify(musicStats)); } catch { /* Listening stats stay available for this session if storage is full. */ } }, [musicStats]);
  useEffect(() => {
    const player = audio.current;
    if (!player || !current) return;
    player.volume = volume;
    if (playing) void player.play().catch(() => { setPlaying(false); toast.error("Bu ses dosyası oynatılamadı."); });
    else player.pause();
  }, [current?.url, playing, volume]);

  function addFiles(files: FileList | null) {
    const accepted = Array.from(files ?? []).filter((file) => file.type.startsWith("audio/")).slice(0, 40);
    if (!accepted.length) { toast.error("Cihazından ses dosyası seç."); return; }
    const added = accepted.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.push(url);
      return { id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, ""), url, fileSize: file.size };
    });
    setTracks((existing) => [...existing, ...added]);
    if (!currentId) setCurrentId(added[0]!.id);
    setPlaying(false);
    feedback.tap();
  }

  function selectTrack(track: LocalTrack) {
    setCurrentId(track.id);
    setPosition(0);
    lastTick.current = null;
    setMusicStats((previous) => {
      const currentStat = previous[track.id] ?? { id: track.id, name: track.name.slice(0, 180), seconds: 0, starts: 0, days: {} };
      return { ...previous, [track.id]: { ...currentStat, name: track.name.slice(0, 180), starts: currentStat.starts + 1 } };
    });
    setPlaying(true);
    feedback.tap();
  }

  function recordListenTime(player: HTMLAudioElement, track: LocalTrack | undefined) {
    setPosition(player.currentTime);
    if (!track || player.paused || document.visibilityState === "hidden") { lastTick.current = null; return; }
    const previous = lastTick.current;
    lastTick.current = { id: track.id, position: player.currentTime };
    if (!previous || previous.id !== track.id) return;
    const elapsed = player.currentTime - previous.position;
    if (elapsed <= 0 || elapsed > 4) return; // Ignore seeking, stalled playback, and background-tab jumps.
    const key = dayKey();
    setMusicStats((stats) => {
      const currentStat = stats[track.id] ?? { id: track.id, name: track.name.slice(0, 180), seconds: 0, starts: 0, days: {} };
      return { ...stats, [track.id]: { ...currentStat, name: track.name.slice(0, 180), seconds: currentStat.seconds + elapsed, days: { ...currentStat.days, [key]: (currentStat.days[key] ?? 0) + elapsed } } };
    });
  }

  const recentDays = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - (6 - index));
    const key = dayKey(date);
    return { key, label: new Intl.DateTimeFormat("tr-TR", { weekday: "short" }).format(date), seconds: Object.values(musicStats).reduce((total, stat) => total + (stat.days[key] ?? 0), 0) };
  }), [musicStats]);
  const topTracks = useMemo(() => Object.values(musicStats).filter((stat) => stat.seconds > 0).sort((a, b) => b.seconds - a.seconds).slice(0, 5), [musicStats]);
  const listenedSeconds = Object.values(musicStats).reduce((total, stat) => total + stat.seconds, 0);
  const recentTotal = recentDays.reduce((total, day) => total + day.seconds, 0);
  const dayAverage = recentTotal / 7;
  const chartMax = Math.max(60, ...recentDays.map((day) => day.seconds));

  function stepTrack(direction: -1 | 1) {
    const index = tracks.findIndex((track) => track.id === (current?.id ?? currentId));
    const next = tracks[index + direction];
    if (next) selectTrack(next);
  }

  return <main data-music-night={nightMode} className={`music-studio mx-auto grid w-full max-w-6xl gap-3 pb-6 transition-[grid-template-columns] duration-300 ${sidebarOpen ? "lg:grid-cols-[248px_minmax(0,1fr)]" : "lg:grid-cols-[76px_minmax(0,1fr)]"}`}>
    <aside className={`music-glass-sidebar relative overflow-hidden rounded-3xl border border-white/10 p-3 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-4 ${sidebarOpen ? "" : "lg:px-2"}`}>
      <div className="flex items-center gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400/35 via-primary/15 to-cyan-400/20 text-primary shadow-[0_8px_28px_-12px_var(--primary)]"><AudioLines className="size-5"/></div>{sidebarOpen && <div className="min-w-0 flex-1"><h1 className="truncate font-bold">Müzik alanım</h1><p className="text-xs text-muted-foreground">Kişisel kütüphane</p></div>}<button type="button" aria-label={sidebarOpen ? "Müzik kenar çubuğunu daralt" : "Müzik kenar çubuğunu genişlet"} onClick={() => setSidebarOpen((open) => !open)} className="hidden size-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition hover:bg-white/10 hover:text-foreground lg:grid">{sidebarOpen ? <PanelLeftClose className="size-4"/> : <PanelLeftOpen className="size-4"/>}</button></div>
      {sidebarOpen && <>
        <div className="mt-5 space-y-1.5"><button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")} className={`music-nav-item flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition active:scale-[.98] ${filter === "all" ? "is-active" : "text-muted-foreground hover:bg-white/5"}`}><ListMusic className="size-4"/>Tüm parçalar <span className="ml-auto text-xs">{tracks.length}</span></button><button type="button" aria-pressed={filter === "favorites"} onClick={() => setFilter("favorites")} className={`music-nav-item flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition active:scale-[.98] ${filter === "favorites" ? "is-active" : "text-muted-foreground hover:bg-white/5"}`}><Heart className="size-4"/>Favoriler <span className="ml-auto text-xs">{favorites.length}</span></button></div>
        <div className="my-4 border-t border-white/10"/><p className="px-3 text-[10px] font-bold uppercase tracking-[.18em] text-muted-foreground">Kütüphanem</p><div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-xl border border-white/5 bg-black/10 p-2.5"><p className="text-[10px] text-muted-foreground">Parçalar</p><p className="mt-1 text-lg font-bold">{tracks.length}</p></div><div className="rounded-xl border border-white/5 bg-black/10 p-2.5"><p className="text-[10px] text-muted-foreground">Favoriler</p><p className="mt-1 text-lg font-bold">{favorites.length}</p></div></div>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[.025] px-3 text-sm font-semibold transition hover:border-primary/50 hover:bg-primary/10"><Upload className="size-4 text-primary"/>Cihazdan parça ekle<input className="sr-only" type="file" accept="audio/*" multiple onChange={(event) => { addFiles(event.currentTarget.files); event.currentTarget.value = ""; }}/></label><p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">Dosyalar yalnızca cihazında çalınır; hesabına yüklenmez.</p>
        {current && <div className="music-sidebar-now mt-5 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[.06] p-2"><div className={`grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/30 to-cyan-400/10 text-primary ${playing ? "music-cover-spin" : ""}`}><Music2 className="size-4"/></div><div className="min-w-0 flex-1"><p className="text-[9px] uppercase tracking-widest text-primary">Şimdi çalıyor</p><p className="truncate text-xs font-semibold">{current.name}</p></div><span className="music-equalizer" aria-label={playing ? "Çalıyor" : "Duraklatıldı"}>{[0,1,2,3].map((bar) => <i key={bar} style={{animationDelay:`${bar * 90}ms`}}/>)}</span></div>}
      </>}
    </aside>

    <section className="music-glass-main relative min-w-0 space-y-4 overflow-hidden rounded-3xl border border-white/10 p-3 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-5 lg:p-6">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><button type="button" aria-label={sidebarOpen ? "Kenar çubuğunu daralt" : "Kenar çubuğunu genişlet"} onClick={() => setSidebarOpen((open) => !open)} className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-muted-foreground transition hover:bg-white/10 lg:hidden">{sidebarOpen ? <PanelLeftClose className="size-4"/> : <PanelLeftOpen className="size-4"/>}</button><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">CİHAZ KÜTÜPHANESİ</p><h2 className="mt-1 text-xl font-bold sm:text-2xl">{filter === "favorites" ? "Favori parçalar" : "Müziğin"}</h2></div></div><div className="flex min-w-0 flex-1 justify-end gap-2"><label className="flex h-10 max-w-64 min-w-36 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/10 px-3 text-muted-foreground focus-within:border-primary/50"><Search className="size-4 shrink-0"/><input aria-label="Parçalarda ara" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kütüphanede ara" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"/></label><div className="flex h-10 items-center rounded-xl border border-white/10 bg-white/[.04] p-1"><button type="button" aria-label="Liste görünümü" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")} className={`grid size-8 place-items-center rounded-lg transition ${viewMode === "list" ? "bg-primary/20 text-primary" : "text-muted-foreground"}`}><Rows3 className="size-4"/></button><button type="button" aria-label="Kart görünümü" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")} className={`grid size-8 place-items-center rounded-lg transition ${viewMode === "grid" ? "bg-primary/20 text-primary" : "text-muted-foreground"}`}><LayoutGrid className="size-4"/></button></div><button type="button" aria-label={nightMode ? "Aydınlık görünüm" : "Karanlık görünüm"} aria-pressed={nightMode} onClick={() => setNightMode((value) => !value)} className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[.04] text-muted-foreground transition hover:rotate-12 hover:text-primary">{nightMode ? <Sun className="size-4"/> : <Moon className="size-4"/>}</button></div></div>
      <div role="tablist" aria-label="Müzik görünümü" className="flex gap-2 border-b border-white/10 pb-2">
        <button type="button" role="tab" aria-selected={musicTab === "library"} onClick={() => setMusicTab("library")} className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${musicTab === "library" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/5"}`}><ListMusic className="size-4"/>Kütüphane</button>
        <button type="button" role="tab" aria-selected={musicTab === "insights"} onClick={() => setMusicTab("insights")} className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${musicTab === "insights" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/5"}`}><Activity className="size-4"/>Dinleme özeti</button>
      </div>
      {musicTab === "insights" ? <section role="tabpanel" aria-label="Dinleme özeti" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-xs text-muted-foreground">Toplam dinleme</p><p className="mt-2 text-2xl font-bold tabular-nums">{durationLabel(listenedSeconds)}</p><p className="mt-1 text-[11px] text-muted-foreground">Bu cihazda ölçülen süre</p></article>
          <article className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-xs text-muted-foreground">7 günlük günlük ortalama</p><p className="mt-2 text-2xl font-bold tabular-nums">{durationLabel(dayAverage)}</p><p className="mt-1 text-[11px] text-muted-foreground">Dinlenmeyen günler de ortalamaya dahildir</p></article>
          <article className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><p className="text-xs text-muted-foreground">En çok dinlenen</p><p className="mt-2 truncate text-lg font-bold">{topTracks[0]?.name ?? "Henüz veri yok"}</p><p className="mt-1 text-[11px] text-muted-foreground">{topTracks[0] ? durationLabel(topTracks[0].seconds) : "Çalma süresi ölçüldükçe görünür"}</p></article>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">Son 7 gün</h3><p className="mt-1 text-xs text-muted-foreground">Gerçek oynatma süresinden hesaplanır; parça atlama dinleme sayılmaz.</p></div><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Ort. {durationLabel(dayAverage)} / gün</span></div>
          <div role="img" aria-label={`Son 7 gün dinleme grafiği. Günlük ortalama ${durationLabel(dayAverage)}.`} className="relative mt-5 grid h-40 grid-cols-7 items-end gap-2 border-b border-white/10 px-1">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary/60" style={{ bottom: `${Math.min(94, Math.max(6, (dayAverage / chartMax) * 100))}%` }}/>
            {recentDays.map((day) => <div key={day.key} className="relative flex h-full min-w-0 flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end"><div title={`${day.label}: ${durationLabel(day.seconds)}`} className="music-stat-bar mx-auto w-full max-w-10 rounded-t-lg bg-gradient-to-t from-primary/40 to-primary" style={{ height: `${day.seconds ? Math.max(4, (day.seconds / chartMax) * 100) : 1}%` }}/></div><span className="pb-1 text-[10px] capitalize text-muted-foreground">{day.label}</span></div>)}
          </div>
          <p className="mt-2 text-right text-[10px] text-muted-foreground">Kesikli çizgi: 7 günlük ortalama</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">En çok dinlenen parçalar</h3><button type="button" disabled={!listenedSeconds} onClick={() => { setMusicStats({}); toast.success("Dinleme özeti temizlendi."); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground transition hover:bg-white/5 hover:text-foreground disabled:opacity-40"><RotateCcw className="size-3.5"/>Sıfırla</button></div>{topTracks.length ? <ol className="mt-3 space-y-2">{topTracks.map((stat, index) => <li key={stat.id} className="flex min-h-11 items-center gap-3 rounded-xl bg-black/10 px-3"><span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-medium">{stat.name}</span><span className="text-right text-xs tabular-nums text-muted-foreground">{durationLabel(stat.seconds)}</span></li>)}</ol> : <p className="mt-3 rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-muted-foreground">Dinleme süresi oluştukça sıralama burada görünür.</p>}</div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">Gizlilik: Özet yalnızca bu tarayıcıda saklanır; Spotify, YouTube Music veya başka servislerin dinleme geçmişini içermez. Tarayıcı verisini silmek bu özeti de siler.</p>
      </section> : visibleTracks.length ? <ul className={`music-track-list max-h-[45dvh] overflow-y-auto ${viewMode === "grid" ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "space-y-1"}`}>{visibleTracks.map((track, index) => <li key={track.id} className={viewMode === "grid" ? "rounded-2xl border border-white/10 bg-white/[.035] p-1" : ""}><div className={`flex min-h-14 items-center gap-3 rounded-xl px-2 transition ${current?.id === track.id ? "bg-primary/10" : "hover:bg-accent/60"}`}><button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => selectTrack(track)}><span className="music-track-art flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">{current?.id === track.id && playing ? <AudioLines className="size-4 animate-pulse"/> : <Music2 className="size-4"/>}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{track.name}</span><span className="text-[11px] text-muted-foreground">Yerel dosya · {(track.fileSize / 1_048_576).toFixed(1)} MB</span></span></button><span className="text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span><button type="button" className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition hover:scale-110 hover:text-rose-500" aria-label={favorites.includes(track.id) ? "Favorilerden çıkar" : "Favoriye ekle"} aria-pressed={favorites.includes(track.id)} onClick={() => { setFavorites((items) => items.includes(track.id) ? items.filter((id) => id !== track.id) : [...items, track.id]); feedback.toggle(); }}><Heart className={`size-4 ${favorites.includes(track.id) ? "fill-current text-rose-500" : ""}`}/></button></div></li>)}</ul> : <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed p-6 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Music2 className="size-6"/></span><p className="mt-3 font-semibold">{filter === "favorites" ? "Henüz favorin yok" : "Çalma listen boş"}</p><p className="mt-1 text-sm text-muted-foreground">Cihazındaki MP3 veya diğer ses dosyalarını ekleyerek başla.</p><label className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"><Plus className="size-4"/>Ses dosyası seç<input className="sr-only" type="file" accept="audio/*" multiple onChange={(event) => { addFiles(event.currentTarget.files); event.currentTarget.value = ""; }}/></label></div></div>}

      <div className="music-now-playing relative grid gap-5 overflow-hidden rounded-3xl border border-white/10 bg-black/15 p-4 sm:p-6 md:grid-cols-[minmax(150px,220px)_1fr] md:items-center">
        <div className={`music-album-art relative mx-auto grid aspect-square w-full max-w-52 place-items-center overflow-hidden rounded-[1.6rem] border border-white/15 bg-gradient-to-br from-emerald-400/20 via-primary/15 to-cyan-400/10 shadow-2xl shadow-black/25 ${playing ? "music-cover-spin" : ""}`}><span className="music-album-orbit"/><span className="relative grid size-20 place-items-center rounded-full border border-white/20 bg-black/25 text-primary shadow-inner backdrop-blur-md"><AudioLines className="size-9"/></span><span className="absolute bottom-4 left-4 right-4 flex h-8 items-end justify-center gap-1">{Array.from({length:18},(_,i)=><i key={i} className="music-wave-bar" style={{height:`${10 + (i*13)%20}px`,animationDelay:`${i*35}ms`}}/>)}</span></div>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-primary">ŞU AN ÇALIYOR</p><h3 className="mt-2 truncate text-xl font-bold sm:text-2xl">{current?.name ?? "Bir parça seç"}</h3><p className="mt-1 text-xs text-muted-foreground">{current ? "Cihazındaki yerel dosya" : "Kütüphanenden müzik seçerek başla"}</p></div><button type="button" disabled={!current} className="grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-muted-foreground transition hover:scale-110 hover:text-rose-400 disabled:opacity-40" aria-label={favorites.includes(current?.id ?? "") ? "Favorilerden çıkar" : "Favoriye ekle"} onClick={() => { if (!current) return; setFavorites((items) => items.includes(current.id) ? items.filter((id) => id !== current.id) : [...items, current.id]); feedback.toggle(); }}><Heart className={`size-4 ${current && favorites.includes(current.id) ? "fill-current text-rose-500" : ""}`}/></button></div>
          <audio ref={audio} src={current?.url} preload="metadata" onTimeUpdate={(event) => recordListenTime(event.currentTarget, current)} onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); setPosition(0); }} onEnded={() => { if (repeat && audio.current) { audio.current.currentTime = 0; void audio.current.play(); return; } if (shuffle && tracks.length > 1) { const next = tracks.filter((track) => track.id !== current?.id)[Math.floor(Math.random() * (tracks.length - 1))]; if (next) selectTrack(next); return; } if (tracks.findIndex((track) => track.id === current?.id) >= tracks.length - 1) setPlaying(false); else stepTrack(1); }}/>
          <div className="mt-5"><input aria-label="Parça konumu" className="music-progress h-1.5 w-full cursor-pointer" type="range" min={0} max={Math.max(1, duration)} step={1} value={Math.min(position, duration || 0)} onChange={(event) => { if (audio.current) audio.current.currentTime = Number(event.target.value); }}/><div className="mt-2 flex justify-between text-[10px] font-medium tabular-nums text-muted-foreground"><span>{formatTime(Math.floor(position))}</span><span>{duration ? formatTime(Math.floor(duration)) : "--:--"}</span></div></div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-1"><button type="button" aria-label="Karışık çalma" aria-pressed={shuffle} onClick={() => setShuffle((value) => !value)} className={`grid size-9 place-items-center rounded-xl transition ${shuffle ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/10"}`}><Shuffle className="size-4"/></button><Button type="button" variant="ghost" size="icon" aria-label="Önceki parça" disabled={tracks.findIndex((track) => track.id === current?.id) <= 0} onClick={() => stepTrack(-1)}><SkipBack className="size-4"/></Button><Button type="button" size="icon" className="music-play-button size-12 rounded-full shadow-lg shadow-primary/20" aria-label={playing ? "Duraklat" : "Oynat"} disabled={!current} onClick={() => { setPlaying((value) => !value); feedback.toggle(); }}>{playing ? <Pause className="size-5"/> : <Play className="ml-0.5 size-5"/>}</Button><Button type="button" variant="ghost" size="icon" aria-label="Sonraki parça" disabled={tracks.findIndex((track) => track.id === current?.id) < 0 || tracks.findIndex((track) => track.id === current?.id) >= tracks.length - 1} onClick={() => stepTrack(1)}><SkipForward className="size-4"/></Button><button type="button" aria-label="Tekrarla" aria-pressed={repeat} onClick={() => setRepeat((value) => !value)} className={`grid size-9 place-items-center rounded-xl transition ${repeat ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/10"}`}><Repeat className="size-4"/></button></div><label className="flex min-w-28 flex-1 items-center gap-2 sm:max-w-36"><Volume2 className="size-4 text-muted-foreground"/><input aria-label="Ses seviyesi" className="music-progress h-1 w-full cursor-pointer" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))}/></label></div>
        </div>
      </div>
      <ExternalMusicEmbed />
      <p className="text-[11px] text-muted-foreground">Yerel dosyalarla servis oynatıcıları ayrıdır; dinleme özeti yalnızca yerel dosyalara dayanır.</p>
    </section>
  </main>;
}
