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
- Bağlantı hatası arayüzde gösterilir; aşağıda açıklanan sınırlı otomatik yeniden deneme uygulanır.
- **Durum SQLite’ta kalıcıdır:** oylar, pikseller, kurallar, tekrar önleme ve bekleme süreleri yeniden başlatmada korunur. Moderasyon ve gerçek yayın doğrulaması henüz eksiktir; haftalık gerçek sezon başlatılmamalıdır.

`npm test` komut ayrıştırıcı, bekleme süresi, olay tekrarı, hediye serileri, v3 veri eşlemesi, mod kontrolü ve gerçek HTTP/SSE güncellemeleri için 10 test çalıştırır.

Bayrağa dokunulduğunda seçilen dildeki oy komutu doğrudan panoya kopyalanır. Tarayıcı izin vermezse komut seçilip görünür alana getirilir; elle kopyalanabilir. Güncel tek dosyalık demo: `node scripts/build-demo.cjs`.

Otomatik tarayıcı kontrolleri: `npm run test:ui` (Playwright Chromium gerekir). GitHub Actions Node 24 üzerinde birim/HTTP ve tarayıcı testlerini çalıştırır. `npm run build:demo` tek dosyalık demoyu günceller.


## Kalıcı kayıt ve yedekleme

Normal `npm run dev` başlangıcı `.runtime/game.sqlite`, simülasyon `.runtime/simulation.sqlite` kullanır. `.env` içindeki `DATABASE_PATH` ile yol, `SESSION_ID` ile kanal/sezon anahtarı seçilebilir. Yeni sezon için farklı bir SESSION_ID kullanılır; eski kaydı silmek gerekmez. Sezonun açılışındaki kurallar kaydedilir; yeniden başlatmada farklı COOLDOWN_MS eski sezonu değiştirmez. Mod değiştirmek yeni bir oturum anahtarı gerektirir. Varsayılan veri alanı Git ve kamuya açık HTTP sunumundan hariçtir.

SQLite şema sürümü 4’e kadar olan migration adımları otomatik uygulanır. Daha yeni şemayı eski sunucu açmayı reddeder. WAL, FULL senkronizasyon ve BEGIN IMMEDIATE işlemleri kullanılır. Olay kimliği, kabul edilen komut günlüğü, oyun durumu ve haklar aynı işlemde kaydedilir; bildirim yalnızca COMMIT sonrası gönderilir. Olay kimliği sezon boyunca saklanır; ham yorum metni saklanmaz. Dosya izinleri sahip erişimiyle sınırlandırılır. Disk/veritabanı altyapısı ayrıca yedeklenmelidir; bu kayıt donanım arızasına karşı tek başına yedek değildir.

```sh
# Sunucu çalışırken de tutarlı bir SQLite yedeği alınabilir.
node scripts/database.cjs backup .runtime/game.sqlite .runtime/backups/season-1.sqlite
# Geri dönüşte sunucuyu durdur; mevcut dosyanın üstüne yazma.
node scripts/database.cjs restore .runtime/backups/season-1.sqlite .runtime/restored.sqlite
# .env içinde DATABASE_PATH=.runtime/restored.sqlite ayarla ve sunucuyu başlat.
```

Yedek/geri yükleme hedefi yeni olmalıdır; komut mevcut dosyayı veya WAL yan dosyalarını silmez. Bütünlük ve şema kontrolü yapılır. Otomatik zamanlanmış yedek, uzak kopya, saklama/silme politikası ve geri yükleme tatbikat takvimi yayınlama aşamasında kurulacaktır.

`new Game()` ile kalıcı store verilmeden oluşturulan test/prototip örnekleri bellektedir; üretim başlangıcı GameStore kullanır. İki yazıcı aynı olay için test edildi; çok süreçli kamu yayını için SSE fan-out ve ölçek testi ayrıca gereklidir. Tek sunucu başlangıç hedefidir.

## Yönetim ve moderasyon

