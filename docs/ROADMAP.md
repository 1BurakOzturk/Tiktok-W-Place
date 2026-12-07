# Uygulama ve test planı

Son güncelleme: 6 Aralık 2026. Bu belge tamamlanan prototipi, kalan işleri ve her aşamanın çıkış koşullarını ayırır. Onaylanmamış özellikler çalışıyor kabul edilmez. Aşağıdaki testler, “mevcut doğrulama” bölümünde belirtilmedikçe **gelecekte yapılacaktır**.

## Aşama durumu

- Aşama 1 tamamlandı: yerel kontroller ve GitHub Actions run 47687478961 başarılı.
- Aşama 2 kısmi: otomatik mobil kontroller var; gerçek telefon testleri bekliyor.
- Aşama 3 uygulandı: sunucu kuralları ve sınır testleri var; varsayılanlar pilotta değerlendirilecek.
- Aşama 4 uygulandı: SQLite kayıt, sezon kapanışı, yedek/geri yükleme ve çökme testleri var.
- Aşama 5 yazılımı uygulandı: yetkili panel, kontroller, audit, arşiv kapısı ve bildirim/gizlilik takibi var; gerçek operatör pilotu ve gizlilik politikasının işletilmesi açık.
- Aşama 6 kısmi: dayanıklılık/tekrar filtreleri testli; gerçek LIVE ve güncel resmî koşul incelemesi dış önkoşulları bekliyor.
- Aşama 7a uygulandı: tema JSON’u, bayrak/hayvan seçenekleri, çok dilli alias ve sezon izolasyonu.
- Aşama 7b çoklu kanal, 7c dikey yayın ve 7d panelden sonraki sezon taslağı uygulandı; ilk kanal ekleme/silme dosyayla yapılır.
- Aşama 8 hediye modeli güncel uygunluk incelemesini bekliyor; ücretli oy gücü kapalı.
- Aşama 9a/9b PNG/GIF arşivi, koleksiyon ve inceleme arayüzü uygulandı; gerçek sezon/pilot bekliyor.
- Aşama 10a/b/c sağlık/HTTP dayanıklılığı, yük aracı ve doğrulanmış yedek paketleri uygulandı. 10d arena ve 10e tuval patch akışı 30 dakika yerel yük/geri dönüş koşuları geçti; tuval koşusunun aynı renk yeniden boyama sınırı raporda açık. Gerçek renk değişimli 30 dakika/100 bağlantı/20 olay-sn koşusu ve bağımsız replay/geri dönüş geçti; 100 olay-sn probe gecikmede başarısız. Hedefte çoklu toplam uzun yük, 24 saat dayanıklılık, yayınlama ve gerçek pilot açık.
- Ayrıntılı kanıtlar: [PROGRESS.md](PROGRESS.md).

## Mevcut durum

- Mobil/masaüstü canlı liste, arena, tuval, arşiv ve yardım prototipi.
- tr/en/es/pt/id arayüzü, sayı/tarih biçimleri, dil tercihi, dil bağımsız komut ayrıştırma.
- Bayrağa dokununca kopyalama; engelli tarayıcıda elle kopyalama penceresi.
- Node sunucusu, HTTP durum uç noktası, SSE güncellemeleri, yerel olay simülasyonu.
- Kullanıcı bazlı oturum içi bekleme süresi, tekrar olay kontrolü, mod ve koordinat doğrulama.
- Deneysel resmî olmayan TikTok adaptörü. Gerçek hesap/yayınla denenmedi.
- Hediye/takip oturum sayaçları var; hediye karşılığı hak, destekçi tablosu veya para hesabı yok.
- Normal sunucuda SQLite kalıcılığı var; testte storesuz Game bellekte çalışır. Moderasyon ve gerçek LIVE doğrulaması eksik olduğundan haftalık gerçek sezon için hazır değil.

## Uygulama sırası

### 1. Tekrarlanabilir geliştirme ve test — şimdi

