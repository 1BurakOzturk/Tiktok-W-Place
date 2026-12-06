# Tasarım yönü / 06 Aralık 2026

## Kavram
“Her yorum bir şeyi değiştirir.” Geçici isim birlikte. Sıcak kırık beyaz, orman yeşili, düşük doygunluklu oyun zeminleri. Ortak görsel fikir: küçük katkıların birleşerek alan oluşturması. Açılışta iki gerçek ürün yüzeyi; uzun pazarlama animasyonu yok.

## Kaynaklar ve uygulama sınırları
Kullanıcının paylaştığı video açıklaması incelendi. Videonun kendisi ağ engeli nedeniyle izlenemedi.

- [Take One](https://github.com/talsiach/take-one): ana fikir, hikâye sırası, telefonda okunabilirlik yaklaşımı incelendi. Bu teslim bir film değildir; film üretim hattı uygulanmadı.
- [Three.js skills](https://github.com/CloudAI-X/threejs-skills), threejs-fundamentals: sahne, performans, boyutlandırma ve yaşam döngüsü yönergeleri incelendi. Bu turda Three.js/WebGL kullanılmadı; oyunun okunabilirliği öncelikli. Kabarcık derinliği CSS ışık ve gölgeyle sağlanıyor, gerçek 3D olduğu iddia edilmiyor.
- [Reanimate](https://github.com/NiazMorshed2007/reanimate): hareketi belirtme, ayrı inceleme ve reduced-motion yaklaşımı incelendi. Bir referans animasyon kaydı sağlanmadığı için birebir kopyalama / kare karşılaştırma iddiası yok. Hareket özgün.
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines): güncel dokümana ağ engeli nedeniyle erişilemedi. Bilinen genel ilkeler uygulandı; güncel HIG'in tamamına uyumluluk veya Apple onayı iddia edilmiyor.

## Uygulanan ilkeler
İçeriğin önceliği, tipografik hiyerarşi, tutarlı bileşenler, açık gezinme, görünür odak, semantik HTML, klavye desteği, ana kontrollerde en az 44 CSS px hedef, metinle desteklenen renk seçimi, hareket azaltma tercihi ve işlem geri bildirimi.

## Hareket
- Sayfa girişi: 400 ms, opacity 0→1, y 9→0, ease-out.
- Kart hover: 250 ms, y 0→−3 px.
- Önizleme kabarcıkları: 6 sn döngü, y 0→−7→0, iki tekrar.
- Etkileşimli arena: sabit konum; sürekli sallanma yok. Seçim komutu değiştirir.
- Reduced motion: bütün animasyonlar ve geçişler kapalı.

## Sayfalar
1. Canlı: iki oyun, filtre, nasıl oynanır özeti.
2. Arena: altı örnek bayrak, sabit tur göstergesi, seçim, komut, sıralama.
3. Tuval: özgün kodla çizilmiş 64×48 örnek görsel, koordinat ve sekiz renk seçimi. Ok tuşlarıyla koordinat seçilebilir. Henüz yakınlaştırma yok.
4. Sezonlar: örnek eser kartları ve eser penceresi. Gerçek destekçi verisi yok.

## Doğrulama
Sistem Chromium'u ve geçici Playwright kurulumu ile 390×844 ve 1440×1050 boyutlarında 16 kontrol geçti: sekiz rota/boyut taşma kontrolü; iki boyutta bayrak seçimi, renk+koordinat seçimi, yardım açılıp kapanması ve yayın filtresi. Sayfa JS hatası görülmedi. Tam sayfa ekran görüntüleri incelendi. Bu kontroller gerçek TikTok entegrasyonunu veya tam WCAG uyumluluğunu doğrulamaz.

İlk kontrolde sürekli arena hareketi otomasyonun kararlı tıklamasını engelledi; etkileşimli arenada sürekli hareket kaldırıldı. Eksik ok glifleri inline SVG ile değiştirildi.

## Açık kararlar
Gerçek marka ve hesaplar, tur süresi, ücretsiz oy bekleme süresi, artı/eksi oy dengesi, hediye kuralları ve güncel TikTok uygunluk incelemesi. Taslak bunları kesinleştirmez.

## Çoklu dil güncellemesi
Beş dil eklendi: tr/en/es/pt/id. Mobil başlık iki satırlı düzenle dil seçiciyi barındırır. Uzun çeviriler için komut kutusu, butonlar, alt bilgiler ve başlıklar satır kırabilir. Site diline göre oy/renk komutları üretilir; yardımda beş dilin örnekleri birlikte görünür. Yeni İngilizce ve Endonezce ekran görüntüleri `live-en-390.png`, `arena-id-390.png` ve `help-en-390.png`.

Doğrulama: 5 dil × 4 rota × 3 genişlik (320/390/1440) = 60 taşma kontrolü geçti. Dil tercihi yenilemede, bayrak/renk/koordinat seçimi dil değişiminde korundu. es-MX tarayıcı dili es olarak seçildi. İki farklı dilde komut deneme ve yardım etkileşimleri kontrol edildi; JS hatası yok. Saf komut ayrıştırıcısı için 5 Node testi geçti. Çeviriler için henüz ana dili konuşan editör incelemesi yapılmadı.

## Kopyalama düzeltmesi
Önceki uygulama yalnızca navigator.clipboard.writeText kullanıyordu; bu API bulunmadığında veya reddedildiğinde otomatik kopyalama yapılamıyordu. Yeni akış gerçek tıklama sırasında seçilebilir textarea ile senkron kopyalamayı dener, ardından modern API'yi kullanır. İkisi de engellenirse komutu seçili bir textarea içinde sunan, tekrar deneme düğmeli erişilebilir pencere açılır. Başarı bildirimi yalnızca tarayıcının kopyalama işlemini başarılı raporlaması halinde gösterilir.

Chromium'da normal API, modern API eksikliği, yalnızca modern API ve tüm otomatik yöntemlerin reddedilmesi olmak üzere dört durum test edildi. Başarılı dallarda gerçek pano Türkçe/İngilizce komutlarla okundu. Engelli durumda seçili komut, tekrar deneme ve yanlış başarı bildirimi verilmemesi kontrol edildi: 10 kontrol geçti. Gerçek iOS/Safari testi yapılmadı. Güncel tek dosyalık teslim ayrıca `birlikte-demo-v2.html` adıyla kaydedildi; daha önce indirilen dosya kendiliğinden güncellenmez.