Panel `/admin.html` adresindedir ve aynı beş dili destekler. Varsayılan parola veya açık yönetim erişimi yoktur. `ADMIN_PASSWORD_HASH` (owner) ve isteğe bağlı `MODERATOR_PASSWORD_HASH` (moderator) güvenli çalışma zamanı değişkenleriyle verilmelidir. Parolayı sohbete veya Git'e yazmayın. `scripts/admin-password.cjs OUTPUT` parolayı stdin üzerinden okur ve yalnızca scrypt hash'ini yeni, 0600 izinli dosyaya yazar. Örnek güvenli terminal akışı:

```sh
read -rsp 'Yönetim parolası: ' admin_password
printf '%s' "$admin_password" | node scripts/admin-password.cjs .runtime/admin-password.hash
unset admin_password
```

Hash dosyasını güvenli ortam ayarına aktarın; dosya `.runtime` altında Git dışında kalır. En az 12 karakter gerekir. Yönetim parolasının kendisi saklanmaz. Her rol için bir operatör parolası vardır; çok kullanıcılı kimlik sağlayıcısı henüz yoktur. Denetim kaydı operatör rolünü kaydeder.

Panel: durdur/sürdür, kullanıcı ID'siyle engelleme/engel kaldırma, koordinat bölgesi kilitleme/açma, son 30 işlemden boyama geri alma ve kapanmış sezonu arşiv için onaylama/reddetme. Geri alma, seçilen boyamayı tarihçeden çıkarıp o pikselde kalan son geçerli rengi hesaplar. Hiç renk kalmazsa piksel taban görsele döner. Düzeltme daha önceki arşiv onayını geçersiz kılar.

Kimlik doğrulama: 8 saatlik, rastgele sunucu oturumu; HttpOnly + SameSite=Strict cookie; işlem başına CSRF token kontrolü; aynı Origin zorunluluğu; IP başına dakikada en fazla 5 giriş denemesi; 8 KB JSON sınırı. HTTPS ortamında Secure cookie kullanılır (`ADMIN_SECURE_COOKIE=1`). Uzak HTTP üzerinden parola girişi reddedilir; yerel localhost geliştirme istisnadır. Sunucu yeniden başlatılınca girişler kapanır, moderasyon durumu ve audit kayıtları korunur. İnternet yayını HTTPS gerektirir.

Moderatör oyun kontrollerini kullanabilir; arşiv onayı yalnızca owner rolündedir. `/api/archive` yalnızca kapanmış ve onaylanmış mevcut sezonun durumunu döndürür; diğer durumda 404 verir. Bu, henüz kalıcı eser dosyası/timelapse arşivi değildir. Engelli kullanıcı kimlikleri ve denetim kayıtları kamu durumundan çıkarılır.

SQLite şema sürümü 2'ye geçiş eski sezonları korur. Yeni sürüm öncesi yedek alın; uygulama eski yedeği açarken migration uygular. CLI yedek/geri yükleme kaynak şemayı değiştirmez.

Açık işler: kamu içerik bildirimi, kimliği doğrulanmış isim gizleme/silme talepleri, bireysel operatör hesapları, MFA ve gerçek moderatör eşliğinde pilot. Bunlar üretim/politika ve arşiv aşamalarında tamamlanmadan herkese açık haftalık yayın hazır sayılmaz.

## İçerik bildirimi ve gizlilik talepleri

Canlı sunucuda `/support.html` beş dilde içerik/gizlilik talebi alır; ana sayfa alt bilgisinden ulaşılır. İndirilen tek dosyalık çevrimdışı demo talep göndermez. Form hesap/bölge açıklaması ve en fazla 2000 karakter gerekçe alır; e-posta, parola, kimlik belgesi veya ödeme bilgisi istenmez. Bu bir anonim başvuru kanalıdır, hesap sahipliği doğrulaması değildir.