**İş:** Kilitli bağımlılık kurulumu, Node 24, birim/HTTP testleri, otomatik tarayıcı testleri ve GitHub Actions. Demo üretimini tek komuta bağla.

**Test:** `npm ci`, `npm test`, `npm run test:ui`, `npm run build:demo`. Tarayıcı testleri ayrı geçici sunucu başlatır; açık geliştirme sunucusuna veya TikTok hesabına dayanmaz. Başarısız testin çıkış kodu korunur.

**Çıkış:** Yerelde testler geçer; commit/push yapılır. GitHub Actions sonucu ayrıca kontrol edilmeden “CI geçti” denmez.

### 2. Gerçek cihazda kullanılabilirlik — ilk ürün kontrolü

**İş:** iPhone Safari, Android Chrome ve TikTok uygulama içi tarayıcıda ekranlar; uzun çeviriler; pano engelleri; yardım ve komut akışı. HTTPS test bağlantısı için HTTP Preview portu 3000 ayarlanır. Kullanıcı cihazında localhost bağlantısı verilmez.

**Test:** Her cihazda Türkçe/İngilizce bayrağa dokun → bir metin alanına yapıştır; renk/koordinat seç → yapıştır. Otomatik kopyalama engelliyse elle kopyalama penceresi denenir. 320 px genişlik, %200 metin büyütme, klavye odağı ve hareket azaltma kontrol edilir.

**Çıkış:** Gerçek cihaz matrisi, başarısızlıklar ve ekran görüntüleri kaydedilir. Chromium sonucu Safari sonucu yerine kullanılmaz.

### 3. Oyun ve sezon kurallarını sabitle

**İş:** Tur uzunluğu, ücretsiz oy bekleme süresi, seçenek sayısı, büyüme formülü, haftalık puan hesabı ve moderasyon kuralları açık şekilde tanımlanır. İlk yayın tek kanal/tek aktif modla doğrulanır; çok kanallı kullanım sonraki aşamada açılır. Tema modeli bayrak/hayvan gibi seçeneklerden oluşur; ülke seçimi izlenme sıralaması diye sunulmaz.

**Test:** Eşitlik, sıfır puan, büyük fark, son saniye oyları, tur bitiş sınırı ve eksi oy kapalı durum senaryoları için deterministik testler.

**Çıkış:** Kullanıcıya gösterilen kurallarla sunucudaki hesap aynı; süre ve hakkın tek otoritesi sunucu. Hediye ekonomisi 8. adıma bağlı.

### 4. Kalıcı veri ve haftalık sezon yaşam döngüsü — gerçek yayın öncesi zorunlu

**İş:** Başlangıç için SQLite + migration yaklaşımını değerlendir; kanal/sezon/tema, olay kimliği, kullanıcı hakları, oy ve piksel değişimlerini atomik işlemlerde sakla. Üretim ölçeği gerektirirse PostgreSQL'e geçiş yolu bırak. Haftalık kapanış sunucuda UTC zamanıyla çalışır; kullanıcıya kendi dilinde saat/tarih gösterilir. Yedekle/geri yükle komutları ve saklama süreleri tanımlanır.

**Test:** Yeniden başlatma sonrası puan/piksel/bekleme/tekrar olay korunur. Aynı olay iki bağlantıdan eşzamanlı gelince bir kez işlenir. Kapanış anı, geç gelen olay, çöken işlem, tekrar kapanış ve yedekten geri dönüş denenir.

**Çıkış:** Sezon kaybı veya çift işlem yok; geri yükleme gerçekten denenmiş; haftalık simülasyon saati ilerletilerek tamamlanmış.

### 5. Yönetim ve moderasyon — gerçek yayın öncesi zorunlu

**İş:** Yetkili oturum açma, rol kontrolü, olay denetim kaydı; kullanıcı engelleme, bölge kilitleme, geri alma ve acil durdurma. Arşiv için inceleme/kabul akışı. Gizlilik, bildirim ve isim gizleme talebi mekanizması.

