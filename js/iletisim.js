'use strict';
/* iletisim.js - form doğrulama, hata mesajları ve localStorage taslağı */

const iletisimFormu = document.getElementById('iletisimFormu');
const formSonucu = document.getElementById('formSonucu');
const taslakBilgisi = document.getElementById('taslakBilgisi');
const taslakSilDugmesi = document.getElementById('taslakSil');
const mesajAlani = document.getElementById('mesaj');
const mesajSayaci = document.getElementById('mesajSayac');

const TASLAK_ALANLARI = ['adSoyad', 'eposta', 'konu', 'mesaj'];
const TASLAK_OMRU_MS = 7 * 24 * 60 * 60 * 1000; // 7 gün; paylaşılan cihazda eski bilgi kalmasın

/* HTML'deki required/minlength/type="email" nitelikleri JS olmadan da çalışır.
   JS yüklenince tarayıcının baloncukları yerine alan yanındaki Türkçe mesajları kullanırız. */
iletisimFormu.noValidate = true;
const EPOSTA_DESENI = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AD_DESENI = /^[\p{L}\s.'-]+$/u;

/* Her alanın kuralı: hata varsa mesaj, yoksa boş metin döndürür */
const DOGRULAMA_KURALLARI = {
  adSoyad(alan) {
    const deger = alan.value.trim();
    if (!deger) return 'Lütfen adını ve soyadını yaz.';
    if (deger.length < 3) return 'Ad soyad en az 3 karakter olmalı.';
    if (!AD_DESENI.test(deger)) return 'Ad soyad yalnızca harf içermeli.';
    return '';
  },
  eposta(alan) {
    const deger = alan.value.trim();
    if (!deger) return 'E-posta adresi gerekli.';
    if (!EPOSTA_DESENI.test(deger)) return 'Geçerli bir e-posta yaz (ör. ad@ornek.com).';
    return '';
  },
  konu(alan) {
    return alan.value ? '' : 'Lütfen bir konu seç.';
  },
  mesaj(alan) {
    const uzunluk = alan.value.trim().length;
    if (uzunluk === 0) return 'Mesaj boş bırakılamaz.';
    if (uzunluk < 20) return `Mesaj en az 20 karakter olmalı (şu an ${uzunluk}).`;
    return '';
  },
  onay(alan) {
    return alan.checked ? '' : 'Devam etmek için onay kutusunu işaretle.';
  }
};

/* Hata mesajını ilgili alanın hemen altındaki span'a yazar */
function alaniDogrula(alan) {
  const kural = DOGRULAMA_KURALLARI[alan.name];
  if (!kural) return true;

  const hataMesaji = kural(alan);
  const hataKutusu = document.getElementById(`${alan.id}Hata`);
  hataKutusu.textContent = hataMesaji;
  alan.setAttribute('aria-invalid', String(Boolean(hataMesaji)));
  alan.closest('.form-alani').classList.toggle('hatali', Boolean(hataMesaji));
  return !hataMesaji;
}

function karakterSayaciniGuncelle() {
  mesajSayaci.textContent = `${mesajAlani.value.length} / ${mesajAlani.maxLength}`;
}

/* ---------- Taslak (localStorage) ---------- */
let taslakZamanlayicisi = null;

let taslakBekliyorMu = false;

function taslagiHemenKaydet() {
  clearTimeout(taslakZamanlayicisi);
  taslakBekliyorMu = false;
  const alanlar = {};
  for (const alanAdi of TASLAK_ALANLARI) {
    alanlar[alanAdi] = iletisimFormu.elements[alanAdi].value;
  }
  const bosMu = Object.values(alanlar).every((deger) => !deger.trim());
  if (bosMu) {
    depodanSil(DEPO_ANAHTARLARI.formTaslagi);
  } else {
    depoyaYaz(DEPO_ANAHTARLARI.formTaslagi, { alanlar, kayitZamani: new Date().getTime() });
  }
}

/* Her tuşta değil, yazmaya 300 ms ara verince kaydet */
function taslagiKaydet() {
  clearTimeout(taslakZamanlayicisi);
  taslakBekliyorMu = true;
  taslakZamanlayicisi = setTimeout(taslagiHemenKaydet, 300);
}

function taslagiGeriYukle() {
  const taslak = depodanOku(DEPO_ANAHTARLARI.formTaslagi, null);
  if (!taslak || typeof taslak !== 'object' || !taslak.alanlar) return;

  const eskiMi = new Date().getTime() - Number(taslak.kayitZamani) > TASLAK_OMRU_MS;
  if (!(Number(taslak.kayitZamani) > 0) || eskiMi) {
    depodanSil(DEPO_ANAHTARLARI.formTaslagi);
    return;
  }

  for (const alanAdi of TASLAK_ALANLARI) {
    if (typeof taslak.alanlar[alanAdi] === 'string') {
      iletisimFormu.elements[alanAdi].value = taslak.alanlar[alanAdi];
    }
  }
  taslakBilgisi.hidden = false;
  karakterSayaciniGuncelle();
}

function hataGosterimleriniTemizle() {
  for (const alan of iletisimFormu.elements) {
    if (!DOGRULAMA_KURALLARI[alan.name]) continue;
    document.getElementById(`${alan.id}Hata`).textContent = '';
    alan.removeAttribute('aria-invalid');
    alan.closest('.form-alani').classList.remove('hatali');
  }
}

/* ---------- Olaylar ---------- */
iletisimFormu.addEventListener('submit', (olay) => {
  olay.preventDefault();
  formSonucu.hidden = true;

  let ilkHataliAlan = null;
  for (const alanAdi of Object.keys(DOGRULAMA_KURALLARI)) {
    const alan = iletisimFormu.elements[alanAdi];
    const gecerliMi = alaniDogrula(alan);
    if (!gecerliMi && !ilkHataliAlan) ilkHataliAlan = alan;
  }

  if (ilkHataliAlan) {
    ilkHataliAlan.focus();
    return;
  }

  // Başarılı: kullanıcı adı textContent ile yazılır (innerHTML yok)
  const ad = iletisimFormu.elements.adSoyad.value.trim().split(/\s+/)[0];
  formSonucu.textContent = `Teşekkürler ${ad}! Mesajın alındı. (Bu bir ders projesi olduğu için mesaj bir sunucuya gönderilmedi.)`;
  formSonucu.hidden = false;
  formSonucu.focus();

  iletisimFormu.reset();
  hataGosterimleriniTemizle();
  karakterSayaciniGuncelle();
  clearTimeout(taslakZamanlayicisi);
  taslakBekliyorMu = false;
  depodanSil(DEPO_ANAHTARLARI.formTaslagi);
  taslakBilgisi.hidden = true;
});

// Yazarken: hatalı alanı anında yeniden doğrula, taslağı kaydet
iletisimFormu.addEventListener('input', (olay) => {
  const alan = olay.target;
  if (alan.closest('.form-alani')?.classList.contains('hatali')) alaniDogrula(alan);
  if (alan === mesajAlani) karakterSayaciniGuncelle();
  if (TASLAK_ALANLARI.includes(alan.name)) taslagiKaydet();
  formSonucu.hidden = true;
});

// Alandan çıkınca doğrula (focusout kabarcıklanır, blur kabarcıklanmaz)
iletisimFormu.addEventListener('focusout', (olay) => {
  const alan = olay.target;
  // Onay kutusunun value değeri her zaman "on" olduğundan o, change olayında denetlenir
  if (alan.type === 'checkbox') return;
  if (DOGRULAMA_KURALLARI[alan.name] && alan.value !== '') alaniDogrula(alan);
});

iletisimFormu.addEventListener('change', (olay) => {
  if (olay.target.type === 'checkbox' || olay.target.tagName === 'SELECT') alaniDogrula(olay.target);
});

// Sayfadan ayrılırken bekleyen taslak kaybolmasın
window.addEventListener('pagehide', () => {
  if (taslakBekliyorMu) taslagiHemenKaydet();
});

taslakSilDugmesi.addEventListener('click', () => {
  iletisimFormu.reset();
  hataGosterimleriniTemizle();
  karakterSayaciniGuncelle();
  depodanSil(DEPO_ANAHTARLARI.formTaslagi);
  taslakBilgisi.hidden = true;
  iletisimFormu.elements.adSoyad.focus();
});

taslagiGeriYukle();
karakterSayaciniGuncelle();
