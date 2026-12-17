'use strict';
/*
  tema-erken.js - <head> içinde defer OLMADAN yüklenir.
  Sayfa ilk kez çizilmeden önce kayıtlı gece modunu ve Quest modunu
  <html> öğesine uygular; böylece her açılışta tema yanıp sönmez.
  Düğmeler ve kayıt işlemleri ortak.js içindedir.
*/
(function erkenTemayiUygula() {
  const kokOge = document.documentElement;
  try {
    const kayitliTema = JSON.parse(localStorage.getItem('vrehber-tema'));
    const sistemGeceMi = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const geceMi = kayitliTema === null ? sistemGeceMi : kayitliTema === 'gece';
    kokOge.classList.toggle('gece-modu', geceMi);
    // Tarayıcı çubuğunun rengi de temaya uysun
    const temaRengi = document.querySelector('meta[name="theme-color"]');
    if (temaRengi) temaRengi.content = geceMi ? '#16130f' : '#f4efe6';

    const kayitliQuest = JSON.parse(localStorage.getItem('vrehber-quest-modu'));
    const questTarayicisiMi = /OculusBrowser|Quest/i.test(navigator.userAgent);
    kokOge.classList.toggle('quest-modu', kayitliQuest === null ? questTarayicisiMi : kayitliQuest === true);
  } catch (hata) {
    // localStorage kapalıysa varsayılan (gündüz) tema kalır
  }
})();
