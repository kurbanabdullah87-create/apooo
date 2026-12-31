import { Accessibility, Building2, CircleHelp, KeyRound, Palette, ShieldCheck, SlidersHorizontal, UsersRound, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";

const sections: Array<{ id: string; title: string; detail: string; icon: LucideIcon; owner?: boolean; admin?: boolean }> = [
  { id: "gorunum", title: "Görünüm", detail: "Tema ve renk tercihleri", icon: Palette },
  { id: "izinler", title: "İzinler", detail: "Kamera, mikrofon ve konum", icon: KeyRound },
  { id: "gizlilik-tercihleri", title: "Gizlilik", detail: "Onaylar ve veri tercihleri", icon: ShieldCheck },
  { id: "kisisel-veriler", title: "Kişisel veriler", detail: "Veri indirme ve hesap işlemleri", icon: Accessibility },
  { id: "isletme-ayarlari", title: "İşletme", detail: "Profil, hedefler ve gezinme", icon: Building2, owner: true },
  { id: "cirak-yonetimi", title: "Çırak yönetimi", detail: "Ekip hesabı ve erişim", icon: UsersRound, owner: true },
  { id: "yonetici-gemini", title: "Gemini bağlantısı", detail: "Yönetici yapay zekâ ayarları", icon: SlidersHorizontal, admin: true },
  { id: "destek", title: "Destek", detail: "Yardım ve iletişim", icon: CircleHelp },
];

export function SettingsIndex({ owner, admin, workforce = owner }: { owner: boolean; admin: boolean; workforce?: boolean }) {
  const { t } = useLanguage();
  return <>
    <nav aria-label={t("Ayarlar bölümleri")} className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      {sections.filter((section) => (!section.owner || owner) && (!section.admin || admin) && (section.id !== "cirak-yonetimi" || workforce)).map(({ id, title, detail, icon: Icon }) =>
        <a key={id} href={`#${id}`} className="flex min-h-16 min-w-0 flex-col items-start gap-2 rounded-xl border bg-background/50 p-3 transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:flex-row sm:items-center sm:gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true"/></span>
          <span className="min-w-0"><span className="block text-sm font-semibold">{t(title)}</span><span className="block text-xs text-muted-foreground">{t(detail)}</span></span>
        </a>)}
    </nav>
    <Button type="button" variant="outline" size="sm" onClick={() => window.dispatchEvent(new Event("saha-start-workspace-tour"))}>
      <CircleHelp className="mr-2 size-4"/>{t("Uygulama tanıtımını yeniden başlat")}
    </Button>
  </>;
}
