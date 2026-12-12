import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, UserRoundPlus } from "lucide-react";
import { CustomerForm } from "@/components/app/forms/CustomerForm";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/cari/yeni")({
  head: () => pageHead("Yeni müşteri", "Yeni müşteri kartı oluşturun."),
  component: NewCustomerPage,
});

function NewCustomerPage() {
  const navigate = useNavigate();
  return <div className="mx-auto w-full max-w-3xl space-y-4">
    <Link to="/cari" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"><ArrowLeft className="size-4"/>Cari hesaplara dön</Link>
    <header className="rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><UserRoundPlus className="size-5"/></span><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Cari hesaplar</p><h1 className="text-xl font-bold">Yeni müşteri</h1><p className="mt-1 text-sm text-muted-foreground">Müşteri bilgilerini girip güvenle kaydedin.</p></div></div></header>
    <CustomerForm open presentation="page" onOpenChange={(open) => { if (!open) void navigate({ to: "/cari" }); }} />
  </div>;
}
