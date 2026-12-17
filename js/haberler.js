'use strict';
/* haberler.js - Hacker News (Algolia) API'den anahtarsız haber çekme */

const HABER_API_ADRESI = 'https://hn.algolia.com/api/v1/search_by_date';
const HABER_KONULARI = [
  { etiket: 'VR', sorgu: 'VR' },
  { etiket: 'Meta Quest', sorgu: 'Meta Quest' },
  { etiket: 'WebXR', sorgu: 'WebXR' },
  { etiket: 'Vision Pro', sorgu: 'Vision Pro' },
  { etiket: 'Yapay zekâ', sorgu: 'AI' }
];
const ZAMAN_ASIMI_MS = 10000;

const konuSekmeleri = document.getElementById('konuSekmeleri');
const haberSuzgeci = document.getElementById('haberSuzgeci');
const haberDurum = document.getElementById('haberDurum');
const haberListesi = document.getElementById('haberListesi');

let etkinIstek = null;
let gelenHaberler = [];
let seciliKonu = depodanOku(DEPO_ANAHTARLARI.haberKonusu, HABER_KONULARI[0].sorgu);
if (!HABER_KONULARI.some((konu) => konu.sorgu === seciliKonu)) seciliKonu = HABER_KONULARI[0].sorgu;

const tarihBicimi = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

/* Güvenlik: yalnızca http(s) bağlantılarına izin ver (javascript: vb. engellenir) */
function guvenliAdres(adres) {
  try {
    const url = new URL(adres);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch (hata) {
    return null;
  }
}

function haberOgesiOlustur(haber) {
  const tartismaAdresi = `https://news.ycombinator.com/item?id=${encodeURIComponent(haber.objectID)}`;
  const hedefAdres = guvenliAdres(haber.url) || tartismaAdresi;

  const liste = document.createElement('li');
  liste.className = 'haber';

  const icerik = document.createElement('article');
  const baslik = document.createElement('h3');
  const baglanti = document.createElement('a');
  baglanti.href = hedefAdres;
  baglanti.target = '_blank';
  baglanti.rel = 'noopener noreferrer';
  baglanti.textContent = haber.title; // API'den gelen metin: yalnızca textContent
  baslik.append(baglanti);

  const bilgi = document.createElement('p');
  bilgi.className = 'haber-bilgi';
  const puan = document.createElement('span');
  puan.textContent = `▲ ${haber.points ?? 0} puan`;
  const yazar = document.createElement('span');
  yazar.textContent = `✎ ${haber.author ?? 'bilinmiyor'}`;
  const tarih = document.createElement('time');
  const yayinTarihi = new Date(haber.created_at);
  // Tarihi bozuk tek bir kayıt bütün listeyi bozmasın
  if (Number.isNaN(yayinTarihi.getTime())) {
    tarih.textContent = 'tarih yok';
  } else {
    tarih.dateTime = yayinTarihi.toISOString();
    tarih.textContent = tarihBicimi.format(yayinTarihi);
  }
  const yorumlar = document.createElement('a');
  yorumlar.href = tartismaAdresi;
  yorumlar.target = '_blank';
  yorumlar.rel = 'noopener noreferrer';
  yorumlar.textContent = `${haber.num_comments ?? 0} yorum`;
  bilgi.append(puan, yazar, tarih, yorumlar);

  icerik.append(baslik, bilgi);
  liste.append(icerik);
  return liste;
}

function listeyiSuzVeCiz() {
  if (!haberDurum.hidden) return; // yükleniyor veya hata gösteriliyor
  const aranan = aramaIcinNormallestir(haberSuzgeci.value.trim());
  const gosterilecekler = gelenHaberler.filter(
    (haber) => !aranan || aramaIcinNormallestir(haber.title).includes(aranan)
  );

  if (gosterilecekler.length === 0) {
    const bosMesaj = document.createElement('li');
    bosMesaj.className = 'bos-durum';
    bosMesaj.textContent = gelenHaberler.length === 0
      ? 'Bu konuda haber bulunamadı.'
      : 'Süzgece uyan başlık yok.';
    haberListesi.replaceChildren(bosMesaj);
    return;
  }
  haberListesi.replaceChildren(...gosterilecekler.map(haberOgesiOlustur));
}

async function haberleriGetir(sorgu) {
  etkinIstek?.abort(); // Önceki konu hâlâ yükleniyorsa iptal et
  const istekDenetimi = new AbortController();
  etkinIstek = istekDenetimi;
  const zamanAsimi = setTimeout(() => istekDenetimi.abort(), ZAMAN_ASIMI_MS);

  haberListesi.replaceChildren();
  gelenHaberler = []; // süzgeç, yüklenirken eski konunun haberlerini göstermesin
  durumGoster(haberDurum, 'yukleniyor', `“${sorgu}” haberleri yükleniyor…`);

  // Yalnızca başlıkta, tam kelime eşleşmesi ara ("VR" sorgusu "VRAM" getirmesin)
  const parametreler = new URLSearchParams({
    query: sorgu,
    tags: 'story',
    hitsPerPage: '20',
    queryType: 'prefixNone',
    typoTolerance: 'false',
    restrictSearchableAttributes: 'title'
  });

  try {
    const yanit = await fetch(`${HABER_API_ADRESI}?${parametreler}`, { signal: istekDenetimi.signal });
    if (!yanit.ok) throw new Error(`Sunucu ${yanit.status} koduyla yanıt verdi.`);
    const veri = await yanit.json();
    gelenHaberler = (Array.isArray(veri.hits) ? veri.hits : []).filter((haber) => typeof haber.title === 'string');
    durumGizle(haberDurum);
    listeyiSuzVeCiz();
  } catch (hata) {
    if (istekDenetimi !== etkinIstek) return; // Yerine yeni istek geldi, sessizce çık
    const mesaj = hata.name === 'AbortError'
      ? 'Sunucu zamanında yanıt vermedi.'
      : `Haberler alınamadı: ${hata.message}`;
    durumGoster(haberDurum, 'hata', `${mesaj} İnternet bağlantını kontrol et.`, () => haberleriGetir(sorgu));
  } finally {
    clearTimeout(zamanAsimi);
  }
}

function sekmeleriOlustur() {
  for (const konu of HABER_KONULARI) {
    const sekme = document.createElement('button');
    sekme.type = 'button';
    sekme.className = 'dugme dugme-ikincil';
    sekme.textContent = konu.etiket;
    sekme.dataset.sorgu = konu.sorgu;
    sekme.setAttribute('aria-pressed', String(konu.sorgu === seciliKonu));
    konuSekmeleri.append(sekme);
  }
}

konuSekmeleri.addEventListener('click', (olay) => {
  const sekme = olay.target.closest('button[data-sorgu]');
  if (!sekme || sekme.dataset.sorgu === seciliKonu) return;
  seciliKonu = sekme.dataset.sorgu;
  depoyaYaz(DEPO_ANAHTARLARI.haberKonusu, seciliKonu);
  for (const digerSekme of konuSekmeleri.children) {
    digerSekme.setAttribute('aria-pressed', String(digerSekme === sekme));
  }
  haberSuzgeci.value = '';
  haberleriGetir(seciliKonu);
});

haberSuzgeci.addEventListener('input', listeyiSuzVeCiz);

sekmeleriOlustur();
haberleriGetir(seciliKonu);
