'use strict';
/* =========================================================
   ortak.js - tüm sayfalarda yüklenen ortak kod
   Menü, tema, Quest modu, localStorage yardımcıları,
   veri çekme ve gözlük kartı oluşturma burada.
   ========================================================= */

const DEPO_ANAHTARLARI = {
  tema: 'vrehber-tema',
  questModu: 'vrehber-quest-modu',
  favoriler: 'vrehber-favoriler',
  karsilastirma: 'vrehber-karsilastirma',
  haberKonusu: 'vrehber-haber-konusu',
  formTaslagi: 'vrehber-iletisim-taslagi',
  testYanitlari: 'vrehber-test-yanitlari'
};

const VERI_ADRESI = 'data/data.json';

/* ---------- localStorage yardımcıları ---------- */
function depodanOku(anahtar, varsayilanDeger) {
  try {
    const hamDeger = localStorage.getItem(anahtar);
    return hamDeger === null ? varsayilanDeger : JSON.parse(hamDeger);
  } catch (hata) {
    // Gizli sekme veya bozuk veri: varsayılana dön
    return varsayilanDeger;
  }
}

function depoyaYaz(anahtar, deger) {
  try {
    localStorage.setItem(anahtar, JSON.stringify(deger));
  } catch (hata) {
    console.warn('localStorage kullanılamıyor:', hata);
  }
}

function depodanSil(anahtar) {
  try {
    localStorage.removeItem(anahtar);
  } catch (hata) {
    console.warn('localStorage kullanılamıyor:', hata);
  }
}

/* ---------- Mobil menü (click + keydown olayları) ---------- */
function mobilMenuyuKur() {
  const menuDugmesi = document.getElementById('menuDugme');
  const menu = document.getElementById('anaMenu');
  if (!menuDugmesi || !menu) return;

  function menuyuAyarla(acikMi) {
    menu.classList.toggle('acik', acikMi);
    menuDugmesi.setAttribute('aria-expanded', String(acikMi));
    menuDugmesi.setAttribute('aria-label', acikMi ? 'Menüyü kapat' : 'Menüyü aç');
  }

  menuDugmesi.addEventListener('click', () => {
    menuyuAyarla(!menu.classList.contains('acik'));
  });

  // Bir bağlantıya tıklanınca menüyü kapat
  menu.addEventListener('click', (olay) => {
    if (olay.target.closest('a')) menuyuAyarla(false);
  });

  // Escape tuşu menüyü kapatır ve odağı düğmeye geri verir
  document.addEventListener('keydown', (olay) => {
    if (olay.key === 'Escape' && menu.classList.contains('acik')) {
      menuyuAyarla(false);
      menuDugmesi.focus();
    }
  });

  // Menünün dışına tıklanınca kapat
  document.addEventListener('click', (olay) => {
    if (menu.classList.contains('acik') && !menu.contains(olay.target) && !menuDugmesi.contains(olay.target)) {
      menuyuAyarla(false);
    }
  });

  // Klavye odağı menüden çıkınca (Tab ile sayfaya geçince) kapat
  menu.addEventListener('focusout', (olay) => {
    const yeniOdak = olay.relatedTarget;
    if (yeniOdak && !menu.contains(yeniOdak) && yeniOdak !== menuDugmesi) menuyuAyarla(false);
  });
}

/* ---------- Gece modu (classList + localStorage) ----------
   Kayıtlı tercih, sayfa çizilmeden önce tema-erken.js ile uygulanır;
   burada yalnızca düğme bağlanır. */
function temayiKur() {
  const temaDugmesi = document.getElementById('temaDugme');
  const kokOge = document.documentElement;
  if (!temaDugmesi) return;

  temaDugmesi.setAttribute('aria-pressed', String(kokOge.classList.contains('gece-modu')));

  temaDugmesi.addEventListener('click', () => {
    const geceMi = kokOge.classList.toggle('gece-modu');
    temaDugmesi.setAttribute('aria-pressed', String(geceMi));
    const temaRengi = document.querySelector('meta[name="theme-color"]');
    if (temaRengi) temaRengi.content = geceMi ? '#16130f' : '#f4efe6';
    depoyaYaz(DEPO_ANAHTARLARI.tema, geceMi ? 'gece' : 'gunduz');
  });
}