Her başvuruya 256 bit özel takip kodu verilir. Sunucuda yalnızca hash'i saklanır; kod URL'ye veya loga yazılmaz ve kaybolursa geri getirilemez. Kodla yalnızca durum ve başvurana gösterilen yanıt okunur. Başvuru metni/hesap bilgisi kamu API'sinde veya durum cevabında yer almaz. Sezon değişse de kod aynı veritabanında geçerlidir.

Yönetim paneli başvuruları listeler. Moderator yalnızca içerik bildirimlerini; owner içerik ve gizlilik taleplerini görür. Gizlilik talebini sonuçlandırırken owner güvenilir kanaldan kimlik kontrolü yaptığını işaretlemelidir. Bu işaret, yazılımın kimliği doğruladığı anlamına gelmez; operatör beyanı ve denetim kaydıdır. Talep sonucu yazmak oyun kayıtlarını otomatik silmez veya kamu isimlerini değiştirmez. Operatör, uygulanabilir gizlilik politikasına göre işlemi ayrıca yerine getirmelidir.

Başvurular en fazla 90 gün; sonuçlananlar sonuç tarihinden itibaren en fazla 30 gün saklanır. Aktif sunucuda saatlik ve başvuru erişiminde temizlik yapılır; kapalı sunucuda temizlik bir sonraki çalışmada/erişimde gerçekleşir. Yedek kopyalarının saklama ve temizliği ayrıca yönetilmelidir. Politika yayımlanmadan ve sorumlu operatör belirlenmeden kamu hizmeti açılmamalıdır.

Aynı Origin ve JSON gövdesi zorunludur. IP başına on dakikada en fazla 3 yeni başvuru ve 30 durum sorgusu; toplam en fazla 1000 açık başvuru sınırı vardır. IP kalıcı depolanmaz ve istemcinin X-Forwarded-For başlığına güvenilmez. Bu temel korumadır; üretim öncesi güvenilir proxy ve gerektiğinde ek spam koruması yük testleriyle ayarlanmalıdır. Haricî e-posta/mesaj gönderilmez; operatör paneli kontrol etmelidir.

Şema v3 başvuruları ekler; v1/v2 veritabanları korunarak yükseltilir. Başvuru incelemesi de kalıcı denetim kaydına girer.

## TikTok bağlantısının dayanıklılığı

Adaptör artık bağlantı denetleyicisi döndürür; `controller.ready` ilk denemenin sonucunda tamamlanır, `controller.disconnect()` zaman aşımı ve yeniden deneme zamanlayıcılarını kapatır. Başlangıç, devam eden ağ bağlantısını bekleyerek kapanış sinyallerini engellemez. Bağlantı beklemesi 20 saniye, en fazla beş tekrar, 1–30 saniyelik üstel gecikme ve jitter vardır. 30 saniyelik kararlı bağlantı hata bütçesini yeniler. 401/403 veya depolama hatası otomatik tekrar edilmez. Sınır dolunca operatör müdahalesi gerekir.

Kamu durumunda `connection` yalnızca güvenli hata kodu, retry bilgisi ve son bağlantı durumu değişimindeki olay sayaçlarını içerir. Ham hata/kimlik/yayıncı credential verileri girmez. Arayüz yeniden bağlanma durumunu gösterir. Grup kimliği olan seri hediye finali farklı mesaj kimlikleriyle tekrarlansa da bir kez sayılır. Pakette güvenilir zaman alanı varsa eski/gelecek olaylar filtrelenir; zaman alanı yoksa yaş kontrolü yapılamaz.

Gerçek LIVE ve güncel uygunluk incelemesinin önkoşulları ve doğrulanmamış sınırlar: [docs/TIKTOK-LIVE-VALIDATION.md](docs/TIKTOK-LIVE-VALIDATION.md). Önceki “otomatik yeniden bağlanma henüz yoktur” notu bu güncellemeyle geçersizdir. Gerçek TikTok testi hâlâ yapılmadı.

