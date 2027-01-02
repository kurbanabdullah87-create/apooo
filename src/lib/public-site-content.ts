import { LEGAL_DOCUMENTS, LEGAL_VERSION } from "./legal-documents";
import { SITE_DESCRIPTION } from "./site-seo";
import { editorialExtras, editorialPages, extraQuestions, homeSections, type EditorialPage } from "./seo-editorial";
import { guideNotes } from "./seo-metadata";
import { aboutSections, supportSections, guideIndexSections, termsGuide } from "./seo-support-content";
const SUPPORT_EMAIL = "abdullahkurban670@gmail.com";

export const publicGuides = [
  {
    slug: "cirak-odeme-takibi",
    title: "Çırak ödeme takibi nasıl yapılır?",
    description: "Çırağın çalışma günlerini, avanslarını ve yapılan ödemeleri ayrı izleyerek dönem sonu bakiyesini kontrol edin.",
    sections: [
      { title: "Her çalışan için ayrı dönem açın", text: "Çırağın adını ve dönemin başlangıç tarihini belirleyin. Çalışılan günleri tarih bazında kaydedin. İzinli veya çalışılmayan günleri çalışılmış gün olarak saymayın." },
      { title: "Avans ile ödemeyi ayırın", text: "Avansı verildiği tarihle kaydedin. Son ödeme yapılırken daha önce verilen avansın yeniden ödenmemesi için kayıtları karşılaştırın. Örneğin 10.000 TL hak edişten 2.000 TL avans düşülürse 8.000 TL kalır." },
      { title: "Ay sonunda kontrol edin", text: "Çalışma günleri, avanslar ve ödemeler toplamını karşılaştırın. Çırak bazındaki kayıtlara bakarak eksik veya çift girilmiş hareketleri düzeltin. Bu basit bakiye hesabı bordro ve yasal kesinti hesabının yerine geçmez." },
    ],
  },
  {
    slug: "puantaj-tutma",
    title: "Puantaj nasıl tutulur? Günlük çalışma örneği",
    description: "Usta ve saha ekipleri için tarih, çalışan, çalışma günü ve mesai bilgileriyle pratik puantaj kontrolü.",
    sections: [
      { title: "Günlük kayıtları oluşturun", text: "Her çalışan için tarihi ve çalışılan gün miktarını yazın. Yarım gün çalışılmışsa tam gün olarak işaretlemeyin. Aynı tarihte ikinci kayıt açmadan önce mevcut satırı kontrol edin." },
      { title: "Mesaiyi ayrıca izleyin", text: "Fazla çalışma varsa saatini ve ilgili işi ayrı not edin. Ücret hesabında kullanılan yöntemi işletmenizin kayıtlarıyla karşılaştırın. Mesai tutarını doğrulamadan otomatik olarak eklemeyin." },
      { title: "Dönemi kapatın", text: "Örneğin 18 tam ve 2 yarım gün, toplam 19 gün eder. Günlük ücret 1.000 TL ise temel tutar 19.000 TL olur. Avans, ödeme ve diğer geçerli kalemleri ayrıca kontrol edin." },
    ],
  },
  {
    slug: "esnaf-cari-hesap",
    title: "Esnaf için cari hesap takibi ve tahsilat örneği",
    description: "Müşteri borçlarını, kısmi tahsilatları ve kalan bakiyeyi örnek bir cari hesap üzerinden izlemeyi öğrenin.",
    sections: [
      { title: "Borcu doğru müşteriyle ilişkilendirin", text: "Müşteri için tek cari kayıt oluşturun. İş teslimi veya borç kaydını tarih ve açıklamayla ilişkilendirin. Aynı isimli müşterileri ayırt etmek için kayıtları kontrol edin." },
      { title: "Kısmi tahsilatı hesaplayın", text: "12.000 TL borcu olan müşteriden 4.500 TL tahsil edildiğinde kalan 7.500 TL olur. Tahsilatı tarih ve ödeme yöntemiyle kaydedin. Farklı para birimlerini kur bilgisi olmadan toplamayın." },
      { title: "Ekstreyi kontrol edin", text: "Dönem başı bakiyesini, yeni borçları ve tahsilatları tarih sırasıyla inceleyin. Müşteriye göndermeden önce açıklamaları ve kalan tutarı kontrol edin." },
    ],
  },
  {
    slug: "yevmiye-takibi",
    title: "Yevmiye takibi nasıl yapılır?",
    description: "Günlük ücret, çalışılan gün ve avans kayıtlarını düzenlemek için pratik adımlar.",
    sections: [
      { title: "Çalışma gününü kaydedin", text: "Önce çalışanı ve ilgili işi belirleyin. Çalışma tarihini, gün sayısını ve günlük ücreti kontrol edin. Aynı gün için daha önce kayıt girilip girilmediğine bakın." },
      { title: "Avansı ayrı izleyin", text: "Verilen avansı tarih ve açıklamasıyla kaydedin. Örneğin üç gün için günlük 1.500 TL üzerinden 4.500 TL hak ediş oluşur. 1.000 TL avans düşüldüğünde kalan 3.500 TL olur." },
      { title: "Dönem sonunda kontrol edin", text: "Çalışan bazında günleri ve ödemeleri karşılaştırın. Eksik günleri veya yanlış ücretleri düzeltmeden önce ilgili kaydı ve tarihi doğrulayın." },
    ],
  },
  {
    slug: "cari-hesap-takibi",
    title: "Cari hesap ve tahsilat takibi",
    description: "Müşteri borçlarını, alınan ödemeleri ve kalan bakiyeyi birbirinden ayırmanın yolu.",
    sections: [
      { title: "Müşteri kaydını düzenleyin", text: "Her müşteri için ayrı bir cari kayıt kullanın. İşleri doğru müşteriyle ilişkilendirmek, aynı kişinin borcunu iki ayrı kayda bölmenizi önler." },
      { title: "Tahsilatı işleyin", text: "Ödeme geldiğinde tutarı, tarihi ve varsa ödeme yöntemini kaydedin. Kısmi tahsilatta kalan borcu kontrol edin. Örneğin 8.000 TL borcun 3.000 TL'si ödendiyse kalan 5.000 TL'dir." },
      { title: "Ekstreyi karşılaştırın", text: "Tarih aralığını seçip borç ve alacak hareketlerini sırayla inceleyin. Farklı para birimlerindeki tutarları doğrudan toplamayın; kur ve işlem tarihini ayrı kontrol edin." },
    ],
  },
  {
    slug: "gider-ve-kasa",
    title: "Giderler ve kasa hareketleri nasıl izlenir?",
    description: "Tahsilat ve gider kayıtlarından günlük nakit akışını kontrol etmek için bir rehber.",
    sections: [
      { title: "Gideri sınıflandırın", text: "Malzeme, ulaşım veya işçilik gibi giderleri tarih ve ilgili işle birlikte kaydedin. Açıklamaya yalnızca kaydı daha sonra tanımanıza yardımcı olacak bilgileri ekleyin." },
      { title: "Giriş ve çıkışı ayırın", text: "Tahsilat kasaya giriş, ödeme ise çıkıştır. Seçtiğiniz dönemin toplamlarını ve hareketlerin tarih sırasını inceleyin. Kasa uygulama içindeki kayıtlara dayanır; banka hesabınızdan otomatik döküm almaz." },
      { title: "Dövizli kayıtları kontrol edin", text: "İşlemin para birimini kaydetmeden önce doğrulayın. Farklı birimlerdeki tutarları ayrı inceleyin ve dönüşüm gerekiyorsa kullanılan kuru ve tarihi kontrol edin." },
    ],
  },
  {
    slug: "is-planlama",
    title: "Saha işleri ve randevular nasıl planlanır?",
    description: "Müşteri, iş durumu ve randevu tarihlerini düzenleyerek günlük işleri takip edin.",
    sections: [
      { title: "İşi tanımlayın", text: "İş için müşteriyi, kısa bir başlığı ve planlanan tarihi belirleyin. Aynı müşteriye ait farklı işleri ayırt edecek açıklamalar kullanın." },
      { title: "Takvimi kontrol edin", text: "Yeni randevu eklemeden önce o günkü kayıtları inceleyin. Başlangıç ve bitiş saatleri çakışıyorsa ekip ile yeni bir saat belirleyin." },
      { title: "Durumu güncelleyin", text: "İş ilerledikçe durumunu güncelleyin. Tamamlanan işte yapılanları not etmek, sonraki ziyaretlerde ve müşteri görüşmelerinde geçmişi bulmayı kolaylaştırır." },
    ],
  },
] as const;

