import { featurePages } from "./seo-feature-pages";

export type EditorialPage = {
  path: string;
  query: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  sections: { heading: string; text: string }[];
};

const existingEditorialPages: EditorialPage[] = [
  {
    path: "/yevmiye-programi/",
    query: "usta yevmiye programı",
    title: "Yevmiyelerim | Usta Yevmiye Programı ve Puantaj Takibi",
    description: "Usta yevmiye programıyla çalışanların günlerini, ücretlerini ve avanslarını düzenleyin. Yevmiye kayıtlarının nasıl tutulduğunu rehberde inceleyin.",
    heading: "Usta ve saha ekipleri için yevmiye programı",
    intro: "Yevmiyelerim, günlük çalışanların çalışma günlerini ve ödemelerini iş kayıtlarıyla birlikte takip etmeye yardımcı olur. Defterde ayrı sayfalara yazılan günleri, avansları ve ödemeleri aynı dönem üzerinden karşılaştırabilirsiniz.",
    sections: [
      { heading: "Günlük kayıt düzeni kurun", text: "Önce çalışanı ve işini belirleyin. Çalışma tarihini, o günün gün karşılığını ve geçerli günlük ücreti kontrol edin. Yarım gün çalışıldıysa tam gün yazmak dönem toplamını değiştirir. Aynı kişinin aynı tarihine daha önce kayıt girilip girilmediğini kontrol ederek başlayın. Açıklama alanını işin veya değişikliğin nedenini sonradan hatırlatacak kısa notlar için kullanın." },
      { heading: "Gün ve ücret birbirinden farklıdır", text: "Yevmiye hesabında çalışılan gün sayısı ile günlük ücret birlikte değerlendirilir. Örneğin 1.250 TL üzerinden 16 tam gün 20.000 TL eder. İki yarım gün daha varsa bunlar toplam bir gün karşılığıdır ve temel tutar 21.250 TL olur. Ücret dönem içinde değiştiyse eski günleri yeni ücretle hesaplamak yerine her dönemin kaydını ayrı kontrol edin." },
      { heading: "Mesai ve ek ücretleri kontrol edin", text: "Ek çalışma varsa hangi gün ve hangi iş için yapıldığını not edin. Mesai tutarını günlük ücretin içine belirsiz biçimde eklemek, sonradan kontrolü zorlaştırır. İşletmenizin uyguladığı hesaplama yöntemine göre doğruladığınız ek tutarı ayrı izleyin. Yevmiye toplamı ile bordroda yer alabilecek yasal kesintiler aynı hesap değildir; resmi bordroyu ilgili kayıtlarla ayrıca karşılaştırın." },
      { heading: "Avansları ödemelerden ayırın", text: "Çalışana verilen avansı ödeme tarihine göre kaydedin. Dönem sonunda ödenecek tutarı hesaplarken avansın daha önce başka bir döneme mahsup edilip edilmediğine bakın. Örneğin 21.250 TL hak edişten 3.000 TL avans ve 8.000 TL diğer ödeme düşülürse 10.250 TL kalır. Aynı avansı iki kez düşmek kalan tutarı yanlış gösterir." },
      { heading: "Çalışan bazında dönem kontrolü", text: "Her çalışanın günlerini kendi kayıtlarıyla karşılaştırın. Bir kişinin eksik günü başka bir kişinin fazla günüyle dengelenmiş gibi görünmemelidir. Ay sonu kontrolünde tarih aralığını seçin, gün toplamını ve yapılan ödemeleri inceleyin. Bir kayıt düzeltilirse açıklamasını da güncelleyin. Çırağa verilen erişim yalnız kendi kayıtlarını görüntülemekle sınırlı olmalıdır." },
      { heading: "İş ve ödeme kayıtlarını birlikte okuyun", text: "Birden fazla şantiyede çalışan ekiplerde hangi günün hangi işe ait olduğunu ayırmak maliyet kontrolünü kolaylaştırır. Önce iş bazındaki günleri, sonra çalışanın dönem toplamını inceleyin. Eksik bir ödeme görünüyorsa dekont veya işletmenizdeki ödeme kaydıyla karşılaştırın. Hesaplanan kalan, ödeme yapıldığının kanıtı değildir; gerçek ödeme gerçekleşince kaydı ayrıca işleyin." },
    ],
  },
  {
    path: "/cirak-odeme-takibi/",
    query: "çırak ödeme takibi",
    title: "Yevmiyelerim | Çırak Ödeme Takibi ve Dönem Bakiyesi",
    description: "Çırak ödeme takibinde günlük çalışma, avans ve ödemeleri ayrı kaydedin. Dönem sonu kalan bakiyeyi örneklerle nasıl kontrol edeceğinizi öğrenin.",
    heading: "Çırak ödeme takibi nasıl yapılır?",
    intro: "Çırak ödeme takibi, çalışılan günlerle verilen avans ve yapılan ödemeleri kişi bazında karşılaştırmayı gerektirir. Yevmiyelerim’de usta kayıtları yönetir; yetkili çırak kendi ödeme kayıtlarını görüntüleyebilir.",
    sections: [
      { heading: "Çalışan kaydını doğru seçin", text: "Önce ilgili çırağı seçin ve kayıt girmeden önce adını kontrol edin. Aynı isimli çalışanlar varsa kayıtları birbirine karıştırmamak için mevcut çalışan bilgilerine bakın. Birden fazla kişi için aynı gün kayıt giriyorsanız her kişinin gün karşılığını ayrı doğrulayın. Bir çalışanın avansı veya ödemesi başka bir çalışanın bakiyesinden düşülmemelidir." },
      { heading: "Çalışma günlerini işleyin", text: "Tarihi ve çalışılan gün miktarını seçin. Tam gün, yarım gün ve çalışılmayan günleri işletmenizin kullandığı kayıt düzenine göre ayırın. Günlük ücret değişmişse hangi tarihten itibaren geçerli olduğunu not edin. Bir önceki kaydın yanlış güne girildiğini fark ederseniz yeni satır açmadan önce mevcut kaydı kontrol edin; çift kayıt toplamı artırabilir." },
      { heading: "Verilen avansı kaydedin", text: "Avans, ücretin tamamından önce verilen tutardır. Tarihini, tutarını ve ilgili çalışanı kaydedin. Örneğin ayın 10’unda verilen 2.000 TL avansı ay sonunda yeniden ödeme olarak yazmayın. İşletmenizde avansın hangi döneme ait olduğu belirsizse açıklamada dönemi belirtin. Böylece yeni ayın kayıtlarını açtığınızda önceki avansı yanlış dönemde düşmezsiniz." },
      { heading: "Ödeme ile kalan tutarı karşılaştırın", text: "Örnek olarak 12 gün için günlük 1.500 TL üzerinden 18.000 TL temel hak ediş oluşur. 4.000 TL avans ve 6.000 TL ödeme yapıldıysa 8.000 TL kalır. Mesai veya ek tutarlar varsa doğruladıktan sonra ekleyin. Bu örnek yalnız kayıt bakiyesidir; vergi ve sigorta kesintileri içeren resmi bordro hesabı olarak kullanılmamalıdır." },
      { heading: "Çırak kendi kayıtlarını nasıl görür?", text: "Çırak hesabı kendisine ait ödeme bilgilerini görüntülemek için kullanılır. Usta, ilgili çalışanın kayıtlarını girer ve gerektiğinde düzeltir. Çırağın başka çalışanların kayıtlarını görmemesi ve kayıt değiştirememesi erişim düzeninin önemli bir parçasıdır. Eksik görünen bir gün varsa çırak ustasına bildirmeli, düzeltmeyi yetkili kişi yapmalıdır." },
      { heading: "Dönem sonu kontrol listesi", text: "Ay sonunda önce tarih aralığını kontrol edin. Çalışma günlerini puantajla, avansları verilen tutarlarla ve ödemeleri gerçek ödeme kayıtlarıyla karşılaştırın. Birden fazla ödeme yapılmışsa hepsinin doğru kişiye ve döneme bağlı olduğundan emin olun. Kalan tutarı paylaşmadan önce eksik veya çift kayıtları inceleyin; PDF çıktısını da aynı dönem filtresiyle alın." },
    ],
  },
  {
    path: "/cari-takip/",
    query: "esnaf cari takip uygulaması",
    title: "Yevmiyelerim | Esnaf Cari Hesap ve Tahsilat Takibi",
    description: "Esnaf cari takip uygulamasıyla müşteri borçlarını, kısmi tahsilatları ve kalan bakiyeyi izleyin. Örnek cari hesap düzenini adım adım öğrenin.",
    heading: "Esnaf için cari hesap ve tahsilat takibi",
    intro: "Cari hesap, bir müşterinin borç ve alacak hareketlerini tarih sırasıyla görmenizi sağlar. Yevmiyelerim’de müşteri kayıtlarını işler ve tahsilatlarla ilişkilendirerek kimin ne kadar borcu kaldığını kontrol edebilirsiniz.",
    sections: [
      { heading: "Müşteriyi tek kayıt altında tutun", text: "Yeni bir iş açmadan önce müşterinin cari listede bulunup bulunmadığını kontrol edin. Aynı müşteri için iki kayıt açılırsa borç bir kayıtta, tahsilat diğerinde kalabilir. İsim benzerliği varsa kayıtları ayırt edecek bilgileri kontrol edin. Müşterinin gereksiz kişisel bilgilerini eklemeyin; iş takibi için gereken iletişim ve açıklama bilgileriyle başlayın." },
      { heading: "Borç hareketini açıklayın", text: "Borç kaydına tarih, tutar, para birimi ve ilgili işin kısa açıklamasını yazın. Bir işin tamamı yerine yalnız bir kısmı faturalandıysa kaydettiğiniz tutarın hangi aşamaya ait olduğunu belirtin. Böylece daha sonra ekstreyi açtığınızda aynı işin iki kez borç yazılıp yazılmadığını kontrol edebilirsiniz. Açıklamayı tek başına anlaşılabilir biçimde tutun." },
      { heading: "Kısmi tahsilatı işleyin", text: "Örneğin 12.000 TL borcu olan müşteriden 4.500 TL geldiğinde kalan borç 7.500 TL olur. Tahsilatı gerçekleştiği tarihle kaydedin. Aynı gün ikinci ödeme gelirse ayrı hareket açmak ödeme geçmişini daha anlaşılır kılar. Ödeme yöntemini biliyorsanız kaydedin ve banka ya da kasa kayıtlarıyla karşılaştırın. Beklenen tahsilatı gerçekleşmiş ödeme gibi yazmayın." },
      { heading: "Cari ile kasa arasındaki ilişkiyi anlayın", text: "Cari ekranı müşterinin borç ve alacağını, kasa ise uygulamaya kaydedilen para giriş ve çıkışlarını izler. Müşteriden gelen tahsilat bu iki görünümde farklı amaçlarla incelenebilir. Toplam gelir hesabında aynı tahsilatı iki bağımsız gelir gibi saymayın. Dövizli işlemlerde para birimini ve kayıt tarihini kontrol edin; farklı birimleri doğrudan toplamak doğru bir bakiye vermez." },
      { heading: "Dönem ekstresini kontrol edin", text: "Ekstreyi paylaşmadan önce başlangıç bakiyesini, tarih aralığını ve dönem içindeki hareketleri gözden geçirin. Önceki aydan kalan borç varsa yeni dönem hareketleriyle karıştırmayın. Müşteriyle uyuşmayan bir tutar görürseniz ilgili işin ve tahsilatın tarihini karşılaştırın. Açıklamaları doğruladıktan sonra PDF çıktısını seçili dönem için oluşturun." },
      { heading: "Eksik veya çift kayıtları bulun", text: "Aynı tutarda iki hareket her zaman tekrar anlamına gelmez. Tarih, müşteri, ödeme yöntemi ve ilgili işi birlikte kontrol edin. Bir hareket yanlış kişiye bağlıysa doğru cari kaydı belirlemeden toplamı değiştirmeyin. Düzeltme sonrası hem eski hem yeni müşterinin bakiyesini kontrol etmek, hatanın başka bir hesaba taşınmasını önlemeye yardımcı olur." },
    ],
  },
  {
    path: "/avans-maas-takibi/",
    query: "avans ve maaş takibi",
    title: "Yevmiyelerim | Avans ve Maaş Takibi İçin Kontrol",
    description: "Avansları, maaş ödemelerini ve kalan tutarı çalışan bazında düzenleyin. Dönem sonu kontrolü için örnek hesapları ve kayıt adımlarını inceleyin.",
    heading: "Avans ve maaş takibi için dönem kontrolü",
    intro: "Avans ve maaş ödemelerini ayrı kaydetmek, çalışan bazında kalan tutarı kontrol etmeyi kolaylaştırır. Yevmiyelerim’de çalışma günleri ve ödemeler aynı dönem için karşılaştırılabilir.",
    sections: [
      { heading: "Dönem ve çalışanı belirleyin", text: "Önce hangi çalışanın hangi ayına baktığınızı seçin. Önceki dönemden kalan bir tutar varsa bunu yeni ayın çalışma ücretiyle karıştırmadan inceleyin. Her çalışanın ödeme tarihi farklı olabilir. Dönem başlangıcı ile ödeme gününü ayrı düşünmek, aynı ödemenin iki ayda görünmesini önlemeye yardımcı olur. Kayıtların hangi döneme ait olduğunu açıklamada belirtin." },
      { heading: "Hak edişi kontrol edin", text: "Günlük ücretli çalışmada çalışılan gün ile günlük ücret temel hesabı oluşturur. Örneğin 20 gün ve 1.200 TL günlük ücret 24.000 TL eder. Ek ücretler varsa gerçek kayıtlarınıza göre ayrıca değerlendirin. Aylık sabit ücret kullanan işletmelerde sözleşmedeki dönem tutarını esas alın. Bu hesapların resmi bordro ve yasal kesinti hesaplarının yerine geçmediğini göz önünde bulundurun." },
      { heading: "Avansı ayrı hareket olarak girin", text: "Ay içinde verilen avansı tarih ve tutarla kaydedin. Çalışana 3.000 TL avans verildiyse bu tutarın hangi dönemden düşüleceğini kontrol edin. Avansı hem ödeme hem avans alanına yazmak kalan tutarı gereğinden fazla azaltır. Birden fazla avans varsa her hareketi gerçek tarihiyle izleyin ve dönem toplamını kayıtlarla karşılaştırın." },
      { heading: "Kısmi ödemeleri karşılaştırın", text: "Örneğin 24.000 TL hak edişten 3.000 TL avans ve 10.000 TL kısmi ödeme düşüldüğünde 11.000 TL kalır. Kalan tutar negatif çıkarsa girilen ödemeler hesaplanan hak edişi aşmış olabilir. Bunun bir sonraki döneme aktarılacak avans mı yoksa yanlış kayıt mı olduğunu işletme kayıtlarıyla doğrulayın. Otomatik olarak silmek veya sıfırlamak farkı gizleyebilir." },
      { heading: "Ay sonu çıktısını inceleyin", text: "Çalışanın ilgili ayını açın ve gün toplamını, avansları ve ödeme satırlarını sırayla kontrol edin. Eksik tarih veya açıklama varsa çıktıyı almadan önce düzeltin. PDF’yi paylaşırken doğru çalışan ve dönem seçili olmalıdır. Ödeme gerçekleşmeden yalnızca hesaplanan kalan tutarın görünmesi, ödemenin yapıldığı anlamına gelmez." },
      { heading: "Düzeltme ve erişim", text: "Bir kayıt yanlış kişiye bağlandıysa yetkili usta ilgili hareketi kontrol etmelidir. Çırak kendi ödeme ekranından kayıtları görüntüler ve eksikleri ustasına bildirebilir. Düzeltme sonrasında dönem toplamını yeniden karşılaştırın. Paylaşılan çıktıların yalnız ilgili kişiyle paylaşılmasına dikkat edin; başka çalışanların ücret bilgilerini gereksiz yere aynı belgede göndermeyin." },
    ],
  },
  {
    path: "/ozellikler/",
    query: "Yevmiyelerim özellikleri",
    title: "Yevmiyelerim | İş, Yevmiye, Cari ve Kasa Özellikleri",
    description: "Yevmiyelerim’in iş, yevmiye, çırak ödeme, stok, kasa, randevu ve rapor özelliklerini inceleyin. Saha ekibiniz için kullanım adımlarını keşfedin.",
    heading: "Yevmiyelerim özellikleri",
    intro: "Yevmiyelerim, usta ve esnafın saha işleriyle ilgili kayıtlarını bir arada tutması için tasarlanmıştır. İş planı, müşteri carisi, çalışma günleri ve para hareketleri farklı ekranlarda izlenebilir.",
    sections: [
      { heading: "İş ve randevu takibi", text: "İşleri müşteriyle ilişkilendirip durumlarını takip edebilirsiniz. Randevu tarihlerini kontrol ederek saha programını düzenleyin. İş açıklamasında yapılacak işi açık yazmak, aynı müşteri için açılan farklı kayıtları ayırmaya yardımcı olur. Bir iş tamamlandığında ilgili durumu güncelleyin; böylece bekleyen işlerle biten işler birbirine karışmaz." },
      { heading: "Yevmiye ve çırak ödemeleri", text: "Çalışma günlerini kişi ve tarih bazında kaydedin. Avans ve ödeme hareketlerini ayrı izleyerek dönem sonunda kalan tutarı karşılaştırın. Usta kayıtları yönetir, çırak hesabı kendi kayıtlarını görüntülemek için kullanılır. Birden fazla çalışan varsa her kişinin tarih ve toplamını ayrı kontrol edin." },
      { heading: "Cari ve tahsilat", text: "Müşteri borçlarını ve tahsilatlarını cari hesapta izleyin. Kısmi ödeme geldiğinde tutarı doğru müşteriye ve tarihe bağlayın. Dönem ekstresinden hareketleri sırayla kontrol edin. Aynı müşteri için birden fazla kayıt açmadan önce mevcut listeyi incelemek bakiyenin dağılmasını önler." },
      { heading: "Kasa ve giderler", text: "Kasa uygulamaya girilen para giriş ve çıkışlarını gösterir. Giderleri tarih ve açıklamayla kaydedip ilgili işle ilişkilendirin. Kasa banka hesabınızdan otomatik döküm çekmez. Farklı para birimlerini ayrı değerlendirin ve dönüşüm yapılıyorsa işlemde kullanılan kuru kontrol edin." },
      { heading: "Stok ve ekipman", text: "Malzeme kayıtlarını stok ekranında, ekipman bilgilerini ilgili bölümde düzenleyebilirsiniz. Bir malzeme kullanıldığında kayıtların gerçek miktarla uyumunu kontrol edin. Satın alma veya kullanım açıklaması daha sonra hangi işe ne kadar malzeme ayrıldığını anlamayı kolaylaştırır." },
      { heading: "Raporlar ve döviz", text: "Rapor alırken tarih aralığını ve seçili kayıtları kontrol edin. Yevmiye, cari ve kasa toplamlarını kaynak hareketlerle karşılaştırın. Dövizli kayıtlarda para birimini gözden geçirin; farklı birimleri doğrudan toplamayın. PDF ve tablo çıktılarında da aynı dönem ve birimlerin seçili olduğundan emin olun." },
    ],
  },
];