## Temalar (aşama 7a)

Oylama artık bayrağa bağlı değildir. `THEME_ID=flags` veya `THEME_ID=animals` seçin; özel tema için `THEME_FILE=themes/animals.json` biçiminde JSON yolu verilebilir. Yeni tema **yeni SESSION_ID** ile başlatılır. Var olan oturum yeniden açıldığında dosyadaki değişiklikler değil, o sezonun kayıtlı tema kopyası kullanılır. Bu, geçmiş sonuçların sonradan değişmesini önler.

Tema JSON'u: `id`, beş dilde `labels`, 2–12 seçenekten oluşan `options`. Her seçenekte benzersiz `id`, beş dilde `labels`, `emoji` ve `aliases` vardır. Aynı komut eşdeğeri iki farklı seçeneğe atanamaz. Hayvan teması örnek dosyası `themes/animals.json`; özgün görsel dosyası yerine cihazın emoji gösterimini kullanır. Kitap/film/gerçek kişi görselleri kendiliğinden eklenmez.

İsteğe bağlı `image` yalnızca `/theme-assets/DOSYA.png` veya `.webp` yerel yoludur. Görsel dosyasını `theme-assets/` dizinine koyun; dosya kullanım hakkını doğrulayın. Dış URL, SVG ve yol geçişi kabul edilmez; dizin dışına çıkan symlink sunulmaz. `emoji` görsel yüklenemediğinde anlamı koruyan seçenek metniyle birlikte tutulur; şu an görsel yükleme ve dosya yönetimi paneli yoktur.

Oy komutları aktif temanın ID, emoji, ad ve alias'larıyla çalışır; farklı temanın seçenekleri reddedilir. Site tema adını, seçenekleri, sıralamayı ve yardım komutlarını sunucudan alır. Seçeneğe dokunmak seçilen dilde komutu kopyalar. Altı seçenek kabarcık düzeni; 7–12 seçenek okunabilir ızgara düzeniyle gösterilir. Çoklu kanal, panelden sonraki sezon ve OBS kullanımı aşağıdaki bölümlerde açıklanır.

## Çoklu kanal çalıştırma (aşama 7b)

`CHANNELS_FILE=config/channels.example.json npm run dev` aynı sunucuda iki **yerel simülasyon** kanalı açar. Dosyada her kanal için `id`, beş dilde `labels`, `mode`, `theme`, `sessionId`, `source` (`disabled`/`simulation`/`tiktok`) ve isteğe bağlı TikTok `username` bulunur. En çok sekiz kanal; gerçek TikTok kaynağı için kullanıcı adı benzersiz olmalı ve ayrıca çalışma ortamında `TIKTOK_ENABLED=1` verilmelidir. Bu açık izin yoksa gerçek bağlantı başlatılmaz. Örnek kullanıcı adı uydurulmamıştır.

Ana sayfa `/api/channels` verisiyle gerçek yapılandırılmış kanalları listeler; liste durumunu on saniyede bir yeniler. Kanal adresleri `/c/arena/`, `/c/studio/` biçimindedir. Oyun, destek formu ve yönetim API'leri aynı kanal önekini kullanır. Örneğin `/c/arena/admin.html` yalnızca arena kanalını kontrol eder; cookie yolu da kanalına özeldir. Aynı owner/moderator yapılandırması tüm kanallarda kullanılabilir ancak her kanala ayrı giriş yapılır. Farklı müşterilere ayrı yöneticiler atama modeli henüz yoktur.

Her kanalın ayrı SQLite dosyası vardır: `.runtime/channels/KANAL.sqlite`. `CHANNEL_DATA_DIR` kök dizini değiştirir; tek kanalın `DATABASE_PATH` değişkeni çoklu modda kullanılmaz. Olay kimliği, hak, sezon, moderasyon, başvuru ve SSE akışı kanallar arasında ayrıdır. `sessionId` değişirse aynı kanal dosyasında yeni sezon açılır; geçmiş kayıt korunur. Aktif sezonun teması yeniden başlatmayla değişmez. İlk kanal listesi dosyadan yüklenir; mevcut kanalın sonraki sezonu panelden hazırlanıp kapalı sezon sonrasında aktive edilebilir. OBS görünümü ayrıca vardır.

