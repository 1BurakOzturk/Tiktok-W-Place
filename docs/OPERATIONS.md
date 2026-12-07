# Yayın işletim taslağı

Bu belge bir kurulum taslağıdır; seçilmiş/kurulmuş üretim barındırması veya tamamlanmış pilot kaydı değildir. Hediye ekonomisi kapalıdır. Gerçek TikTok, mobil cihazlar ve güncel platform kuralları ayrıca doğrulanmalıdır.

## Süreç ve disk

Node.js 24 ve Chromium gereklidir. `npm ci`, `npm test`, `npm run test:ui` kurulum kontrolüdür. Başlatma: `npm run dev`; otomatik yeniden başlatan bir servis yöneticisinde asıl komut `node --env-file-if-exists=.env server/index.cjs`, çalışma dizini repo kökü olmalıdır. SIGTERM/SIGINT bağlantıları kapatır. Servis yöneticisi ana Node sürecini ve arşiv worker çocuklarını aynı süreç grubunda yönetmelidir.

Tek Node süreci kullanın. Bellekteki admin oturumları, SSE bağlantıları ve TikTok bağlantıları nedeniyle birden fazla uygulama kopyası henüz desteklenmez. Tek süreçte en fazla sekiz kanal desteklenir; her kanalın ayrı SQLite dosyası vardır. Yeniden başlatmada admin tekrar giriş yapar; izleyiciler SSE'ye yeniden bağlanır. SQLite yerel kalıcı diskte olmalıdır; geçici container diski veya paylaşılan ağ diski kullanmayın.

`DATABASE_PATH` veya çoklu kanal için `CHANNEL_DATA_DIR` kalıcı diske işaret etmelidir. `.env`, veritabanları, WAL/SHM dosyaları, yedekler ve hash dosyaları web kökünden sunulmaz. Ayrı düşük yetkili servis kullanıcısı, özel dizin izinleri ve disk kota/boş alan izlemesi gerekir. Arena arşivi headless Chromium çalıştırır; sunucuyu ayrı bir container/VM sınırında tutun. Şu an renderer sandbox kapalı çalışır; dış istekler ve sayfa JavaScript'i renderer içinde engellenir.

## HTTPS ve yönlendirme

Kamu alan adında TLS sonlandıran reverse proxy kullanın. Node portunu doğrudan internete açmayın; güvenlik duvarında yalnızca proxy erişsin. Proxy orijinal Host'u korumalı, `X-Forwarded-Proto: https` değerini kendi belirlemeli ve istemciden gelen bu başlığı temizlemelidir. `ADMIN_SECURE_COOKIE=1` kullanın; owner/moderator hash'lerini güvenli runtime ayarında sağlayın. Şifre/hash'leri Git'e veya destek mesajına koymayın.

`/api/events` ve `/c/*/api/events` için proxy buffering kapalı olmalı; bağlantı idle timeout'u 15 saniyelik heartbeat'ten uzun (örneğin 60 saniye veya üstü) olmalıdır. SSE'yi önbelleğe almayın. HTTP/1.1 upstream keep-alive desteklenmelidir. JSON ve admin uç noktalarını da cache'lemeyin. İlk HTTP kontrolünden sonra gerçek HTTPS alan adında login/CSRF, SSE, yeniden bağlanma ve dosya indirmelerini tekrar test edin.

## Sağlık ve hata izleme

- `GET /healthz`: süreç HTTP isteğine yanıt verebiliyorsa 200 `{"status":"ok"}`. Veritabanını veya TikTok'u doğrulamaz.
- `GET /readyz`: çalışma zamanı/sezon varlığı ve her ilgili SQLite oturumunun okunabilirliğini kontrol eder; sorun varsa 503 `{"status":"unavailable"}`. Çoklu kökte tüm kanallar, `/c/ID/readyz` üzerinde yalnızca o kanal kontrol edilir. Bellek içi test oyununda disk kontrolü yoktur.
- Bu kontroller diske yazılabilirliği, boş alanı, yedek güncelliğini, Chromium'u, gerçek TikTok bağlantısını veya uzun süreli güvenilirliği kanıtlamaz. Bunları ayrı izleyin. TikTok kopunca site ve arşiv hizmet vermeye devam edebilir; sırf bu yüzden süreç yeniden başlatılmamalıdır.
- Beklenmeyen HTTP hata yanıtları 500 ve genel hata metnidir; exception/hesap/dosya yolu istemciye verilmez. Sunucuda sabit `HTTP request failed` kaydı oluşur. 5xx oranı, probe başarısızlığı, süreç yeniden başlatmaları, RSS/bellek, disk alanı ve yedek yaşı için işletim alarmı kurun. Olay yorumlarını/kimliklerini genel log'a eklemeyin.
- Kanal başına 100 SSE bağlantısı sınırı vardır. Fazlası 503 alır; 1 MB'ı aşan yazma kuyruğu olan yavaş istemci kapatılır. Bu sınır yük ölçümü tamamlanmadan yükseltilmemelidir.

## Yedek ve geri dönüş

Her kanalın dosyasını ayrı yedekleyin. Canlı SQLite dosyasını sıradan dosya kopyasıyla taşımak yerine mevcut komutu kullanın:

