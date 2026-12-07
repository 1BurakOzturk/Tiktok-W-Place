# İlerleme ve doğrulama kaydı

## 6 Aralık 2026 — aşama 1

`npm ci`, 10 Node testi ve 60 rota/boyut içeren tarayıcı paketi yerelde geçti. GitHub run 47687175794 incelendi: kurulum ve Node testleri geçti, Playwright tarayıcı kurulum adımı başarısız oldu; sonraki UI testi çalışmadı. Ham log indirmesi ağ tarafından engellendiği için kesin kurulum hata nedeni bilinmiyor.

CI, Ubuntu runner'daki Google Chrome'u açık bir `CHROMIUM_PATH` ile kullanacak şekilde değiştirildi. Tarayıcının varlığı sürüm komutuyla doğrulanıyor; browser yoksa test atlanmıyor, iş başarısız oluyor. İkinci tarayıcı indirmesi ve sistem paket kurulumu kaldırıldı. Yeni CI sonucu ayrıca takip edilecek.

## Aşama 2 — dış doğrulama bekliyor

Gerçek iPhone/Safari, Android/Chrome ve TikTok uygulama içi tarayıcıya erişim yok. Önceki Chromium testleri bunların yerine sayılmadı. Sonraki bağımsız geliştirmeler devam ediyor.

## Aşama 3 — sunucu kuralları

Varsayılan kural seti kodlandı: 7 günlük sezon, 10 dakikalık tur, 60 saniye kullanıcı bekleme süresi. Tur sonundaki ilk üç sıra 3/2/1 sezon puanı alır; eşitliklerde yarışma sıralaması uygulanır (ör. 1,1,3), sıfır oy puan almaz. Eksi oy ve hediye gücü kapalıdır. Ayarlar yönetim paneli gelene kadar sunucu yapılandırmasıdır; bunlar ilk pilot için değiştirilebilir varsayılanlardır.

Tur/sezon zamanı sunucuda belirlenir. Tur sınırındaki olay yeni tura girer; bekleme süresi tur değişiminde sıfırlanmaz. Sezon tam bitiş anında kapanır, yeni olay reddedilir; son görsel/puan korunur. Tekrar kapanış puan üretmez. Arayüz kural özeti, canlı tur sayacı ve sezon puanlarını gösterir. Haftalık üretim kullanımı kalıcı veri ve moderasyon aşamalarına bağlıdır.

CI düzeltmesi GitHub’a pushlandı: `f9fdffa`. GitHub Actions run **47687478961** sonucu `completed/success` olarak API üzerinden doğrulandı. Aşama 1 tamamlandı.

Aşama 3 doğrulaması: 15 Node testi (5 yeni kural testi dahil), 60 rota/boyut kontrolü ve UI üzerinde sunucu kuralları, sezon puanı ve sezon kapanış durumu.


## Aşama 4 — SQLite kalıcılığı ve geri dönüş

Şema sürümü 1: oturum görüntüsü, benzersiz olaylar ve kabul edilmiş komut günlüğü. İşlemler BEGIN IMMEDIATE + WAL/FULL ile atomik; kamu bildirimi COMMIT sonrası. Sunucu yeniden açılışta kalıcı sezonu ve kuralları yükler, süresi dolmuş tur/sezonu ilerletir. Simülasyon ve gerçek veri ayrı varsayılan dosyalardadır. Ham yorumlar kayda alınmaz; kullanıcı bekleme anahtarları özel veritabanındadır.

24 Node testi geçti: önceki 15 + 9 SQLite/başlangıç testi. Yeniden açılış, bekleme süresi, tüm sezon boyunca tekrar olay, iki veritabanı handle'ı, iki eşzamanlı süreç, yazma hatası rollback, COMMIT öncesi süreç çıkışı, piksel/kapalı sezon, oturum ayrımı ve CLI yedek/geri yükleme doğrulandı. SQLite integrity_check sonucu ok. Tarayıcı paketi ayrıca çalıştırıldı. Gerçek cihaz, TikTok ve üretim disk arızası testi yapılmadı.

Yedek komutu çalışan kaynaktan tutarlı kopya üretir; geri yükleme yeni bir dosyaya yapılır, mevcut verinin üstüne yazılmaz. Otomatik/uzak yedekleme ve veri saklama politikası yayınlama aşamasında açık iş olarak durur. Store olmadan oluşturulan test Game örnekleri bellektedir. Çok süreçli olay yazımı doğrulandı; çok süreçli SSE yayını henüz hedef değil.

Gerçek Node sunucusu alt süreçte başlatıldı: yerel test oyu kaydedildi, süreç kapatıldı, aynı DB ile bağlantı kapalı durumda yeniden başlatıldı. Oylar ve sezon başlangıcı korundu; veritabanı yolu kamu HTTP üzerinden 404 döndürdü.

## Aşama 5 — yönetim ve moderasyon çekirdeği

Beş dilli `/admin.html` paneli, owner/moderator rolleri, scrypt parola doğrulama, sunucuda 8 saatlik oturum, HttpOnly/SameSite/Secure cookie, aynı Origin + CSRF kontrolü ve giriş deneme sınırı eklendi. Varsayılan parola yok; yönetim kapalı başlar. Normal HTTP üzerinden uzak giriş reddedilir. Parola oluşturma yardımcısı stdin kullanır ve hash'i özel dosyaya yazar.

