# Tuval: 30 dakika patch akışı ve geri dönüş sonucu

Sonuç: **tanımlı iş yükünün teslimat/hız/gecikme kontrolleri geçti**. Koşu yerel ve sentetiktir; gerçek TikTok veya kamu barındırma doğrulaması değildir.

## Koşu ve veri sınırı

- Başlangıç: 2026-12-07 14:51:39.724 UTC. Başlangıç commit'i: `a405b9e55fbacdc18c3f34f0bf9d1ea3f567539e`.
- Komut: `node scripts/load-test.cjs 1800 100 20 canvas`.
- Node v24.22.3, Linux x64 Cloud. Ayrı server worker, dosyalı SQLite ve aynı makinede 100 loopback HTTP SSE okuyucusu.
- Site/OBS ile aynı `/api/events?patch=1` protokolü ve ortak reducer kullanıldı. İlk snapshot sonrası revizyon sırası, birleştirme ve kabul edilmiş komut teslimatı kontrol edildi.
- İlk bölümde aynı makinede kısa Node testleri, iki kanal/200 bağlantı testi, kilitli npm yeniden kurulumu ve tarayıcı smoke kontrolü de yapıldı. Ayrılmış benchmark makinesi değildir. Çalışan worker'a daha sonraki dosya değişiklikleri yüklenmedi.
- Her komut ayrı sentetik kullanıcı kimliğiyle sıradaki koordinatı boyadı. Üretici 3.072 koordinatta sabit kırmızı/mavi şerit desenini tekrarlar: 3.072 ilk yerleştirme, 32.928 aynı renge yeniden boyama vardır. Her komut/revizyon/geçmiş kaydı işlenmiştir; her olayda farklı renk uygulanan yük ayrıca doğrulanmalıdır. Bu test 100 gerçek kişinin katılım davranışı değildir.

## Ölçüm

| Ölçüm | Sonuç |
| --- | ---: |
| İş yükü süresi | 1.807,618 sn (30 dk 7,618 sn) |
| Hedef / gerçekleşen hız | 20 / 19,916 olay/sn |
| Gönderilen / kabul edilen komut | 36.000 / 36.000 |
| Beklenen / alınan komut teslimatı | 3.600.000 / 3.600.000 |
| Bitişte bekleyen olay | 0 |
| p50 / p95 / p99 | 13 / 20 / 32 ms |
| Toplam alınan SSE gövdesi | 2.367.145.300 bayt (2,205 GiB) |
| Server RSS başlangıç / son / örneklenen tepe | 36,61 / 199,77 / 208,33 MiB |
| Örneklerde heapUsed min / max | 6,74 / 81,77 MiB |
| Bellek örneği | 181 |
| Araç hata sonucu | Yok |

Gecikme ana süreçte gönderimden IPC + SQLite commit + yerel HTTP okuyucusuna kadardır. Tarayıcı çizimi ve TikTok dış gecikmesi dahil değildir. SSE gövde sayısı ilk tam durum, patch ve heartbeat'i kapsar; HTTP/TCP/TLS maliyeti değildir. Olay teslimat sayısı ilk snapshot veya yalnızca tur durumu değişen çerçeveleri saymaz. Hedef hızın en az %95'i ve p95 ≤1 sn koşulları sağlandı.

![RSS, heap ve olay döngüsü ölçümü](2026-12-07-canvas-metrics.png)

RSS ve heap dalgalandı. 30 dakikalık örnekler bellek sızıntısı olmadığını veya haftalık kararlılığı kanıtlamaz. Alt grafikteki p99 her 10 saniyelik pencereye aittir (20 ms çözünürlük); tüm koşunun SSE p99'u değildir. Pencerelerdeki en yüksek loop p99 72,42 ms, ölçülen loop max 224,53 ms idi. Tepe bellek alanı 10 saniyelik örneklerin en büyüğüdür; anlık OS tepesini garanti etmez. CPU alanları yalnızca worker'ın birikimli mikro-saniye değerleridir; üretici/okuyucu CPU'su dahil değildir.

## Veritabanı ve yedek dönüşü

Worker kapandıktan sonra kaynak bütünlüğü `ok` çıktı. 36.000 event/action, `contentVersion=36000`, 3.072 boyalı koordinat ve üç tamamlanmış tur kontrol edildi. Gerçek `backup-all.cjs` paketi üretildi ve `database.cjs restore` ile yeni dosyaya geri açıldı. Kopyanın pikselleri kaynakla aynı; sayımlar/bütünlük korundu ve ilk olay tekrarında `duplicate` döndü. Harici depodan dönüş veya gerçek felaket kurtarma süresi ölçülmedi.

Kanıt: [ham araç raporu](2026-12-07-canvas-load.json), [geri dönüş kontrolü](2026-12-07-canvas-recovery.json).

## Önceki koşu ve kalan işler

Önceki tam-snapshot koşusu yaklaşık 310 saniyede 4.867 olay (yaklaşık 15,70 olay/sn) kaydedildikten sonra optimizasyon için erken durduruldu. [Kısmi kayıt](2026-12-07-canvas-baseline-partial.json) tamamlanmış 30 dakika testi veya otomatik başarı değildir. İki koşunun ilk bölümlerinde başka yerel işler de çalıştı; saf server kapasitesi için kontrollü bir karşılaştırma sayılmaz. Yeni protokolün örnek bir tek-piksel paketindeki boyut azalması ayrı testte ölçülmüş ve uygulama testleriyle doğrulanmıştır.

Gerçek renk değişimli tekrar yükü, iki kanalda uzun süreli toplam yük, hedef hosting/HTTPS/internet istemcileri ve 24 saat dayanıklılık bekliyor. Gerçek LIVE, güncel kurallar, fiziksel telefon/OBS ve gözetimli pilot da ayrı çıkış koşullarıdır. Bu sonuçla bağlantı sınırı artırılmadı veya ücretli oy etkinleştirilmedi.