export const publicQuestions = [
  ...extraQuestions,
  { q: "Yevmiyelerim ne işe yarar?", a: "İş, müşteri, cari hesap, tahsilat, gider ve günlük ücret kayıtlarını düzenlemeye yardımcı olur." },
  { q: "Kasa banka hesabıma bağlanır mı?", a: "Hayır. Kasa, uygulama içinde kaydedilen para giriş ve çıkışlarını gösterir. Banka parolası veya hesap dökümü istemez." },
  { q: "Ekip üyeleri bütün kayıtları görebilir mi?", a: "Erişim, verilen ekip rolüne ve kayıt yetkilerine bağlıdır. Ekip üyelerine yalnızca işleri için gereken erişimi verin." },
  { q: "Raporumu nasıl kontrol ederim?", a: "İlgili rapor ekranında tarih aralığını seçin, kayıtları ve para birimlerini kontrol edin. Sunulan indirme seçeneğini kullanmadan önce toplamları gözden geçirin." },
] as const;

export const siteDescription = SITE_DESCRIPTION;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function siteNav(): string {
  return `<header class="ps-header"><a class="ps-brand" href="/"><img src="/favicon.svg" width="36" height="36" alt="" decoding="async"> Yevmiyelerim</a><nav aria-label="Ana menü"><a href="/ozellikler/">Özellikler</a><a href="/yevmiye-hesaplama/">Yevmiye hesapla</a><a href="/rehber/">Rehber</a><a href="/sss/">Sık sorulanlar</a><a href="/hakkimizda/">Hakkımızda</a><a class="ps-login" href="/auth">Giriş yap</a></nav></header>`;
}

