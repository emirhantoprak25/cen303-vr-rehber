'use strict';
/* =========================================================
   oneri-testi.js - "Sana hangi gözlük uygun?" testi
   Dört sorunun yanıtına göre data.json'daki her gözlüğe puan
   verir, en yüksek üç gözlüğü gerekçeleriyle listeler.
   Yanıtlar localStorage'da saklanır.
   ========================================================= */

const testFormu = document.getElementById('testFormu');
const testHatasi = document.getElementById('testHata');
const testSonucu = document.getElementById('testSonucu');
const oneriListesi = document.getElementById('oneriListesi');

const SORULAR = {
  butce: '1. soru (bütçe)',
  amac: '2. soru (kullanım amacı)',
  baglanti: '3. soru (bağlantı)',
  oncelik: '4. soru (öncelik)'
};
const BAGLANTI_TURU = { kablosuz: 'Bağımsız', pc: 'PC VR', ps5: 'Konsol' };
const GOSTERILECEK_ONERI = 3;

/* Göz başına piksel sayısı: görüntü keskinliğinin kaba ölçüsü */
function pikselSayisi(gozluk) {
  return gozluk.genislik * gozluk.yukseklik;
}

/* Her gözlüğe puan ve okunabilir gerekçeler üretir */
function gozluguPuanla(gozluk, yanit) {
  let puan = 0;
  const nedenler = [];

  // 1) Bütçe: bütçeyi aşan her 250 $ için puan düşer
  if (gozluk.fiyat <= yanit.butce) {
    puan += 3;
    nedenler.push(`Bütçene uyuyor (${fiyatBicimi.format(gozluk.fiyat)}).`);
  } else {
    puan -= Math.min(6, (gozluk.fiyat - yanit.butce) / 250);
  }

  // 2) Bağlantı türü
  const istenenTur = BAGLANTI_TURU[yanit.baglanti];
  if (gozluk.tur === istenenTur) {
    puan += 4;
    nedenler.push(yanit.baglanti === 'kablosuz' ? 'Kablosuz, tek başına çalışıyor.' : `${istenenTur} gözlüğü.`);
  } else if (yanit.baglanti === 'pc' && gozluk.pcUyumlu) {
    puan += 2;
    nedenler.push('Kablo veya kablosuz bağlantıyla PC oyunlarını da açabiliyor.');
  } else if (yanit.baglanti === 'ps5') {
    puan -= 4;
  } else {
    puan -= 1;
  }

  // 3) Kullanım amacı
  if (yanit.amac === 'oyun' && gozluk.yenileme >= 120) {
    puan += 2;
    nedenler.push(`${gozluk.yenileme} Hz ekran oyunlarda akıcı.`);
  } else if (yanit.amac === 'karma') {
    puan += gozluk.karmaGerceklik ? 4 : -2;
    if (gozluk.karmaGerceklik) nedenler.push('Renkli karma gerçeklik destekliyor.');
  } else if (yanit.amac === 'simulasyon' && pikselSayisi(gozluk) >= 2160 * 2160) {
    puan += 3;
    nedenler.push('Yüksek çözünürlük, kokpit göstergelerini net gösterir.');
  } else if (yanit.amac === 'uretkenlik' && pikselSayisi(gozluk) >= 3000 * 3000) {
    puan += 4;
    nedenler.push('Çok yüksek çözünürlük; yazı okumak ve film izlemek için ideal.');
  }

  // 4) Öncelik
  if (yanit.oncelik === 'hafiflik') {
    if (gozluk.agirlik <= 520) {
      puan += 3;
      nedenler.push(`Hafif: ${gozluk.agirlik} g.`);
    } else if (gozluk.agirlik <= 560) {
      puan += 1.5;
    }
  } else if (yanit.oncelik === 'goruntu') {
    puan += Math.min(4, pikselSayisi(gozluk) / 3000000);
    if (pikselSayisi(gozluk) >= 4000000) nedenler.push(`Göz başına ${cozunurlukMetni(gozluk)} piksel.`);
  } else if (yanit.oncelik === 'akicilik') {
    puan += gozluk.yenileme >= 144 ? 4 : gozluk.yenileme >= 120 ? 3 : 0;
  } else if (yanit.oncelik === 'fiyat') {
    puan += 3 * Math.max(0, 1 - gozluk.fiyat / 3500);
  }

  return { gozluk, puan, nedenler: nedenler.slice(0, 3) };
}

