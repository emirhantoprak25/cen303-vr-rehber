# VRehber: Sanal Gerçeklik Gözlük Rehberi

- **Canlı site:** https://KULLANICI-ADI.github.io/cen303-vr-rehber/ *(yayına alınca güncellenecek)*
- **GitHub deposu:** https://github.com/KULLANICI-ADI/cen303-vr-rehber *(güncellenecek)*
- **Ders:** CEN303 Web Mobil Programlama, Final Projesi (bireysel)
- **Öğrenci:** AD SOYAD, ÖĞRENCİ NO

## Sitenin amacı

VRehber, popüler VR gözlüklerini tanıtan, filtrelenebilir bir katalogda listeleyen, iki modeli yan yana karşılaştıran ve okura uygun gözlüğü öneren, **teknoloji dergisi tadında** bir rehberdir.

Site **Meta Quest 3 tarayıcısı** düşünülerek tasarlandı:

- Quest tarayıcısı algılanınca **Quest modu** kendiliğinden açılır. Yazılar büyür, düğmeler kumanda ışınıyla kolay seçilir.
- **VR'a Gir** düğmesi tarayıcının yerleşik **WebXR** özelliğiyle sanal bir oda açar. **AR'da Gör** düğmesi aynı sahneyi kamera görüntüsünün üzerine yerleştirir. Kumandaların yeri ve gösterdiği yön ışın olarak çizilir.
- Sahne hiçbir kütüphane kullanılmadan doğrudan **WebGL** ile çizilir.

Proje yalnızca HTML, CSS ve JavaScript ile yazıldı. Bootstrap, Tailwind, jQuery, Three.js gibi hiçbir kütüphane kullanılmadı. Dışarıdan yalnızca Google Fonts (Fraunces, Inter) yüklenir.

**Tasarım:** Krem kâğıt zemin, mürekkep siyahı ve tek kırmızı vurgu rengi kullanıldı. Serif başlıklar, büyük ilk harf, numaralı kartlar ve "Şekil" altyazıları dergi havası verir. **Gece modu** (koyu tema) bilgisayarın tema tercihine göre kendiliğinden açılır ve elle değiştirilebilir.

## Sayfalar

