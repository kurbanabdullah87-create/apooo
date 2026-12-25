# Yevmiyelerim geliştirme dalı
1. Ortak tasarım → src/styles.css ve src/components/ui
2. Kabuk → src/components/app/AppShell.tsx ve src/lib/native/androidBridge.ts
3. Panel, işler, cari, yevmiye, teklif → src/routes/_authenticated
4. Toplu yevmiye → src/lib/bulk-payroll.ts
5. Excel → src/lib/report-xlsx.ts, ortak rapor → src/lib/report-template.ts
6. Ölçüm → toplu yevmiye, 60 kişi × 31 gün, 8000 mevcut satır, 5 tekrar
7. Oturum → src/integrations/supabase, izinler → android/app/src/main
8. Ekran doğrulaması → e2e/responsive-routes.spec.ts