function guideLinks(): string {
  return `<div class="ps-grid">${publicGuides.map((guide) => `<article class="ps-card"><h3><a href="/rehber/${guide.slug}/">${escapeHtml(guide.title)}</a></h3><p>${escapeHtml(guide.description)}</p><a class="ps-read" href="/rehber/${guide.slug}/">Rehberi oku →</a></article>`).join("")}</div>`;
}

function siteFrame(body: string): string {
  if (body.includes('class="ps-hero"')) body += `<section class="ps-section ps-article"><h2>Ücretsiz hesaplama araçları</h2><p>Gün ve ücret bilgilerinizi girerek sonuçları tarayıcınızda hesaplayın.</p><ul><li><a href="/yevmiye-hesaplama/">Yevmiye hesaplama</a></li><li><a href="/puantaj-hesaplama/">Puantaj hesaplama</a></li><li><a href="/fazla-mesai-hesaplama/">Fazla mesai hesaplama</a></li></ul></section>`;
  if (body.includes("<h1>Yevmiyelerim rehberleri</h1>")) body += `<section class="ps-section ps-article"><h2>Hangi rehberi seçmeliyim?</h2>${guideIndexSections.map(({ heading, text, link, label }) => `<section><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(text)}</p><p><a href="${link}">${escapeHtml(label)}</a></p></section>`).join("")}</section>`;
  const extra = body.includes("<h1>İletişim</h1>") ? supportSections : body.includes("<h1>Yevmiyelerim hakkında</h1>") ? aboutSections : [];
  if (extra.length) body += `<section class="ps-section ps-article">${extra.map(({ heading, text }) => `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(text)}</p></section>`).join("")}<p><a href="/gizlilik">Gizlilik</a> · <a href="/hesap-sil">Hesap silme</a> · <a href="/iletisim/">İletişim</a></p></section>`;
  body = body.replace(/<h1>(?!Yevmiyelerim)/, "<h1>Yevmiyelerim · ");
  if (body.includes('class="ps-hero"')) body += `<section class="ps-section ps-article">${homeSections.map(({ heading, text }) => `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(text)}</p></section>`).join("")}<p><a href="/yevmiye-programi/">Yevmiye programı</a> · <a href="/rehber/yevmiye-takibi/">Yevmiye defteri rehberi</a> · <a href="/rehber/cari-hesap-takibi/">Cari hesap takibi</a> · <a href="/ozellikler/">Tüm özellikleri inceleyin</a> · <a href="/cirak-odeme-takibi/">Çırak ödeme takibi</a> · <a href="/cari-takip/">Cari hesap rehberi</a></p><h2>Merak edilenler</h2>${publicQuestions.slice(0, 8).map(({ q, a }) => `<section><h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p></section>`).join("")}<p><a href="/sss/">Tüm soruları görün</a> · <a href="/auth">Hesabınıza giriş yapın</a></p><h2>Android uygulaması</h2><p>Yevmiyelerim’in Android sürümü saha kayıtlarını telefondan takip etmek için tasarlanmıştır. Kullanım adımları için <a href="/rehber/">rehberleri</a> inceleyin.</p></section>`;
  if (body.includes('class="ps-hero"')) body += `<section class="ps-section ps-article"><h2>İşletme araçları ve takip rehberleri</h2><ul>${editorialPages.map((page) => `<li><a href="${page.path}">${escapeHtml(page.heading)}</a></li>`).join("")}</ul></section>`;
  if (body.includes('class="ps-hero"')) body += `<section class="ps-section ps-article"><h2>İlk kaydınızı nasıl oluşturursunuz?</h2><p>Önce müşteriyi cari hesabınıza ekleyin, ardından işi bu müşteriyle ilişkilendirin. Çalışanların günlerini yevmiye ekranına girin. Tahsilat geldiğinde tutarı ve tarihi kaydedin; kalan bakiyeyi cari ekstrede kontrol edin.</p><h2>Kasa ile cari arasındaki fark</h2><p>Cari hesap müşterinin borç ve alacağını izler. Kasa ise kaydettiğiniz para giriş ve çıkışlarını gösterir. Örneğin kısmi tahsilat hem müşterinin kalan borcunu azaltır hem de kasaya giriş olarak görünür.</p><p><a href="/rehber/">Tüm kullanım yazılarını okuyun</a> · <a href="https://wa.me/905540246132">WhatsApp destek</a></p></section>`;
