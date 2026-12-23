export function navigateApp(path: string) {
  if (typeof window === "undefined" || !path.startsWith("/") || path.startsWith("//")) return;
  window.dispatchEvent(new CustomEvent("saha-navigate", { detail: path }));
}

export const FEATURE_NAV = [
  { to:"/atolye", label:"Saha atölyesi", description:"Planlar, ölçüm, ekip ve belgeler", category:"Araçlar" },
  { to:"/metraj", label:"Metraj", description:"Ölçü ve malzeme hesabı", category:"Araçlar" },
  { to:"/gunluk", label:"Şantiye günlüğü", description:"Günlük iş ve ekip kayıtları", category:"İş" },
  { to:"/plan", label:"Görev panosu", description:"Haftalık görev planı", category:"İş" },
  { to:"/tedarikci", label:"Tedarikçiler", description:"Birim fiyat karşılaştırması", category:"Para" },
  { to:"/rota", label:"Rota planı", description:"Günlük ziyaret sırası", category:"Araçlar" },
  { to:"/sozlesme", label:"Sözleşme taslakları", description:"Belge şablonları ve PDF", category:"İş" },
] as const;
