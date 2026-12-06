# Yol haritası

Kalan işler, bağımlılıklar ve aşama bazlı kabul testleri: [docs/ROADMAP.md](docs/ROADMAP.md).

# birlikte — ilk ekran tasarımları

Mobil öncelikli, bağımlılıksız HTML/CSS/JS tasarım prototipi. Geçici marka: **birlikte**.

`npm run dev` ile 3000 portunda başlar. Kurulum gerektirmez; Node/npm ve Python 3 yeterli.

Rotalar: `/#live`, `/#arena`, `/#canvas`, `/#archive`.

Çalışan etkileşimler: yayın filtreleri, rota geçişleri, bayrak seçimi ve yorum komutu, renk/koordinat seçimi, komut kopyalama (güvenli bağlam gerekir), yardım penceresi, örnek arşiv eseri.

TikTok bağlantısı, yayıncı hesabı, canlı veri, gerçek oylar, hediye kredileri ve ödeme işlemleri **bağlı değildir**. Örnek sayılar ve tarihler arayüzde belirtilir. TikTok düğmesi gerçek hesap sağlanana kadar açıklama gösterir. Bayrak örnekleri ülke izlenme sıralaması değildir.

Görseller ve tasarım kararları `design/` altında. Kaynak ve sınırlar: [design/DESIGN.md](design/DESIGN.md).

## Çoklu dil

Türkçe (`tr`), İngilizce (`en`), İspanyolca (`es`), Portekizce (`pt`) ve Endonezce (`id`). İlk ziyarette desteklenen tarayıcı dili seçilir; eşleşme yoksa İngilizce kullanılır. Kullanıcının seçimi yerel depolamaya kaydedilir; depolama engelliyse sayfa oturumu boyunca çalışır. Sayfa dili, sayı ve tarih biçimleri de güncellenir. Bayrak, renk ve koordinat seçimi dil değişiminde korunur.

`locales.js` metinleri ve komut üretimini, `commands.js` ise sunucu tarafında da kullanılabilecek saf komut ayrıştırıcısını içerir. Çeviriler yereldir; harici çeviri servisi kullanılmaz. Yeni dil eklendiğinde bütün mesaj satırlarına bir çeviri eklenmelidir.

| Dil | Artı oy | Piksel boyama |
|---|---|---|
| Türkçe | `!oy tr` | `!boya 24 18 mavi` |
| English | `!vote tr` | `!paint 24 18 blue` |
| Español | `!votar tr` | `!pintar 24 18 azul` |
| Português | `!votar tr` | `!pintar 24 18 azul` |
| Bahasa Indonesia | `!pilih tr` | `!warnai 24 18 biru` |

Tüm komut dilleri site dilinden bağımsız tanınır. Ülke kodu, desteklenen ülke adı veya bayrak emojisi kabul edilir. Renk adları da beş dilde tanınır. Unicode, büyük/küçük harf, Türkçe harfler ve fazladan boşluklar normalize edilir. Tuval koordinatları sıfırdan başlar: x=0–63, y=0–47. Hatalı, tanınmayan veya sınır dışı komutlar reddedilir.

Yardımdaki komut deneme alanı gerçek oy göndermez. Eksi oy eşdeğerleri (`!eksi`, `!downvote`, `!restar`, `!reduzir`, `!kurangi`) ayrıştırılır; oyun kuralı henüz aktif değildir. TikTok adaptörü bağlandığında bekleme süresi ve hak hesabı **kullanıcı+sezon kimliği** üzerinden sunucuda tutulmalıdır; komut dili değişikliği yeni hak sağlamamalıdır. Mevcut prototipte sunucu tarafı oy/hak hesabı yoktur.

`npm test`: katalog tamlığı, tüm dillerde üretilen komutların aynı işleme dönüşmesi, Unicode/ülke/renk eşdeğerleri, hatalı girdiler ve koordinat sınırları için 5 test.

## TikTok hazırlığı (deneysel)