Kanalın destek adresini ve takip kodunu birlikte saklamak gerekir; başka kanalın veritabanı o kodu tanımaz. Çoklu çalışma bir sunucu sürecinde doğrulandı; dağıtık süreçler arası fan-out/üretim ölçeği henüz doğrulanmadı.

## Dikey OBS / yayın görünümü (aşama 7c)

Salt okunur ekran: `/overlay.html?lang=tr`; çoklu kanalda `/c/arena/overlay.html?lang=tr`. Yönetim panelinde **Dikey yayın ekranı** bağlantısı da vardır. OBS Browser Source için 1080×1920 kullanın. Kaynak URL, OBS'nin çalıştığı bilgisayardan erişilebilir olmalıdır: Cloud içindeki localhost kullanıcı bilgisayarına otomatik yönlenmez; kimlik doğrulamalı Cloud önizlemesi de OBS'ye otomatik giriş sağlamaz. Kalıcı herkese açık URL, yayınlama aşamasında yapılandırılacak.

`lang` başlık ve durum dilini seçer (tr/en/es/pt/id). Komut rehberi varsayılan olarak sekiz saniyede bir beş dil arasında döner; `&guide=tr` ile tek dilde sabitlenebilir. Oy aralığı sunucu kuralından alınır. Altıdan fazla seçenekte yayın görünümü altışarlı sayfaları 16 saniyede değiştirir; rehberin hedefi o an görünen sayfadan seçilir. Web arenası bütün seçenekleri göstermeyi sürdürür. Oyun duraklatılınca veya sezon kapanınca oy çağrısı yerine kabulün kapalı olduğu yazılır.

Arena puanı, tur sayacı, bağlantı/duraklatma ve tuval pikselleri SSE üzerinden güncellenir. Tuval taban görseli siteyle aynı `pixel-art.js` çizicisinden gelir. Overlay oyun işlemi göndermez; tıklanabilir oy/ödeme/yönetim kontrolü içermez. Yerel simülasyon açıkça etiketlenir.

Çerçeve 9:16 oranını korur. TikTok arayüzüne yer bırakmak için başlangıç boşlukları vardır; bunlar gerçek TikTok cihaz testiyle onaylanmış evrensel güvenli alanlar değildir. OBS özel CSS alanında `.broadcast` için `--safe-top`, `--safe-right`, `--safe-bottom`, `--safe-left` değişkenleri ayarlanabilir; cqw birimi çerçeve genişliğinin yüzde biridir. Gerçek yayındaki yorum/hediye/arayüz yerleşimine göre kontrol edin. Bu aşamada gerçek OBS veya TikTok yayını açılmadı; Chromium 1080×1920 ve telefon genişliğinde doğrulandı.

## Panelden sonraki sezon taslağı (aşama 7d)

Çoklu kanal modunda owner panelinde **Sonraki sezon ayarları** bulunur. Beş dilde kanal adı, yeni sezon kimliği, oyun modu, hazır/özel JSON tema, kaynak ve kullanıcı adı taslak olarak kaydedilir. Moderator bu alanı göremez ve uç noktaya doğrudan yazamaz. Taslak kamu durumundan çıkarılır; kaydetmek mevcut sezonu değiştirmez.

Yeni sezona geçiş ancak mevcut sezon kapanınca açılır. Yeni kimlik daha önce kullanılmamış olmalıdır. İstek mevcut sezonu ve taslak sürümünü doğrular; eski sekmeden gönderilen aktivasyon reddedilir. Yeni sezon kaydı ve aktif kanal işaretçisi aynı SQLite işleminde yazılır. İşlem tamamlanmadan hata olursa eski sezon, taslak ve işaretçi değişmez. Süreç commit sonrasında kesilirse başlangıç yeni işaretçiden devam eder. Sonuçlar eski `sessions` satırında korunur; SQLite şema v4 bunu destekler.

