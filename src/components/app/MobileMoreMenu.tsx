import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search, Star, type LucideIcon } from "lucide-react";

type Item = { to: string; label: string; icon: LucideIcon; category?: string; locked?: boolean };
const groups = ["Para", "Planlama", "Malzeme", "Raporlar", "Araçlar", "Ayarlar"];
function read(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
  } catch { return []; }
}
function save(key: string, value: string[]) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Optional device preference. */ }
}
export function MobileMoreMenu({ items, onVisit }: { items: Item[]; onVisit: (event: React.MouseEvent<HTMLAnchorElement>) => void }) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(() => read("saha.more.favorites"));
  const [recent, setRecent] = useState(() => read("saha.more.recent"));
  const filtered = items.filter(item => item.label.toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR")));
  function toggle(path: string) {
    const next = favorites.includes(path) ? favorites.filter(x => x !== path) : [path, ...favorites].slice(0, 8);
    setFavorites(next); save("saha.more.favorites", next);
  }
  function row(item: Item) {
    const starred = favorites.includes(item.to);
    return <div key={item.to} className="flex items-center gap-1">
      <Link to={item.to} preload="intent" resetScroll role="menuitem" className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-sm hover:bg-accent"
        onClick={event => { const next = [item.to, ...recent.filter(x => x !== item.to)].slice(0, 8); setRecent(next); save("saha.more.recent", next); onVisit(event); }}>
        <item.icon className="size-4 shrink-0 text-primary"/><span className="break-words">{item.label}</span>
      </Link>
      <button type="button" aria-label={item.label + (starred ? " favoriden çıkar" : " favoriye ekle")} aria-pressed={starred}
        className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent" onClick={() => toggle(item.to)}>
        <Star className={starred ? "size-4 fill-primary text-primary" : "size-4"}/>
      </button>
    </div>;
  }
  return <div className="space-y-2 p-2">
    <label className="flex items-center gap-2 rounded-xl border px-3"><Search className="size-4"/><input aria-label="Bölümlerde ara" placeholder="Bölümlerde ara" value={query} onChange={e => setQuery(e.target.value)} className="min-h-12 min-w-0 flex-1 bg-transparent text-sm outline-none"/></label>
    {!query && favorites.some(path => items.some(item => item.to === path)) && <section><h3 className="px-2 pt-2 text-xs font-semibold text-muted-foreground">Favoriler</h3>{favorites.flatMap(path => items.filter(item => item.to === path)).map(row)}</section>}
    {!query && recent.some(path => items.some(item => item.to === path)) && <section><h3 className="px-2 pt-2 text-xs font-semibold text-muted-foreground">Son kullanılanlar</h3>{recent.flatMap(path => items.filter(item => item.to === path)).map(row)}</section>}
    {groups.filter(group => filtered.some(item => (item.category ?? "Araçlar") === group)).map(group =>
      <section key={group} className="border-t"><h3 className="px-2 pt-3 text-xs font-semibold text-muted-foreground">{group}</h3>
        {filtered.filter(item => (item.category ?? "Araçlar") === group).map(row)}</section>)}
    {!filtered.length && <p className="p-3 text-sm text-muted-foreground">Bölüm bulunamadı. Başka bir ad arayın.</p>}
  </div>;
}