/* ---------- Quest modu ----------
   Quest tarayıcısı algılanınca tema-erken.js kendiliğinden açar;
   kullanıcı düğmeyle açıp kapatabilir, tercih saklanır. */
function questModunuKur() {
  const questDugmesi = document.getElementById('questDugme');
  const kokOge = document.documentElement;
  if (!questDugmesi) return;

  questDugmesi.setAttribute('aria-pressed', String(kokOge.classList.contains('quest-modu')));

  questDugmesi.addEventListener('click', () => {
    const aktifMi = kokOge.classList.toggle('quest-modu');
    questDugmesi.setAttribute('aria-pressed', String(aktifMi));
    depoyaYaz(DEPO_ANAHTARLARI.questModu, aktifMi);
  });
}

/* ---------- Veri çekme (fetch + async/await) ---------- */
let gozlukOnbellegi = null;

async function gozlukleriGetir() {
  if (gozlukOnbellegi) return gozlukOnbellegi;

  const yanit = await fetch(VERI_ADRESI);
  if (!yanit.ok) {
    throw new Error(`Veri dosyası okunamadı (HTTP ${yanit.status}).`);
  }
  const veri = await yanit.json();
  if (!Array.isArray(veri.gozlukler)) {
    throw new Error('Veri dosyasının biçimi beklenenden farklı.');
  }
  gozlukOnbellegi = veri.gozlukler;
  return gozlukOnbellegi;
}

function veriHataMesaji(hata) {
  if (location.protocol === 'file:') {
    return 'Veriler yüklenemedi: Tarayıcılar dosyadan doğrudan açılan sayfalarda fetch işlemine izin vermez. Siteyi bir sunucu üzerinden (ör. VS Code Live Server) açın.';
  }
  return `Veriler yüklenemedi: ${hata.message}`;
}

/* ---------- Yükleniyor / hata kutusu ---------- */
function durumGoster(kutu, durumTuru, mesaj, tekrarDeneIslevi) {
  kutu.replaceChildren();
  kutu.className = `durum durum-${durumTuru}`;
  kutu.hidden = false;

  if (durumTuru === 'yukleniyor') {
    const donenSimge = document.createElement('span');
    donenSimge.className = 'donen';
    donenSimge.setAttribute('aria-hidden', 'true');
    kutu.append(donenSimge);
  }

  const mesajParagrafi = document.createElement('p');
  mesajParagrafi.textContent = mesaj;
  kutu.append(mesajParagrafi);

  if (tekrarDeneIslevi) {
    const tekrarDugmesi = document.createElement('button');
    tekrarDugmesi.type = 'button';
    tekrarDugmesi.className = 'dugme dugme-ikincil';
    tekrarDugmesi.textContent = 'Tekrar dene';
    tekrarDugmesi.addEventListener('click', tekrarDeneIslevi);
    kutu.append(tekrarDugmesi);
  }
}

function durumGizle(kutu) {
  kutu.hidden = true;
  kutu.replaceChildren();
}

/* ---------- Bildirim (toast) ---------- */
let bildirimZamanlayicisi = null;

function bildirimGoster(mesaj, baglanti) {
  let bildirimKutusu = document.getElementById('bildirim');
  if (!bildirimKutusu) {
    bildirimKutusu = document.createElement('div');
    bildirimKutusu.id = 'bildirim';
    bildirimKutusu.className = 'bildirim';
    bildirimKutusu.setAttribute('role', 'status');
    bildirimKutusu.setAttribute('aria-live', 'polite');
    document.body.append(bildirimKutusu);
  }

  const mesajMetni = document.createElement('span');
  mesajMetni.textContent = mesaj;
  bildirimKutusu.replaceChildren(mesajMetni);

  if (baglanti) {
    const baglantiOgesi = document.createElement('a');
    baglantiOgesi.href = baglanti.adres;
    baglantiOgesi.textContent = baglanti.metin;
    bildirimKutusu.append(baglantiOgesi);
  }

  bildirimKutusu.classList.add('gorunur');
  clearTimeout(bildirimZamanlayicisi);
  bildirimZamanlayicisi = setTimeout(() => bildirimKutusu.classList.remove('gorunur'), 4000);
}

