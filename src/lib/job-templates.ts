export const jobTemplates = [
  {
    id: "bathroom",
    title: "Banyo yenileme",
    hours: 32,
    steps: ["Alanı ve tesisatı kontrol et", "Söküm ve yüzey hazırlığını tamamla", "Su yalıtımını kontrol et", "Kaplama ve derz işlemlerini tamamla", "Armatürleri monte et", "Sızdırmazlık testi ve müşteri teslimi yap"],
    materials: "Su yalıtımı, seramik, yapıştırıcı, derz, silikon, armatür",
  },
  {
    id: "kitchen",
    title: "Mutfak yenileme",
    hours: 24,
    steps: ["Ölçü ve tesisat noktalarını doğrula", "Söküm ve yüzey hazırlığını tamamla", "Dolap ve tezgâh montajını yap", "Evye ve bağlantıları kontrol et", "Elektrik ve su testlerini yap", "Müşteri teslimini tamamla"],
    materials: "Dolap, tezgâh, bağlantı elemanları, evye, silikon",
  },
  {
    id: "paint",
    title: "İç mekân boya",
    hours: 16,
    steps: ["Alanı ölç ve eşyaları koru", "Yüzey onarımını tamamla", "Zımpara ve astar uygula", "Boya katlarını uygula", "Kuruma ve yüzey kontrolünü yap", "Temizlik ve müşteri teslimini tamamla"],
    materials: "Astar, boya, macun, zımpara, maskeleme bandı, örtü",
  },
] as const;
