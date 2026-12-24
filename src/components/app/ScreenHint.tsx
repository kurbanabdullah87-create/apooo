import { Lightbulb } from "lucide-react";
import { useLanguage } from "@/lib/language";

const hints: Record<string, string> = {
  "/panel": "Bugünün işlerini buradan izleyin. Hızlı ekle düğmesiyle yeni kayıt açın.",
  "/isler": "İş kartını açarak süreyi ve kontrol listesini yönetin. Kartı kaydırarak işlemlere ulaşın.",
  "/cari": "Müşteriyi seçerek hesap hareketlerini ve ekstreyi görüntüleyin.",
  "/yevmiye": "İşyeri ve çalışanları seçerek birden fazla gün için toplu yevmiye oluşturun.",
  "/randevu": "Yeni randevuda tarih ve saati seçin. Çakışmalar kaydetmeden önce gösterilir.",
  "/stok": "Barkod taramasıyla ürünü bulun. Stok giriş ve çıkışlarını hareket olarak kaydedin.",
  "/teklif": "Kalemleri ekleyip toplamı kontrol edin. Teklifi PDF olarak paylaşabilirsiniz.",
  "/rapor": "Dönemi seçerek gelir ve gider toplamlarının hangi kayıtlardan oluştuğunu inceleyin.",
  "/banka": "Kasa hareketlerini tarih ve kaynağa göre filtreleyip ekstre indirebilirsiniz.",
  "/giderler": "Gideri kategori ve tarih ile kaydedin; bütçeyi dönem bazında izleyin.",
};
export function ScreenHint({ path }: { path: string }) {
  const { t } = useLanguage();
  const hint = hints[path.split("/").slice(0, 2).join("/")];
  if (!hint) return null;
  return <details className="mb-3 rounded-xl border bg-card px-3 py-2 text-sm text-muted-foreground">
    <summary className="flex min-h-8 cursor-pointer items-center gap-2 font-medium text-foreground"><Lightbulb className="size-4 text-primary"/>{t("Bu ekranın ipucu")}</summary>
    <p className="pb-1 pl-6 leading-relaxed">{t(hint)}</p>
  </details>;
}
