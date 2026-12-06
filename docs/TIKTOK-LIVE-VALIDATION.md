# TikTok LIVE bağlantı doğrulama listesi

Durum: **deneysel adaptör testleri var; gerçek yayın doğrulanmadı**. Tarih: 6 Aralık 2026.

## Erişim ve kurallar

Kullanıcı TikTok hesabını henüz açmadı. Bir kullanıcı adı uydurulmadı, başka bir yayıncıya bağlanılmadı. Hesap açılması LIVE erişimini garanti etmez; hesap/bölge uygunluğu TikTok içinde doğrulanmalı.

İncelenecek resmî kaynaklar:
- https://www.tiktok.com/community-guidelines/en/
- https://developers.tiktok.com/products/
- Yayıncı hesabındaki güncel LIVE, hediye ve para kazanma koşulları.

Bu ortamda ilk iki kaynağa yapılan normal HTTPS istekleri proxy CONNECT 403 ile reddedildi; HTTP içerik alınamadı. Güncel kurallar okunmuş/onaylanmış sayılmaz. Ağ kısıtları aşılmadı. `tiktok-live-connector@2.5.0` resmî olmayan, geliştiricisinin üretime hazır diye sunmadığı bir bağlantıdır. Bunun varlığı TikTok izni veya kurallara uygunluk kanıtı değildir.

## Yapılabilen yerel doğrulama

- Yorum/hediye/takip paketleri tür, kullanıcı ve olay kimliği açısından kontrol edilir. Ham provider hataları veya yorumlar loglanmaz.
- İlk geçmiş veri işleme kapalıdır (`processInitialData:false`). Bilinen olay kimlikleri SQLite sayesinde sezon boyunca tekrar işlenmez.
- Paket zamanı varsa 120 saniyeden eski veya 30 saniyeden fazla gelecekteki paketler atılır. Zamanı olmayan paketlerde yaş doğrulanamaz; bunlar geçerli kimlik ve tekrar kontrolüyle işlenir. Bu sınır gerçek yayın gecikmesine göre değerlendirilmeli; varsayılan bir hizmet garantisi değildir.
- Seri hediyelerin yalnızca finali sayılır. Grup kimliği olan bir serinin farklı mesaj kimlikleriyle tekrarlanan finali bir kez sayılır. Hediye karşılığı oy kapalıdır.
- İlk bağlantı için 20 saniye zaman aşımı. Hata sonrası 1 saniye tabanlı üstel geri çekilme, ±%20 jitter, en çok 30 saniye gecikme ve en fazla 5 yeniden deneme. Bağlantı 30 saniye sağlıklı kalırsa hata bütçesi yenilenir. Sık kopup açılma bütçeyi yenilemez.
- 401/403 erişim reddi ve depolama hatasında otomatik tekrar yok. Operatör nedeni çözmeli; açık hata payload'ı API'ye girmez.
- Emekli bağlantı dinleyicileri ayrılır. Kapanış/geç sonuç tekrar oyun işleyemez; gecikmiş açılan provider yeniden kapatılır. Async kapanış hatası yakalanır.
- İstek iptali, zaman aşımı, retry bütçesi, çift sayım, tarih filtresi ve disk hatası fake provider/saat ile test edilir. Bunlar gerçek TikTok sonuçları değildir.

## Gerçek yayın testi — bekliyor

1. Kullanıcı kendi hesabını açar ve LIVE açabildiğini doğrular. Şifre/token sohbete yazılmaz.
2. Güncel resmî koşullar ve bağlantı yönteminin kabul edilebilirliği incelenir. Gerekirse izinli/resmî sağlayıcı seçilir.
3. Ayrı test SESSION_ID ile kısa, gözetimli yayın açılır. Ücretsiz yorumlarla başlanır; oyun hakları ve hediye etkileri önceden açıklanır.
4. En az iki izleyici beş dilde oy/boyama örneği gönderir. Her yorumun tam bir kez yansıdığı kontrol edilir; dil değişimi bekleme süresini aşmamalı.
5. Yayın kapatılıp tekrar açılır; bağlantı durumu ve gecikmeli tekrar izlenir. Eski olaylar yeniden sayılmamalı; yedekten dönüldüğünde de kimlikler korunmalı.
6. Takip olayı doğrulanır. Hediye serisini gerçek hediye ile denemek maliyet doğuruyorsa tutar ayrıca belirlenir; test hediyesi gönderilmeden bunun geçtiği söylenmez.
7. Paket biçiminde uyumsuzluk varsa kişisel/ham içerik paylaşmadan alan adlarıyla teşhis yapılır. Ağ alan adları gerçek istemci gereksiniminden belirlenir; körlemesine wildcard açılmaz.
8. Sonuç, tarih, test edilen sürüm, gecikme, eksik/tekrar olay ve kalan hatalar bu belgeye yazılır.

Gerçek yayın, uygunluk incelemesi, telefon testi ve operatör gözetimi doğrulanmadan haftalık kamu sezonuna geçilmez. Bu dış koşullar beklerken tema/kanal, arşiv ve yük testi gibi bağımsız işler devam edebilir.
