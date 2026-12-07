# Arena: 30 dakika yerel yük ve geri dönüş sonucu

Sonuç: **bu koşunun teslimat/hız/gecikme kontrolleri geçti**. Gerçek TikTok, üretim barındırması ve 24 saat dayanıklılık doğrulaması değildir.

## Koşu

- Araç başlangıç kaydı: 2026-12-07 14:08:51.530 UTC.
- Koşu başlangıcındaki commit: `68a0457fcb177eff83908e7f4d84a74ca27a26cb`.
- Komut: `node scripts/load-test.cjs 1800 100 20 arena`.
- Node v24.22.3, Linux x64, Cloud ortamı. Sistem 5 mantıksal CPU bildirdi; ayrılmış üretim kapasitesi olarak yorumlanmaz.
- Ayrı çocuk server süreci, gerçek dosyalı SQLite, 100 loopback HTTP SSE okuyucusu. Üretici/okuyucular aynı makinede ayrı ana süreçtedir.
- Her olay ayrı sentetik kullanıcı kimliğiyle `!vote tr` gönderdi. Bu, 100 gerçek TikTok kullanıcısının davranış modeli değildir. Hediye/takip, başka tema veya tuval ölçülmedi.
- Koşunun ilk bölümünde aynı makinede kısa Node/tarayıcı testleri ve geliştirme komutları da çalıştı. Makine yalnızca benchmark'a ayrılmadı. Sonradan pushlanan başlangıç düzeltmesi önceden çalışan worker'a yüklenmedi.

## Ölçüm

| Ölçüm | Sonuç |
| --- | ---: |
| İş yükü süresi | 1.807,612 sn (30 dk 7,612 sn) |
| Hedef / gerçekleşen olay hızı | 20 / 19,916 olay/sn |
| Gönderilen / kabul edilen olay | 36.000 / 36.000 |
| Beklenen / alınan teslimat | 3.600.000 / 3.600.000 |
| Bitişte bekleyen olay | 0 |
| p50 / p95 / p99 | 6 / 10 / 19 ms |
| Server RSS başlangıç / son / tepe | 36,23 / 173,84 / 174,30 MiB |
| Bellek örneği | 181 |
| Araç hata sonucu | Yok |

Gecikme ana süreçteki gönderim zamanından IPC, SQLite commit ve yerel SSE okuyucusuna ulaşmaya kadar ölçülür. Tarayıcı çizimi ve TikTok sağlayıcısından alınma süresi dahil değildir. Her okuyucuda içerik sürümü sırası ve eksiksiz teslimat sayısı kontrol edildi. Hız en az hedefin %95'i ve p95 ≤1 sn çıkış koşulları sağlandı.

![Server RSS zaman serisi](2026-12-07-arena-memory.png)

Tablodaki tepe, 10 saniye aralıklı örneklerin en büyüğüdür; aradaki anlık tepeyi garanti etmez. RSS ilk bölümde dalgalanarak ve basamaklar halinde büyüdü; yaklaşık 11. dakikadan sonra 167–174 MiB aralığında seyretti. Bu örnekler heap kullanımını/GC'yi ayrı ölçmediği için neden hakkında kesin karar verilmez. “Bellek sızıntısı yok” veya haftalık kararlılık sonucu çıkarılmaz. Daha uzun koşuda heap/external bellek örnekleri de alınmalıdır.

## Disk ve yedekten geri dönüş

Worker kapandıktan sonra kaynak SQLite `integrity_check=ok`, 36.000 `events`, 36.000 `actions`, `contentVersion=36000` ve tamamlanan üç tur doğrulandı. Ardından gerçek `backup-all.cjs --single` ile özel yeni paket üretildi; `database.cjs restore` ile başka yeni dosyaya geri açıldı. Kopyada aynı sayımlar ve bütünlük korundu; `load-1` olayı yeniden gönderildiğinde `duplicate` olarak reddedildi. Gerçek sunucu felaket kurtarma süresi veya harici yedek erişimi ölçülmedi.

Ham kanıtlar: [araç JSON raporu](2026-12-07-arena-load.json), [geri dönüş kontrolü](2026-12-07-arena-recovery.json).

## Kalan çıkış koşulları

Tuval modu ve çoklu kanal toplam yükü, yavaş istemci senaryolarının tamamı, 24 saat dayanıklılık, gerçek HTTPS/proxy ve internet istemcileri, gerçek TikTok olayları, fiziksel telefon/OBS ve gözetimli pilot bekliyor. Kanal başına 100 bağlantı sınırı bu sonuçla yükseltilmedi. Son uygulama düzeltmesinin yerel 65 Node + 10 tarayıcı testi ve GitHub Actions run [47840423070](https://github.com/1BurakOzturk/Tiktok-W-Place/actions/runs/47840423070) ayrıca başarılıdır; bunlar bu yük raporundan farklı doğrulamalardır.