return `<div class="public-site">${siteNav()}<main id="main-content">${body}</main><footer class="ps-footer"><a href="/ozellikler/">Özellikler</a><a href="/yevmiye-programi/">Yevmiye programı</a><a href="/cirak-odeme-takibi/">Çırak ödemeleri</a><a href="/cari-takip/">Cari takip</a><a href="/avans-maas-takibi/">Avans ve maaş</a><a href="/hakkimizda/">Hakkımızda</a><a href="/iletisim/">İletişim</a><span>Yevmiyelerim · workorapp.com</span><a href="/rehber/">Kullanım rehberi</a><a href="/sss/">Sık sorulanlar</a><a href="/gizlilik">Gizlilik</a><a href="/kullanim-sartlari">Kullanım koşulları</a><a href="/hesap-sil">Hesap silme</a><a href="https://wa.me/905540246132">WhatsApp destek</a></footer></div>`;
}

const relatedGuideByPage: Record<string, string> = {
  "/puantaj-takibi/": "puantaj-tutma",
  "/is-takip-programi/": "is-planlama",
  "/gider-takip-programi/": "gider-ve-kasa",
  "/kasa-takip-programi/": "gider-ve-kasa",
  "/is-maliyet-hesaplama/": "is-planlama",
  "/cari-takip/": "cari-hesap-takibi",
  "/cirak-odeme-takibi/": "cirak-odeme-takibi",
  "/yevmiye-programi/": "yevmiye-takibi",
  "/avans-maas-takibi/": "cirak-odeme-takibi",
};

