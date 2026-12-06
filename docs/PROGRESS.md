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