export const editorialPages = [...existingEditorialPages, ...featurePages];

export const editorialExtras: Record<string, { heading: string; text: string }[]> = {
  "/yevmiye-programi/": [
    { heading: "Ay sonu karşılaştırma tablosu", text: "Dönem sonunda her çalışan için tarih, gün karşılığı, günlük ücret, ek tutar, avans ve ödeme satırlarını sırayla inceleyin. Örneğin bir çalışan 18 tam gün ve iki yarım gün çalıştıysa toplam 19 gün karşılığı vardır. Günlük ücret 1.000 TL ise temel tutar 19.000 TL olur. Ödenen avansın aynı döneme ait olduğunu doğruladıktan sonra kalan tutarı kontrol edin." },
    { heading: "Haftalık kontrol örneği", text: "Bir ekipte pazartesi ile cuma arasındaki günleri karşılaştırırken her çalışan için aynı tarih aralığını kullanın. Örneğin dört tam gün ve bir yarım gün çalışan kişinin toplamı 4,5 gündür. Cumartesi kaydı daha sonra girilecekse haftalık toplamı kesinleşmiş ödeme olarak değerlendirmeyin. Eksik günün izin, devamsızlık veya henüz girilmemiş kayıt olup olmadığını yetkili kişiyle kontrol edin." },
    { heading: "Şantiye değişikliklerini ayırın", text: "Bir çalışan sabah bir işte, başka bir işte çalıştıysa toplam günün iki kez sayılmamasına dikkat edin. İş açıklamalarında hangi bölümün hangi şantiyeye ait olduğunu belirtin. Önce kişi bazında toplamı doğrulayın, ardından iş maliyetlerini karşılaştırın. Çalışma düzeninizde farklı bir paylaşım yöntemi varsa hesabı kayıtlarla mutabık hale getirmeden dönem toplamını kullanmayın." },
  ],
  "/cirak-odeme-takibi/": [
    { heading: "Kayıtları çalışanla paylaşmadan önce", text: "Ödeme dökümünü açarken doğru kişi ve ayın seçili olduğunu kontrol edin. Örneğin aynı isimli iki çalışan varsa kayıtları yalnız adlarına bakarak eşleştirmeyin. Görünen günlerle gerçek çalışma çizelgesini karşılaştırın. Ödeme henüz yapılmadıysa tutarı ödenmiş gibi kaydetmeyin. Çırağın gördüğü eksikleri usta hesabıyla inceleyip düzeltin." },
    { heading: "Ödeme görüşmesine hazırlanırken", text: "Çalışanla dönem hesabını konuşmadan önce hangi tarihlerin dahil olduğunu belirleyin. Çalışma günlerini, verilen avansları ve gerçekleşen ödemeleri sırayla gösterin. Bir fark üzerinde anlaşılmıyorsa ilgili tarihin açıklamasını kontrol edin. Düzeltme yapılacaksa önce doğru çalışanı seçin. Çıktı paylaşırken başka çalışanların bilgilerini aynı belgeye eklemeyin." },
    { heading: "Eksik kayıtları ayırt edin", text: "Bir günün görünmemesi o günün mutlaka çalışılmadığını göstermez. Önce tarih filtresini, seçili çalışanı ve kaydın eşitlenme durumunu kontrol edin. Kayıt ustanın cihazında bekliyorsa bağlantı sağlandığında yeniden kontrol edin. Aynı günü tekrar girmeden önce mevcut hareketleri incelemek, çift kayıt riskini azaltır." },
  ],
  "/cari-takip/": [
    { heading: "Aynı müşterinin birden çok işi", text: "Bir müşteri için iki ayrı iş yürütüyorsanız borç kayıtlarını ilgili iş açıklamalarıyla ayırın. İlk işten gelen tahsilatı ikinci işe aitmiş gibi işlemek iş bazındaki maliyet yorumunu bozar. Tahsilatın hangi işe ait olduğu belirsizse müşteriyle doğrulayın. Dönem sonunda müşteri toplamını ve her işin hareketlerini ayrı karşılaştırın." },
    { heading: "Devreden bakiyeyi örnekle inceleyin", text: "Geçen aydan 5.000 TL borç devreden müşteriye bu ay 3.000 TL yeni borç ve 2.000 TL tahsilat işlendiğinde kalan 6.000 TL olur. Ekstrede yalnız bu ayın hareketlerine bakarsanız başlangıç tutarını gözden kaçırabilirsiniz. Önceki dönemin kapanış bakiyesini yeni dönemin başlangıcıyla karşılaştırın ve fark varsa tarih filtresini genişletin." },
    { heading: "Birden fazla para birimi", text: "Müşterinin hem lira hem euro hareketi varsa her para biriminin bakiyesini ayrı okuyun. Bir karşılık hesaplanmışsa kullanılan kurun tarihini kontrol edin. Geçmiş işlemin tutarını bugünkü kurla yeniden yazmak eski ekstreyle fark oluşturabilir. Ödeme farklı para birimiyle alındıysa gerçek tahsilat tutarı ve karşılığının hangi işleme ait olduğunu açıklamada belirtin." },
  ],
  "/avans-maas-takibi/": [
    { heading: "Ödeme kayıtlarını uzlaştırın", text: "Bir dönemde birden çok ödeme yapıldığında her birinin tarihini ve tutarını banka dekontu veya nakit teslim kaydıyla karşılaştırın. Örneğin 20.000 TL hak edişe karşılık 2.000 TL avans ve iki ayrı 5.000 TL ödeme varsa kalan 8.000 TL olur. İki ödeme aynı tutarda olsa bile gerçek hareketleri doğrulamadan birini silmeyin." },
    { heading: "Birden fazla avans verildiğinde", text: "Ay içinde iki ayrı avans verildiyse her birini kendi tarihiyle kontrol edin. Örneğin 1.500 TL ve 2.500 TL avans toplam 4.000 TL eder. Son ödeme öncesinde yalnız bu döneme ait avansları karşılaştırın. Daha önce kapatılmış bir dönemin tutarını yeniden düşmek çalışana ödenecek bakiyeyi olduğundan az gösterebilir." },
    { heading: "Sonraki aya geçiş", text: "Dönem kapanırken ödenmemiş tutar varsa bunun hangi aya ait olduğunu kayıtlarda açık bırakın. Yeni ayın hak edişiyle eski borcu ayırın. Gerçekleşen ödemeyi tarihiyle kaydedin ve hangi borcu kapattığını açıklayın. Kalan bakiye raporunu paylaşmadan önce hem önceki dönem hem yeni dönem kayıtlarını karşılaştırın." },
  ],
  "/ozellikler/": [
    { heading: "İlk kez kullananlar için kontrol", text: "İlk kayıtlarınızı oluştururken önce tek bir müşteri ve ona ait işi seçin. Daha sonra çalışma gününü ve gerçekleşen tahsilatı doğru tarihle girin. Cari hesapla kasa görünümünü ayrı ayrı açıp aynı tahsilatın iki yerde hangi amaçla gösterildiğine bakın. Çalışan ödemelerinde de seçili kişi ve dönemi kontrol edin. Bu küçük kontrol düzeni, kayıtların yanlış müşteriye veya çalışana bağlanmasını fark etmeyi kolaylaştırır." },
    { heading: "Kayıtları ilişkilendirmenin yararı", text: "Bir malzeme giderini ilgili işe bağladığınızda daha sonra işin harcamalarını incelemek kolaylaşır. Müşteri tahsilatını da doğru cari hesapta kaydedin. Çalışan ödemelerini ayrı kişi bazında izleyin. Rapor hazırlarken tarih aralığı ve para birimini doğrulayın. Aynı hareket birden çok ekranda gösteriliyorsa toplamda yalnız bir kez hesaba katın." },
    { heading: "Günlük çalışma akışı", text: "Sabah planlanan işleri ve randevuları kontrol edin. Gün içinde çalışanların çalışma günlerini ve ilgili iş açıklamalarını kaydedin. Tahsilat geldiğinde müşterinin carisini, harcama yapıldığında gider kaydını güncelleyin. Akşam kasa hareketlerini inceleyerek kaydedilen giriş ve çıkışları kendi belgelerinizle karşılaştırın. Böylece günün eksik kayıtlarını ertesi güne bırakmadan fark edebilirsiniz." },
    { heading: "Dönem sonu çalışma düzeni", text: "Ay sonu raporunda önce tarih aralığını seçin. Çalışanların yevmiyelerini, müşterilerin kalan bakiyelerini ve giderleri ayrı kontrol edin. Aynı tahsilatı farklı ekranlarda görmeniz yeni bir gelir oluştuğu anlamına gelmez. Paylaşılacak raporun hangi müşteriye veya çalışana ait olduğunu inceleyin; çıktıdaki kişisel bilgileri yalnız yetkili kişilerle paylaşın." },
  ],
};

