import { createFileRoute, Link } from "@tanstack/react-router";
import { StockExcelTools } from "@/components/app/StockExcelTools";
import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, Plus, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTL, todayISO } from "@/lib/finance";
import { isCriticalStock, stockBalance } from "@/lib/stock";
import { StockCount } from "@/components/app/StockCount";
import { CodeScanner } from "@/components/app/CodeScanner";
import { pageHead, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { useLanguage } from "@/lib/language";
import { toast } from "sonner";
import { useStructuredDraft } from "@/lib/form-draft";

export const Route = createFileRoute("/_authenticated/stok")({
  head: () => pageHead("Malzeme ve Stok", "Stok seviyelerini ve malzeme hareketlerini takip edin."),
  component: StockPage,
});
type StockRow = WorkRecord & {
  payload: WorkRecord["payload"] & {
    name?: string;
    unit?: string;
    item_id?: string;
    operation?: string;
    quantity?: number;
    unit_cost?: number;
    job_id?: string;
    date?: string;
    notes?: string;
    barcode?: string;
    initial_stock?: number;
    critical_stock?: number;
  };
};

function StockPage() {
  const { t } = useLanguage();
  const itemsQuery = useRecords("inventory");
  const movementsQuery = useRecords("stock_movement");
  const jobsQuery = useRecords("job");
  const shoppingQuery = useRecords("shopping");
  const saveItem = useSaveRecord("inventory");
  const saveMovement = useSaveRecord("stock_movement");
  const saveShopping = useSaveRecord("shopping");
  const items = useMemo(() => (itemsQuery.data ?? []) as StockRow[], [itemsQuery.data]);
  const movements = useMemo(() => (movementsQuery.data ?? []) as StockRow[], [movementsQuery.data]);
  const jobs = jobsQuery.data ?? [];
  const [search, setSearch] = useState("");
  const [scanned, setScanned] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const query = search.trim();
  const searchText = query.toLocaleLowerCase("tr-TR");
  const filteredItems = items.filter(({ payload }) => {
    const barcode = payload.barcode?.trim() ?? "";
    if (scanned) return barcode === query;
    return !query || barcode.toLowerCase().includes(query.toLowerCase())
      || String(payload.name ?? "").toLocaleLowerCase("tr-TR").includes(searchText);
  });
  const [product, setProduct] = useState({
    name: "",
    unit: "adet",
    cost: "",
    initial: "0",
    critical: "",
    barcode: "",
  });
  const [movement, setMovement] = useState({
    itemId: "",
    operation: "in" as "in" | "out",
    quantity: "1",
    unitCost: "",
    jobId: "",
    notes: "",
  });
  const productDraft = useStructuredDraft(true, "Stok ürünü", product, setProduct);
  const movementDraft = useStructuredDraft(true, "Stok hareketi", movement, setMovement);
  const ready =
    !itemsQuery.isLoading &&
    !movementsQuery.isLoading &&
    !jobsQuery.isLoading &&
    !shoppingQuery.isLoading;
  const shoppingRows = shoppingQuery.data ?? [];
  const lowStock = useMemo(
    () => items.filter((item) => isCriticalStock(item, movements)),
    [items, movements],
  );

  const addToShopping = (item: StockRow) => {
    if (
      shoppingRows.some(
        (row) =>
          row.payload.source === "inventory" &&
          row.payload.inventory_item_id === item.id &&
          row.payload.status === "Bekliyor",
      )
    ) {
      toast.message(t("Bu ürün zaten alış listesinde."));
      return;
    }
    const balance = stockBalance(item, movements);
    const quantity = Math.max(1, Number(item.payload.critical_stock ?? 1) - balance);
    saveShopping.mutate({
      payload: {
        source: "inventory",
        inventory_item_id: item.id,
        title: String(item.payload.name ?? ""),
        quantity,
        unit: String(item.payload.unit ?? "adet"),
        estimated_cost: quantity * Number(item.payload.cost ?? 0),
        status: "Bekliyor",
        date: todayISO(),
      },
    });
  };
  const suggestedShopping = items.filter(item => isCriticalStock(item, movements) &&
    !shoppingRows.some(r => r.payload.source === "inventory" && r.payload.inventory_item_id === item.id && r.payload.status === "Bekliyor"));
  const addCriticalShopping = async () => {
    for (const item of suggestedShopping) {
      const quantity = Math.max(1, Number(item.payload.critical_stock ?? 1) - stockBalance(item, movements));
      try {
        await saveShopping.mutateAsync({payload:{source:"inventory",inventory_item_id:item.id,
          title:String(item.payload.name ?? ""),quantity,unit:String(item.payload.unit ?? "adet"),
          estimated_cost:quantity*Number(item.payload.cost ?? 0),status:"Bekliyor",date:todayISO()}});
      } catch { break; }
    }
  };

  const addProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !product.name.trim() ||
      !(Number(product.cost) >= 0) ||
      Number(product.initial) < 0 ||
      Number(product.critical) < 0
    ) {
      toast.error(t("Ürün adı ve geçerli stok değerlerini girin."));
      return;
    }
    await saveItem.mutateAsync({
      payload: {
        name: product.name.trim(),
        unit: product.unit.trim() || "adet",
        cost: Number(product.cost),
        initial_stock: Number(product.initial) || 0,
        critical_stock: Number(product.critical) || 0,
        barcode: product.barcode.trim(),
        created_on: todayISO(),
      },
    });
    productDraft.clear();
    setProduct({ name: "", unit: "adet", cost: "", initial: "0", critical: "", barcode: "" });
  };

  const addMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const item = items.find((row) => row.id === movement.itemId);
    const quantity = Number(movement.quantity);
    if (!item || !(quantity > 0) || !Number.isFinite(quantity)) {
      toast.error(t("Ürün ve miktarı kontrol edin."));
      return;
    }
    if (movement.operation === "out" && stockBalance(item, movements) < quantity) {
      toast.error(t("Çıkış miktarı mevcut stoktan fazla olamaz."));
      return;
    }
    await saveMovement.mutateAsync({
      payload: {
        item_id: item.id,
        operation: movement.operation,
        quantity,
        unit_cost: Number(movement.unitCost) || Number(item.payload.cost) || 0,
        job_id: movement.jobId || null,
        notes: movement.notes.trim(),
        date: todayISO(),
      },
    });
    movementDraft.clear();
    setMovement((current) => ({ ...current, quantity: "1", notes: "" }));
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-24">
      <StockExcelTools items={items} />
      {!!suggestedShopping.length && <details className="rounded-2xl border bg-card p-3">
        <summary className="cursor-pointer font-semibold">Otomatik alış önerileri · {suggestedShopping.length}</summary>
        <ul className="my-3 space-y-1 text-sm">{suggestedShopping.map(item => <li key={item.id}>
          {String(item.payload.name)} · {Math.max(1, Number(item.payload.critical_stock ?? 1)-stockBalance(item,movements))} {String(item.payload.unit ?? "adet")}
        </li>)}</ul>
        <Button disabled={saveShopping.isPending} onClick={() => void addCriticalShopping()}>Önerileri alış listesine ekle</Button>
      </details>}
      <StockCount items={items} movements={movements} save={(payload) => saveMovement.mutateAsync({ payload })} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
            {t("İş araçları")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Malzeme ve Stok")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Ürün miktarını, maliyetini ve iş bağlantılı çıkışları yönetin.")}
          </p>
        </div>
        <Link
          to="/alim"
          className="inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-medium hover:bg-muted"
        >
          {t("Alım listesi")}
        </Link>
        <div className="rounded-2xl border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">{t("Kritik stok")}</span>
          <p className="text-xl font-bold tabular-nums">{lowStock.length}</p>
        </div>
      </header>
      {lowStock.length > 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm"
        >
          <AlertTriangle className="size-4 shrink-0 text-warning" />
          {t("Kritik seviyedeki ürün sayısı")}: {lowStock.length}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={(event) => void addProduct(event)}
          onChangeCapture={productDraft.touch}
          className="space-y-3 rounded-2xl border bg-card p-4"
        >
          {productDraft.available && <button type="button" className="text-primary" onClick={productDraft.restore}>Taslağı aç</button>}
          <h2 className="flex items-center gap-2 font-semibold">
            <Boxes className="size-4 text-primary" />
            {t("Ürün kartı")}
          </h2>
          <div className="space-y-1">
            <Label htmlFor="stock-name">{t("Ürün adı")}</Label>
            <Input
              id="stock-name"
              required
              maxLength={120}
              value={product.name}
              onChange={(event) => setProduct({ ...product, name: event.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="stock-unit">{t("Birim")}</Label>
              <Input
                id="stock-unit"
                maxLength={24}
                value={product.unit}
                onChange={(event) => setProduct({ ...product, unit: event.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="stock-cost">{t("Birim maliyet ₺")}</Label>
              <Input
                id="stock-cost"
                required
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={product.cost}
                onChange={(event) => setProduct({ ...product, cost: event.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="stock-initial">{t("Açılış stoğu")}</Label>
              <Input
                id="stock-initial"
                type="number"
                min="0"
                step="0.01"
                value={product.initial}
                onChange={(event) => setProduct({ ...product, initial: event.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="stock-critical">{t("Kritik stok sınırı")}</Label>
              <Input
                id="stock-critical"
                type="number"
                min="0"
                step="0.01"
                value={product.critical}
                onChange={(event) => setProduct({ ...product, critical: event.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="stock-barcode">{t("Barkod / QR kodu")}</Label>
            <Input
              id="stock-barcode"
              maxLength={120}
              value={product.barcode}
              onChange={(event) => setProduct({ ...product, barcode: event.target.value })}
            />
          </div>
          <Button className="min-h-11 w-full" disabled={saveItem.isPending}>
            <Plus className="size-4" />
            {t("Ürün kaydet")}
          </Button>
        </form>
        <form
          onSubmit={(event) => void addMovement(event)}
          onChangeCapture={movementDraft.touch}
          className="space-y-3 rounded-2xl border bg-card p-4"
        >
          {movementDraft.available && <button type="button" className="text-primary" onClick={movementDraft.restore}>Taslağı aç</button>}
          <h2 className="font-semibold">{t("Stok hareketi")}</h2>
          <div className="space-y-1">
            <Label htmlFor="movement-item">{t("Ürün")}</Label>
            <select
              id="movement-item"
              required
              value={movement.itemId}
              onChange={(event) => setMovement({ ...movement, itemId: event.target.value })}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {" "}
              <option value="">{t("Ürün seçin")}</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {String(item.payload.name ?? "")}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="movement-kind">{t("Hareket")}</Label>
              <select
                id="movement-kind"
                value={movement.operation}
                onChange={(event) =>
                  setMovement({ ...movement, operation: event.target.value as "in" | "out" })
                }
                className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
              >
                <option value="in">{t("Stok girişi")}</option>
                <option value="out">{t("Stok çıkışı")}</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="movement-quantity">{t("Miktar")}</Label>
              <Input
                id="movement-quantity"
                required
                type="number"
                min="0.01"
                step="0.01"
                value={movement.quantity}
                onChange={(event) => setMovement({ ...movement, quantity: event.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="movement-cost">{t("Hareket birim maliyeti ₺")}</Label>
            <Input
              id="movement-cost"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={movement.unitCost}
              onChange={(event) => setMovement({ ...movement, unitCost: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="movement-job">{t("İşe bağla (isteğe bağlı)")}</Label>
            <select
              id="movement-job"
              value={movement.jobId}
              onChange={(event) => setMovement({ ...movement, jobId: event.target.value })}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
            >
              <option value="">{t("İş seçmeden kaydet")}</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {String(job.payload.title ?? t("İş"))}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="movement-note">{t("Not")}</Label>
            <Input
              id="movement-note"
              maxLength={240}
              value={movement.notes}
              onChange={(event) => setMovement({ ...movement, notes: event.target.value })}
            />
          </div>
          <Button className="min-h-11 w-full" disabled={saveMovement.isPending || !items.length}>
            {movement.operation === "in" ? (
              <ArrowDownToLine className="size-4" />
            ) : (
              <ArrowUpFromLine className="size-4" />
            )}
            {t("Hareket kaydet")}
          </Button>
        </form>
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="search"
          aria-label={t("Stokta ara")}
          placeholder={t("Ürün adı veya barkod ara")}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setScanned(false);
          }}
        />
        <Button type="button" variant="outline" onClick={() => setScannerOpen(true)}>
          <ScanLine aria-hidden="true" className="size-4" />
          {t("Tara")}
        </Button>
      </div>
      {scannerOpen && (
        <CodeScanner
          onRead={(code) => {
            setSearch(code.trim());
            setScanned(true);
            setScannerOpen(false);
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
      {!ready ? (
        <div
          className="h-32 animate-pulse rounded-2xl bg-muted"
          aria-label={t("Stok yükleniyor")}
        />
      ) : itemsQuery.isError ||
        movementsQuery.isError ||
        jobsQuery.isError ||
        shoppingQuery.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
        >
          {t("Stok kayıtları yüklenemedi.")}
        </p>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t(query ? "Ürün bulunamadı" : "Henüz stok ürünü yok. İlk ürün kartını oluşturun.")}
        </div>
      ) : (
        <section className="grid gap-3 md:grid-cols-2">
          {filteredItems.map((item) => {
            const balance = stockBalance(item, movements);
            const history = movements.filter((row) => row.payload.item_id === item.id).slice(0, 4);
            const critical = isCriticalStock(item, movements);
            const maxPrice = Math.max(
              0,
              ...history.map((row) => Number(row.payload.unit_cost ?? 0)),
            );
            return (
              <article key={item.id} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{String(item.payload.name ?? "")}</h2>
                    <p className="text-xs text-muted-foreground">
                      {String(item.payload.barcode ?? "")} ·{" "}
                      {formatTL(Number(item.payload.cost ?? 0))}/
                      {String(item.payload.unit ?? "adet")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-sm font-bold tabular-nums ${critical ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}
                  >
                    {balance} {String(item.payload.unit ?? "adet")}
                  </span>
                </div>
                {critical && (
                  <p className="text-xs font-medium text-destructive">
                    {t("Kritik stok seviyesinde")}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addToShopping(item)}
                  disabled={saveShopping.isPending || shoppingQuery.isLoading}
                >
                  <Plus className="size-4" />
                  {t("Alış listesine ekle")}
                </Button>
                <div aria-label={t("Son stok hareketleri")} className="space-y-1">
                  {history.map((row) => (
                    <p
                      key={row.id}
                      className="flex justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span>
                        {String(row.payload.operation) === "in" ? t("Giriş") : t("Çıkış")} ·{" "}
                        {String(row.payload.date ?? "")}
                        {row.payload.job_id ? ` · ${t("İşe bağlı")}` : ""}
                      </span>
                      <span className="tabular-nums">
                        {row.payload.operation === "in" ? "+" : "−"}
                        {Number(row.payload.quantity ?? 0)}
                      </span>
                    </p>
                  ))}
                </div>
                {maxPrice > 0 && (
                  <div
                    role="img"
                    aria-label={t("Son alım fiyatı geçmişi")}
                    className="space-y-1 border-t pt-2"
                  >
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {t("Birim fiyat geçmişi")}
                    </p>
                    {history.map((row) => {
                      const price = Number(row.payload.unit_cost ?? 0);
                      return (
                        <div
                          key={`${row.id}-price`}
                          className="flex items-center gap-2 text-[11px]"
                        >
                          <span className="w-20 shrink-0 text-muted-foreground">
                            {String(row.payload.date ?? "")}
                          </span>
                          <span
                            className="h-2 rounded-full bg-primary/60"
                            style={{ width: `${Math.max(3, (price / maxPrice) * 100)}%` }}
                          />
                          <span className="tabular-nums">{formatTL(price)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