| Sayfa | Açıklama |
|---|---|
| `index.html` | Kapak. Eğilen 3B gözlük görseli, editörün seçtikleri (`data/data.json`'dan), **"Sana hangi gözlük uygun?" testi** ve WebXR VR/AR bölümü. |
| `katalog.html` | 9 gözlüklük katalog: anlık arama, tür filtresi, sıralama, favoriler. `?ara=` ve `?gozluk=` adres parametreleriyle açılabilir. |
| `karsilastir.html` | İki gözlüğü tabloda karşılaştırır, üstün değeri ✓ ile işaretler. Aynı gözlük iki tarafa seçilirse yer değiştirir. |
| `haberler.html` | Hacker News API'den VR, Quest, WebXR, Vision Pro ve yapay zekâ haberleri. Yükleniyor, hata ve "Tekrar dene" durumları var. |
| `iletisim.html` | JavaScript ile doğrulanan iletişim formu, alan yanında hata mesajları, 7 gün saklanan taslak ve SSS. |

## Klasör yapısı

```
cen303-vr-rehber/
├── index.html, katalog.html, karsilastir.html, haberler.html, iletisim.html
├── css/style.css          # tek harici stil dosyası
├── js/
│   ├── tema-erken.js      # kayıtlı temayı sayfa çizilmeden uygular (yanıp sönmeyi önler)
│   ├── ortak.js           # menü, tema, Quest modu, localStorage, fetch, kart oluşturma
│   ├── anasayfa.js        # kapak eğim efekti, editörün seçtikleri
│   ├── oneri-testi.js     # "Sana hangi gözlük uygun?" testi
│   ├── katalog.js         # arama / filtre / sıralama
│   ├── karsilastir.js     # karşılaştırma tablosu
│   ├── haberler.js        # Hacker News API
│   ├── iletisim.js        # form doğrulama ve taslak
│   └── vr.js              # WebXR (VR + AR) ve saf WebGL sahnesi
├── data/data.json         # gözlük verileri
└── img/                   # SVG çizimler (logo ve gözlük görselleri)
```

## Gereksinimlerin karşılandığı yerler

> Satır numaraları teslim edilen sürüme göredir.

### HTML

| Gereksinim | Yer |
|---|---|
| En az 3 sayfa ve ortak menü | 5 sayfa, aynı menü: `index.html:37` (`<nav>`), diğer sayfalarda da aynı satır |
| Anlamsal etiketler | `index.html`: `header` 25, `nav` 37, `main` 60, `section` 61, `figure` 72, `article` 85, `footer` 197; `iletisim.html`: `aside` 118 |
| meta viewport | Tüm sayfalarda 5. satır (`index.html:5`) |
| Doğrulama nitelikli form | `iletisim.html:69`: `required` + `minlength="3"` (77), `type="email"` (83), `minlength="20" maxlength="500"` (101). Testte radyo düğmeleri `required`: `index.html:130` |
| Anlamlı alt metinleri | Logo `index.html:34`, kapak görseli `index.html:74`. Kart görsellerine dinamik alt: `js/ortak.js:317` |

### CSS (`css/style.css`)

| Gereksinim | Satır |
|---|---|
| CSS değişkenleri (`:root`) | 11; gece modu değişkenleri 38 |
| Flexbox | 78 (`body`), üst bölüm 217, filtre çubuğu 1100 |
| CSS Grid | 549 (`.kart-izgara`), test formu 957, karşılaştırma 1137 |
| Medya sorguları (önce mobil) | Tablet 1450 (`min-width: 640px`), masaüstü 1493 (`min-width: 1024px`), çok dar telefon 1434 |
| Mobilde açılıp kapanan menü | Gizli hâl 346, açık hâl 364; masaüstünde yatay (1493 sonrası) |
| Geçiş ve animasyon | `transition` 84; `@keyframes suzul` 1393, `don` 1403, `belir` 1409; 3B `perspective` 891 |
| `:hover` ve `:focus` | `:focus-visible` 142, `.dugme:hover` 417, form odak stilleri 808 |
| Erişilebilirlik | `prefers-reduced-motion` 1420, `scroll-padding-top` 71 |

### JavaScript: DOM ve olaylar

| Gereksinim | Yer |
|---|---|
| Harici `.js`, satır içi olay yok | Tüm betikler `js/` klasöründe; HTML'de `onclick` vb. ve satır içi betik yok (CSP ile de engellenir) |
| `addEventListener` ile 3'ten fazla olay | `click` `js/ortak.js:59`, `keydown` `ortak.js:69`, `focusout` `ortak.js:84`, `input` `katalog.js:89`, `change` `katalog.js:93`, `submit` `iletisim.js:122`, `reset` `oneri-testi.js:180`, `pointermove` `anasayfa.js:9`, `pagehide` `iletisim.js:175`, WebXR `select` `vr.js:556` |
| `createElement` ile dinamik oluşturma | Gözlük kartı `js/ortak.js:298`, öneri listesi `oneri-testi.js:101`, tablo `karsilastir.js:59`, haberler `haberler.js:36`, seçenekler `katalog.js:62` |
| Arama / filtreleme | `js/katalog.js:33`; Türkçe I/ı sorununu çözen normalleştirme `ortak.js:248`; haber süzgeci `haberler.js:79` |
| `classList` ile görünüm değiştirme | Menü `ortak.js:54`, gece modu `ortak.js:101`, Quest modu `ortak.js:120`, favori kartı `ortak.js:384` |

### JavaScript: veri

| Gereksinim | Yer |
|---|---|
| `fetch` + `async/await` (`data/data.json`) | `js/ortak.js:129` |
| `fetch` + `async/await` (herkese açık API) | `js/haberler.js:98`. API adresi: `haberler.js:4`. Zaman aşımı için `AbortController` (100) |
| Yükleniyor ve hata durumları | `js/ortak.js:152` (`durumGoster`): dönen simge, hata mesajı, "Tekrar dene" düğmesi |
| localStorage | `js/ortak.js:33`. Saklananlar: gece modu, Quest modu, favoriler, karşılaştırma seçimi, haber konusu, form taslağı, test yanıtları |

### JavaScript: form

| Gereksinim | Yer |
|---|---|
| Gönderimde doğrulama (`preventDefault`) | `js/iletisim.js:122`–123; test formu `oneri-testi.js:160` |
| Hata mesajı ilgili alanın yanında | `js/iletisim.js:50` (`alaniDogrula`): her alanın altındaki `<span id="...Hata">` |
| Başarı geri bildirimi | `js/iletisim.js:140` |
| Ek: form taslağı | `js/iletisim.js:71`. 7 gün sonra silinir (12) |
| Not: `novalidate` | HTML'deki `required`/`minlength`/`type="email"` nitelikleri JavaScript kapalıyken de çalışır. JS yüklenince `noValidate` (16) ile tarayıcı baloncukları yerine alan yanındaki Türkçe mesajlar gösterilir. |

### Güvenli kodlama

- Kullanıcı girdisi ve API metinleri yalnızca `textContent` ile yazılır. Projede `innerHTML` kullanılmaz (`haberler.js:49`, `iletisim.js:140`).
- API'den gelen bağlantılar `guvenliAdres()` ile denetlenir, yalnızca `http/https` kabul edilir (`haberler.js:27`). Tüm dış bağlantılarda `rel="noopener noreferrer"` vardır.
- Her sayfada **İçerik Güvenlik Politikası (CSP)** vardır: yalnızca kendi betikleri, Google Fonts ve Hacker News API'si (`index.html:6`).
- Tarayıcıdaki bozuk kayıtlar sayfayı çökertmez (`ortak.js:214`). Kullanılan API anahtar gerektirmez.

## Kullanılan API ve veri

- **Hacker News Search API (Algolia):** `https://hn.algolia.com/api/v1/search_by_date`. Ücretsiz ve anahtarsızdır. Yalnızca başlıklarda tam kelime araması yapılır.
- **`data/data.json`:** 9 VR gözlüğün çıkış yılı, fiyatı, çözünürlüğü, yenileme hızı, ağırlığı, işlemcisi ve PC uyumluluğu. Değerler üretici duyurularından derlenmiş yaklaşık bilgilerdir.
- **WebXR Device API ve WebGL:** Tarayıcının yerleşik özellikleridir, kütüphane değildir.

## Ekstra özellikler

- **Sana hangi gözlük uygun? testi** (`js/oneri-testi.js`): Dört sorunun yanıtına göre her gözlüğe puan verir (`gozluguPuanla`, 29). En uygun üçünü gerekçeleriyle listeler. Yanıtları saklar.
- **WebXR VR ve AR modu** (`js/vr.js`):
  - Oturum `requestSession` ile açılır (547).
  - Destek `isSessionSupported` ile denetlenir (613).
  - Kendi yazdığımız gölgelendiriciler kullanılır (100).
  - Her göz için ayrı çizim yapılır (`xrKaresi`, 488).
  - Kumanda ışınları çizilir (`kumandalariGuncelle`, 469).
  - AR'da arka plan saydam olur, böylece kamera görüntüsü arkada görünür.
  - Kurulum hatası veya bağlam kaybında oturum güvenle kapanır.
- **Masaüstü önizlemesi:** VR olmayan cihazlarda aynı sahne tuvalde döner. "Renkleri değiştir" düğmesiyle klavyeden de kullanılabilir.
- **Quest modu ve gece modu:** Sayfa çizilmeden önce uygulanır, ekran yanıp sönmez (`js/tema-erken.js`).
- **Erişilebilirlik:** "İçeriğe geç" bağlantısı, `aria-expanded`, `aria-pressed`, `aria-live`, `aria-invalid`, `role="alert"`, klavyeyle menü kapatma ve hareket azaltma tercihine uyum.

## Yerelde çalıştırma

`fetch` ile `data/data.json` okumak, `index.html` dosyaya çift tıklanarak açıldığında (file://) tarayıcı güvenliği nedeniyle çalışmaz. Bu durumda site ekranda açıklayıcı bir hata gösterir. Yerelde şu yollardan biriyle açın:

- VS Code **Live Server** eklentisi, ya da
- `python -m http.server 5500` komutunu çalıştırıp `http://localhost:5500` adresini açın.

WebXR yalnızca HTTPS (veya localhost) üzerinde çalışır. GitHub Pages HTTPS sağladığı için Quest 3'te canlı adres doğrudan kullanılabilir.

## Ekran görüntüleri

*(Eklenecek: `img/ekran/` klasörüne koyup aşağıdaki gibi gösterin.)*

<!-- ![Ana sayfa, masaüstü](img/ekran/anasayfa-masaustu.png) -->
<!-- ![Ana sayfa, telefon](img/ekran/anasayfa-telefon.png) -->
<!-- ![Katalog](img/ekran/katalog.png) -->
<!-- ![Karşılaştırma](img/ekran/karsilastir.png) -->
<!-- ![Haberler](img/ekran/haberler.png) -->
<!-- ![İletişim formu, hata mesajları](img/ekran/iletisim.png) -->
<!-- ![Gece modu](img/ekran/gece-modu.png) -->
<!-- ![Meta Quest 3'te VR / AR](img/ekran/quest3.jpg) -->

## Yapay zekâ ve kaynak kullanımı beyanı

*(Ödev kuralı gereği, nerede ve nasıl kullanıldığını kendi cümlelerinizle doldurun.)*

- Kullanılan araç(lar):
- Kullanıldığı yerler:
- Benim yaptıklarım / değiştirdiklerim / test ettiklerim:
- Hazır şablon veya eğitim videosu: Kullanılmadı.