/* ---------- Favoriler ve karşılaştırma listesi ---------- */
function favorileriOku() {
  const kayitli = depodanOku(DEPO_ANAHTARLARI.favoriler, []);
  // Bozuk veya beklenmeyen türde kayıt sayfayı çökertmesin
  return new Set(Array.isArray(kayitli) ? kayitli.filter((id) => typeof id === 'string') : []);
}

function favoriyiDegistir(gozlukId) {
  const favoriler = favorileriOku();
  if (favoriler.has(gozlukId)) {
    favoriler.delete(gozlukId);
  } else {
    favoriler.add(gozlukId);
  }
  depoyaYaz(DEPO_ANAHTARLARI.favoriler, [...favoriler]);
  return favoriler.has(gozlukId);
}

function karsilastirmaListesiniOku() {
  const liste = depodanOku(DEPO_ANAHTARLARI.karsilastirma, []);
  return Array.isArray(liste) ? liste.filter((id) => typeof id === 'string').slice(-2) : [];
}

function karsilastirmayaEkle(gozlukId) {
  const liste = karsilastirmaListesiniOku().filter((id) => id !== gozlukId);
  liste.push(gozlukId);
  const sonIkiGozluk = liste.slice(-2);
  depoyaYaz(DEPO_ANAHTARLARI.karsilastirma, sonIkiGozluk);
  return sonIkiGozluk;
}

/* ---------- Arama metni normalleştirme ----------
   Türkçe toLocaleLowerCase('tr-TR') "I" harfini "ı" yapar; bu yüzden İngilizce
   adlarda ("Index", "VIVE", "AI") arama bozulur. I/İ/ı/i harflerini tek harfe
   indirip büyük-küçük harf farkını kaldırırız: "ındex", "Index", "INDEX" aynı sonucu verir. */