function yanitlariOku() {
  const veri = new FormData(testFormu);
  const yanit = {};
  for (const soruAdi of Object.keys(SORULAR)) yanit[soruAdi] = veri.get(soruAdi);
  return yanit;
}

function eksikSorular(yanit) {
  return Object.keys(SORULAR).filter((soruAdi) => !yanit[soruAdi]);
}

function oneriOgesiOlustur(sonuc, sira) {
  const { gozluk, nedenler } = sonuc;
  const oge = document.createElement('li');
  oge.className = 'oneri';

  const siraNo = document.createElement('span');
  siraNo.className = 'oneri-sira';
  siraNo.setAttribute('aria-hidden', 'true');
  siraNo.textContent = String(sira);

  const baslik = document.createElement('h4');
  baslik.textContent = gozluk.ad; // sıra numarasını <ol> zaten okutur

  const bilgi = document.createElement('p');
  bilgi.className = 'oneri-bilgi';
  bilgi.textContent = `${gozluk.tur} · ${gozluk.yil} · ${fiyatBicimi.format(gozluk.fiyat)}`;

  const nedenListesi = document.createElement('ul');
  const gosterilecekNedenler = nedenler.length ? nedenler : ['Yanıtlarına genel olarak en yakın seçeneklerden biri.'];
  for (const neden of gosterilecekNedenler) {
    const madde = document.createElement('li');
    madde.textContent = neden;
    nedenListesi.append(madde);
  }

  const baglanti = document.createElement('a');
  baglanti.className = 'metin-baglanti';
  baglanti.href = `katalog.html?gozluk=${encodeURIComponent(gozluk.id)}`;
  baglanti.textContent = 'Katalogda incele →';

  oge.append(siraNo, baslik, bilgi, nedenListesi, baglanti);
  return oge;
}

function sonuclariGoster(siraliSonuclar) {
  oneriListesi.replaceChildren(
    ...siraliSonuclar.slice(0, GOSTERILECEK_ONERI).map((sonuc, indis) => oneriOgesiOlustur(sonuc, indis + 1))
  );
  testSonucu.hidden = false;
}

async function testiDegerlendir(yanit) {
  try {
    const gozlukler = await gozlukleriGetir();
    const sayisalYanit = { ...yanit, butce: Number(yanit.butce) };
    const sirali = gozlukler
      .map((gozluk) => gozluguPuanla(gozluk, sayisalYanit))
      .sort((a, b) => b.puan - a.puan);
    sonuclariGoster(sirali);
    return true;
  } catch (hata) {
    testHatasi.textContent = veriHataMesaji(hata);
    return false;
  }
}

/* ---------- Olaylar ---------- */
testFormu.noValidate = true; // radyo düğmelerindeki required JS olmadan da çalışır

testFormu.addEventListener('submit', async (olay) => {
  olay.preventDefault();
  const yanit = yanitlariOku();
  const eksikler = eksikSorular(yanit);

  if (eksikler.length) {
    testHatasi.textContent = `Lütfen yanıtla: ${eksikler.map((soruAdi) => SORULAR[soruAdi]).join(', ')}.`;
    testFormu.querySelector(`input[name="${eksikler[0]}"]`).focus();
    return;
  }

  testHatasi.textContent = '';
  depoyaYaz(DEPO_ANAHTARLARI.testYanitlari, yanit);
  if (await testiDegerlendir(yanit)) testSonucu.focus();
});

testFormu.addEventListener('change', () => {
  if (testHatasi.textContent && eksikSorular(yanitlariOku()).length === 0) testHatasi.textContent = '';
});

testFormu.addEventListener('reset', () => {
  testHatasi.textContent = '';
  testSonucu.hidden = true;
  oneriListesi.replaceChildren();
  depodanSil(DEPO_ANAHTARLARI.testYanitlari);
});

/* Önceki yanıtları geri yükle (yalnızca formdaki geçerli seçenekler kabul edilir) */
function kayitliYanitlariYukle() {
  const kayitli = depodanOku(DEPO_ANAHTARLARI.testYanitlari, null);
  if (!kayitli || typeof kayitli !== 'object') return;
  for (const soruAdi of Object.keys(SORULAR)) {
    const secenek = [...testFormu.elements[soruAdi]].find((girdi) => girdi.value === kayitli[soruAdi]);
    if (secenek) secenek.checked = true;
  }
  const yanit = yanitlariOku();
  if (eksikSorular(yanit).length === 0) testiDegerlendir(yanit);
}

kayitliYanitlariYukle();
