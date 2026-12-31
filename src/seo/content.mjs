export const origin = "https://workorapp.com";
export const home = {
  slug: "",
  title: "Workor | Yevmiye, Cari ve İş Takip Programı",
  description: "Workor ile yevmiye, çalışan avansı, cari hesap, iş, gider ve stok kayıtlarınızı tek yerden takip edin. Usta ve işletmeler için web uygulaması.",
  heading: "Yevmiye, cari hesap ve iş takibi tek yerde",
  intro: "Workor, Yevmiyelerim uygulamasıyla ustaların ve küçük işletmelerin günlük işlerini ve finans kayıtlarını düzenlemesine yardımcı olur.",
};
export const features = [
  { slug: "yevmiye-takip", title: "Yevmiye Takip Programı", heading: "Çalışan yevmiyesi ve avans takibi", description: "Günlük çalışma, yevmiye, mesai ve avans kayıtlarını takip edin.", intro: "Çalışanların günlük çalışma kayıtlarını, yevmiye tutarlarını ve avanslarını düzenleyin. Dönem içindeki ödemeleri ve kalan bakiyeyi takip edin." },
  { slug: "cari-hesap-takip", title: "Cari Hesap Takip Programı", heading: "Müşteri ve cari hesap takibi", description: "Müşteri hesaplarını, borçları ve tahsilatları Workor ile izleyin.", intro: "Müşteri kartlarını oluşturun, borç ve tahsilat hareketlerini kaydedin. Cari hesap geçmişine ve kalan bakiyeye aynı yerden ulaşın." },
  { slug: "is-takip", title: "İş Takip Programı", heading: "Saha işi ve iş takibi", description: "Saha işlerini, çalışma sürelerini ve iş durumlarını tek uygulamada yönetin.", intro: "İş kayıtlarını oluşturun, devam eden işleri ve çalışma sürelerini izleyin. İşleri müşteri kayıtlarıyla ilişkilendirerek geçmişe ulaşın." },
  { slug: "gider-takip", title: "Gider Takip Programı", heading: "İşletme giderlerini takip edin", description: "Yakıt, yemek, malzeme ve diğer giderlerinizi kaydedip inceleyin.", intro: "Giderlerinizi kategorilere ayırın, tarih ve tutar bilgileriyle kaydedin. Gelir ve gider görünümünden işletmenizin durumunu izleyin." },
  { slug: "stok-takip", title: "Stok Takip Programı", heading: "Malzeme ve stok takibi", description: "Malzeme miktarlarını ve stok hareketlerini Workor üzerinden takip edin.", intro: "Malzemelerinizi stok kartlarıyla düzenleyin. Giriş ve çıkış hareketlerini kaydederek mevcut miktarları takip edin." },
  { slug: "teklif-hazirlama", title: "İş Teklifi Hazırlama", heading: "İş teklifi ve maliyet hesabı", description: "İş tekliflerinizi ve maliyet hesaplarınızı tek yerde hazırlayın.", intro: "İş maliyetini ve kâr marjını hesaplayın, teklif kayıtlarınızı düzenleyin. Hazırladığınız iş bilgilerine gerektiğinde geri dönün." },
];
export function featurePath(slug) { return "/ozellikler/" + slug; }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
export function renderLanding(feature = null) {
  const page = feature || home;
  const cards = features.filter(item => item !== feature).map(item =>
    `<a class="workor-card" href="${featurePath(item.slug)}"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)}</span><span class="workor-more">Özelliği incele →</span></a>`
  ).join("");
  return `<main class="workor-site">
    <header class="workor-header"><a class="workor-brand" href="/">Workor <small>Yevmiyelerim</small></a><a class="workor-login" href="/auth">Giriş yap</a></header>
    <section class="workor-hero"><p class="workor-eyebrow">WORKOR · İŞ VE FİNANS YÖNETİMİ</p>
      <h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.intro)}</p>
      <a class="workor-cta" href="/auth">Uygulamaya giriş →</a>
    </section>
    <section class="workor-features"><h2>${feature ? "Diğer özellikler" : "Workor özellikleri"}</h2><div class="workor-grid">${cards}</div></section>
    <footer class="workor-footer"><a href="/">Workor ana sayfa</a><a href="/gizlilik">Gizlilik</a><a href="/kullanim-sartlari">Kullanım şartları</a></footer>
  </main>`;
}
