# Gerçek cihaz ve pilot kabul kaydı

**Durum: ÇALIŞTIRILMADI.** Bu dosya doldurulacak test formudur; otomatik Chromium testlerinden gerçek telefon sonucu çıkarılmaz. HTTPS test adresi, gerçek TikTok hesabı/LIVE yetkisi ve operatör henüz sağlanmadı. Hediye karşılığı oy kapalı kalır.

## Koşu bilgileri

| Alan | Değer |
| --- | --- |
| Test tarihi ve saat dilimi | Bekliyor |
| Git commit | Bekliyor |
| HTTPS test adresi | Bekliyor |
| Kanal/sezon kimliği | Bekliyor |
| TikTok hesabı ve LIVE erişimi | Bekliyor |
| Test eden operatör | Bekliyor |
| Güncel resmî kuralların incelendiği tarih/kaynak | Bekliyor |

Şifre, token, ham izleyici yorumları veya kişisel kimlikler bu kayda eklenmez. Her hata için cihaz/OS/tarayıcı sürümü, adımlar, beklenen/gerçek davranış ve kişisel alanları kapatılmış görsel yeterlidir.

## Cihaz matrisi

| Gerçek cihaz | OS/tarayıcı sürümü | Türkçe | İngilizce | Diğer 3 dil | Pano | TikTok'a geçiş | Sonuç |
| --- | --- | --- | --- | --- | --- | --- | --- |
| iPhone / Safari | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Çalıştırılmadı |
| Android / Chrome | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Çalıştırılmadı |
| TikTok uygulama içi tarayıcı / iOS | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Çalıştırılmadı |
| TikTok uygulama içi tarayıcı / Android | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Bekliyor | Çalıştırılmadı |

Her satır için aynı sıra:

1. Gerçek HTTPS adresini aç; canlı kanal, arena, tuval, yardım ve arşiv ekranlarını gez. Aktif kanal ve TikTok hesabı eşleşmeli. Kullanıcı adı ayarlı değilken uydurma hesaba gidilmemeli.
2. Bayrağa dokun. TikTok yorumuna göndermeden önce Notlar/metin alanına yapıştırarak tam komutu kontrol et. “Kopyalandı” mesajı tek başına başarı kanıtı değildir. Tuvalde koordinat/renk seçimini de aynı şekilde dene.
3. Kopyalama engellenen tarayıcıda elle kopyalama penceresindeki metni seçip kopyala; kapatıp tekrar aç. Odak ve sayfa konumu kullanılabilir kalmalı. Bu engel cihazda üretilemiyorsa o alt testi “denenemedi” yaz; otomatik mock sonucu yerine koyma.
4. Her dilde bir komut üret; dil değiştirip yeniden açınca tercih korunmalı. Yardımdaki komutla kopyalanan komut aynı işi yapmalı. `!oy tr`, `!vote tr`, `!votar tr`, `!voto tr`, `!pilih tr` aynı ücretsiz oy bekleme kuralına tabidir; dil değiştirerek ek oy kazanılmamalı.
5. %200 metin büyütme ve dar ekranda yardım, butonlar, sezon metni ve uzun seçenek adlarını kontrol et. Yatay taşma, üst üste binen etiket veya erişilemeyen buton olmamalı. Hareket azaltma ayarında zorunlu animasyon olmamalı.
6. Ekran okuyucuyla seçenek/buton adlarını, kopyalama geri bildirimini ve yardım penceresi odağını kontrol et. Mobil fiziksel deneyim Chromium görünüm testiyle kapatılmaz.
7. TikTok LIVE bağlantısını aç, doğru hesaba gittiğini ve geri dönüşte dil/kanalın korunduğunu doğrula. Yayın kapalıysa bunu açıkça kaydet; canlı açıldığı varsayılmaz.
8. Test sırasında ağ değiştir veya kısa süre çevrimdışı kal; durum güncellemesi geri gelmeli, eski veri sessizce canlı diye sunulmamalı. İki telefonun aynı kanal durumunu gösterdiğini kontrol et.
9. Owner hesabıyla test sezonunun PNG/GIF'ini incele ve onayla; kamu sezon bağlantısını diğer telefonda aç. Onay kaldırılınca yenilemede detay ve dosyaya erişim kalkmalı. Önceden indirilmiş dosyaların geri alınabileceği iddia edilmez.

## OBS ve gerçek yayın

OBS kaynağı kanalın `/overlay.html` sayfasıdır; taslak rehber için README'deki yayın ekranı bölümünü kullan. 1080×1920 dikey görüntüyü gerçek TikTok arayüzü açıkken kontrol et. Üst/alt kontroller komutları, skorları veya süreyi örtmemeli; gerekirse OBS'de konum/ölçek ayarla. Beş dilde dönen rehber, duraklatma, sezon kapanışı ve bağlantı kopması görünümünü gözle kontrol et. 30 FPS ve uzun seçenek adlarıyla okunabilirlik denensin. Sentetik ekran görüntüsü gerçek OBS sonucu değildir.

Gerçek olay senaryoları [TikTok LIVE listesinde](TIKTOK-LIVE-VALIDATION.md). Ücretsiz yorumlarla başla; en az iki gerçek izleyici kullan. Kimlik/zaman, dil, tur sınırı, tekrar oy, yeniden bağlantı ve moderasyon sonuçlarını kişisel içerik toplamadan sayısal kaydet. Gerçek hediye harcaması gerektiren senaryo için bütçe ayrıca belirlenmeden test yapılmaz.

## Kısa pilot ölçümü

| Ölçüm | Sonuç |
| --- | --- |
| Başlangıç/bitiş ve aktif süre | Bekliyor |
| İzleyici/ücretsiz katılımcı sayısı | Bekliyor |
| Tekrar gelen katılımcı | Bekliyor |
| İzleme süresi (TikTok'un sağladığı ölçüm) | Bekliyor |
| Eksik/tekrar olay sayısı | Bekliyor |
| Yerel güncelleme gecikmesi / TikTok dış gecikmesi | Bekliyor |
| Moderasyon müdahalesi ve operatör süresi | Bekliyor |
| Kopma, toparlanma ve erişim hataları | Bekliyor |
| Yedekten dönüş tatbikatı | Bekliyor |
| 24 saat dayanıklılık raporu | Bekliyor |

İzleyici/katılım analitiği mevcut sunucuda uygulanmış değildir; bu alanlar TikTok'un sunduğu istatistikler ve operatörün toplu gözlemleriyle doldurulur. Benzersiz izleyici gibi bir metrik elde edilemiyorsa tahmin uydurmak yerine “ölçülemedi” yazılır.

## Çıkış kararı

Kritik hata veya doğrulanmamış erişim/kural koşulu varsa kısa pilot durdurulur; ücretsiz test sezonuna dönülür. Gerçek cihaz, uygunluk, HTTPS/kalıcı disk, yedek geri dönüş ve uzun süreli dayanıklılık kayıtları tamamlanmadan haftalık kamu sezonuna “hazır” kararı verilmez. Karar ve kalan düşük öncelikli hatalar operatör tarafından bu dosyaya yazılır.