Kalıcı kontroller: durdurma/sürdürme, kullanıcı ID engelleme, bölge kilidi, boyama geçmişinden geri alma ve arşiv incelemesi. Moderator arşiv onaylayamaz. Düzeltilen eser yeniden inceleme bekler. Kapanmamış/onaylanmamış sezonun `/api/archive` verisi 404 döner. Ham yorumlar ve engelli kullanıcı ID'leri kamu durumuna verilmez. SQLite v1→v2 migration audit ve geri alma alanını ekler; önceki veri korunur. Yedek/restore kaynak veritabanını migrate etmez.

Doğrulama: auth/CSRF/Origin/rol/çıkış/süre aşımı/deneme limiti ve arşiv kapısı HTTP üzerinden; pause/ban/lock/undo/review kalıcılığı; v1 migration ve kamu verisinde özel kimlik bulunmaması. Ayrı mobil tarayıcı testi panelden giriş, durdurma, engelleme, kilitleme/açma, dil değiştirme ve çıkışı dener.

Bu aşamanın kamu bildirim/gizlilik talebi ve gerçek operatör pilotu bölümleri açık; testlerin yerel operator akışını doğrulaması gerçek TikTok moderasyonu yerine geçmez. Sonraki bağımsız aşamalar devam ederken bu durum korunacak.

Sonuç: toplam 28 Node testi, iki tarayıcı testi (60 rota/boyut kontrolü dahil) geçti. Son değişikliklerden sonra ilgili 13 auth/depolama testi ve iki tarayıcı testi tekrar geçti. v1 yedeği alınırken kaynak şema sürümünün değişmediği de doğrulandı. Panelde gerçek yönetici parolası henüz yapılandırılmadı; yalnızca izole test oturumları kullanıldı.

## Aşama 5 — bildirim ve gizlilik akışı

Beş dilli `/support.html` ve yönetim panelinde inceleme eklendi. Rastgele 256 bit takip kodunun yalnızca hash'i saklanır; durum POST gövdesiyle sorgulanır, kod URL/loga girmez. Durum yanıtında özel açıklama/hesap yoktur. Privacy başvurularını yalnızca owner görebilir/işleyebilir; sonuçlandırma açık kimlik kontrolü beyanı gerektirir. Bu, otomatik kimlik doğrulama veya veri silme değildir. Operatörün fiilî yerine getirme yükümlülüğü sürer.

Şema v3 ve saklama temizliği: açık talepler için en fazla 90 gün, sonuçtan itibaren 30 gün. Temizlik saatlik/erişimde yapılır; yedekler ayrı işletim politikası gerektirir. Sezon değişiminde eski talep/kod kaybolmaz; inceleme asıl sezonun denetim kaydına yazılır. Spam için Origin/JSON, honeypot, IP başına geçici limit ve toplam açık talep sınırı var. Otomatik dış mesaj gönderilmez.

31 Node testi ve 3 tarayıcı testi geçti (60 rota/boyut kontrolü dahil). Yeni testler: rol ayrımı, yanlış takip kodu, özel veri sızıntısı olmaması, doğrulama beyanı, saklama süresi, cross-origin reddi, istek limiti, sezon değişiminde takip. Mobil uçtan uca testte talep oluşturuldu, owner panelinden yanıtlandı ve kodla sonuç okundu. Dil değişiminde taslak metin korundu.

Aşama 5'in yazılım akışları tamamlandı. Gerçek operatör/telefon/TikTok pilotu ve kurumun uygulanabilir gizlilik politikasının belirlenmesi dış önkoşul olarak açık kalır; bunlar tamamlanmış sayılmadı.

## Aşama 6 — bağlantı dayanıklılığı (gerçek LIVE bekliyor)

Denetleyici tabanlı adaptör eklendi: zaman aşımı, üstel geri çekilme/jitter, en fazla beş yeniden deneme, kararlı bağlantıda hata bütçesi yenileme, tek etkin provider ve kapanışta iptal. 401/403 erişim reddi ile depolama hatası otomatik tekrar edilmez. Geç provider sonucu ve async disconnect hataları kontrol altında; ham provider hatası kamuya/loga aktarılmaz. Bilinen eski/gelecek zamanlı paketler atılır; zamansız paketlerin yaşı doğrulanamaz. Grup kimliği olan seri hediyenin tekrar finali bir kez sayılır; hediye oy gücü kapalı kalır.

41 Node testi ve 3 tarayıcı testi geçti (60 rota/boyut kontrolü dahil). Yeni 10 adaptör testi fake provider ve saatle hata, zaman aşımı, yeniden deneme bütçesi, iptal, yetki reddi, tekrar olay, grup finali, zaman filtresi ve disk hatasını doğrular. Bu testler gerçek TikTok bağlantısı değildir.

Gerçek kullanıcı hesabı ve LIVE erişimi yok. TikTok Community Guidelines ve geliştirici ürün sayfasına normal HTTPS isteği bu ortamda proxy CONNECT 403 ile reddedildi. Güncel resmî koşullar incelenemedi. Aşama 6 bu iki dış önkoşul nedeniyle kısmi; yapılabilir bağımsız aşama 7 işlerine devam edilebilir. Ayrıntılı gerçek yayın testi: TIKTOK-LIVE-VALIDATION.md.

## Aşama 7a — değiştirilebilir tema motoru