```sh
node scripts/database.cjs backup .runtime/game.sqlite .runtime/backups/unique-backup.sqlite
```

Hedef yeni olmalıdır. Komut bütünlük/şema kontrolü yapar ve SQLite `VACUUM INTO` ile tutarlı kopya üretir. Komut kendi başına zamanlama, şifreleme, harici depolama veya saklama politikası kurmaz. İlk pilot için öneri: saatte bir yedek, günlük harici şifreli kopya, yedi günlük dönüşüm; gerçek RPO/RTO ve gizlilik saklama süresi operatör tarafından kararlaştırılmalıdır. Aynı disk üzerindeki yedek disk kaybına karşı korumaz.

Geri dönüşte yayın/uygulama sürecini durdurun, son veriyi ayrıca koruyun ve yeni hedefe geri yükleyin:

```sh
node scripts/database.cjs restore .runtime/backups/unique-backup.sqlite .runtime/restored.sqlite
```

Tek kanalda `DATABASE_PATH` yeni hedefi göstermelidir. Çoklu kanalda yeni `CHANNEL_DATA_DIR` altında her kanalın aynı kimlikli `.sqlite` dosyasını hazırlayın. Eski dizini silmeyin. Sonra uygulamayı açın; `/readyz`, doğru sezon/puan/piksel, moderasyon ve arşiv indirme kontrolü yapın. Geri yükleme sonrası yeniden gelen olayların kimlikleri korunmuş olmalıdır. Kod sürümü geri alınacaksa veritabanı şeması uyumunu kontrol edin; eski kod yeni şemayı kabul etmeyebilir. Üretim verisi üzerinde şema düşürme yapılmaz.

## Pilota çıkış sırası

1. Yerel testler ve gerçek hedefte HTTPS/kalıcı disk kontrolleri.
2. Ayrı test verisinde 100 izleyici + 20 olay/sn / 30 dakika yük ölçümü; p95 yerel olay→SSE ≤1 sn hedefi. Bu TikTok gecikmesi değildir.
3. Süreç sonlandırma/yeniden başlatma ve yedekten geri dönüş tatbikatı; en az 24 saat dayanıklılık ölçümü.
4. Gerçek hesap, LIVE erişimi, resmi kural incelemesi, iPhone/Android/TikTok içi tarayıcı ve OBS kontrolü.
5. Gözetimli kısa pilot; sonuçları kaydettikten sonra haftalık sezona geçiş.

Henüz kamu alan adı/hosting, yedek zamanlayıcısı veya alarm hizmeti kurulmadı. Cloud kişisel önizlemesi kalıcı kamu yayını yerine geçmez.

## Tekrarlanabilir yerel yük aracı

```sh
# Varsayılan: 1800 saniye, 100 izleyici, 20 olay/sn, arena
npm run test:load
# Aynı yük tuvalde
npm run test:load -- 1800 100 20 canvas
# Kısa araç kontrolü; dayanıklılık sonucu sayılmaz
npm run test:load -- 2 100 20 arena
```

Araç her çalıştırmada `.runtime/load-*` altında ayrı SQLite ve JSON raporu oluşturur, yalnızca loopback üzerinde rastgele port açar ve TikTok'a bağlanmaz. Server ayrı çocuk süreçtir; üretici ve HTTP SSE okuyucuları ana süreçtedir. Olaylar IPC ile gerçek `Game.ingest`/SQLite yoluna girer; gecikme gönderimden yerel HTTP istemcisinin okumasına kadar ölçülür. Her istemcide içerik sürümü sırası ve toplam teslimat sayısı doğrulanır. `progress.json` 10 saniyede bir, `report.json` bitişte yazılır; eksik teslimat, reddedilen olay veya p95>1 sn sonucu başarısız yapar. En az 60 saniyelik koşuda üretilen hız hedefin %95'inin altına düşerse de başarısız olur. RSS örnekleri ayrı server sürecine aittir; istemci/üretici belleği dahil değildir. 10.001 ms ve üstü histogramın son kovasında toplanır.

Bu araç tarayıcı çizimini, internet/proxy gecikmesini, gerçek TikTok'u, yavaş istemcilerin tüm davranışlarını veya çoklu kanal toplam kapasitesini ölçmez. Başarılı tek bir koşu üretim kapasitesi garantisi değildir. Uzun testte ilerleme dosyası durursa süreç ve ortam bağlantısını kontrol edin; tamamlanmış rapor olmadan başarı ilan etmeyin. Test SQLite'ını üretim veri yoluna taşımayın; inceleme bitince ilgili test dizini silinebilir.

## Tüm kanalları tek çalıştırmada yedekleme

```sh
node scripts/backup-all.cjs --single .runtime/game.sqlite .runtime/backups
node scripts/backup-all.cjs --channels .runtime/channels .runtime/backups
```

