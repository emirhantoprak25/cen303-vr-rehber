'use strict';
/* karsilastir.js - iki gözlüğü tabloda yan yana gösterir */

const birinciSecim = document.getElementById('birinciGozluk');
const ikinciSecim = document.getElementById('ikinciGozluk');
const takasDugmesi = document.getElementById('takasDugmesi');
const karsilastirmaDurum = document.getElementById('karsilastirmaDurum');
const karsilastirmaBasliklari = document.getElementById('karsilastirmaBasliklari');
const karsilastirmaTablosu = document.getElementById('karsilastirmaTablosu');

let gozlukSozlugu = new Map();

/*
  Her satır: etiket, değeri metne çeviren işlev ve (varsa) hangi yönün daha iyi olduğu.
  'buyuk' = büyük olan üstün, 'kucuk' = küçük olan üstün.
*/
const KARSILASTIRMA_SATIRLARI = [
  { etiket: 'Marka', metin: (g) => g.marka },
  { etiket: 'Tür', metin: (g) => g.tur },
  { etiket: 'Çıkış yılı', metin: (g) => String(g.yil), sayi: (g) => g.yil, ustun: 'buyuk' },
  { etiket: 'Çıkış fiyatı', metin: (g) => fiyatBicimi.format(g.fiyat), sayi: (g) => g.fiyat, ustun: 'kucuk' },
  { etiket: 'Çözünürlük (göz başına)', metin: cozunurlukMetni, sayi: (g) => g.genislik * g.yukseklik, ustun: 'buyuk' },
  { etiket: 'Yenileme hızı', metin: (g) => `${g.yenileme} Hz`, sayi: (g) => g.yenileme, ustun: 'buyuk' },
  { etiket: 'Ağırlık', metin: (g) => `${g.agirlik} g`, sayi: (g) => g.agirlik, ustun: 'kucuk' },
  { etiket: 'İşlemci / bağlantı', metin: (g) => g.islemci },
  { etiket: 'Renkli karma gerçeklik', metin: (g) => (g.karmaGerceklik ? 'Var' : 'Yok') }
];

function ustunTarafiBul(satir, birinci, ikinci) {
  if (!satir.sayi) return null;
  const birinciDeger = satir.sayi(birinci);
  const ikinciDeger = satir.sayi(ikinci);
  if (birinciDeger === ikinciDeger) return null;
  const birinciUstun = satir.ustun === 'buyuk' ? birinciDeger > ikinciDeger : birinciDeger < ikinciDeger;
  return birinciUstun ? 0 : 1;
}

function hucreOlustur(etiketAdi, metin, ekSinif) {
  const hucre = document.createElement(etiketAdi);
  hucre.textContent = metin;
  if (ekSinif) hucre.className = ekSinif;
  return hucre;
}

function baslikGorseliOlustur(gozluk) {
  const sekil = document.createElement('figure');
  sekil.className = 'kart';
  const gorsel = document.createElement('img');
  gorsel.src = gozluk.gorsel;
  gorsel.alt = `${gozluk.ad} için temsili VR gözlük çizimi`;
  gorsel.width = 400;
  gorsel.height = 260;
  const altYazi = document.createElement('figcaption');
  altYazi.textContent = gozluk.ad;
  sekil.append(gorsel, altYazi);
  return sekil;
}