export function renderEditorialPage(page: EditorialPage): string {
  const sections = [...page.sections, ...(editorialExtras[page.path] ?? [])];
  const guide = publicGuides.find((entry) => entry.slug === relatedGuideByPage[page.path]);
  return siteFrame(`<article class="ps-section ps-article"><nav aria-label="İçerik yolu"><a href="/">Ana sayfa</a> / ${escapeHtml(page.heading)}</nav><h1>${escapeHtml(page.heading)}</h1><p class="ps-lead">${escapeHtml(page.intro)}</p>${sections.map(({ heading, text }) => `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(text)}</p></section>`).join("")}<section><h2>İlgili konular</h2><ul>${editorialPages.filter((entry) => entry.path !== page.path).map((entry) => `<li><a href="${entry.path}">${escapeHtml(entry.heading)}</a></li>`).join("")}</ul><p>${guide ? `<a href="/rehber/${guide.slug}/">${escapeHtml(guide.title)}</a> · ` : ""}<a href="/rehber/">Kullanım rehberleri</a> · <a href="/auth">Giriş yap</a></p></section></article>`);
}

export function renderPublicHome(): string {
  return siteFrame(`<section class="ps-hero"><p class="ps-kicker">USTA VE ESNAF İÇİN</p><h1>Yevmiye defteri ve cari hesap takibi</h1><p class="ps-lead">Yevmiyelerim ile usta ve saha ekipleri çalışanların günlük ücretlerini, puantajını ve avanslarını kaydeder. Cari hesap defterinde müşteri borçlarını ve tahsilatları takip edin.</p><div class="ps-actions"><a class="ps-primary" href="/auth">Giriş yap / Hesap oluştur</a><a class="ps-secondary" href="/rehber/">Kullanım rehberini incele</a></div></section><section class="ps-section"><h2>Yevmiye ve cari hesap araçları</h2><div class="ps-grid"><article class="ps-card"><h3>Çırak ödeme takibi</h3><p>Çalışanların günlerini, ücretlerini ve avanslarını takip edin.</p></article><article class="ps-card"><h3>Esnaf cari takip uygulaması</h3><p>Müşteri borçlarını, tahsilatları ve giderleri kayıtları üzerinden izleyin.</p></article><article class="ps-card"><h3>İş planlama</h3><p>İşleri, randevuları ve durum güncellemelerini düzenleyin.</p></article></div></section><section class="ps-section"><h2>Pratik kullanım rehberleri</h2><p>İlk kayıttan dönem sonu kontrolüne kadar adım adım örnekler.</p>${guideLinks()}</section>`);
}

export function renderGuideIndex(): string {
  return siteFrame(`<section class="ps-section"><p class="ps-kicker">KULLANIM REHBERİ</p><h1>Yevmiyelerim rehberleri</h1><p class="ps-lead">Yevmiye, cari hesap, kasa ve iş planlama kayıtlarını düzenlemek için kısa ve uygulanabilir rehberler.</p>${guideLinks()}</section>`);
}

