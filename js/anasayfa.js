'use strict';
/* anasayfa.js - hero eğim efekti ve öne çıkan gözlükler */

/* ---------- Hero: imleç veya Quest kumanda ışınıyla 3B eğim ---------- */
const heroSahnesi = document.getElementById('heroSahne');
const EN_FAZLA_EGIM = 14; // derece
const hareketAzaltilsin = window.matchMedia('(prefers-reduced-motion: reduce)');

heroSahnesi.addEventListener('pointermove', (olay) => {
  if (hareketAzaltilsin.matches) return; // hareket hassasiyeti olan kullanıcılar için eğme yok
  const alan = heroSahnesi.getBoundingClientRect();
  const yatayOran = (olay.clientX - alan.left) / alan.width - 0.5;
  const dikeyOran = (olay.clientY - alan.top) / alan.height - 0.5;
  heroSahnesi.style.setProperty('--egim-y', `${(yatayOran * EN_FAZLA_EGIM * 2).toFixed(1)}deg`);
  heroSahnesi.style.setProperty('--egim-x', `${(-dikeyOran * EN_FAZLA_EGIM * 2).toFixed(1)}deg`);
});

heroSahnesi.addEventListener('pointerleave', () => {
  heroSahnesi.style.setProperty('--egim-x', '0deg');
  heroSahnesi.style.setProperty('--egim-y', '0deg');
});

/* ---------- Öne çıkan gözlükler (data.json'dan) ---------- */
const oneCikanListe = document.getElementById('oneCikanListe');
const oneCikanDurum = document.getElementById('oneCikanDurum');

async function oneCikanlariYukle() {
  durumGoster(oneCikanDurum, 'yukleniyor', 'Öne çıkan gözlükler yükleniyor…');
  try {
    const gozlukler = await gozlukleriGetir();
    const favoriler = favorileriOku();
    const oneCikanlar = gozlukler.filter((gozluk) => gozluk.oneCikan);
    oneCikanListe.replaceChildren(
      ...oneCikanlar.map((gozluk) => gozlukKartiOlustur(gozluk, favoriler.has(gozluk.id), gozlukler.indexOf(gozluk) + 1))
    );
    durumGizle(oneCikanDurum);
  } catch (hata) {
    durumGoster(oneCikanDurum, 'hata', veriHataMesaji(hata), oneCikanlariYukle);
  }
}

kartEylemleriniBagla(oneCikanListe);
oneCikanlariYukle();