Bayrak ve hayvan temaları ortak doğrulayıcıya taşındı. Yeni sezon JSON tema dosyasından açılabiliyor; beş dilde adlar, emoji/yerel PNG-WebP görsel yolu ve komut eşdeğerleri destekleniyor. 2–12 seçenek sınırı, çakışan alias reddi, dosya yolu/kod enjeksiyonu doğrulaması eklendi. Sezon kendi tema kopyasını saklıyor; yeniden başlatma veya başka bir sezonun tema değişikliği geçmiş sonucu değiştirmiyor. Aktif temada bulunmayan seçenek reddediliyor.

Arayüz seçenekleri, isimleri, yardım örnekleri ve sıralamayı tema verisinden kuruyor. Komut deneme alanı da aktif temayı kullanıyor. Altı seçenek üzeri ızgara düzeni eklendi; 320 px'de 12 seçenek test edildi. Çoklu kanal yöneticisi, panelden tema yönetimi ve OBS ekranı henüz tamamlanmadı.

Sonuç: 44 Node testi ve 4 tarayıcı testi geçti; mevcut 60 rota/boyut kontrolü korunuyor. Yeni mobil test hayvan teması, iki dilde komut/alias, puan güncellemesi ve 12 seçenekli temanın 320 px görünümünü doğruladı. Son görsel hata yakalayıcı eklemesinden sonra tema tarayıcı testi tekrar geçti; eksik yerel görsel emojiye döner. Gerçek hayvan fotoğrafı/film afişi veya lisanssız içerik eklenmedi.

## Aşama 7b — çoklu kanal çalışma zamanı

Yapılandırma dosyasından en çok sekiz bağımsız kanal açılabiliyor. Her kanal ayrı SQLite dosyası, sezon anahtarı, oyun, moderasyon oturumu ve SSE hattına sahip. Gerçek TikTok bağlantısı için kanal kaynağına ek olarak TIKTOK_ENABLED=1 açık izni gerekiyor. Örnek dosya yalnızca iki simülasyon kanalı içeriyor. Yapılandırılmış kanallar ana sayfada listeleniyor; durum listesi on saniyede bir yenileniyor.

Sunucu testinde iki kanal aynı kullanıcı/olay kimliğiyle kendi seçeneklerini bağımsız işledi. Bir kanalda durdurma diğerini etkilemedi. A kanalının cookie'si B'de giriş sağlamadı; SSE B'nin durumunu taşıdı. Mobil tarayıcı testinde ana sayfadan arena ve tuvale geçildi; yönetim ve içerik başvurusu doğru kanala gitti. Kanal bulunamadığında veya önek dışı yönetim çağrısında erişim reddedildi.

Bu alt adım kanal yapılandırmasını dosyadan okur; panelden sıcak kanal/tema yönetimi, OBS ve gerçek eşzamanlı TikTok yayınları henüz doğrulanmadı.

Sonuç: mevcut 46 Node testine ek açık TikTok opt-in testi geçti (47 ayrı test). Beş tarayıcı testi geçti; çoklu kanal uçtan uca senaryosu dahil. Kanal yönetimi gerçek yayın hesabı açmaz veya giriş yapmaz. Gerçek eşzamanlı TikTok yayını hâlâ dış koşulları bekler.

## Aşama 7c — salt okunur 9:16 yayın ekranı

Tek kanal ve `/c/KANAL/overlay.html` adreslerinde bağımsız yayın ekranı eklendi. Yönetim panelinden açılabilir. Ekranda tema/tuval, puan, sunucu tur saati, bağlantı/duraklatma ve beş dilli dönüşümlü komut rehberi var. Tek rehber dili URL'den seçilebilir. 7–12 seçenekte altışarlı sayfalar dönüşür; komut hedefi görünen sayfadadır. Duraklatma/kapanışta oy çağrısı gösterilmez. Tuval tabanı ana siteyle aynı çiziciye taşındı.

Tarayıcı testi: 1080×1920 çerçeve, 390 px görünüm, önerilen yerleşim sınırları, salt okunurluk, gerçek SSE puan/piksel değişimi, duraklatma ve 12 seçenekli sayfalama. Görseller: design/overlay-arena-1080.png, overlay-arena-390.png, overlay-canvas-390.png. Gerçek OBS ve TikTok güvenli alan testi yapılmadı; örnek boşluklar cihaz evrenselliği iddiası taşımaz.

Panelden sıcak kanal/tema yönetimi aşama 7'nin açık alt adımıdır; çoklu kanal dosyasıyla çalışma hâlihazırda var. Gerçek yayın koşulları aşama 6'daki dış önkoşullara bağlı kalır.

Sonuç: 47 Node testi ve 6 tarayıcı testi geçti. Son URL dil doğrulaması/overlay rehberi değişikliklerinden sonra ilgili overlay testi tekrar geçti. Ekran görüntüleri açılıp incelendi. Gerçek OBS/TikTok testi ve panelden sıcak yapılandırma ayrı açık işlerdir.

## Aşama 7d — panelden sonraki sezon

Owner rolüne özel beş dilli taslak formu eklendi: kanal adları, yeni sezon ID, mod, hazır/özel tema ve yayın kaynağı. Mevcut sezona uygulanmaz. Kapalı sezon + kullanılmamış ID + güncel taslak sürümü kontrolüyle aktif kayıt geçer. Taslak özel kalır; moderator erişemez. Aktif işaretçi ve yeni sezon aynı SQLite transaction'ında yazılır; audit eski sezonda kalır. Şema v4. Başlangıçta kalıcı işaretçi okunur; eski bootstrap dosyası yeni sezonu geri almaz.

