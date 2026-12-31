import type { Json } from "@/integrations/supabase/types";
import type { WorkspaceType } from "@/lib/workspace-type";

export type Audience = WorkspaceType | "ortak";
export const workspaceFeatures: Record<string, { label: string; audience: Audience }> = {
  "/isler": { label: "İşler", audience: "ortak" },
  "/cari": { label: "Cari", audience: "ortak" },
  "/yevmiye": { label: "Yevmiye ve çalışanlar", audience: "isveren" },
  "/ekipman": { label: "Ekipman", audience: "usta" },
  "/doviz": { label: "Döviz", audience: "ortak" },
  "/randevu": { label: "Randevular", audience: "ortak" },
  "/rapor": { label: "Finans raporları", audience: "isveren" },
  "/banka": { label: "Kasa ve para akışı", audience: "isveren" },
  "/giderler": { label: "Giderler", audience: "ortak" },
  "/hava": { label: "Hava durumu", audience: "usta" },
  "/borc": { label: "Borç ve vadeler", audience: "isveren" },
  "/alim": { label: "Satın alma", audience: "usta" },
  "/puantaj": { label: "Puantaj", audience: "isveren" },
  "/hesaplayici": { label: "Maliyet hesaplama", audience: "usta" },
  "/teklif": { label: "Teklif", audience: "usta" },
  "/stok": { label: "Malzeme ve stok", audience: "usta" },
  "/garanti": { label: "Garanti ve servis", audience: "usta" },
  "/saglik": { label: "Finansal sağlık", audience: "isveren" },
  "/tekrarlayan": { label: "Tekrarlayan işlemler", audience: "ortak" },
  "/yapay-zeka": { label: "Yapay zekâ", audience: "ortak" },
  "/metraj": { label: "Metraj", audience: "usta" },
  "/gunluk": { label: "Şantiye günlüğü", audience: "usta" },
  "/plan": { label: "Görev panosu", audience: "ortak" },
  "/tedarikci": { label: "Tedarikçiler", audience: "usta" },
  "/rota": { label: "Rota planı", audience: "usta" },
  "/sozlesme": { label: "Sözleşmeler", audience: "ortak" },
};
export function audienceOverrides(value: Json | undefined): Record<string, Audience> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, Audience> = {};
  for (const [key, v] of Object.entries(value)) {
    if (key in workspaceFeatures && (v === "usta" || v === "isveren" || v === "ortak")) result[key] = v;
  }
  return result;
}
export function featureAudience(path: string, overrides: Record<string, Audience> = {}): Audience {
  const key = Object.keys(workspaceFeatures).find(p => path === p || path.startsWith(p + "/"));
  return key ? overrides[key] ?? workspaceFeatures[key]!.audience : "ortak";
}
export function canShowWorkspacePath(path: string, type: WorkspaceType, overrides: Record<string, Audience> = {}) {
  const audience = featureAudience(path, overrides);
  return audience === "ortak" || audience === type;
}