export const homeSections = [
  { heading: "Kimler için?", text: "Yevmiyelerim, günlük çalışan ekiplerle iş yapan ustaların ve müşteri hesabı tutan esnafın kayıtlarını düzenlemesine yardımcı olur. Birden fazla işiniz varsa iş başlıklarıyla müşteri kayıtlarını ayırabilirsiniz. Çalışan günlerini takip ederken avansları da ilgili kişiyle birlikte kontrol etmek, ay sonunda defterler arasında karşılaştırma yapmayı kolaylaştırır." },
  { heading: "1. Müşteriyi ve işi kaydedin", text: "Önce müşteri kaydını kontrol edin; kayıt yoksa yeni cari oluşturun. Ardından işi ilgili müşteriyle ilişkilendirin ve anlaşılır bir başlık yazın. Planlanan tarihleri ve iş durumunu güncel tutun. Aynı müşteriye ait birden çok iş varsa açıklamalarını farklı yazmak daha sonra doğru kayda ulaşmanıza yardımcı olur." },
  { heading: "2. Günleri ve ödemeleri işleyin", text: "Çalışanın tarihini ve gün karşılığını yevmiye ekranında kontrol edin. Avans veya ödeme yapıldığında ilgili kişiyi ve tutarı seçerek ayrı hareket oluşturun. Bir çalışanın kayıtları başka bir çalışanın hesabına eklenmemelidir. Dönem sonunda günleri ve ödeme hareketlerini aynı tarih aralığında karşılaştırarak kalan tutarı inceleyin." },
  { heading: "3. Cari ve kasayı karşılaştırın", text: "Müşteriden ödeme aldığınızda tahsilatı ilgili cari hesapla ilişkilendirin. Kasa görünümü uygulamaya kaydettiğiniz para giriş ve çıkışlarını izlemek içindir. Cari bakiyesi müşterinin borç durumunu gösterir. Örneğin kısmi tahsilat hem cari bakiyesini etkiler hem kasa hareketlerinde görünür; iki görünümü ayrı gelirler gibi toplamayın." },
  { heading: "Malzeme, gider ve raporlar", text: "Malzeme miktarlarını stok bölümünde, iş için yapılan harcamaları gider kayıtlarında takip edin. Tarih ve açıklama eklemek sonraki kontrollerde hangi harcamanın hangi işe ait olduğunu anlamayı kolaylaştırır. Rapor alırken seçili dönemi ve para birimini inceleyin. Farklı para birimlerindeki tutarları kur bilgisi olmadan tek toplam gibi değerlendirmeyin." },
  { heading: "Çalışan erişimi ve kayıt kontrolü", text: "Çırak hesabı kendisine ait ödeme bilgilerini görüntülemek için kullanılır. Kayıtları yöneten yetkili kişi, çalışanın günlerini ve ödemelerini kontrol eder. Eksik görünen bir kayıt için önce tarih filtresine ve eşitleme durumuna bakın. Bir kayıt cihazda bekliyorsa bağlantı sağlandıktan sonra yeniden kontrol edin; aynı işlemi tekrar girmeden önce mevcut hareketleri inceleyin." },
];