function aramaIcinNormallestir(metin) {
  return String(metin)
    .replace(/[İI]/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i');
}

/* ---------- Biçimlendirme ---------- */
const fiyatBicimi = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

function cozunurlukMetni(gozluk) {
  return `${gozluk.genislik} × ${gozluk.yukseklik}`;
}

/* ---------- Gözlük kartı (createElement ile dinamik) ---------- */
function ozellikEkle(liste, terim, deger) {
  const satir = document.createElement('div');
  const terimOgesi = document.createElement('dt');
  const degerOgesi = document.createElement('dd');
  terimOgesi.textContent = terim;
  degerOgesi.textContent = deger;
  satir.append(terimOgesi, degerOgesi);
  liste.append(satir);
}

/* Düğmenin görünen yazısı erişilebilir adın içinde kalır (ör. "Favoride, Meta Quest 3") */
function favoriDugmesiniGuncelle(dugme, favorideMi) {
  dugme.setAttribute('aria-pressed', String(favorideMi));
  dugme.querySelector('.dugme-simge').textContent = favorideMi ? '♥' : '♡';
  dugme.querySelector('.dugme-metni').textContent = favorideMi ? 'Favoride' : 'Favori';
}

function dugmeIcerigiOlustur(dugme, simge, metin, gozlukAdi) {
  const simgeOgesi = document.createElement('span');
  simgeOgesi.className = 'dugme-simge';
  simgeOgesi.setAttribute('aria-hidden', 'true');
  simgeOgesi.textContent = simge;
  const metinOgesi = document.createElement('span');
  metinOgesi.className = 'dugme-metni';
  metinOgesi.textContent = metin;
  const gizliAd = document.createElement('span');
  gizliAd.className = 'gorsel-gizli';
  gizliAd.textContent = `, ${gozlukAdi}`;
  dugme.append(simgeOgesi, metinOgesi, gizliAd);
}

function gozlukKartiOlustur(gozluk, favorideMi, siraNo) {
  const kart = document.createElement('article');
  kart.className = 'kart gozluk-karti';
  kart.classList.toggle('favori', favorideMi);
  kart.dataset.id = gozluk.id;

  const gorselAlani = document.createElement('div');
  gorselAlani.className = 'kart-gorsel-alani';
  if (siraNo) {
    const numara = document.createElement('span');
    numara.className = 'kart-no';
    numara.setAttribute('aria-hidden', 'true');
    numara.textContent = `No. ${String(siraNo).padStart(2, '0')}`;
    gorselAlani.append(numara);
  }

  const gorsel = document.createElement('img');
  gorsel.className = 'kart-gorseli';
  gorsel.src = gozluk.gorsel;
  gorsel.alt = `${gozluk.ad} için temsili ${gozluk.tur.toLocaleLowerCase('tr-TR')} VR gözlük çizimi`;
  gorsel.width = 400;
  gorsel.height = 260;
  gorsel.loading = 'lazy';
  gorselAlani.append(gorsel);

  const govde = document.createElement('div');
  govde.className = 'kart-govde';

  const ustSatir = document.createElement('div');
  ustSatir.className = 'kart-ust';
  const turRozeti = document.createElement('span');
  turRozeti.className = 'rozet';
  turRozeti.textContent = gozluk.tur;
  const markaYil = document.createElement('span');
  markaYil.textContent = `${gozluk.marka} · ${gozluk.yil}`;
  ustSatir.append(turRozeti, markaYil);

  const baslik = document.createElement('h3');
  baslik.textContent = gozluk.ad;

  const aciklama = document.createElement('p');
  aciklama.className = 'kart-aciklama';
  aciklama.textContent = gozluk.aciklama;

  const ozellikListesi = document.createElement('dl');
  ozellikListesi.className = 'ozellik-listesi';
  ozellikEkle(ozellikListesi, 'Çözünürlük (göz başına)', cozunurlukMetni(gozluk));
  ozellikEkle(ozellikListesi, 'Yenileme hızı', `${gozluk.yenileme} Hz`);
  ozellikEkle(ozellikListesi, 'Ağırlık', `${gozluk.agirlik} g`);
  ozellikEkle(ozellikListesi, 'Çıkış fiyatı', fiyatBicimi.format(gozluk.fiyat));

  const altSatir = document.createElement('div');
  altSatir.className = 'kart-alt';

  const favoriDugmesi = document.createElement('button');
  favoriDugmesi.type = 'button';
  favoriDugmesi.className = 'dugme dugme-ikincil favori-dugmesi';
  favoriDugmesi.dataset.eylem = 'favori';
  dugmeIcerigiOlustur(favoriDugmesi, '♡', 'Favori', gozluk.ad);
  favoriDugmesiniGuncelle(favoriDugmesi, favorideMi);

  const karsilastirDugmesi = document.createElement('button');
  karsilastirDugmesi.type = 'button';
  karsilastirDugmesi.className = 'dugme dugme-ikincil';
  karsilastirDugmesi.dataset.eylem = 'karsilastir';
  dugmeIcerigiOlustur(karsilastirDugmesi, '⇄', 'Karşılaştır', gozluk.ad);

  altSatir.append(favoriDugmesi, karsilastirDugmesi);
  govde.append(ustSatir, baslik, aciklama, ozellikListesi, altSatir);
  kart.append(gorselAlani, govde);
  return kart;
}

/* Kart düğmeleri için olay yetkilendirme (event delegation) */
function kartEylemleriniBagla(kapsayici, favoriDegisinceIslevi) {
  kapsayici.addEventListener('click', (olay) => {
    const dugme = olay.target.closest('button[data-eylem]');
    if (!dugme) return;

    const kart = dugme.closest('[data-id]');
    const gozlukId = kart.dataset.id;
    const gozlukAdi = kart.querySelector('h3').textContent;

    if (dugme.dataset.eylem === 'favori') {
      const favorideMi = favoriyiDegistir(gozlukId);
      favoriDugmesiniGuncelle(dugme, favorideMi);
      kart.classList.toggle('favori', favorideMi);
      bildirimGoster(favorideMi ? `${gozlukAdi} favorilere eklendi.` : `${gozlukAdi} favorilerden çıkarıldı.`);
      if (favoriDegisinceIslevi) favoriDegisinceIslevi(gozlukId, favorideMi);
    } else if (dugme.dataset.eylem === 'karsilastir') {
      const liste = karsilastirmayaEkle(gozlukId);
      bildirimGoster(`${gozlukAdi} karşılaştırmaya eklendi (${liste.length}/2).`, {
        metin: 'Karşılaştır →',
        adres: 'karsilastir.html'
      });
    }
  });
}

/* ---------- Başlat ---------- */
mobilMenuyuKur();
temayiKur();
questModunuKur();

const yilOgesi = document.getElementById('yil');
if (yilOgesi) yilOgesi.textContent = String(new Date().getFullYear());