export function renderGuide(guide: (typeof publicGuides)[number]): string {
  const note = guideNotes[guide.slug];
  const related = publicGuides.filter((entry) => entry.slug !== guide.slug).slice(0, 3);
  return siteFrame(`<article class="ps-section ps-article"><p class="ps-kicker"><a href="/rehber/">REHBERLER</a></p><h1>${escapeHtml(guide.title)}</h1><p class="ps-lead">${escapeHtml(guide.description)}</p><p>Yayınlayan · Yevmiyelerim · Güncelleme <time datetime="2026-02-16">16 Şubat 2026</time></p>${guide.sections.map((section) => `<section><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.text)}</p></section>`).join("")}${note ? `<section><h2>${escapeHtml(note.heading)}</h2><p>${escapeHtml(note.text)}</p><p><a href="${note.link}">${escapeHtml(note.label)}</a></p></section>` : ""}<p><a href="/yevmiye-hesaplama/">Yevmiye hesaplama aracını kullanın</a></p><section><h2>İlgili rehberler</h2><ul>${related.map((entry) => `<li><a href="/rehber/${entry.slug}/">${escapeHtml(entry.title)}</a></li>`).join("")}</ul></section><p><a href="/rehber/">← Tüm rehberler</a></p></article>`);
}

export function renderWageCalculator(): string {
  return siteFrame(`<article class="ps-section ps-article"><p class="ps-kicker">ÜCRET HESAPLAMA ARACI</p><h1>Yevmiye hesaplama</h1><p class="ps-lead">Günlük ücret, çalışılan gün, ek ücret, avans ve ödemeye göre kalan tutarı hesaplayın. Hesaplama cihazınızda yapılır.</p>
  <form id="wage-calculator" class="ps-calculator">
    <label>Günlük ücret (TL)<input name="daily" type="number" min="0" max="100000000" step="0.01" value="1500" required></label>
    <label>Çalışılan gün<input name="days" type="number" min="0" max="366" step="0.25" value="20" required></label>
    <label>Ek ücret toplamı (TL)<input name="extra" type="number" min="0" max="100000000" step="0.01" value="0" required></label>
    <label>Avans (TL)<input name="advance" type="number" min="0" max="100000000" step="0.01" value="3000" required></label>
    <label>Yapılan diğer ödemeler (TL)<input name="paid" type="number" min="0" max="100000000" step="0.01" value="5000" required></label>
    <button type="button" id="wage-calculate">Hesapla</button>
    <output id="wage-result" aria-live="polite">Örnek kalan tutar: 22.000 TL</output>
  </form>
  <script type="module" src="/yevmiye-hesaplama.js"></script>
  <noscript><p>Hesaplama düğmesi için JavaScript'i etkinleştirin. Aşağıda elle hesaplama örneği yer alır.</p></noscript>
  <section><h2>Hesaplama nasıl yapılır?</h2><p>Günlük ücret çalışılan günle çarpılır, ek ücretler eklenir. Avans ve daha önce yapılan ödemeler düşülür. Sonuç eksi ise girilen ödemeler hak edişi aşmıştır.</p></section>
  <section><h2>Örnek yevmiye hesabı</h2><p>1.500 TL günlük ücret × 20 gün = 30.000 TL. 3.000 TL avans ve 5.000 TL ödeme düşüldüğünde kalan 22.000 TL olur. Avansı diğer ödemelere tekrar yazmayın.</p></section>
  <p>Bu araç basit tutar hesabı yapar. Vergi, SGK ve yasal bordro kesintilerini hesaplamaz.</p>
  <p><a href="/rehber/cirak-odeme-takibi/">Çırak ödeme takibi</a> · <a href="/rehber/puantaj-tutma/">Puantaj rehberi</a></p></article>`);
}