Her çağrı yeni ve özel izinli `backup-*` dizini oluşturur. Çoklu kipte dizindeki 1–8 geçerli kanal `.sqlite` dosyası alınır; WAL/SHM ve alt dizinler kaynak olarak kullanılmaz. `.sqlite` adlı symlink/dizin veya geçersiz kanal dosya adı reddedilir. Her veritabanı SQLite yedek komutundan geçirilir, kopyası `integrity_check` ile açılır ve sınırlı bellekle SHA-256 özeti hesaplanır. `manifest.json` dosya boyutlarını, özetleri ve başlangıç/bitiş zamanını tutar.

Yalnızca `complete: true` manifesti olan paket tamamlanmıştır. Hata halinde eksik paket inceleme için bırakılır, komut sıfır dışı kodla çıkar. Her veritabanı kendi içinde tutarlıdır; farklı kanallar aynı anda alınmadığından paket kanallar arasında atomik bir anlık görüntü değildir. Kaynak oyun süreçlerini kapatmak gerekmez; geri yükleme için süreçleri durdurmak gerekir. Çoklu geri yüklemede manifestteki adları koruyun ve her dosyayı mevcut `database.cjs restore` komutuyla yeni veri dizinine açın. Tekli kipin dosyası `game.sqlite` adını alır.

Bu komut zamanlayıcı veya harici kopyalama kurmaz, eski yedekleri silmez. Barındırma seçilince servis zamanlayıcısının bu komutun çıkış kodunu ve manifestini kontrol etmesi, harici şifreli kopyayı doğrulaması ve kararlaştırılan saklama politikasını uygulaması gerekir.

Yeni koşuların `memorySamples` kaydında RSS yanında worker'ın `usage` (heapUsed/heapTotal/external/arrayBuffers, bayt), `cpu` (user/system, süreç başlangıcından beri birikimli mikrosaniye) ve `loopDelay` ölçümleri bulunur. `external`, ArrayBuffer belleğini de içerdiğinden bu alanlar toplanarak yeni bir toplam üretilmez. Olay döngüsü histogramı 20 ms çözünürlüklüdür; p99/max her 10 saniyelik pencereye aittir ve sonraki pencerede sıfırlanır. Bunlar tüm koşunun p99'u veya uçtan uca SSE gecikmesi değildir. İlk örnekte yeterli zamanlayıcı örneği yoksa loopDelay null olur. RSS tepe alanı, alınan örnekler arasındaki en büyük değerdir; anlık OS tepesini garanti etmez. Önceden başlamış koşulara bu yeni alanlar geriye dönük eklenmez.

## Canlı değişiklik protokolü

Site ve OBS `/api/events?patch=1` kullanır. İlk bağlantı ve her yeniden bağlantı tam kamu snapshot'ı alır. Sonraki çerçeveler önceki revizyona bağlı değişikliklerdir: değişen genel alanlar, piksel ekleme/güncelleme ve silmeleri. Eksik/yanlış revizyon veya geçersiz çerçevede istemci akışı kapatıp yeni bağlantının tam durumuyla yeniden eşitlenir. Güncel durumu birleştiren ortak modül `live-state.js` dosyasıdır; piksel haritasını yerinde günceller. `/api/state` ve parametresiz `/api/events` tam snapshot biçimini korur. Tam ve patch istemcileri aynı kanal başına 100 bağlantı sınırını paylaşır.

Yük aracı da gerçek siteyle aynı patch akışını birleştirerek kontrol eder. Yeni raporların `receivedBodyBytes` alanı tüm okuyucuların aldığı SSE gövde baytlarını (ilk snapshot ve heartbeat dahil) sayar; HTTP/TCP başlıkları veya TLS maliyeti değildir. Eski raporlarda bu alan yoktur. İlk tam aktarım hâlâ tuval boyutuyla büyür; protokol bağlantı kopmasının ardından kaçırılan durumları parça parça oynatmak yerine güncel tam durumu alır.

İki kanalda toplam 200 eşzamanlı patch bağlantısı ve aynı olay kimliklerinin izolasyonu kısa HTTP testinde doğrulandı (`tests/channels.test.cjs`). Bu kontrol kanal başına 100 sınırının birbirinden bağımsız olduğunu gösterir; 200 istemciyle sürekli 40 olay/sn veya sekiz kanal toplam yükü için kapasite sonucu değildir.

Tuval yük üreticisi artık her 3.072 koordinatlık geçişte renkleri tersine çevirir. `changedPaintActions` worker'da komuttan önceki piksel rengiyle kabul edilen yeni rengi karşılaştırır; tuval koşusunda bu sayı kabul edilen komut sayısından farklıysa koşu başarısızdır. `workload: alternating-canvas-passes` yeni davranışı belirtir; eski raporlar geriye dönük değiştirilmez. İlk yerleştirme de bir piksel değeri değişimidir.

Döngü kontrolünde 160 sn / 100 bağlantı / 20 olay-sn ile 3.200 gerçek değişim ve eksiksiz teslimat doğrulandı. Ayrı, tek okuyuculu 100 olay-sn hızlandırılmış kontrol p95 gecikme sınırını geçemedi (1.760 ms); bu makine için 100 olay-sn kapasitesi iddia edilmez. Her iki ham sonuç [rapor dizininde](reports/) tutulur. Komut argüman aralığı, donanımın her hızda hedefi karşılayacağı garantisi değildir.
