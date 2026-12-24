import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { navigateApp } from "@/lib/app-navigation";

const tabs: Record<string, string> = {
  "/panel": "Panel", "/isler": "İşler", "/cari": "Cari", "/yevmiye": "Yevmiye",
  "/randevu": "Randevu", "/teklif": "Teklif", "/banka": "Kasa", "/rapor": "Rapor",
  "/giderler": "Gider", "/stok": "Stok",
};
function read(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item in tabs).slice(0, 8) : [];
  } catch { return []; }
}
function write(key: string, value: string[]) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Device preference is optional. */ }
}
export function FavoriteTabs() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const current = "/" + path.split("/").filter(Boolean)[0];
  useEffect(() => {
    setFavorites(read("saha.favorite-tabs"));
    if (!(current in tabs)) return;
    const next = [current, ...read("saha.recent-tabs").filter((item) => item !== current)].slice(0, 5);
    setRecent(next); write("saha.recent-tabs", next);
  }, [current]);
  function toggle() {
    const next = favorites.includes(current) ? favorites.filter((item) => item !== current) : [current, ...favorites].slice(0, 8);
    setFavorites(next); write("saha.favorite-tabs", next);
  }
  return <details className="relative">
    <summary aria-label="Favori ve son sekmeler" className="grid size-10 cursor-pointer list-none place-items-center rounded-xl text-muted-foreground hover:bg-accent"><Star className="size-4"/></summary>
    <div className="absolute right-0 top-full z-[80] mt-2 w-52 space-y-2 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg">
      {current in tabs && <button type="button" className="min-h-10 w-full text-left text-sm font-medium text-primary" onClick={toggle}>{favorites.includes(current) ? "Favoriden çıkar" : "Bu sekmeyi favorile"}</button>}
      {([["Favoriler", favorites], ["Son kullanılanlar", recent]] as const).map(([label, items]) => <div key={label}>
        <p className="text-xs text-muted-foreground">{label}</p>
        {items.map((item) => <button type="button" key={item} className="min-h-10 w-full text-left text-sm" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); navigateApp(item); }}>{tabs[item]}</button>)}
      </div>)}
    </div>
  </details>;
}