**Test:** Yetkisiz kullanıcı yönetim işlemi yapamaz; CSRF/oturum/rol sınırları; engellenen kullanıcının farklı dilde komutu; duraklatılmış sezonda olay; geri alınan bölgenin doğru hâli; inceleme bekleyen eser kamuya yayımlanmaz. Ham yorum ve kimlikler kamu API'sine sızmaz.

**Çıkış:** Moderatörün oynanışı gerçekten durdurabildiği ve düzeltebildiği deneme yayını. Gözetimsiz 7/24 yayın bu noktada dahi varsayılmaz.

### 6. Gerçek TikTok bağlantısını doğrula

**Önkoşul:** Kullanıcı hesabı oluşturur ve kısa bir LIVE başlatabilir; hesabın LIVE erişimi ayrıca doğrulanır. Kullanıcıdan sohbet içinde şifre/token istenmez. Güncel TikTok LIVE/hediye/etkileşim kuralları ve bağlantı yönteminin koşulları resmî kaynaklardan incelenir; erişilemeyen belge doğrulanmış sayılmaz.

**İş:** Deneysel adaptörü tek hesaba bağla. Gereken ağ alan adları gerçek hata/istemci kayıtları üzerinden tespit edilir. Bağlantı kesilmesi için sınırlı, geri çekilmeli yeniden deneme; bağlantı göstergesi; paket şeması kontrolü; olay izleme ekle. Uygun resmî/izinli sağlayıcı seçeneklerini karşılaştır.

**Test:** İki farklı hesaptan çok dilli yorumlar gönder, sitede tam bir kez yansımasını doğrula. Hediye serisi ara/final olaylarını ve takibi izinli küçük testle doğrula; hediye testi için gerçek harcama gerekirse ayrıca tutar belirlenir. Yayını kapat/aç, ağı kes/geri getir; eski yorumlar ve hediyeler tekrar sayılmaz.

**Çıkış:** Gerçek olay örneklerinin gizliliği korunarak sonuç kaydı. Bağlanılamıyorsa hata ve dış önkoşul açıkça yazılır; simülasyon sonucu gerçek bağlantı yerine geçmez.

### 7. Temalar, kanallar ve yayın ekranı

**İş:** Her kanalın ayrı sezonu/bağlantısı; yönetimden tema seçenekleri ve hakları uygun görseller; dikey 9:16 OBS ekranı. Sitede doğru kanalın TikTok LIVE bağlantısı. Yayın üstünde kısa, dönüşümlü çok dilli komut rehberi. Görsel alanında minimum boyut, kontrollü büyüme ve okunabilir etiketler.

**Test:** İki eşzamanlı kanalda oy/piksel/tur/olay kimliği karışmaz. Bayrak temasını sonraki sezonda hayvan temasına çevir; eski sezon değişmez. OBS güvenli alanları, uzun isimler, düşük FPS ve küçük telefon görünümü. Desteklenmeyen tema/komut güvenli biçimde reddedilir.

**Çıkış:** İki kanal birbirinden bağımsız gözlemlenir; tema değiştirmek kod değişikliği gerektirmez.

### 8. Hediye ekonomisi ve destekçiler — ayrı uygunluk kararı

**İş:** Kullanıcının istediği hediye → ek oy modelini güncel kurallar açısından değerlendir. İzinli model netleşmeden etkinleştirme. Açılırsa hediye kimliği → sabit hak tablosu, tur başına tavan ve açık kullanıcı açıklaması. Süre kısaltma ile ek oyun aynı anda sınırsız güç vermemesi değerlendirilir. “60 dakika = 6 oy” hesabı değişken kalan süreye değil sabit temel süreye dayanır. Para/çekiliş/kazanç vaadi eklenmez.

