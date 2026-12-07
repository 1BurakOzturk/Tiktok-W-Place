# Ekonomik başlangıç için barındırma kararı taslağı

Kullanıcı tercihi: mevcut hosting/alan adı yok; belirlenmiş bütçe sınırı olmadan ekonomik başlanacak. Tarih: 7 Aralık 2026. Henüz sunucu/alan adı satın alınmadı veya kamuya dağıtım yapılmadı.

## İlk öneri

Tek kanallı, gözetimli pilot için **2 vCPU / 4 GB RAM / en az 40 GB kalıcı SSD'li bir Linux VPS** ile başlamak. Node.js 24, Chromium arşiv worker'ı, SQLite ve HTTPS proxy aynı sunucuda çalışır. Bu bir başlangıç boyutudur; mevcut Cloud ölçümü ayrılmış hedef sunucu kapasitesi garantisi değildir. Gerçek hedefte yük ve yeniden başlatma/yedek tatbikatı tekrar yapılmalıdır. İkinci kanal, ilk kanalın pilotundan sonra açılır.

İlk fiyatlandırılacak aday **Hetzner Cloud VPS**; yönetilen servis isteyen kullanıcı için **Railway** ve **Render** alternatifleri karşılaştırılacak. Hetzner'in güncel olarak en ucuz olduğu veya belirli bir paketin şu anda belirli bir fiyatla sunulduğu iddia edilmiyor. Fiyat doğrulaması tamamlanmadan kesin paket ve toplam bütçe seçilmiş sayılmaz.

| Aday | Projeye yaklaşım | Üstlenilecek iş / doğrulanacak koşul |
| --- | --- | --- |
| Hetzner Cloud / Linux VPS | Tek Node süreci ve yerel SQLite için doğrudan kontrol; başlangıçta önerilen kategori | OS güncellemesi, HTTPS, süreç yöneticisi, izleme ve harici yedek işletimi bize ait. RAM/CPU/disk, bölgesel trafik kotası, IPv4, vergi ve yedek ücretleri tekliften doğrulanmalı. |
| Railway / yönetilen uygulama | Sunucu işletim işini azaltan alternatif | Seçilecek planda kalıcı volume, uykuya girmeyen çalışma, uzun SSE bağlantısı, Chromium/child-process ve tek kopya koşulları doğrulanmalı. İşlem/bellek/disk/çıkış trafiğinin toplam faturaya etkisi kontrol edilmeli. |
| Render / yönetilen web servisi | İkinci yönetilen alternatif | Seçilecek serviste kalıcı disk, 7/24 çalışma, SSE/proxy zaman aşımı, Chromium kaynakları ve disk/yedek sınırları doğrulanmalı. Plan fiyatına disk/çıkış trafiği/vergiler dahil mi kontrol edilmeli. |

VPS kategorisi daha fazla işletim sorumluluğu getirir. Yönetilen servislerin seçilmiş güncel plan özellikleri bu tabloda doğrulanmış sayılmaz. Uyuyan veya geçici disk kullanan planlar bir haftalık sürekli oyun için seçilmez.

## Trafik ve gerçek toplam maliyet

Gerçek renk değişimli tuval koşusunda 100 yerel web okuyucusu, hedef 20 olay/sn ve yaklaşık 30 dakika için **2.410.379.800 bayt SSE gövdesi** ölçüldü ([rapor](reports/2026-12-07-changing-canvas-load.md)). Aynı trafik sürekli sürerse yaklaşık:

- 7 günde **0,8 TB**, 30 günde **3,5 TB** gövde trafiği.
- HTTP/TCP/TLS başlıkları, statik dosya/arşiv indirmeleri bu sayıya dahil değil.
- Sıkıştırma kazancı varsayılmıyor; gerçek izleyici sayısı ve komut sıklığıyla trafik değişir.

Bu, 100 TikTok izleyicisi demek değildir; sitede aynı anda 100 açık canlı bağlantı senaryosudur. Sunucu teklifinde ağ kotası ve aşım bedeli RAM kadar önemlidir.

Karşılaştırılacak toplam: aylık sunucu + IPv4 + vergi + doğrulanmış harici yedek depolaması + beklenen trafik aşımı + alan adının yıllık maliyetinin aylık payı. Alan adında ilk yıl kampanyasıyla yenileme bedeli ayrı kontrol edilir. Uygulamadaki “birlikte” tasarım adı kesin marka/alan adı kararı değildir; alan adı uygunluğu kontrol edilmedi.

## İlk kurulacak yapı

```mermaid
flowchart LR
    Viewer[Web ve OBS] -->|HTTPS / SSE| Proxy[HTTPS proxy]
    Proxy --> App[Node 24 - tek süreç]
    TikTok[Doğrulanacak TikTok kaynağı] --> App
    App <--> DB[(Kalıcı SQLite)]
    DB --> Backup[Doğrulanmış yedek paketi]
    Backup --> Offsite[Şifreli harici kopya - kurulacak]
```

İlk izleyici kitlesi Türkiye ise Avrupa bölgesi adaydır; bölge gerçek izleyici/yayıncı konumu ve seçilecek hizmetle netleştirilir. TikTok bağlantısının seçilen veri merkezi IP'sinde kabul edileceği varsayılmaz; kendi LIVE hesabıyla ayrıca doğrulanır.

## Satın alma ve yayına geçiş sırası

1. Kullanıcı kendi TikTok hesabının LIVE açabildiğini doğrular; güncel kurallar ve kabul edilebilir bağlantı yöntemi incelenir. Hesap açılması LIVE erişimini garanti etmez.
2. Resmî güncel tekliflerden fiyat/kalıcı disk/trafik/vergiler/yedek koşulları doğrulanır. İlk pilot aylık ve küçük kaynakla planlanır.
3. Sunucu, alan adı ve işletim sorumluluğu seçilir. Şifre, SSH anahtarı veya token sohbete yazılmaz; güvenli yapılandırma kullanılır.
4. [İşletim planıyla](OPERATIONS.md) HTTPS, kalıcı disk, servis, owner erişimi, yedek zamanlayıcısı ve harici kopya kurulur. `/healthz` ve `/readyz` gerçek hedefte kontrol edilir.
5. Hedefte kısa yük/geri dönüş, ardından 24 saat dayanıklılık ve [cihaz/OBS pilot kaydı](PILOT-ACCEPTANCE.md) tamamlanır.
6. Gözetimli kısa pilot sonucu kaydedilince haftalık sezona geçilir. Hediye karşılığı oy güncel uygunluk kararı bekler.

## Kaynak ve erişim durumu

Resmî kontrol adresleri:

- https://www.hetzner.com/cloud/
- https://docs.hetzner.com/
- https://railway.com/pricing
- https://docs.railway.com/
- https://render.com/pricing

Bu Cloud ortamından üç fiyat sayfasına yapılan normal HTTPS istekleri proxy CONNECT 403 ile engellendi; fiyat içerikleri okunamadı. Resmî GitHub doküman deposu araması tam fiyat kaynağı sağlamadı. Sağlayıcı özellikleri veya 2026 fiyatları tahmin edilerek kesinleştirilmedi.

Mevcut ortam ayarları korunarak `www.hetzner.com`, `docs.hetzner.com`, `railway.com`, `docs.railway.com` ve `render.com` taslağa eklendi. Kaydetme onayı alındı; çalışan ortamın erişimi değişmiş/yayımlanmış sayılmaz. Devam eden yük koşusu bittikten sonra ortam ayarlarında taslağın kaydedilip yayımlanması gerekir. Ardından fiyat erişimi ve teklif karşılaştırması yeniden yapılacaktır.
