# Rapor envanteri

ad | dosya:fonksiyon | tür | durum
--- | --- | --- | ---
Cari ekstre | src/routes/_authenticated/cari.$id.tsx:downloadStatementPdf | PDF | KALAN · V2 örneği incelendi
Teklif | src/routes/_authenticated/teklif.tsx:exportPdf | PDF | KALAN
Tahsilat makbuzu | src/lib/receipt.ts:buildReceipt | PDF | KALAN · cari/randevu ortak
Yevmiye | src/routes/_authenticated/yevmiye.tsx:downloadPdf | PDF | KALAN
Kasa ekstresi | src/routes/_authenticated/banka.tsx | PDF | KALAN
Aylık finans raporu | src/routes/_authenticated/rapor.tsx:exportPdf | PDF | KALAN
İş raporu | src/routes/_authenticated/isler.tsx:downloadJobReport | PDF | KALAN
İş fiyat teklifi | src/routes/_authenticated/isler.tsx:downloadJobReport | PDF | KALAN
Şantiye günlüğü | src/routes/_authenticated/gunluk.tsx / src/lib/feature-pdf.ts:exportFeaturePdf | PDF | KALAN
Metraj | src/routes/_authenticated/metraj.tsx / src/lib/feature-pdf.ts:exportFeaturePdf | PDF | KALAN
Sözleşme taslağı | src/routes/_authenticated/sozlesme.tsx / src/lib/feature-pdf.ts:exportFeaturePdf | PDF | KALAN
Kişisel veri | src/lib/personal-data-pdf.ts:exportPersonalPdf | PDF | KALAN
İmza | src/components/app/FieldTools.tsx:SignatureTool | PDF | KALAN
Belge tarama | src/components/app/MediaTools.tsx:createScanPdf | PDF | KALAN
Saha kaydı (core) | src/core/files.ts:pdf | PDF | KALAN · çağrı bağlantısı doğrulanacak
Özet (core) | src/core/Reports.tsx / src/lib/feature-pdf.ts:exportFeaturePdf | PDF | KALAN
Cari ekstre | src/routes/_authenticated/cari.$id.tsx:downloadStatement | CSV | KALAN
İş listesi | src/routes/_authenticated/isler.tsx:downloadFilteredJobsCsv | CSV | KALAN
Puantaj | src/routes/_authenticated/puantaj.tsx:exportCsv | CSV | KALAN
Aylık finans raporu | src/routes/_authenticated/rapor.tsx:exportCsv | CSV | KALAN
Müşteri kartı | src/components/app/CustomerCardExport.tsx:exportCard | HTML | KALAN

## V5 uygulama durumu

PDF ve HTML ortak başlık/renk düzeni ilgili çıktılara bağlandı. Makbuz ve eski core PDF akışı ayrıntılı şablon kontrolü bekliyor. Dışa aktarılan belgelerin tamamı ayrı ayrı görsel olarak incelenmedi.

Cari, iş listesi, puantaj ve aylık raporda CSV seçeneği korunarak V5 Excel eklendi. Özet, Detay ve Analiz sayfaları ile uygun verilerde grafik üretiliyor.

Örnek Excel masaüstü Excel'de açıldı, grafik ve toplam kontrol edildi. TypeScript ve ilgili 4 test geçti. Diğer çıktıların görsel kontrolleri KALAN.

Toplam: 21 envanter kaydı; görsel doğrulaması tamamlanmayanlar KALAN. Excel ayrıca dört akışa eklendi.
PDF önizleme/yazdırma: src/components/app/FieldPdfPreview.tsx; stüdyo görsel baskısı: src/core/Extras.tsx. Bunlar yeni rapor üretmez.
Envanter kaynak aramasına dayanır. Her çıktı görsel olarak açılıp doğrulanmadan TAMAM işaretlenmez.

## Ortak şablon örneği
- `src/lib/report-template.ts`: PDF, yazdırılabilir HTML, güvenli CSV ve Excel SpreadsheetML şablonları hazır. Excel XML gerçek XLSX değildir.
- Ortak PDF örneği görüntü üzerinden incelendi. HTML kaçışları, CSV formül koruması ve Excel XML türleri temel kontrollerden geçti; bu çıktıların görsel kontrolleri henüz yapılmadı.
- Mevcut çıktıların ortak şablona geçirilmesi kullanıcı onayını bekliyor. Henüz listedeki çıktılar TAMAM sayılmadı.

## V3 tasarım örneği
- 24 örnek işlemle 3 sayfalık yatay PDF ve gerçek XLSX örneği üretildi. PDF ve Excel özet/detay görüntüleri incelendi. Excel örneği Özet ve Detay sayfaları içerir; uygulamanın XLSX dışa aktarımı henüz bağlı değil.
- Şablonun yeni PDF renkleri, dağılımı ve işlem detayı hazır. Diğer 21 çıktı için uygulama ve görsel kontrol onay bekliyor.