Kanal yeni Game/bağlantı nesnesiyle devreye girer, eski SSE kapanır, izleyici aynı URL'de yeniden bağlanır. Mod değişimi istemcide doğru ekrana geçer. Yönetici yeniden giriş yapar. Kullanıcı engelleri taşınır; bölge kilitleri yeni tuvalde sıfırlanır.

Yeni testler owner/moderator ayrımı, açık sezonda engelleme, eski sürüm reddi, aynı ID'yi tekrar kullanamama, transaction yazma hatasında rollback, eski sezon puanlarının korunması ve yeniden başlangıçta aktif pointer doğrulaması. Panel tarayıcı testinde taslak kaydı ve mevcut izleyicinin arena→tuval geçişi denenir. Panelden ilk kanal ekleme/silme henüz yok; liste dosyayla oluşturulur. Bu, bütün kanal yönetimi tamamlandı iddiası değildir.

Sonuç: 48 Node testi ve 7 tarayıcı testi geçti (60 rota/boyut kontrolü dahil). Yeni yazma hatası senaryosu, yeni sezon satırı ve aktif pointer için rollback'i doğruladı; tarayıcı testi panelden arena→tuval geçişinde eski izleyicinin aynı adreste yeni görünümü aldığını gösterdi. Yeni sezonda engelli kullanıcı listesi korunuyor. Yönetici oturumu geçişte yeniden giriş istiyor.

## Aşama 9a — arşiv çıktıları ve kamu erişim kapısı

Hediye ekonomisinin güncel kural incelemesi dış önkoşul olarak beklerken bağımsız arşiv işi tamamlandı. Şema v5, PNG/GIF blob'ları, metaveri, içerik parmak izi ve dosya SHA-256 özetleri. Tuval için siteyle aynı raster tabanı, 64×48 PNG ve örneklenmiş en fazla 120 kare GIF. Geri alınan kayıtlar replay'e girmez; son kare final PNG ile karşılaştırılır. Arena için gerçek headless Chromium PNG sonuç tablosu; dış istekler engelli, JavaScript kapalı. Bu bir gerçek TikTok sezonu testi değildir.

Dosya tabanlı üretim ayrı Node worker'da; en fazla iki iş ve 120 saniye sınırı. Aynı sezon işi birleştirilir ve aynı içerik çift kayıt üretmez. Hazırlık sırasında değişen içeriğe ait çıktı commit edilmez. Güncellik/onay ve dosya özeti her kamu dosyası isteğinde kontrol edilir. Eski sezona sonraki sezon aktifken hazırlanıp onay verilebilir. Yayıncı hesabı sezon sırasında saklanır; gecikmiş kapanışta yeniden başlatma onu silmez. Destekçi adları/hediye değeri veya para sıralaması üretilmez.

Testler: PNG/GIF son kare eşliği, geri alma, idempotent üretim, onaysız erişim reddi, onayın kaldırılması, stale içerik, render hatası, worker çıktısı, yedek geri dönüşü, bozuk blob'un reddi ve onarımı, gecikmiş kapanışta hesap korunması. Arena PNG'si gerçekten üretildi ve dosya açılarak incelendi; test görselinin 1970 zamanı ve fixture hesabı sentetik saat testindendir. API ve altyapı var; ana koleksiyon ve moderatör inceleme arayüzü bir sonraki alt adımdır.

## Aşama 9b — gerçek koleksiyon ve inceleme sayfası

Beş dilli seasons.html gerçek onaylı kayıtları listeliyor; çoklu kökte kanalları birleştiriyor, ayrıntı kanalına özel kalıcı bağlantıda açılıyor. Tarih/saat ziyaretçi saat dilimine göre, kural metni oyun türüne göre gösteriliyor. PNG/GIF indirme, isteğe bağlı animasyon, sezon puanları ve paylaşım bağlantısı var. Destekçi tablosu doğrulanmış veri yokken üretilmiyor. Kısmi ağ hataları boş başarıyla gizlenmiyor.

Owner arşiv panelinden PNG/GIF hazırlayıp özel önizlemeden inceleyebilir. GIF incelemesi kullanıcı açınca başlıyor. İnceleme kutusu ve güncel çıktı olmadan onay API'si reddediyor; moderator yayımlayamaz. Onay kaldırılınca dosya 404, yenilenen detay erişilemez duruma geçiyor. Eski oturumlar yeni sezon aktifken de incelemeye alınabilir.

Yeni tarayıcı senaryoları: hazırlama→özel PNG/GIF→inceleme beyanı→onay→gerçek koleksiyon/detay/indirme→geri çekme; 320 px görünüm ve dil/link tercihi; aynı sezon kimliğine sahip iki kanalın ayrı linkleri; bir kanalda 503 olduğunda kısmi uyarı. Tasarım görüntüsü design/archive-public-390.png sentetik fixture hesabı ve bir saniyelik test sezonudur, gerçek yayın değildir.

Aşama 9'un yazılım arşiv akışı tamamlandı. MP4 video, arena timelapse ve doğrulanmış destekçi sıralaması yok; tuval animasyonu GIF'tir. Gerçek yedi günlük sezon/pilot ve kamu barındırma henüz doğrulanmadı.

