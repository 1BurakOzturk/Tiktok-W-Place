# İlerleme ve doğrulama kaydı

## 6 Aralık 2026 — aşama 1

`npm ci`, 10 Node testi ve 60 rota/boyut içeren tarayıcı paketi yerelde geçti. GitHub run 47687175794 incelendi: kurulum ve Node testleri geçti, Playwright tarayıcı kurulum adımı başarısız oldu; sonraki UI testi çalışmadı. Ham log indirmesi ağ tarafından engellendiği için kesin kurulum hata nedeni bilinmiyor.

CI, Ubuntu runner'daki Google Chrome'u açık bir `CHROMIUM_PATH` ile kullanacak şekilde değiştirildi. Tarayıcının varlığı sürüm komutuyla doğrulanıyor; browser yoksa test atlanmıyor, iş başarısız oluyor. İkinci tarayıcı indirmesi ve sistem paket kurulumu kaldırıldı. Yeni CI sonucu ayrıca takip edilecek.

## Aşama 2 — dış doğrulama bekliyor

Gerçek iPhone/Safari, Android/Chrome ve TikTok uygulama içi tarayıcıya erişim yok. Önceki Chromium testleri bunların yerine sayılmadı. Sonraki bağımsız geliştirmeler devam ediyor.