Node 24 ile `npm ci`, ardından `npm run dev`. Sunucu 0.0.0.0:3000 üzerinde çalışır. Önceki Python statik sunucusunun yerine Node sunucusu kullanılır. `/api/state` mevcut durumu, `/api/events` SSE ile güncellemeleri sunar. Dışarıdan oy yazma API'si yoktur. Sunucu yalnızca uygulamanın izinli statik dosyalarını paylaşır; `.env`, sunucu kaynakları ve bağımlılıklar erişime kapalıdır.

Hesap olmadan: `npm run simulate`. Yerel test olayları iki saniyede bir üretilir; arayüz bunun gerçek yayın olmadığını belirtir. `GAME_MODE=canvas npm run simulate` boyama olaylarını dener. Bu ortamda 3000 normal uygulama, 3001 yerel arena simülasyonu için kullanıldı. Simülasyon gerçek TikTok bağlantısıyla birlikte açılamaz.

Gerçek yayın için `.env.example` dosyasını `.env` olarak kopyalayın; `TIKTOK_USERNAME` alanına kendi hesabınızı, `GAME_MODE` alanına `arena` veya `canvas`, `TIKTOK_ENABLED` alanına `1` yazın. Hesap LIVE durumundayken `npm run dev` başlatın. Kullanıcı adı gizli değildir; şifre/cookie/token gerektiren bir giriş akışı oluşturulmadı. Gerçek bağlantı henüz test edilmedi: yayıncı hesabı henüz yok. Ağ erişimi/sağlayıcı gereksinimleri bu testte ayrıca belirlenecek; engel durumunda ağ güvenliği aşılmaz.

Bağlantı `tiktok-live-connector@2.5.0` kullanır. Resmî TikTok API'si değildir; kütüphane geliştiricileri üretime hazır olmadığını belirtir. Güncel TikTok kuralları ve bağlantı yönteminin kabul edilebilirliği doğrulanmış değildir. Kaynak: https://github.com/zerodytrash/TikTok-Live-Connector . Bu entegrasyon şu aşamada üretime hazır diye değerlendirilmemelidir.

- Yorumlar beş dilde tek oy/boyama modeline dönüşür. Aynı kullanıcı dil değiştirerek bekleme süresini aşamaz.
- Tekrar gelen olaylar kimlikleri üzerinden elenir. Sınır dışı boyama ve yanlış moda ait komutlar işlenmez. Eksi oy aktif değildir.
- Hediye serilerinin ara bildirimleri sayılmaz; tamamlanmış hediye ve takip bildirimleri yalnızca oturum sayaçlarına girer. Destekçi listesi ve parasal değer hesaplanmaz; hediye oy kredisi oluşturmaz.
- Olaylarda kimlik yoksa olay reddedilir. Kamuya açık duruma kullanıcı kimliği veya ham yorum eklenmez.
- Bağlantı hatası arayüzde gösterilir; otomatik yeniden bağlanma henüz yoktur.
- **Durum bellektedir:** oylar, pikseller, tekrar önleme ve bekleme süreleri sunucu yeniden başlatılınca sıfırlanır. Sezon kalıcılığı, moderasyon ve yayın öncesi inceleme sonraki gereksinimlerdir. Haftalık gerçek sezon henüz başlatılmamalıdır.

`npm test` komut ayrıştırıcı, bekleme süresi, olay tekrarı, hediye serileri, v3 veri eşlemesi, mod kontrolü ve gerçek HTTP/SSE güncellemeleri için 10 test çalıştırır.

Bayrağa dokunulduğunda seçilen dildeki oy komutu doğrudan panoya kopyalanır. Tarayıcı izin vermezse komut seçilip görünür alana getirilir; elle kopyalanabilir. Güncel tek dosyalık demo: `node scripts/build-demo.cjs`.

Otomatik tarayıcı kontrolleri: `npm run test:ui` (Playwright Chromium gerekir). GitHub Actions Node 24 üzerinde birim/HTTP ve tarayıcı testlerini çalıştırır. `npm run build:demo` tek dosyalık demoyu günceller.
