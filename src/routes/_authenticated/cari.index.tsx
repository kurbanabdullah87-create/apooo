import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { DebouncedSearchInput } from "@/components/ui/debounced-search-input";
import { ChevronRight, UserPlus, Search, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SwipeRow } from "@/components/app/SwipeRow";
import { useCustomers, useTransactions, useUndoableDelete } from "@/lib/data";
import { customerBalance, formatTL, overdueAmount } from "@/lib/finance";
import { pageHead } from "@/lib/work";
import { useMe } from "@/hooks/use-me";
import type { Tx } from "@/lib/finance";
import { navigateApp } from "@/lib/app-navigation";

export const Route = createFileRoute("/_authenticated/cari/")({
  head: () => pageHead("Cari Hesaplar", "Müşteri bakiyeleri ve hesap hesap dökümlerini."),
  component: CariList,
});

export function CariList() {
  const customers = useCustomers();
  // Cari hareketlerini yalnızca müşteri varsa yükle. Boş müşteri hesabında
  // tüm işlem geçmişini indirmek telefonda gereksiz ağ ve ana iş parçacığı işi yaratır.
  const txs = useTransactions(!customers.isLoading && (customers.data?.length ?? 0) > 0);
  const transactionRows = txs.data;
  const me = useMe();
  const del = useUndoableDelete("customers");
  const [q, setQ] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [balanceFilter, setBalanceFilter] = useState<"all" | "receivable" | "payable" | "clear">("all");
  const [sortBy, setSortBy] = useState<"name" | "largest" | "smallest">("name");
  const [view, setView] = useState<"list" | "grid2" | "grid3" | "compact">(() => {
    try { const saved = localStorage.getItem("saha-customer-view"); return saved === "grid2" || saved === "grid3" || saved === "compact" ? saved : "list"; } catch { return "list"; }
  });

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("action") === "new") {
        navigateApp("/cari/yeni");
        return;
      }
      if (sessionStorage.getItem("saha.openCustomerForm") !== "1") return;
      sessionStorage.removeItem("saha.openCustomerForm");
      navigateApp("/cari/yeni");
    } catch { /* optional cross-route quick action */ }
  }, []);

  useEffect(() => setVisibleLimit(50), [q, view, balanceFilter, sortBy]);

  const rows = useMemo(() => {
      const customerRows = customers.data ?? [];
      if (customerRows.length === 0) return [];
      const transactionsByCustomer = new Map<string, Tx[]>();
      for (const tx of transactionRows ?? []) {
        const bucket = transactionsByCustomer.get(tx.customer_id) ?? [];
        bucket.push(tx);
        transactionsByCustomer.set(tx.customer_id, bucket);
      }
      return customerRows
        .filter(c => !q || c.name.toLocaleLowerCase("tr-TR").includes(q.toLocaleLowerCase("tr-TR")))
        .map((c) => {
        const ct = transactionsByCustomer.get(c.id) ?? [];
        const lastActivity = ct.reduce((latest, tx) => tx.occurred_on > latest ? tx.occurred_on : latest, c.created_at.slice(0, 10));
        const silentDays = Math.max(0, Math.floor((Date.now() - new Date(`${lastActivity}T12:00:00`).getTime()) / 86_400_000));
        const lifetimeCollected = ct.filter((tx) => tx.kind === "payment").reduce((sum, tx) => sum + Number(tx.amount), 0);
        const segment = silentDays >= 90 ? "Kayıp riski" : silentDays >= 60 ? "Geri kazanım" : ct.length >= 3 && lifetimeCollected > 0 ? "Sadık" : "Yeni / gelişen";
        return { c, balance: customerBalance(ct), overdue: me.data?.canUseFeature("cari_kredi_kontrolu") ? overdueAmount(ct, new Date(), c.payment_due_days ?? 15) : 0, silentDays, segment };
      });
    }, [customers.data, transactionRows, me.data, q]);
  const filteredRows = useMemo(() => rows
    .filter(({ balance }) => balanceFilter === "all" || (balanceFilter === "receivable" && balance > 0) || (balanceFilter === "payable" && balance < 0) || (balanceFilter === "clear" && balance === 0))
    .sort((a, b) => sortBy === "name" ? a.c.name.localeCompare(b.c.name, "tr") : sortBy === "largest" ? Math.abs(b.balance) - Math.abs(a.balance) : Math.abs(a.balance) - Math.abs(b.balance)), [rows, balanceFilter, sortBy]);
  const total = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);
  const changeView = (next: typeof view) => { setView(next); try { localStorage.setItem("saha-customer-view", next); } catch { /* preference is optional */ } };

  return (
    <div className="space-y-4">
      {/* Özet kartlar */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card/90 to-card p-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1"><TrendingUp className="size-3 text-warning" />Toplam Alacak</div>
          <div className="num font-bold text-warning">{formatTL(total)}</div>
          <div className="text-[10px] text-muted-foreground">{rows.filter(r => r.balance > 0).length} müşteri</div>
        </div>
        <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-card/90 to-card p-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1"><TrendingDown className="size-3 text-green-600" />Toplam Ödenmiş</div>
          <div className="num font-bold text-green-600">{formatTL(rows.reduce((s,r) => s + Math.max(0, -r.balance), 0))}</div>
          <div className="text-[10px] text-muted-foreground">{rows.filter(r => r.balance <= 0).length} müşteri</div>
        </div>
      </div>
      {rows.length > 0 && <section className="rounded-2xl border bg-card p-3"><h2 className="text-sm font-semibold">Müşteri geri kazanım görünümü</h2><p className="mt-1 text-xs text-muted-foreground">İş kayıtlarının son tarihine göre; otomatik mesaj gönderilmez.</p><div className="mt-2 flex flex-wrap gap-2">{(["Sadık", "Yeni / gelişen", "Geri kazanım", "Kayıp riski"] as const).map((segment) => <span key={segment} className="rounded-full bg-secondary px-2.5 py-1 text-xs">{segment} · {rows.filter((row) => row.segment === segment).length}</span>)}</div></section>}

      {/* Arama */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <DebouncedSearchInput
          value={q}
          onValueChange={setQ}
          placeholder="Müşteri ara..."
          className="w-full h-10 pl-9 pr-3 rounded-xl border bg-secondary text-sm outline-none"
        />
      </div>

      <div className="flex items-end justify-between">
        <div>
          <div className="web-section-heading"><h1 className="text-2xl font-bold">Cari hesaplar</h1><span data-web-section-art="cari" style={{ display: "none" }} aria-hidden="true" className="web-section-art"/></div>
          <p className="text-sm text-muted-foreground">
            Toplam alacak <span className="num text-warning">{formatTL(total)}</span>
          </p>
        </div>
        <Link to="/cari/yeni" preload={false} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-secondary px-3 text-xs font-semibold text-secondary-foreground shadow-sm transition-colors hover:bg-secondary/80" aria-label="Yeni müşteri ekle"><UserPlus className="size-4"/>Yeni müşteri</Link>
      </div>
      <div className="flex flex-wrap gap-1 rounded-xl border bg-card p-1" role="group" aria-label="Müşteri görünümü">{([ ["list", "Liste"], ["grid2", "2 sütun"], ["grid3", "3 sütun"], ["compact", "Kompakt"] ] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => changeView(key)} className={`min-h-9 flex-1 rounded-lg px-3 text-xs font-semibold transition ${view === key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary"}`}>{label}</button>)}</div>
      <div className="flex flex-wrap items-center gap-2" aria-label="Cari hesap filtreleri">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bakiyeye göre filtrele">{([ ["all", "Tümü"], ["receivable", "Alacaklı"], ["payable", "Borçlu"], ["clear", "Bakiyesiz"] ] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={balanceFilter === key} onClick={() => setBalanceFilter(key)} className={`min-h-9 rounded-full border px-3 text-xs font-medium transition duration-150 motion-safe:active:scale-[.97] ${balanceFilter === key ? "scale-[1.03] border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary"}`}>{label}</button>)}</div>
        <label className="ml-auto flex min-h-9 items-center gap-2 rounded-lg border bg-card px-2 text-xs text-muted-foreground">Sırala<select aria-label="Cari hesapları sırala" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="min-h-8 bg-transparent font-medium text-foreground"><option value="name">Ada göre</option><option value="largest">Bakiye: yüksekten</option><option value="smallest">Bakiye: düşükten</option></select></label>
      </div>
      {customers.isLoading ? null : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Henüz müşteri yok. Sağ alttaki + ile ekleyin.</div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Bu filtrede müşteri yok.</div>
      ) : (
        <div className={view === "grid2" ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : view === "grid3" ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2"}>
          {filteredRows.slice(0, visibleLimit).map(({ c, balance, overdue, silentDays, segment }, index) => (
            <SwipeRow key={`${sortBy}:${c.id}`} onDelete={() => del(c.id, `${c.name} silindi`)}>
              <Link to="/cari/$id" params={{ id: c.id }} style={{ animationDelay: `${Math.min(index * 18, 180)}ms` }} className={`customer-sort-enter group flex h-full transition hover:border-primary/35 hover:bg-primary/[0.025] ${view === "grid2" || view === "grid3" ? "min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border bg-card p-4 text-center hover:-translate-y-0.5 hover:shadow-md" : view === "compact" ? "min-h-10 items-center gap-2 px-3 py-1.5" : `items-center gap-3 rounded-2xl border-l-4 p-4 ${balance > 0 ? "border-l-amber-500" : balance < 0 ? "border-l-emerald-500" : "border-l-muted"}`} `}>
                <CustomerAvatar name={c.name} className={view === "grid2" || view === "grid3" ? "size-14 text-lg" : view === "compact" ? "size-7 text-[10px]" : "size-10"}/>
                <div className={`min-w-0 ${view === "grid2" || view === "grid3" ? "w-full" : "flex-1"}`}>
                  <div className="truncate font-medium">{c.name}</div>
                  {view !== "compact" && <div className={`truncate text-xs text-muted-foreground ${view === "grid2" || view === "grid3" ? "mt-0.5" : ""}`}>{c.phone || c.address || "—"}{view !== "grid2" && view !== "grid3" ? ` · ${segment} · ${silentDays} gün` : ""}</div>}
                  {(view === "grid2" || view === "grid3") && <div className="mt-1 truncate text-[10px] text-muted-foreground">{segment} · {silentDays} gündür hareket yok</div>}
                </div>
                <div className={view === "grid2" || view === "grid3" ? "text-center" : "text-right"}>
                  <div className={`num font-semibold ${balance > 0 ? "text-warning" : balance < 0 ? "text-success" : "text-muted-foreground"}`}>{formatTL(balance)}</div>
                  {overdue > 0 && <span className="rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">30+ gün</span>}
                </div>
                {view !== "grid2" && view !== "grid3" && <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
              </Link>
            </SwipeRow>
          ))}
          <p className="pt-1 text-center text-xs text-muted-foreground">Silmek için sola kaydırın</p>
        </div>
      )}
      {visibleLimit < filteredRows.length && <Button type="button" variant="outline" className="w-full" onClick={() => setVisibleLimit((current) => current + 50)}>Daha fazla müşteri yükle ({filteredRows.length - visibleLimit} kaldı)</Button>}
    </div>
  );
}

function CustomerAvatar({ name, className }: { name: string; className: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("tr-TR")).join("") || "?";
  const hue = [...name].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7) % 360;
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-sm ring-2 ring-background ${className}`} style={{ backgroundColor: `hsl(${hue} 62% 36%)` }}>{initials}</span>;
}