export function renderPuantajCalculator(): string {
  return siteFrame(`<article class="ps-section ps-article"><p class="ps-kicker">PUANTAJ ARACI</p><h1>Puantaj hesaplama</h1>
    <p class="ps-lead">Tam, yarım ve çeyrek çalışma günlerini ayrı girerek toplam gün karşılığını ve dönem hak edişini hesaplayın.</p>
    <form class="ps-calculator" data-finance-calculator="puantaj">
      <label>Tam gün sayısı<input name="full" type="number" min="0" max="366" step="1" value="18" required></label>
      <label>Yarım gün sayısı<input name="half" type="number" min="0" max="366" step="1" value="2" required></label>
      <label>Çeyrek gün sayısı<input name="quarter" type="number" min="0" max="366" step="1" value="0" required></label>
      <label>Günlük ücret (TL)<input name="rate" type="number" min="0" max="100000000" step="0.01" value="1500" required></label>
      <label>Verilen avans (TL)<input name="advance" type="number" min="0" max="100000000" step="0.01" value="0" required></label>
      <label>Yapılan diğer ödemeler (TL)<input name="paid" type="number" min="0" max="100000000" step="0.01" value="0" required></label>
      <button type="submit">Puantajı hesapla</button><output aria-live="polite"></output>
    </form><script type="module" src="/finance-calculators.js"></script>
    <section><h2>Gün karşılığı nasıl bulunur?</h2><p>18 tam gün ve 2 yarım gün, 19 tam gün karşılığıdır. Günlük ücret 1.500 TL ise temel hak ediş 28.500 TL olur. 3.000 TL avans düşüldüğünde 25.500 TL kalır.</p></section>
    <section><h2>Puantaj kaydını kontrol edin</h2><p>Her çalışan için tarihi ve gün karşılığını ayrı kaydedin. İzinli günleri çalışılmış günlere eklemeyin. Bu araç vergi ve SGK kesintilerini hesaplamaz.</p></section>
    <p><a href="/yevmiye-hesaplama/">Yevmiye hesaplama</a> · <a href="/fazla-mesai-hesaplama/">Fazla mesai hesaplama</a> · <a href="/puantaj-takibi/">Puantaj takibi rehberi</a></p></article>`);
}

export function renderOvertimeCalculator(): string {
  return siteFrame(`<article class="ps-section ps-article"><p class="ps-kicker">MESAİ ARACI</p><h1>Fazla mesai hesaplama</h1>
    <p class="ps-lead">Saatlik ücret, ek çalışma süresi ve belirlediğiniz katsayı üzerinden mesai tutarını hesaplayın.</p>
    <form class="ps-calculator" data-finance-calculator="overtime">
      <label>Saatlik ücret (TL)<input name="hourly" type="number" min="0" max="100000000" step="0.01" value="200" required></label>
      <label>Ek çalışma saati<input name="hours" type="number" min="0" max="8760" step="0.25" value="8" required></label>
      <label>Ücret katsayısı<input name="factor" type="number" min="0" max="10" step="0.01" value="1.5" required></label>
      <button type="submit">Mesaiyi hesapla</button><output aria-live="polite"></output>
    </form><script type="module" src="/finance-calculators.js"></script>
    <section><h2>Örnek mesai hesabı</h2><p>Saatlik 200 TL, 8 saat ve 1,5 katsayısı için tutar 200 × 8 × 1,5 = 2.400 TL olur. Katsayıyı kendi çalışma koşullarınıza göre girin.</p></section>
    <section><h2>Mesaiyi ayrı takip edin</h2><p>Ek çalışmanın tarihini ve süresini kaydedin. Günlük ücrete dahil edilmiş bir mesaiyi tekrar eklemeyin. Bu araç yasal bordro veya kesinti hesabı yapmaz.</p></section>
    <p><a href="/puantaj-hesaplama/">Puantaj hesaplama</a> · <a href="/yevmiye-hesaplama/">Yevmiye hesaplama</a></p></article>`);
}

export function renderPublicFaq(): string {
  return siteFrame(`<section class="ps-section ps-article"><h1>Sık sorulan sorular</h1>${publicQuestions.map(({ q, a }) => `<section><h2>${escapeHtml(q)}</h2><p>${escapeHtml(a)}</p></section>`).join("")}</section>`);
}