Son doğrulama: `npm test` 56/56, `npm run test:ui` 10/10 başarılı; demo yeniden üretildi ve `git diff --check` temiz. Genel moderasyon API'sinden arşiv onayı/reddi kapatıldı; HTTP yayını yalnızca özel inceleme akışından geçer. Koleksiyonun son 100 kayıt sınırı dışındaki eski sezonun kalıcı bağlantısı da test edildi.

## Aşama 10a — sağlık kontrolü ve HTTP dayanıklılığı

`/healthz` ve `/readyz`, çoklu kanal kök toplaması ve kanal özelinde kontroller eklendi. Liveness veritabanı erişimi bozukken 200 kalır; readiness 503 döner. Kamu yanıtları exception, hesap veya dosya yolu taşımaz. Beklenmeyen async HTTP hatası artık genel 500 döndürür; başlamış yanıt güvenli biçimde kapatılır. Durum/SSE ilk çıktısı başlıklar gönderilmeden önce hazırlanır. SSE çerçevesi yayın başına bir kez serialize edilir; heartbeat de yavaş istemci kuyruğu sınırına tabidir.

100 eşzamanlı SSE istemcisine gerçek HTTP üzerinden aynı güncelleme ulaştı; 101. bağlantı reddedildi ve ayrılan bağlantının kontenjanı geri açıldı. Bu kısa kapasite kontrolü 30 dakikalık yük veya 24 saat dayanıklılık testi yerine geçmez. İşletim taslağı eklendi; gerçek HTTPS, barındırma, alarm ve yedek zamanlayıcısı kurulmuş değildir.

Doğrulama: 59/59 Node testi ve 10/10 tarayıcı testi başarılı; `git diff --check` temiz. Kasıtlı HTTP hata senaryosundaki sabit hata kaydı beklenen davranıştır. Testin tekrar ürettiği zamanlayıcı kaynaklı ekran görüntüsü değişimleri bu işlev değişikliğine dahil edilmedi.

## Aşama 10b — tekrarlanabilir yük ölçüm aracı

Ayrı server süreci, izole SQLite, gerçek HTTP SSE okuyucuları ve IPC olay üreticisi eklendi. İçerik sürümü sırası, teslimat sayısı, yerel p50/p95/p99, gerçek üretim hızı ve server RSS örnekleri raporlanır. Araç TikTok'a bağlanmaz ve kamu yazma API'si açmaz. Kısa 2 saniyelik kontrolde 100 istemciye 40 olay/4.000 teslimat eksiksiz ulaştı; p95 7 ms. Bu kısa sentetik sonuç 30 dakika/24 saat dayanıklılık kanıtı değildir. Arena/tuval için küçük uçtan uca araç testleri eklendi; uzun ölçüm ayrı aşamadır.

Araç adımının doğrulaması: `npm test` 62/62 başarılı, `git diff --check` temiz. Bu adım uygulama UI'sini değiştirmedi; bir önceki adımın 10/10 tarayıcı doğrulaması geçerlidir. Yeni araç testleri iki modda disk üzerindeki kabul edilmiş action sayısını da kontrol etti.

## Aşama 10c — tek/çoklu kanal yedek paketi

Tek komutla her kaynak için SQLite tutarlı kopyası, kopya bütünlük kontrolü, sınırlı bellekle SHA-256, özel dosya izinleri ve tamamlanma manifesti üreten araç eklendi. Yedekler yeni dizine yazılır; eksik paket başarı diye sunulmaz. Kanallar arası ortak atomik zaman noktası iddiası yoktur. Testler açık kaynak bağlantıları varken iki kanalın yedeğini, kopyadan skor/tekrar olay korumasını, tekli kipi, hatalı kaynak/eksik manifesti ve geçersiz dosya girdisini doğruladı. Zamanlama/harici şifreli kopya barındırma seçimine bağlıdır; kurulduğu iddia edilmez.

30 dakikalık arena yük ölçümü ayrı test verisinde sürüyor; bu geliştirme sırasında aynı makinede kısa Node testleri de çalıştığından sonuç değerlendirmesinde bu eşzamanlı çalışma belirtilecektir. Ara kontrol (~100 saniye): 1.991 olay/199.100 teslimat, bekleyen yok, raporlanan hata yok. Bu bir final dayanıklılık sonucu değildir.

Yedek aracı doğrulaması: `npm test` 64/64 başarılı ve `git diff --check` temiz. UI değişmediği için bu adımda tarayıcı paketi tekrar çalıştırılmadı.

## Gerçek cihaz ve pilot kayıt hazırlığı

Pano içeriğini başka bir metin alanına yapıştırarak doğrulama, beş dilin aynı hak sınırı, fiziksel mobil/ekran okuyucu, TikTok'a geçiş, ağ dönüşü, OBS örtüşmesi, arşiv geri çekme ve kısa pilot ölçümleri için doldurulacak kabul formu eklendi. Formun tüm gerçek cihaz/hesap/operatör alanları bekliyor; bu belge testlerin yapıldığı veya üretime hazır olunduğu anlamına gelmez. Doküman değişikliği `git diff --check` ile kontrol edildi; uygulama değişmedi.

## Başlangıç hatasında kaynak temizliği

