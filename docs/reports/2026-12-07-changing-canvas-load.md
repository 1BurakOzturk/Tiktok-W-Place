# Her komutta renk değiştiren tuval: 30 dakika sonucu

Sonuç: **100 yerel SSE okuyucusu / hedef 20 olay-sn koşusu geçti**. 36.000 komutun tamamı gerçek piksel değeri değişimi üretti. Bu, gerçek TikTok veya hedef hosting pilotu değildir.

## Koşu

- Başlangıç: 7 Aralık 2026 **18:34:07 Türkiye saati** (Europe/Istanbul; ham rapor: 15:34:07.303 UTC).
- Başlangıç commit'i: `ec4af97a6a698f61f86a4a60bfc26c65a601a2c9`.
- Komut: `node scripts/load-test.cjs 1800 100 20 canvas`.
- Node v24.22.3 / Linux x64 Cloud; ayrı worker, dosyalı SQLite ve aynı makinede HTTP okuyucuları.
- `alternating-canvas-passes`: koordinatlar 64×48 alanı gezer, her geçişte kırmızı/mavi desen tersine döner. Her olay ayrı sentetik kullanıcıya aittir; bu gerçek katılımcı davranışı modeli değildir.
- Worker önceki/yeni pikseli kontrol etti. Ayrıca disk günlüğü bağımsız olarak tekrar taranıp aynı renge yeniden boyama sayısı ve son tuval doğrulandı.
- İlk bölümde aynı makinede tarayıcı kontrolleri ve geliştirme/CI kontrol komutları da çalıştı; ayrılmış benchmark makinesi değildir. Sonradan eklenen test/dokümanlar çalışan worker'ın kodunu değiştirmedi.

## Ölçüm

| Ölçüm | Sonuç |
| --- | ---: |
| İş yükü süresi | 1.807,980 sn (30 dk 7,980 sn) |
| Hedef / gerçekleşen hız | 20 / 19,912 olay-sn |
| Gönderilen / kabul edilen komut | 36.000 / 36.000 |
| Gerçek piksel değişimi | 36.000 |
| Aynı renge yeniden boyama (SQLite kontrolü) | 0 |
| Beklenen / alınan teslimat | 3.600.000 / 3.600.000 |
| Bitişte bekleyen olay | 0 |
| p50 / p95 / p99 | 13 / 21 / 37 ms |
| Alınan SSE gövdesi | 2.410.379.800 bayt (2,245 GiB) |
| RSS başlangıç / son / örneklenen tepe | 36,56 / 204,04 / 211,69 MiB |
| Örneklerde heapUsed min / max | 6,76 / 86,75 MiB |
| Bellek örneği | 181 |
| Araç hata sonucu | Yok |

Her okuyucuda revizyon tabanı, içerik sürümü sırası ve komut teslimatı kontrol edilir. Gecikme ana süreçte gönderimden IPC, SQLite commit ve yerel HTTP okuyucusuna kadardır. TikTok dış gecikmesi veya tarayıcı çizimi dahil değildir. Hedefin en az %95'i hız ve p95 ≤1 sn koşulları sağlandı. İlk snapshot ve yalnızca tur durumu değişen çerçeveler komut teslimat sayısına dahil değildir.

![Bellek ve pencere bazlı olay döngüsü ölçümü](2026-12-07-changing-canvas-metrics.png)

Heap ve RSS dalgalanır; 30 dakika bellek sızıntısı olmadığını veya haftalık sürekliliği kanıtlamaz. RSS tepe alanı 10 saniyelik örnekler arasındaki en büyük değerdir. Alt grafik her 10 saniyelik pencerenin loop p99'udur (20 ms çözünürlük). Pencerelerdeki en yüksek p99 114,95 ms, ölçülen max 237,63 ms; bunlar tüm koşunun uçtan uca SSE p99'u değildir. CPU/bellek alanları worker'a aittir; okuyucu/üretici sürecinin kaynakları dahil değildir.

## Veri ve geri dönüş kanıtı

Kaynak SQLite `integrity_check=ok`. 36.000 event/action, `contentVersion=36000`, 3.072 son piksel ve üç tamamlanmış tur doğrulandı. Her koordinat için önceki renk SQLite LAG ile karşılaştırıldı: 36.000 değişim, 0 aynı renge yeniden boyama. Tüm action günlüğünün tekrar oynatımı kaynak son tuvalle aynı çıktı.

`backup-all.cjs` ile gerçek paket üretildi; `database.cjs restore` ile yeni dosyaya geri açıldı. Yeni dosyanın bütünlüğü/sayımları ve piksel içeriği kaynakla aynıydı. İlk olay yeniden gönderilince `duplicate` döndü. Harici yedek sağlayıcısı ve üretim felaket kurtarma süresi bu koşuya dahil değildir.

Kanıtlar: [ham yük raporu](2026-12-07-changing-canvas-load.json), [bağımsız replay/geri dönüş kontrolü](2026-12-07-changing-canvas-recovery.json).

## Kapasite ve yayınlama sınırı

[Ayrı 100 olay-sn / tek okuyucu probe](2026-12-07-canvas-100eps-probe.json) p95 1.760 ms ile başarısızdı. Mevcut sonuç 20 olay-sn başlangıç hedefini doğrular; 100 olay-sn kapasitesi veya farklı hosting donanımı sonucu sayılmaz. Kanal başına 100 bağlantı sınırı artırılmadı.

Bu trafik sürekli sürerse sıkıştırma ve protokol başlıkları hariç yaklaşık **0,8 TB/hafta veya 3,5 TB/30 gün** SSE gövdesi oluşur. Gerçek izleyici ve komut sıklığına bağlıdır; [ekonomik hosting planında](../HOSTING-PLAN.md) ağ kotası bu yüzden ayrıca kontrol edilir.

Hedef hosting/HTTPS, uzun süreli çoklu kanal toplam yük, 24 saat dayanıklılık, gerçek LIVE/güncel koşullar, fiziksel mobil/OBS ve gözetimli pilot henüz yapılmadı. Bir sonraki 24 saat/pilot hedefte HTTPS/kalıcı disk ve işletim kurulumu sonrasında çalıştırılacak. Ücretli oy veya doğrulanmamış destekçi sıralaması açılmadı.