export function renderPublicAbout(): string {
  return siteFrame(`<article class="ps-section ps-article"><h1>Yevmiyelerim hakkında</h1><p class="ps-lead">Yevmiyelerim, ustalar ve saha ekipleri için iş, çalışma günü ve para hareketlerini düzenleyen bir uygulamadır.</p><section><h2>Hangi kayıtları tutar?</h2><p>İş planlarını, müşteri cari hesaplarını, tahsilatları, giderleri ve çalışanların yevmiyelerini aynı çalışma alanında takip edebilirsiniz. Kasa, uygulamaya girilen hareketleri gösterir.</p></section><section><h2>Nasıl başlanır?</h2><p>Hesap oluşturduktan sonra ilk işinizi ve müşterinizi kaydedin. Çalışma günlerini ve ödemeleri ilgili ekranlardan ekleyin. Ayrıntılı örnekler için <a href="/rehber/">kullanım rehberlerine</a> bakın.</p></section><section><h2>Destek ve iletişim</h2><p>Hesap veya kullanım sorularınızı <a href="https://wa.me/905540246132">WhatsApp destek hattına</a> iletebilirsiniz. Şifrenizi veya doğrulama kodunuzu paylaşmayın.</p></section><p><a href="/sss/">Sık sorulan soruları inceleyin</a></p></article>`);
}

export function renderPublicBlog(): string {
  return siteFrame(`<section class="ps-section"><p class="ps-kicker">YEVMİYELERİM YAZILARI</p><h1>Saha işi ve ücret takibi yazıları</h1><p class="ps-lead">Günlük ücret hesaplama, cari hesap takibi, gider sınıflandırma ve iş planlama konusunda uygulamalı yazılarımızı okuyun.</p>${guideLinks()}</section>`);
}

export function escapePublicHtml(value: string): string { return escapeHtml(value); }

export function renderPublicLegal(key: "privacy" | "terms" | "deletion" | "contact"): string {
  if (key === "deletion") return siteFrame(`<article class="ps-section ps-article"><h1>Hesap ve veri silme</h1><p>Hesabınızı silmek için giriş yaptıktan sonra hesap silme ekranına gidin. İşlem kalıcıdır. Yasal saklama yükümlülükleri kapsamındaki kayıtlar tutulabilir.</p><p><a href="/hesap-sil?app=1">Hesap silme ekranını aç</a></p><h2>Giriş yapamıyorsanız</h2><p>Kayıtlı e-posta adresinizden <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}?subject=Hesap%20silme%20talebi">silme talebi gönderin</a>. Kimliğiniz doğrulandıktan sonra talebiniz işleme alınır.</p></article>`);
  if (key === "contact") return siteFrame(`<article class="ps-section ps-article"><h1>İletişim</h1><p>Hesap ve kullanım sorularınız için <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}">e-posta gönderin</a> veya <a href="https://wa.me/905540246132">WhatsApp destek hattına yazın</a>. Şifrenizi paylaşmayın.</p></article>`);
  const doc = LEGAL_DOCUMENTS[key].tr;
  const readingGuide = key === "terms" ? `<section><h2>Kullanım metnini okuma rehberi</h2><p>Aşağıdaki açıklamalar kullanım şartlarının ilgili bölümlerini anlamaya yardımcı olur.</p>${termsGuide.map(({ heading, text }) => `<section><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(text)}</p></section>`).join("")}</section>` : "";
  const sections = doc.sections.map(([title, paragraphs]) => `<section><h2>${escapeHtml(title)}</h2>${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</section>`).join("");
  return siteFrame(`<article class="ps-section ps-article"><h1>${escapeHtml(doc.title)}</h1><p>Sürüm ${escapeHtml(LEGAL_VERSION)}</p>${sections}${readingGuide}<p><a href="/gizlilik">Gizlilik</a> · <a href="/kullanim-sartlari">Kullanım koşulları</a> · <a href="/hesap-sil">Hesap silme</a></p></article>`);
}