Tek kanallı başlangıç artık portun açılmasını bekler; simülasyon/TikTok kaynağı yalnızca başarılı listen sonrasında açılır. Port çakışmasında store kapatılıp simülasyon timer'ının açık kalması önlendi; başlatma ve kaynak kurulum hatası ortak temiz kapanıştan geçer. Gerçek çocuk süreçle dolu port testi: çıkış kodu 1, dinliyor mesajı yok, kabul edilmiş olay yok ve kapalı-store stack trace'i yok. Mevcut gerçek süreç yeniden başlatma/SQLite geri dönüş testi de geçti. Rastgele port (PORT=0) mesajı artık gerçek açılan portu bildirir.

Süren arena yük ölçümü önceden açılmış bağımsız worker'da devam ediyor; bu düzeltme o worker'ın çalıştırdığı `createServer` davranışını değiştirmedi. Yük raporu koşu başlangıcındaki sürüme ait olarak kaydedilecektir.

Doğrulama: 65/65 Node testi ve 10/10 tarayıcı testi başarılı; `git diff --check` temiz. Zaman kaynaklı yeniden üretilen test ekran görüntüsü bu düzeltmeye dahil edilmedi.

## Aşama 10d — arena 30 dakika yük ve gerçek kopyadan geri dönüş

Başlangıç commit'i 68a0457 olan koşu tamamlandı: 100 yerel SSE okuyucusu, 36.000 kabul edilmiş olay, 3.600.000 eksiksiz teslimat, 30 dk 7,612 sn, gerçekleşen 19,916 olay/sn, p95 10 ms/p99 19 ms. Hız/gecikme/sıra/teslimat kontrolleri geçti. RSS 36,23→173,84 MiB (tepe 174,30); uzun süreli bellek kararlılığı kanıtı sayılmadı. Ham JSON ve bellek grafiği rapora eklendi.

Kaynak ve yedekten yeni dosyaya geri açılan SQLite bütünlüğü, 36.000 event/action ve tekrar olay reddi ayrıca doğrulandı. Ayrıntılar [ölçüm raporunda](reports/2026-12-07-arena-load.md). Testin başında aynı makinede kısa testler de çalıştı; gerçek TikTok, tuval yükü, çoklu toplam kapasite veya 24 saat sonucu değildir. Önceden çalışan worker, sonraki başlangıç düzeltmesinden etkilenmedi. Rapor JSON'u, disk sayımları, geri dönüş sonucu ve üretilen grafiğin görsel kontrolü tamamlandı; `git diff --check` temiz.

## Uzun koşu için ayrıntılı worker ölçümleri

Sonraki yük/dayanıklılık koşularında RSS'ye ek olarak heap, external/ArrayBuffer, birikimli worker CPU ve 10 saniyelik pencerelerde olay döngüsü p99/max ölçülüyor. 20 ms histogram çözünürlüğü ve pencere sınırı açıkça belgelendi. Bunlar test aracının ölçümleridir; kamu API'sine özel metrik/donanım bilgisi eklenmedi. Başlamış tuval koşusu eski araç sürümüyle devam ediyor; yeni alanlar o rapora uydurulmayacak.

Doğrulama: 65/65 Node testi başarılı. Ayrı 11 saniyelik araç kontrolünde 55 olay/165 teslimat eksiksiz; ikinci periyodik örneğin gerçek heap/CPU ve sonlu loop p99/max değerleri ayrıca doğrulandı. `git diff --check` temiz. Uygulama arayüzü değişmedi; bu adımda tarayıcı paketi tekrar çalıştırılmadı.

## Tuvalde büyük canlı paketlerinin düzeltilmesi

İlk tam-snapshot tuval koşusu 310 saniyelik ara kayıtta 4.867 olayla yaklaşık 15,70 olay/sn üretebildi; hedef 20 idi. Daha fazla optimizasyon öncesinde bu koşu operatör tarafından erken durduruldu (çıkış 143); tamamlanmış 30 dakika veya başarı sonucu değildir. Son ara kayıt [ham kısmi kanıt](reports/2026-12-07-canvas-baseline-partial.json) olarak saklandı. Üretici/okuyucular aynı makinede olduğundan bu tek başına saf server kapasitesi ölçümü değildir; her pikselde bütün dolu tuvali tekrar taşımak somut bir paket maliyetiydi.

Site/OBS için isteğe bağlı patch protokolü eklendi: ilk/yeniden bağlantıda tam snapshot, sonrasında revizyon tabanlı genel alan/piksel farkı. Parametresiz akış eski biçimini korur. Ortak reducer yanlış/eksik revizyonda yeniden eşitleme ister; tarayıcı/OBS yeni bağlantı açar. Dolu 3.072 piksellik sentetik örnekte bir boya işleminin JSON gövdesi 46.886 yerine 222 bayt oldu (%99,53 azalma); bu örnek paket karşılaştırması tüm koşunun bant genişliği veya kapasite sonucu sayılmaz.

Arena/tuval olayları, geri alma/piksel silme, moderasyon, tur/sezon, gizli kullanıcı bilgisinin aktarılmaması, bozuk/sırası eksik frame, HTTP eski/yeni istemci ve yeniden bağlantı test edildi. Gerçek Chromium'da site ve OBS geçersiz ilk patch sonrası tam snapshot alıp sonraki oyu gösterdi. 100 karışık tam/patch istemcisi aynı kontenjanı paylaşıyor. Gerçek TCP'de okumayı durduran bir SSE istemcisi kapatılırken sağlıklı istemci sonraki revizyonu aldı. Yeni uzun test bu değişiklikler pushlandıktan sonra ayrı veriyle tekrar başlayacak.