Aktivasyon kanalı yeniden başlatır; açık SSE izleyicileri aynı adrese tekrar bağlanıp yeni oyun modunu alır. Yönetici oturumu yeniden giriş ister. Kullanıcı engelleri yeni sezona taşınır; piksel bölge kilitleri ve tur/oy hakkı yeni sezonla başlar. Tema/kural değişikliği eski kayıtları değiştirmez. Aktif sezon içindeki acil müdahale için mevcut durdurma/moderasyon kontrolleri kullanılır.

İlk kanal listesi hâlâ `CHANNELS_FILE` ile oluşturulur. O kanalın panelden aktive edilen ayarları veritabanında saklanır ve yeniden başlatmada başlangıç dosyasındaki eski ayarların önüne geçer. Kanal ekleme/silme ve bağımsız işletmelere yetki verme paneli henüz yoktur; bu aşama mevcut kanalların sonraki sezonlarını yönetir. Tek kanallı eski çalışma modu panelde bu formu göstermez; gerekirse bir kanallı `CHANNELS_FILE` kullanın.

## Arşiv üretimi ve erişim kapısı (aşama 9a)

Kapanmış bir sezon için `node scripts/archive.cjs DATABASE SESSION` özel arşiv çıktısını hazırlar. Alternatif olarak owner yetkisiyle `/api/admin/archive-prepare` çağrılır. Üretim dosya tabanlı SQLite'ta ayrı, en fazla 120 saniyelik Node worker sürecinde yapılır; iki iş sınırı ve aynı sezon için iş birleştirme vardır. Böylece PNG/GIF oluşturma canlı sunucunun olay döngüsünü işgal etmez. Arena PNG'si için Chromium gerekir: `CHROMIUM_PATH` veya `npx playwright install chromium` ile hazırlanmış tarayıcı. Tarayıcı kodu/görsel işleme bağımlılıkları bu nedenle çalışma zamanı bağımlılığıdır.

- Tuval: siteyle aynı çiziciyle **64×48 PNG** ve en fazla 120 karelik **GIF timelapse**. GIF kabul edilmiş ve geri alınmamış boyama geçmişinden örneklenir; son kare PNG ile aynı olmalıdır. Yeterli eski geçmiş yoksa timelapse varmış gibi üretilmez. Bu MP4 değildir.
- Arena: tema seçenekleri, sezon puanları ve son tur oylarını içeren PNG sonuç tablosu. Görselde İngilizce etiketler vardır; tema metaverisi beş dili korur. Yerel özel fotoğraflar bu sonuç tablosuna taşınmaz; emoji/ad kullanılır. Arena için animasyon henüz yoktur.
- Hesap bilgisi sezon sırasında sabitlenir; yeniden başlatma sonrasında geç kapanışta da korunur. Metaveride UTC başlangıç/bitiş zamanı, tema, kurallar ve puanlar vardır. Destekçi sıralaması uydurulmaz (`supportersAvailable:false`).

Çıktılar SQLite `archives` tablosunda PNG/GIF blob'ları ve SHA-256 özetleriyle tutulur; normal SQLite yedeğine dahildir (şema v5). Aynı içerik yeniden hazırlanırsa tek kayıt kalır. Hazırlık sırasında içerik değişirse sonuç kaydedilmez. Bozuk dosya özetle eşleşmezse indirilemez; yeniden hazırlama onu onarır. İçerik parmak izi, dosya baytı özetinden ayrıdır.