**Test:** Tek hediye/seri finali/yeniden bağlantı/aynı olay tekrarı; hak tam bir kez verilir. Tur sınırı, kalan kredi, kanal ayrımı, kapalı özellik ve eşzamanlı hak tüketimi. Hiçbir hediye örneği gerçek para veya gelir tahmini diye sunulmaz.

**Çıkış:** Uygunluk kararı ve sınırlar belgeli. İzinli model doğrulanamazsa ücretsiz oyun + görsel teşekkürle devam; destekçi sıralaması doğrulanabilen veri ve gizlilik tercihiyle yapılır.

### 9. Sezon arşivi ve paylaşım

**İş:** Final PNG, değişim günlüğünden timelapse, tarih/hesap/tema/kurallar ve destekçi özeti. Üretilen dosyalar özel alanda tutulur; moderasyon onayından sonra kalıcı sezon adresinde yayımlanır. İsim gizleme ve silme talepleri uygulanır.

**Test:** Final görseli son kabul edilmiş durumla aynı; geç olay değiştiremez; tekrar çalışan iş çift arşiv oluşturmaz. Timelapse örnek kareleri günlükle eşleşir. İnceleme öncesi erişim reddedilir; farklı dillerde tarih/başlık/alternatif metin doğru.

**Çıkış:** Bir deneme sezonu baştan sona kapanır, incelenir, arşivlenir ve yedekten geri yüklenebilir.

### 10. Yayınlama, yük ve pilot

**İş:** HTTPS, kalıcı disk/veritabanı, süreç yeniden başlatma, hata ölçümü, sağlık kontrolü, yedekleme, erişim kısıtları ve geri dönüş planı. Kamu erişimi gerekiyorsa uygun barındırma; kişisel Cloud önizleme kalıcı kamu sitesi sayılmaz.

**Test:** Önce 100 eşzamanlı izleyici (mevcut SSE sınırı) ve 20 olay/sn ile 30 dakika ölçüm; gerçek kanal ihtiyacına göre hedefi yükselt. Kopan/yavaş istemci, kuyruk sınırı, bellek büyümesi, yeniden bağlanma ve sunucu çökmesi. İlk aday hedef: yerel kabul edilmiş olaydan site güncellemesine p95 ≤ 1 sn; TikTok dış gecikmesi ayrı ölçülür. Gerçek haftalık sezon öncesi hızlandırılmış sezon testi + en az bir günlük dayanıklılık testi.

**Çıkış:** Sonuçları kayıtlı gözetimli kısa pilot. Katılım, tekrar oy kullanımı, izleme süresi ve moderasyon yükü ölçülür; sonuç zayıfsa yeni özellik yerine oyun döngüsü düzeltilir. Sonra haftalık sezona geçilir.

## Şu anda bekleyen dış koşullar

- TikTok hesabı ve LIVE erişimi yok; gerçek bağlantı testi yapılamadı.
- iPhone/Android/TikTok içi tarayıcı testleri kullanıcı cihazında yapılmalı.
- Cloud HTTP Preview portu ve kalıcı barındırma henüz ayarlı değil.
- Güncel kurallara uygunluk ve hediye modeli kesinleşmedi.

## Mevcut doğrulama komutları

```sh
npm ci
npm test
# Geliştirme ortamında sistem Chromium'u otomatik bulunur.
# Diğer makinelerde önce: npx playwright install --with-deps chromium
npm run test:ui
npm run build:demo
```

Node testleri ve tarayıcı testleri ayrı raporlanır. CI'da başarısızlık testleri devre dışı bırakarak kapatılmaz. Gerçek LIVE, iOS/Safari, yük ve üretim testleri bu komutlara dahil değildir.

Gerçek cihaz, OBS ve gözetimli kısa pilot için doldurulacak kayıt: [PILOT-ACCEPTANCE.md](PILOT-ACCEPTANCE.md). Bu bir test formudur; satırların hiçbiri gerçek cihazda henüz çalıştırılmış sayılmaz.
