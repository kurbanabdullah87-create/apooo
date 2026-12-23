import { useState } from "react";
import { Input } from "@/components/ui/input";

const normalize = (text: string) => text.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i");
export function SettingsFinder() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<HTMLElement[]>([]);
  function search(value: string) {
    setQuery(value);
    const root = document.getElementById("settings-content");
    const term = normalize(value.trim());
    setResults(term && root ? Array.from(root.querySelectorAll<HTMLElement>("h2, h3")).filter((el) => normalize(el.textContent ?? "").includes(term)).slice(0, 10) : []);
  }
  function jump(el: HTMLElement) {
    let parent = el.parentElement;
    while (parent) { if (parent instanceof HTMLDetailsElement) parent.open = true; parent = parent.parentElement; }
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); setQuery(""); setResults([]);
  }
  return <div className="space-y-2">
    <Input type="search" aria-label="Ayarlarda ara" placeholder="Ayarlarda ara" value={query} onChange={(e) => search(e.target.value)} />
    {query && <div className="rounded-xl border bg-card p-2">
      {results.length ? results.map((el, i) => <button key={i} type="button" onClick={() => jump(el)} className="block min-h-11 w-full rounded-lg px-3 text-left text-sm hover:bg-muted">{el.textContent}</button>)
        : <p className="px-2 py-1 text-xs text-muted-foreground">Eşleşme bulunamadı.</p>}
    </div>}
  </div>;
}
