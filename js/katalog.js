'use strict';
/* katalog.js - arama, filtreleme, sıralama ve favoriler */

const filtreFormu = document.getElementById('filtreFormu');
const aramaKutusu = document.getElementById('arama');
const turSecimi = document.getElementById('turFiltresi');
const siralamaSecimi = document.getElementById('siralama');
const sadeceFavorilerKutusu = document.getElementById('sadeceFavoriler');
const sonucSayaci = document.getElementById('sonucSayaci');
const katalogDurum = document.getElementById('katalogDurum');
const gozlukListesi = document.getElementById('gozlukListesi');

let tumGozlukler = [];
let odakGozlukId = null; // öneri testinden gelen tek gözlük (katalog.html?gozluk=quest-3)

const SIRALAMA_KURALLARI = {
  onerilen: () => 0,
  'fiyat-artan': (a, b) => a.fiyat - b.fiyat,
  'fiyat-azalan': (a, b) => b.fiyat - a.fiyat,
  yeni: (a, b) => b.yil - a.yil,
  hafif: (a, b) => a.agirlik - b.agirlik,
  ad: (a, b) => a.ad.localeCompare(b.ad, 'tr')
};

function gozlukAramayaUyuyorMu(gozluk, arananMetin) {
  if (!arananMetin) return true;
  const aranabilirMetin = aramaIcinNormallestir(
    `${gozluk.ad} ${gozluk.marka} ${gozluk.tur} ${gozluk.islemci} ${gozluk.aciklama}`
  );
  return aranabilirMetin.includes(arananMetin);
}

function listeyiGuncelle() {
  const arananMetin = aramaIcinNormallestir(aramaKutusu.value.trim());
  const secilenTur = turSecimi.value;
  const favoriler = favorileriOku();
  const siralamaKurali = SIRALAMA_KURALLARI[siralamaSecimi.value] || SIRALAMA_KURALLARI.onerilen;

  const sonuclar = tumGozlukler
    .filter((gozluk) => gozlukAramayaUyuyorMu(gozluk, arananMetin))
    .filter((gozluk) => secilenTur === 'hepsi' || gozluk.tur === secilenTur)
    .filter((gozluk) => !sadeceFavorilerKutusu.checked || favoriler.has(gozluk.id))
    .filter((gozluk) => !odakGozlukId || gozluk.id === odakGozlukId)
    .sort(siralamaKurali);

  if (sonuclar.length === 0) {
    const bosMesaj = document.createElement('p');
    bosMesaj.className = 'bos-durum';
    bosMesaj.textContent = sadeceFavorilerKutusu.checked && favoriler.size === 0
      ? 'Henüz favori eklemedin. Bir karttaki ♡ düğmesine bas.'
      : 'Aramana uyan gözlük bulunamadı. Filtreleri değiştirmeyi dene.';
    gozlukListesi.replaceChildren(bosMesaj);
  } else {
    gozlukListesi.replaceChildren(
      ...sonuclar.map((gozluk) => gozlukKartiOlustur(gozluk, favoriler.has(gozluk.id), tumGozlukler.indexOf(gozluk) + 1))
    );
  }

  sonucSayaci.textContent = `${tumGozlukler.length} gözlükten ${sonuclar.length} tanesi gösteriliyor.`;
}

function turSecenekleriniDoldur() {
  const turler = [...new Set(tumGozlukler.map((gozluk) => gozluk.tur))].sort((a, b) => a.localeCompare(b, 'tr'));
  for (const tur of turler) {
    const secenek = document.createElement('option');
    secenek.value = tur;
    secenek.textContent = tur;
    turSecimi.append(secenek);
  }
}

async function katalogYukle() {
  durumGoster(katalogDurum, 'yukleniyor', 'Gözlükler yükleniyor…');
  try {
    tumGozlukler = await gozlukleriGetir();
    durumGizle(katalogDurum);
    if (turSecimi.options.length === 1) turSecenekleriniDoldur();
    const odakGozluk = tumGozlukler.find((gozluk) => gozluk.id === odakGozlukId);
    if (odakGozluk) aramaKutusu.value = odakGozluk.ad;
    else odakGozlukId = null;
    listeyiGuncelle();
  } catch (hata) {
    sonucSayaci.textContent = '';
    durumGoster(katalogDurum, 'hata', veriHataMesaji(hata), katalogYukle);
  }
}

/* Olaylar: input (her tuşta arama), change (seçimler), submit, reset */
aramaKutusu.addEventListener('input', () => {
  odakGozlukId = null; // kullanıcı yeni arama yapınca tek gözlük görünümünden çık
  listeyiGuncelle();
});
turSecimi.addEventListener('change', listeyiGuncelle);
siralamaSecimi.addEventListener('change', listeyiGuncelle);
sadeceFavorilerKutusu.addEventListener('change', listeyiGuncelle);

filtreFormu.addEventListener('submit', (olay) => {
  olay.preventDefault(); // Enter tuşu sayfayı yenilemesin
  listeyiGuncelle();
});

filtreFormu.addEventListener('reset', () => {
  // reset olayı alanlar temizlenmeden önce çalışır; bir sonraki adımda listeyi yenile
  odakGozlukId = null;
  setTimeout(listeyiGuncelle, 0);
});

kartEylemleriniBagla(gozlukListesi, (gozlukId, favorideMi) => {
  if (sadeceFavorilerKutusu.checked && !favorideMi) {
    // Kart listeden kalkacak: klavye odağı kaybolmasın diye sonuç sayacına taşı
    listeyiGuncelle();
    sonucSayaci.focus();
  }
});

/* Adres parametreleri: katalog.html?ara=Quest (arama) veya ?gozluk=quest-3 (tek gözlük) */
const adresParametreleri = new URLSearchParams(location.search);
const adrestekiArama = adresParametreleri.get('ara');
if (adrestekiArama) aramaKutusu.value = adrestekiArama.slice(0, 60);
odakGozlukId = adresParametreleri.get('gozluk');

katalogYukle();