Son doğrulama: 71/71 Node testi ve 11/11 tarayıcı testi başarılı; demo yeniden üretildi, `git diff --check` temiz. Yeni yük raporuna SSE gövde bayt sayacı eklendikten sonra 71 Node testi yeniden geçti. Örneğin saatine bağlı ekran görüntüsü farkı bu değişikliğe dahil edilmedi.

## İki kanalda ortak patch kapasitesi ve izolasyon kontrolü

Gerçek HTTP üzerinden aynı anda arena kanalında 100 ve tuval kanalında 100 patch okuyucusu açıldı. Her kanal kendi 101. isteğini reddetti. İki kanalda aynı olay/kullanıcı kimlikleriyle 20'şer kabul edilmiş işlem gönderildi; toplam 4.000 güncelleme her okuyucuda doğru kanal kimliği ve içerik sürümüyle birleştirildi. Arena oyları tuval skor/piksellerine, tuval boyası arenaya geçmedi. Bu kısa yerel kapasite/izolasyon senaryosudur; iki kanalın 30 dakika sürekli yükü veya sekiz kanal kapasitesi değildir.

Doğrulama: `npm test` 72/72 başarılı, `git diff --check` temiz. Uygulama kodu değişmedi; önceki patch uygulamasının 11 tarayıcı testi ve GitHub Actions run 47846920743 başarılı. Bu test hazırlanırken ayrı tek-kanal tuval yük koşusu da aynı makinede çalıştı; uzun koşu raporunda bu eşzamanlı çalışma belirtilecek.

## Aşama 10e — tuval patch akışı 30 dakika yük ve geri dönüş

Başlangıç commit'i a405b9e olan koşu tamamlandı: 36.000 kabul edilmiş komut/3.600.000 eksiksiz teslimat, 30 dk 7,618 sn, 19,916 olay/sn; p95 20 ms/p99 32 ms. SSE gövde sayacı 2,205 GiB. Source ve yeni dosyaya geri yüklenen SQLite bütünlüğü, 36.000 event/action, 3.072 piksel, eşit piksel içeriği ve tekrar olay reddi doğrulandı. Heap/RSS ve per-window loop grafiği üretildi ve görsel olarak incelendi. Ayrıntılı [rapor ve ham kanıtlar](reports/2026-12-07-canvas-load.md) eklendi.

İş yükü sınırı açıkça kaydedildi: mevcut üretici aynı kırmızı/mavi deseni tekrar ediyor; 32.928 işlem aynı renge yeniden boyama. Bu kabul edilmiş işlem/akış testidir; her olayda gerçekten renk değiştiren uzun koşu iddiası değildir. İlk dakikalardaki eşzamanlı kısa test/kurulum işlemleri de raporda belirtildi. 24 saat ve hedef barındırma doğrulaması bekliyor.

Kurulum bağımsız kontrolünde yazılamayan varsayılan npm cache'i yerine `/workspace/.cache/birlikte-npm` kullanılarak kilitli kurulum, 72 Node testi, gerçek site/OBS smoke'u ve `npm run dev` sağlık/HTML/persistans kontrolleri geçti; tracked dosyalar değişmedi. Tekrarlanabilir install/start talimatları ve resmî TikTok doküman alanları ortam taslağına kaydedildi. Taslak henüz yayımlanmadı; normal HTTPS denemeleri proxy CONNECT 403 almaya devam ediyor, uygunluk incelemesi tamamlanmış sayılmıyor.

## Gerçek renk değişimli yük üretimi ve döngü kontrolü

Üretici her tuval geçişinde renkleri tersine çeviriyor. Worker önceki/yeni değeri bağımsız karşılaştırıp changedPaintActions sayıyor; eksik değişim başarısız sonuç veriyor. Geçmiş raporlar kendi sabit desen sınırlamalarıyla korundu.

Hızlandırılmış 32 sn/tek okuyucu/100 olay-sn kontrolü 3.200 kabul edilmiş gerçek değişim ve eksiksiz teslimat üretti; ancak p95 1.760 ms ile gecikme hedefinde BAŞARISIZ oldu. Ham [başarısız probe](reports/2026-12-07-canvas-100eps-probe.json) saklandı; test eşiği değiştirilmedi veya sonuç başarıya çevrilmedi. Bu hız ürünün 20 olay-sn başlangıç hedefinden yüksektir.

Ardından hedefte 160 sn/100 okuyucu/20 olay-sn döngü kontrolü geçti: 3.200 kabul edilmiş gerçek piksel değişimi, 320.000 eksiksiz teslimat, 19,924 olay/sn, p95 15 ms/p99 23 ms, bekleyen yok. SQLite LAG kontrolünde aynı renge yeniden boyama 0; yeniden boyanan (1,0) koordinatında renk sırası kırmızı→mavi. [Ham hedef kontrolü](reports/2026-12-07-canvas-color-cycle.json). Bu 160 saniyelik sonuç ayrı bir 30 dakika veya 24 saat koşusu sayılmaz. 72/72 Node testi ve `git diff --check` başarılı; uygulama UI'si değişmediği için tarayıcı paketi tekrar çalıştırılmadı. Önceki rapor commit'inin CI run 47853786933 sonucu ayrıca başarılı.

