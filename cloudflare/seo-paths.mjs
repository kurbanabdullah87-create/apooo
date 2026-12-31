export const PRIVATE_PAGE_ROOTS = [
  "panel", "auth", "ayarlar", "admin", "isler", "cari", "yevmiye", "kasa", "banka",
  "stok", "ekipman", "rapor", "teklif", "randevu", "puantaj", "giderler", "doviz",
  "yapay-zeka", "odemelerim", "metraj", "sozlesme", "saglik", "rota", "premium",
  "plan", "hava", "gunluk", "garanti", "hesaplayici", "tekrarlayan", "tedarikci", "alim",
];

export function isPrivatePageUrl(url) {
  const root = url.pathname.split("/")[1];
  return PRIVATE_PAGE_ROOTS.includes(root) ||
    (url.pathname === "/hesap-sil" && url.searchParams.get("app") === "1");
}

export function renderRobots(origin) {
  return `User-agent: *\nAllow: /\nDisallow: /__\nSitemap: ${origin}/sitemap.xml\n`;
}
