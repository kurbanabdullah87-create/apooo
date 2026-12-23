import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyIllustration, type EmptyKind } from "./EmptyIllustration";
export function FeaturePage({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description: string; children: ReactNode;
}) {
  return <main className="mx-auto w-full max-w-6xl space-y-5 px-3 py-5 sm:px-6">
    <header className="flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden /></span>
      <div><h1 className="text-2xl font-bold tracking-tight">{title}</h1><p className="text-sm text-muted-foreground">{description}</p></div>
    </header>
    {children}
  </main>;
}
export function FeatureCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="feature-card space-y-4 rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
    <h2 className="font-semibold tracking-tight">{title}</h2>{children}
  </section>;
}
export function FeatureField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium"><span>{label}</span>{children}</label>;
}
export const fieldClass = "min-h-10 w-full rounded-lg border bg-background px-3 py-2 text-sm font-normal text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
export function FeatureStatus({ loading, error, empty, kind="box" }: { loading: boolean; error: boolean; empty: boolean; kind?:EmptyKind }) {
  if (loading) return <p role="status" className="text-sm text-muted-foreground">Yükleniyor…</p>;
  if (error) return <p role="alert" className="text-sm text-destructive">Kayıtlar yüklenemedi. Yeniden deneyin.</p>;
  if (empty) return <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed p-4 text-sm text-muted-foreground"><EmptyIllustration kind={kind}/>Henüz kayıt yok.</div>;
  return null;
}