## İndirilen demo dosyasında pano kontrolü

Tarayıcı paketine gerçek `file://` demo açılışı, dış HTTP isteği olmaması, dar ekranda dört bölüm, çok dilli komut rehberi ve komutun ayrı izinli sekmeden gerçek panoda okunması kontrolü eklendi. Modern Clipboard API'si demo sekmesinde kaldırılarak legacy kopyalama yolu kullanılıyor. Yerel yönetilen Chromium ilk dosya açılışını ERR_BLOCKED_BY_ADMINISTRATOR ile reddetti; dosya testi burada çalıştırılamadı. Bu özel yerel politika durumu skip olarak raporlanır; GitHub Actions'ta aynı durum skip edilmez ve test zorunlu kalır.

Yerel tarayıcı paketi: 11 geçti, 1 yönetici politikası nedeniyle çalıştırılamadı, 0 başarısız. Dosyadan pano sonucu GitHub Actions tamamlanmadan doğrulandı sayılmayacak. Uygulama kodu değişmedi; süren gerçek renk değişimli yük koşusu önceki worker sürümüyle devam ediyor. Saat kaynaklı test ekran görüntüsü değişimi commit'e alınmadı.

Dosya kontrolünün CI doğrulaması: commit 078114c için [GitHub Actions run 47856795075](https://github.com/1BurakOzturk/Tiktok-W-Place/actions/runs/47856795075) başarılı. API'den Node, tarayıcı paketi ve demo üretim adımlarının üçü de success olarak doğrulandı. Dosya testindeki yerel skip dalı GITHUB_ACTIONS=true iken kullanılamaz; CI'da test zorunludur. Ayrıntılı run log arşivi indirmesi ayrı ağ alanında Forbidden aldı; log içeriğinin okunduğu iddia edilmez. Yerel 11 geçti/1 politika engeli sonucu ile CI başarısı ayrı kayıtlardır; gerçek telefon doğrulaması değildir.

## Ekonomik barındırma seçenekleri

Kullanıcı mevcut sunucu/alan adı olmadığını ve ekonomik başlanmasını istediğini belirtti. Tek kanallı pilot için 2 vCPU/4 GB/kalıcı SSD Linux VPS başlangıç önerisi, Hetzner/Railway/Render adayları, bakım sorumluluğu, doğrulanacak teklif maddeleri ve gerçek hedefe çıkış sırası [HOSTING-PLAN.md](HOSTING-PLAN.md) dosyasına yazıldı. Hiçbir satın alma/hesap oluşturma yapılmadı. Önceki ölçümden türetilen ~0,8 TB/hafta sabit 100 web izleyicisi/20 olay-sn senaryosu trafik bütçesine eklendi; kullanıcı sayısı garantisi veya gerçek fatura sayılmadı.

Fiyat sayfalarının üçü de normal HTTPS'te proxy CONNECT 403 aldı; güncel rakamlar uydurulmadı. Mevcut taslak alanları korunarak beş resmî sağlayıcı alan adı ağ taslağına kaydedildi; etkinleşme/yayım doğrulanmadı. Kod değişmedi; doküman bağlantıları ve `git diff --check` kontrol edildi. Gerçek renk değişimli uzun koşu devam ediyor.

## Aşama 10f — her komutta gerçek değişimli 30 dakika

Başlangıç commit'i ec4af97: 36.000 komut = 36.000 gerçek piksel değişimi; 3.600.000 eksiksiz teslimat, 30 dk 7,980 sn, 19,912 olay-sn, p95 21 ms/p99 37 ms. SSE gövdesi 2,245 GiB. SQLite LAG kontrolü aynı renge yeniden boyama 0; tüm günlük replay'i kaynak görüntüyle aynı. Gerçek yedek→yeni dosyaya geri dönüşte bütünlük, 36.000 kayıt ve piksel içeriği korundu, tekrar olay reddedildi. [Ham veriler, metrik grafiği ve rapor](reports/2026-12-07-changing-canvas-load.md). Grafik açılıp görsel olarak incelendi; yeni uygulama değişikliği yapılmadı.

Hosting planındaki sürekli trafik senaryosu bu ölçümle ~0,8 TB/hafta ve ~3,5 TB/30 gün olarak güncellendi. Sıkıştırma/başlıklar/arşivler hariç; gerçek trafik katılıma bağlıdır. 100 olay-sn başarısız sonucu korundu. Son doküman commit'i 144309a için CI run 47860960631 ayrıca başarılı. Bu rapor adımında JSON/sayımlar/replay/restore ve `git diff --check` doğrulandı; uygulama değişmediği için paketler tekrar çalıştırılmadı.

Bağımsız yerel geliştirme kontrolleri tamamlandı. Bir sonraki yayınlama/24 saat doğrulaması için hedef barındırma, HTTPS/kalıcı disk ve işletim kurulumu gerekir. Kullanıcı ekonomik başlangıç istedi; sağlayıcı teklifleri mevcut ağ erişimiyle henüz okunamıyor. Ortam ağ taslağının etkinleşmesi, LIVE erişimli hesap ve gerçek cihaz/OBS/politika kontrolü dış önkoşullar olarak açık kaldı. Tüm yol haritası veya haftalık kamu yayını tamamlandı sayılmaz.