export const extraQuestions = [
  { q: "Ücret ay içinde değişirse ne yapmalıyım?", a: "Yeni ücretin geçerli olduğu tarihi belirleyin. Önceki günleri eski ücretle, sonraki günleri yeni ücretle karşılaştırın. Tek bir güncel ücretle tüm dönemi yeniden hesaplamak fark yaratabilir." },
  { q: "Aynı gün iki kayıt girilmişse ne olur?", a: "Aynı çalışan ve tarihteki hareketleri inceleyin. Kayıtlar farklı işleri veya kısmi günleri temsil edebilir. Gerçek çalışma süresini doğruladıktan sonra hatalı kaydı yetkili hesapla düzeltin." },
  { q: "Önceki aydan kalan borcu nasıl kontrol ederim?", a: "Cari hesapta önceki dönem kapanışını ve yeni dönem başlangıcını karşılaştırın. Yeni borç ve tahsilatları tarih sırasıyla inceleyin. Devreden tutarı yeni borç gibi ikinci kez eklemeyin." },
  { q: "Kasa hareketi banka transferi yapar mı?", a: "Kasa kaydı tek başına bankadan para göndermez. Gerçek ödeme veya tahsilatı kendi banka ya da nakit işleminizle tamamladıktan sonra uygulama kaydını doğrulayın." },
  { q: "Yevmiye nasıl hesaplanır?", a: "Günlük ücreti çalışılan gün karşılığıyla çarpın. Örneğin 1.200 TL üzerinden 15 tam gün 18.000 TL eder. Ek ücretleri, avansları ve gerçekleşen ödemeleri ayrı kontrol edin." },
  { q: "Yarım gün nasıl hesaplanır?", a: "Yarım gün 0,5 gün karşılığıdır. İki yarım gün bir tam gün eder. İşletmenizin uyguladığı ücret ve çalışma düzenini kontrol ederek kayıt oluşturun." },
  { q: "Avans kalan ücreti nasıl etkiler?", a: "Aynı döneme ait avans, hesaplanan hak edişten düşülür. Avansı ayrıca ödeme olarak tekrar kaydetmeyin. Dönem sonu hesabında tarihleri ve ilgili çalışanı kontrol edin." },
  { q: "Her çalışan ayrı takip edilebilir mi?", a: "Çalışma günleri ve ödeme hareketleri ilgili kişiye bağlanır. Dönem filtresinde doğru çalışanı seçerek günleri, avansları ve ödemeleri karşılaştırabilirsiniz." },
  { q: "Çırak kayıt değiştirebilir mi?", a: "Çırak hesabı kendi ödeme kayıtlarını görüntülemek için kullanılır. Kayıt ekleme ve düzeltme yetkili ustanın sorumluluğundadır. Eksik bilgi varsa ustaya bildirilmelidir." },
  { q: "Kısmi tahsilat nasıl kaydedilir?", a: "Müşteriyi seçip gelen tutarı ve tarihi kaydedin. Örneğin 12.000 TL borçtan 4.500 TL tahsil edilirse 7.500 TL kalır. Önceki hareketleri kontrol edin." },
  { q: "Cari hesap ile kasa aynı mı?", a: "Cari hesap müşterinin borç ve alacağını gösterir. Kasa uygulamaya girilen para hareketlerini izler. Aynı tahsilat iki görünümde yer alsa da tek para girişidir." },
  { q: "Gider kaydına fiş eklemek gerekir mi?", a: "Fiş veya belge mevcutsa gider kaydıyla ilişkilendirmek sonradan kontrolü kolaylaştırır. Belge eklemeye ilişkin işletme ve yasal yükümlülükleri ayrıca değerlendirin." },
  { q: "Dövizli hareketlerde toplam nasıl okunur?", a: "Her para birimini ayrı değerlendirin. Bir dönüşüm kullanıldıysa işlemdeki kur ve tarihi kontrol edin. Güncel kur geçmişteki hareketin tutarını değiştirmemelidir." },
  { q: "İş ve randevular nasıl düzenlenir?", a: "İşi ilgili müşteriyle ilişkilendirin, planlanan tarihi kontrol edin ve durumunu güncelleyin. Aynı müşteriye ait işler için ayırt edici başlıklar kullanın." },
  { q: "İnternet kesilirse ne yapmalıyım?", a: "Eşitleme durumunu kontrol edin. Cihazda bekleyen kayıt varsa bağlantı geldiğinde yeniden eşitlenmesini bekleyin. Aynı kaydı yeniden açmadan önce bekleyen hareketleri inceleyin." },
  { q: "Stok kayıtlarını nasıl kontrol ederim?", a: "Malzeme miktarlarını stok bölümünden inceleyin. Kullanım veya alım sonrasında gerçek miktarla kayıtları karşılaştırın. Açıklamaya ilgili işi eklemek kontrolü kolaylaştırır." },
  { q: "PDF alırken nelere bakmalıyım?", a: "İlgili ekranın tarih aralığını, kişi veya müşteri seçimini ve para birimini kontrol edin. Paylaşmadan önce çıktıda yalnız amaçlanan bilgilerin bulunduğundan emin olun." },
  { q: "Hesabımı nasıl silebilirim?", a: "Hesap silme adımlarına gizlilik ve hesap silme sayfasından ulaşabilirsiniz. Giriş yapamıyorsanız kayıtlı adresinizden destek talebi gönderin; kimlik doğrulaması gerekebilir." },
  { q: "Yevmiye hesabı resmi bordro yerine geçer mi?", a: "Hayır. Günlük kayıtlar ve ödeme bakiyesi işletme takibine yardımcı olur. Vergi, sigorta ve diğer yasal kesintilerin resmi bordro hesabını ayrıca yetkili uzmanla doğrulayın." },
];