`GET /api/archives` yalnızca kapanmış, **onaylanmış ve güncel içerikle eşleşen** çıktıları listeler. Dosya yolu `/api/archives/SESSION/FINGERPRINT/final.png` veya `timelapse.gif`; uzun/Unicode oturum kimliği için `/api/archive-file?sessionId=...&fingerprint=...&asset=final.png` da vardır. Çoklu kanalda aynı yollar `/c/KANAL` önekini kullanır. Kamu erişimi her istekte yeniden kontrol edilir; onay kaldırılırsa veya içerik geri alınırsa eski dosya isteği 404 olur.

Owner, `/api/admin/archive-review` ile eski kapanmış sezonu da onaylayabilir/reddedebilir. `/api/admin/archive-preview?sessionId=...` yalnızca yetkili oturumla PNG gösterir. Bu API'ler henüz ana sezon koleksiyonu ve inceleme paneline bağlanmadı; o arayüz bir sonraki alt adımdır. Hem final PNG **hem animasyonun bütün içeriği** moderatör tarafından incelenmelidir: yalnızca üstü boyanmış sorunlu içerik, geri alınmadıysa eski karelerde bulunabilir. Yazılım otomatik görsel uygunluk garantisi vermez.

## Sezon koleksiyonu ve inceleme arayüzü (aşama 9b)

Canlı site **Sezonlar** bağlantısı `/seasons.html` sayfasını açar. Tek kanal koleksiyonunu; çoklu kanal kök sayfası bütün kanallardaki onaylı arşivleri birleştirir. Aynı sezon kimliği iki kanalda kullanılsa bile bağlantılar kanal önekiyle ayrılır. Bir kanal yüklenemezse kısmi hata belirtilir; eksik veri “hiç sezon yok” diye sunulmaz. Liste/detay otuz saniyede bir yenilenir.

Sezon ayrıntısında tarih aralığı (ziyaretçinin tarayıcı saat dilimiyle), yayıncı hesabı, final görseli, PNG indirme, varsa GIF oynat/durdur/indirme, kurallar, arena sezon puanları ve paylaşım bağlantısı vardır. GIF kendiliğinden başlamaz. Beş dil desteklenir; dil değişimi bağlantıya da yazılır. Destekçi sıralaması için doğrulanmış veri yoksa bu açıkça belirtilir; örnek isim veya para tutarı eklenmez. İndirilen çevrimdışı prototipte örnek arşiv görünümü kalır; gerçek arşiv sunucu gerektirir.

Owner panelindeki **Sezon arşivi incelemesi**, kapanmış eski sezonları da listeler. Hazırla düğmesi çıktıları özel alanda üretir. PNG önizlemesi ve GIF incelemesi yalnızca yetkili oturumdadır. Yayımla onayı için güncel çıktı ve bütün görsellerin incelendiğini belirten kutu gerekir; bu, kişinin beyanıdır, otomatik içerik denetimi değildir. Moderator önizleyebilir ancak hazırlama/onay yetkisi owner'dadır. Onay kaldırılırsa koleksiyon ve dosya erişimi kapanır. Eski genel moderasyon menüsündeki onay seçenekleri bu inceleme bölümüne taşındı.

Kalıcı sayfa örneği: `/c/KANAL/seasons.html?season=SEZON&lang=tr`. Bu adresi paylaşmak dağıtım ortamına erişim yetkisi vermez; kişisel Cloud önizlemesi kamu sitesi değildir. Kamu paylaşımı HTTPS barındırma adımına bağlıdır.

### İşletim ve sağlık kontrolü

`GET /healthz` HTTP canlılığını, `GET /readyz` sezon/SQLite oturumunun okunabilirliğini kontrol eder. Çoklu kanalda kök readiness tüm kanalları kapsar; `/c/ID/readyz` kanal özelindedir. Bu sonuç gerçek TikTok, disk yazma veya yedek başarısı anlamına gelmez. HTTPS, süreç yönetimi, SSE proxy ayarı ve yedekten dönüş sırası [işletim taslağında](docs/OPERATIONS.md). Henüz üretim barındırması kurulmadı.