function tabloyuCiz() {
  const birinci = gozlukSozlugu.get(birinciSecim.value);
  const ikinci = gozlukSozlugu.get(ikinciSecim.value);
  if (!birinci || !ikinci) return;

  karsilastirmaBasliklari.replaceChildren(baslikGorseliOlustur(birinci), baslikGorseliOlustur(ikinci));

  const tabloBasi = document.createElement('thead');
  const basSatiri = document.createElement('tr');
  const kosebasi = hucreOlustur('th', 'Özellik');
  kosebasi.scope = 'col';
  const birinciBaslik = hucreOlustur('th', birinci.ad);
  birinciBaslik.scope = 'col';
  const ikinciBaslik = hucreOlustur('th', ikinci.ad);
  ikinciBaslik.scope = 'col';
  basSatiri.append(kosebasi, birinciBaslik, ikinciBaslik);
  tabloBasi.append(basSatiri);

  const tabloGovdesi = document.createElement('tbody');
  for (const satir of KARSILASTIRMA_SATIRLARI) {
    const tabloSatiri = document.createElement('tr');
    const satirBasligi = hucreOlustur('th', satir.etiket);
    satirBasligi.scope = 'row';
    const ustunTaraf = ustunTarafiBul(satir, birinci, ikinci);
    tabloSatiri.append(
      satirBasligi,
      hucreOlustur('td', satir.metin(birinci), ustunTaraf === 0 ? 'ustun' : ''),
      hucreOlustur('td', satir.metin(ikinci), ustunTaraf === 1 ? 'ustun' : '')
    );
    tabloGovdesi.append(tabloSatiri);
  }

  const baslikYazisi = karsilastirmaTablosu.querySelector('caption');
  karsilastirmaTablosu.replaceChildren(baslikYazisi, tabloBasi, tabloGovdesi);
}

function secimiKaydet() {
  depoyaYaz(DEPO_ANAHTARLARI.karsilastirma, [birinciSecim.value, ikinciSecim.value]);
}

function secimKutulariniDoldur(gozlukler) {
  for (const secimKutusu of [birinciSecim, ikinciSecim]) {
    secimKutusu.replaceChildren(
      ...gozlukler.map((gozluk) => {
        const secenek = document.createElement('option');
        secenek.value = gozluk.id;
        secenek.textContent = gozluk.ad;
        return secenek;
      })
    );
  }

  // Katalogdan eklenenler varsa onları, yoksa ilk iki gözlüğü seç
  const kayitliListe = [...new Set(karsilastirmaListesiniOku())].filter((id) => gozlukSozlugu.has(id));
  const varsayilanlar = gozlukler.map((gozluk) => gozluk.id).filter((id) => !kayitliListe.includes(id));
  const secilecekler = [...kayitliListe, ...varsayilanlar].slice(0, 2);
  birinciSecim.value = secilecekler[0];
  ikinciSecim.value = secilecekler[1];
  birinciSecim.dataset.onceki = birinciSecim.value;
  ikinciSecim.dataset.onceki = ikinciSecim.value;
}

async function karsilastirmaSayfasiniYukle() {
  durumGoster(karsilastirmaDurum, 'yukleniyor', 'Gözlükler yükleniyor…');
  try {
    const gozlukler = await gozlukleriGetir();
    gozlukSozlugu = new Map(gozlukler.map((gozluk) => [gozluk.id, gozluk]));
    secimKutulariniDoldur(gozlukler);
    durumGizle(karsilastirmaDurum);
    tabloyuCiz();
  } catch (hata) {
    durumGoster(karsilastirmaDurum, 'hata', veriHataMesaji(hata), karsilastirmaSayfasiniYukle);
  }
}

for (const secimKutusu of [birinciSecim, ikinciSecim]) {
  secimKutusu.addEventListener('change', () => {
    const digerKutu = secimKutusu === birinciSecim ? ikinciSecim : birinciSecim;
    // Aynı gözlük iki tarafa seçilirse yer değiştir
    if (secimKutusu.value === digerKutu.value) {
      digerKutu.value = secimKutusu.dataset.onceki;
      digerKutu.dataset.onceki = digerKutu.value;
    }
    secimKutusu.dataset.onceki = secimKutusu.value;
    secimiKaydet();
    tabloyuCiz();
  });
}

takasDugmesi.addEventListener('click', () => {
  const birinciDeger = birinciSecim.value;
  birinciSecim.value = ikinciSecim.value;
  ikinciSecim.value = birinciDeger;
  birinciSecim.dataset.onceki = birinciSecim.value;
  ikinciSecim.dataset.onceki = ikinciSecim.value;
  secimiKaydet();
  tabloyuCiz();
});

karsilastirmaSayfasiniYukle();
