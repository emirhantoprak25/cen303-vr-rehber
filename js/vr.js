'use strict';
/* =========================================================
   vr.js - kütüphanesiz VR / AR sahnesi
   Çizim: saf WebGL 1.0   ·   Oturum: WebXR Device API
   - Masaüstünde sahne tuvalde önizleme olarak döner.
   - Meta Quest 3'te "VR'a Gir" sanal odaya, "AR'da Gör" kamera
     görüntüsünün (passthrough) üzerine aynı sahneyi çizer.
   - Kumandaların yeri ve gösterdiği yön ışın olarak çizilir;
     tetiğe basınca renk teması değişir.
   ========================================================= */
(function vrSahnesiniBaslat() {
  const tuval = document.getElementById('vrTuvali');
  const vrDugmesi = document.getElementById('vrGirisDugmesi');
  const arDugmesi = document.getElementById('arGirisDugmesi');
  const renkDugmesi = document.getElementById('renkDegistirDugmesi');
  const durumMetni = document.getElementById('vrDurum');
  if (!tuval || !vrDugmesi || !arDugmesi || !durumMetni) return;

  function durumYaz(mesaj) {
    durumMetni.textContent = mesaj;
  }

  const gl = tuval.getContext('webgl', { antialias: true, xrCompatible: true });
  if (!gl) {
    durumYaz('Bu tarayıcı WebGL desteklemediği için 3B sahne gösterilemiyor.');
    tuval.hidden = true;
    return;
  }

  /* ---------- 4x4 matris yardımcıları ----------
     WebGL matrisleri sütun öncelikli (column-major) tutar: m[sütun*4 + satır].
     "...Yaz" işlevleri sonucu verilen diziye yazar; böylece her karede
     yeni dizi oluşturulmaz (Quest'te çöp toplayıcı takılmalarını önler). */
  const Matris = {
    yeni() {
      return new Float32Array(16);
    },
    birim() {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    },
    /* hedef = a × b  (hedef, a veya b ile aynı dizi olmamalı) */
    carpYaz(hedef, a, b) {
      for (let sutun = 0; sutun < 4; sutun++) {
        for (let satir = 0; satir < 4; satir++) {
          let toplam = 0;
          for (let k = 0; k < 4; k++) toplam += a[k * 4 + satir] * b[sutun * 4 + k];
          hedef[sutun * 4 + satir] = toplam;
        }
      }
      return hedef;
    },
    /* Perspektif izdüşüm (görüş açısı radyan) */
    perspektif(gorusAcisi, enBoyOrani, yakin, uzak) {
      const f = 1 / Math.tan(gorusAcisi / 2);
      const ters = 1 / (yakin - uzak);
      return new Float32Array([
        f / enBoyOrani, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (uzak + yakin) * ters, -1,
        0, 0, 2 * uzak * yakin * ters, 0
      ]);
    },
    /* Kamera: göz noktasından hedefe bakan görünüm matrisi (lookAt) */
    bakis(goz, hedef, yukari) {
      let zx = goz[0] - hedef[0], zy = goz[1] - hedef[1], zz = goz[2] - hedef[2];
      let uzunluk = Math.hypot(zx, zy, zz);
      zx /= uzunluk; zy /= uzunluk; zz /= uzunluk;
      let xx = yukari[1] * zz - yukari[2] * zy;
      let xy = yukari[2] * zx - yukari[0] * zz;
      let xz = yukari[0] * zy - yukari[1] * zx;
      uzunluk = Math.hypot(xx, xy, xz);
      xx /= uzunluk; xy /= uzunluk; xz /= uzunluk;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([
        xx, yx, zx, 0,
        xy, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx * goz[0] + xy * goz[1] + xz * goz[2]),
        -(yx * goz[0] + yy * goz[1] + yz * goz[2]),
        -(zx * goz[0] + zy * goz[1] + zz * goz[2]),
        1
      ]);
    },
    /* Öteleme × Y ekseninde dönme × ölçek  (T · Ry · S) */
    donusumYaz(hedef, x, y, z, aciY, olcekX, olcekY, olcekZ) {
      const c = Math.cos(aciY), s = Math.sin(aciY);
      hedef[0] = c * olcekX; hedef[1] = 0; hedef[2] = -s * olcekX; hedef[3] = 0;
      hedef[4] = 0; hedef[5] = olcekY; hedef[6] = 0; hedef[7] = 0;
      hedef[8] = s * olcekZ; hedef[9] = 0; hedef[10] = c * olcekZ; hedef[11] = 0;
      hedef[12] = x; hedef[13] = y; hedef[14] = z; hedef[15] = 1;
      return hedef;
    }
  };

  /* ---------- Gölgelendiriciler (GLSL ES 1.00) ----------
     Köşe gölgelendiricisi: her köşeyi model → dünya → göz → ekran uzayına taşır.
     Parça gölgelendiricisi: basit yönlü ışık + uzaklaştıkça arka plana karışan sis.
     Normal, model matrisiyle döndürülür; sahnede yalnızca eksen hizalı kutular
     ve Y dönmesi olduğundan ayrı bir normal matrisi gerekmez. */
  const KOSE_GOLGELENDIRICISI = `
    attribute vec3 aKonum;
    attribute vec3 aNormal;
    uniform mat4 uIzdusum;
    uniform mat4 uGorunum;
    uniform mat4 uModel;
    varying vec3 vNormal;
    varying float vDerinlik;
    void main() {
      vec4 dunyaKonumu = uModel * vec4(aKonum, 1.0);
      vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
      vec4 gozKonumu = uGorunum * dunyaKonumu;
      vDerinlik = -gozKonumu.z;
      gl_Position = uIzdusum * gozKonumu;
    }`;

  const PARCA_GOLGELENDIRICISI = `
    precision mediump float;
    uniform vec3 uRenk;
    uniform vec3 uSisRengi;
    uniform float uSisGucu;
    uniform float uIsiksiz;
    varying vec3 vNormal;
    varying float vDerinlik;
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 isikYonu = normalize(vec3(0.4, 1.0, 0.6));
      float yayinik = max(dot(normal, isikYonu), 0.0);
      vec3 renk = mix(uRenk * (0.4 + 0.6 * yayinik), uRenk, uIsiksiz);
      float sis = clamp((vDerinlik - 4.0) / 14.0, 0.0, 1.0) * uSisGucu;
      gl_FragColor = vec4(mix(renk, uSisRengi, sis), 1.0);
    }`;

  function golgelendiriciDerle(tur, kaynak) {
    const golgelendirici = gl.createShader(tur);
    gl.shaderSource(golgelendirici, kaynak);
    gl.compileShader(golgelendirici);
    if (!gl.getShaderParameter(golgelendirici, gl.COMPILE_STATUS)) {
      throw new Error(`Gölgelendirici derlenemedi: ${gl.getShaderInfoLog(golgelendirici)}`);
    }
    return golgelendirici;
  }

  /* ---------- Geometriler ---------- */
  function geometriOlustur(konumlar, normaller, indisler) {
    const geometri = {
      konumTamponu: gl.createBuffer(),
      normalTamponu: gl.createBuffer(),
      indisTamponu: null,
      sayi: indisler ? indisler.length : konumlar.length / 3
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, geometri.konumTamponu);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(konumlar), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometri.normalTamponu);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normaller), gl.STATIC_DRAW);
    if (indisler) {
      geometri.indisTamponu = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometri.indisTamponu);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indisler), gl.STATIC_DRAW);
    }
    return geometri;
  }

  /* 1×1×1 küp: her yüzün kendi normali olsun diye 24 köşe, 36 indis */
  function kupGeometrisi() {
    const yuzler = [
      { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
      { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
      { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
      { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
      { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
      { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] }
    ];
    const koseler = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const konumlar = [], normaller = [], indisler = [];
    yuzler.forEach(({ n, u, v }, yuzSirasi) => {
      for (const [a, b] of koseler) {
        for (let eksen = 0; eksen < 3; eksen++) {
          konumlar.push(0.5 * (n[eksen] + a * u[eksen] + b * v[eksen]));
        }
        normaller.push(...n);
      }
      const ilk = yuzSirasi * 4;
      indisler.push(ilk, ilk + 1, ilk + 2, ilk, ilk + 2, ilk + 3);
    });
    return geometriOlustur(konumlar, normaller, indisler);
  }

  /* Zemindeki ızgara çizgileri (GL_LINES) */
  function izgaraGeometrisi(yariBoyut) {
    const konumlar = [], normaller = [];
    for (let i = -yariBoyut; i <= yariBoyut; i++) {
      konumlar.push(i, 0, -yariBoyut, i, 0, yariBoyut);
      konumlar.push(-yariBoyut, 0, i, yariBoyut, 0, i);
      for (let k = 0; k < 4; k++) normaller.push(0, 1, 0);
    }
    return geometriOlustur(konumlar, normaller, null);
  }

  /* Program, tamponlar ve değişken konumları. Bağlam (context) kaybolursa
     hepsi yeniden kurulmalıdır; bu yüzden tek işlevde toplanır. */
  let grafik = null;

  function grafikKaynaklariniKur() {
    const program = gl.createProgram();
    gl.attachShader(program, golgelendiriciDerle(gl.VERTEX_SHADER, KOSE_GOLGELENDIRICISI));
    gl.attachShader(program, golgelendiriciDerle(gl.FRAGMENT_SHADER, PARCA_GOLGELENDIRICISI));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program bağlanamadı: ${gl.getProgramInfoLog(program)}`);
    }
    gl.enable(gl.DEPTH_TEST);
    return {
      program,
      konumOzniteligi: gl.getAttribLocation(program, 'aKonum'),
      normalOzniteligi: gl.getAttribLocation(program, 'aNormal'),
      degisken: {
        izdusum: gl.getUniformLocation(program, 'uIzdusum'),
        gorunum: gl.getUniformLocation(program, 'uGorunum'),
        model: gl.getUniformLocation(program, 'uModel'),
        renk: gl.getUniformLocation(program, 'uRenk'),
        sisRengi: gl.getUniformLocation(program, 'uSisRengi'),
        sisGucu: gl.getUniformLocation(program, 'uSisGucu'),
        isiksiz: gl.getUniformLocation(program, 'uIsiksiz')
      },
      kup: kupGeometrisi(),
      izgara: izgaraGeometrisi(12)
    };
  }

  function geometriBagla(geometri) {
    gl.bindBuffer(gl.ARRAY_BUFFER, geometri.konumTamponu);
    gl.enableVertexAttribArray(grafik.konumOzniteligi);
    gl.vertexAttribPointer(grafik.konumOzniteligi, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometri.normalTamponu);
    gl.enableVertexAttribArray(grafik.normalOzniteligi);
    gl.vertexAttribPointer(grafik.normalOzniteligi, 3, gl.FLOAT, false, 0, 0);
    if (geometri.indisTamponu) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometri.indisTamponu);
  }

  /* ---------- Sahne: dergi paletinden renk temaları ---------- */
  const ARKA_PLAN = [0.086, 0.075, 0.059]; // #16130f, gece baskısı mürekkebi
  const KIRMIZI = [0.84, 0.15, 0.24];
  const KREM = [0.94, 0.91, 0.85];
  const HARDAL = [0.88, 0.65, 0.15];
  const CAMGOBEGI = [0.16, 0.55, 0.52];
  const RENK_TEMALARI = [
    { vurgu: KIRMIZI, izgara: [0.42, 0.37, 0.31], kupler: [KIRMIZI, KREM, HARDAL] },
    { vurgu: HARDAL, izgara: [0.45, 0.36, 0.2], kupler: [HARDAL, KREM, KIRMIZI] },
    { vurgu: CAMGOBEGI, izgara: [0.25, 0.4, 0.38], kupler: [CAMGOBEGI, KREM, HARDAL] }
  ];
  let temaSirasi = 0;

  const GOVDE_RENGI = KREM;
  const MUREKKEP_RENGI = [0.16, 0.14, 0.12];
  const LENS_RENGI = [0.06, 0.05, 0.05];

  /* Ortadaki VR gözlük modeli: kutulardan oluşur (yerel konum ve ölçek, metre) */
  const GOZLUK_PARCALARI = [
    { konum: [0, 0, 0], olcek: [1.0, 0.55, 0.5], renk: GOVDE_RENGI },
    { konum: [0, 0, 0.27], olcek: [1.04, 0.5, 0.06], renk: MUREKKEP_RENGI }, // ön panel
    { konum: [0, -0.02, 0.305], olcek: [1.06, 0.08, 0.02], renk: null }, // tema renginde şerit
    { konum: [-0.22, 0, -0.27], olcek: [0.28, 0.28, 0.04], renk: LENS_RENGI },
    { konum: [0.22, 0, -0.27], olcek: [0.28, 0.28, 0.04], renk: LENS_RENGI },
    { konum: [-0.55, 0, -0.45], olcek: [0.06, 0.18, 0.9], renk: MUREKKEP_RENGI },
    { konum: [0.55, 0, -0.45], olcek: [0.06, 0.18, 0.9], renk: MUREKKEP_RENGI },
    { konum: [0, 0, -0.9], olcek: [1.16, 0.18, 0.06], renk: MUREKKEP_RENGI },
    { konum: [0, 0.32, -0.45], olcek: [0.14, 0.06, 0.9], renk: MUREKKEP_RENGI }
  ];
  // Parçaların yerel matrisleri sabittir; bir kez hesaplanır
  for (const parca of GOZLUK_PARCALARI) {
    parca.yerelMatris = Matris.donusumYaz(Matris.yeni(), ...parca.konum, 0, ...parca.olcek);
    parca.dunyaMatrisi = Matris.yeni();
  }

  const KUP_SAYISI = 10;
  const kupMatrisleri = Array.from({ length: KUP_SAYISI }, () => Matris.yeni());
  const grupMatrisi = Matris.yeni();
  const BIRIM_MATRIS = Matris.birim();

  /* VR ve AR için yerleşim: AR'da sahne gerçek odaya sığacak kadar küçülür */
  const YERLESIMLER = {
    vr: { halkaYaricapi: 3.6, kupBoyu: 0.35, gozlukY: 1.5, gozlukZ: -2.2, gozlukOlcegi: 1, zemin: true, sis: 1 },
    ar: { halkaYaricapi: 1.6, kupBoyu: 0.16, gozlukY: 1.25, gozlukZ: -1.3, gozlukOlcegi: 0.55, zemin: false, sis: 0 }
  };
  let yerlesim = YERLESIMLER.vr;

  /* ---------- Kumandalar: ışın ve tutamak ---------- */
  const ISIN_UZUNLUGU = 2.5; // metre
  const ISIN_YEREL = Matris.donusumYaz(Matris.yeni(), 0, 0, -ISIN_UZUNLUGU / 2, 0, 0.006, 0.006, ISIN_UZUNLUGU);
  const ISIN_UCU_YEREL = Matris.donusumYaz(Matris.yeni(), 0, 0, -ISIN_UZUNLUGU, 0, 0.03, 0.03, 0.03);
  const TUTAMAK_YEREL = Matris.donusumYaz(Matris.yeni(), 0, 0, 0.02, 0, 0.045, 0.035, 0.12);
  const EN_FAZLA_KUMANDA = 4;
  const kumandaCizimleri = Array.from({ length: EN_FAZLA_KUMANDA }, () => ({
    isinVar: false,
    tutamakVar: false,
    basili: false,
    isin: Matris.yeni(),
    isinUcu: Matris.yeni(),
    tutamak: Matris.yeni()
  }));
  let kumandaSayisi = 0;
  const basiliKaynaklar = new Set(); // tetiği basılı tutulan giriş kaynakları

  function kupCiz(modelMatrisi, renk) {
    gl.uniformMatrix4fv(grafik.degisken.model, false, modelMatrisi);
    gl.uniform3fv(grafik.degisken.renk, renk);
    gl.drawElements(gl.TRIANGLES, grafik.kup.sayi, gl.UNSIGNED_SHORT, 0);
  }

  /* Her karede bir kez: hareketli nesnelerin matrislerini güncelle */
  function sahneyiGuncelle(zamanMs) {
    const saniye = zamanMs / 1000;
    for (let i = 0; i < KUP_SAYISI; i++) {
      const aci = (i / KUP_SAYISI) * Math.PI * 2 + saniye * 0.15;
      const yukseklik = yerlesim.gozlukY - 0.2 + Math.sin(saniye * 1.2 + i) * 0.3 * yerlesim.gozlukOlcegi;
      Matris.donusumYaz(
        kupMatrisleri[i],
        Math.cos(aci) * yerlesim.halkaYaricapi, yukseklik, Math.sin(aci) * yerlesim.halkaYaricapi,
        saniye * 0.8 + i, yerlesim.kupBoyu, yerlesim.kupBoyu, yerlesim.kupBoyu
      );
    }
    const olcek = yerlesim.gozlukOlcegi;
    Matris.donusumYaz(grupMatrisi, 0, yerlesim.gozlukY + Math.sin(saniye) * 0.08 * olcek, yerlesim.gozlukZ, saniye * 0.5, olcek, olcek, olcek);
    for (const parca of GOZLUK_PARCALARI) Matris.carpYaz(parca.dunyaMatrisi, grupMatrisi, parca.yerelMatris);
  }

  /* Her göz için bir kez: sahneyi verilen kamerayla çiz */
  function sahneyiCiz(izdusumMatrisi, gorunumMatrisi) {
    const tema = RENK_TEMALARI[temaSirasi];
    const d = grafik.degisken;

    gl.useProgram(grafik.program);
    gl.uniformMatrix4fv(d.izdusum, false, izdusumMatrisi);
    gl.uniformMatrix4fv(d.gorunum, false, gorunumMatrisi);
    gl.uniform3fv(d.sisRengi, ARKA_PLAN);
    gl.uniform1f(d.sisGucu, yerlesim.sis);

    if (yerlesim.zemin) {
      geometriBagla(grafik.izgara);
      gl.uniform1f(d.isiksiz, 1);
      gl.uniform3fv(d.renk, tema.izgara);
      gl.uniformMatrix4fv(d.model, false, BIRIM_MATRIS);
      gl.drawArrays(gl.LINES, 0, grafik.izgara.sayi);
    }

    geometriBagla(grafik.kup);
    gl.uniform1f(d.isiksiz, 0);
    for (let i = 0; i < KUP_SAYISI; i++) kupCiz(kupMatrisleri[i], tema.kupler[i % tema.kupler.length]);
    for (const parca of GOZLUK_PARCALARI) kupCiz(parca.dunyaMatrisi, parca.renk || tema.vurgu);

    // Kumandalar: tutamak ışıklı, ışın ışıksız (parlak) çizilir
    for (let i = 0; i < kumandaSayisi; i++) {
      const kumanda = kumandaCizimleri[i];
      if (kumanda.tutamakVar) kupCiz(kumanda.tutamak, MUREKKEP_RENGI);
    }
    gl.uniform1f(d.isiksiz, 1);
    for (let i = 0; i < kumandaSayisi; i++) {
      const kumanda = kumandaCizimleri[i];
      if (!kumanda.isinVar) continue;
      const isinRengi = kumanda.basili ? KREM : tema.vurgu;
      kupCiz(kumanda.isin, isinRengi);
      kupCiz(kumanda.isinUcu, isinRengi);
    }
  }

  function temayiDegistir() {
    temaSirasi = (temaSirasi + 1) % RENK_TEMALARI.length;
    if (hareketAzaltilsinMi && !xrOturumu) onizlemeyiBaslat(); // durağan önizlemeyi yeniden çiz
  }

  /* ---------- Masaüstü önizlemesi ---------- */
  const hareketAzaltilsinMi = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DURAGAN_ZAMAN = 2000; // hareket azaltıldığında sahne bu anda donar
  const kameraGorunumu = Matris.bakis([0, 1.9, 0.5], [0, 1.45, -2.2], [0, 1, 0]);
  let xrOturumu = null;
  let oturumModu = null; // 'vr' veya 'ar'
  let onizlemeGorunurMu = true;
  let onizlemeCalisiyorMu = false;

  function tuvalBoyutunuAyarla() {
    const oran = Math.min(window.devicePixelRatio || 1, 2);
    const genislik = Math.max(1, Math.round(tuval.clientWidth * oran));
    const yukseklik = Math.max(1, Math.round(tuval.clientHeight * oran));
    if (tuval.width !== genislik || tuval.height !== yukseklik) {
      tuval.width = genislik;
      tuval.height = yukseklik;
    }
  }

  function onizlemeKaresi(zamanMs) {
    if (xrOturumu || !onizlemeGorunurMu || !grafik) {
      onizlemeCalisiyorMu = false;
      return;
    }
    yerlesim = YERLESIMLER.vr;
    kumandaSayisi = 0;
    tuvalBoyutunuAyarla();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tuval.width, tuval.height);
    gl.clearColor(ARKA_PLAN[0], ARKA_PLAN[1], ARKA_PLAN[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    sahneyiGuncelle(hareketAzaltilsinMi ? DURAGAN_ZAMAN : zamanMs);
    sahneyiCiz(Matris.perspektif(Math.PI / 3, tuval.width / tuval.height, 0.1, 50), kameraGorunumu);

    if (hareketAzaltilsinMi) {
      onizlemeCalisiyorMu = false;
      return;
    }
    requestAnimationFrame(onizlemeKaresi);
  }

  function onizlemeyiBaslat() {
    if (onizlemeCalisiyorMu || xrOturumu || !grafik) return;
    onizlemeCalisiyorMu = true;
    requestAnimationFrame(onizlemeKaresi);
  }

  // Tuval ekranda değilken çizimi durdur (pil ve işlemci tasarrufu)
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((girdiler) => {
      onizlemeGorunurMu = girdiler[0].isIntersecting;
      if (onizlemeGorunurMu) onizlemeyiBaslat();
    }).observe(tuval);
  }

  tuval.addEventListener('click', temayiDegistir);
  renkDugmesi?.addEventListener('click', temayiDegistir);
  window.addEventListener('resize', () => {
    if (hareketAzaltilsinMi) onizlemeyiBaslat();
  });

  /* WebGL bağlamı kaybolursa (bellek baskısı, GPU değişimi) yeniden kur */
  tuval.addEventListener('webglcontextlost', (olay) => {
    olay.preventDefault();
    grafik = null;
    // Açık XR oturumunun katmanı bu bağlama aittir ve artık kullanılamaz: oturumu kapat
    if (xrOturumu) {
      bitisMesaji = 'Grafik bağlamı kaybolduğu için oturum kapatıldı. Tekrar girebilirsin.';
      xrOturumu.end().catch(() => oturumBitti());
    }
    durumYaz('Grafik bağlamı geçici olarak kayboldu, yeniden kuruluyor…');
  });
  tuval.addEventListener('webglcontextrestored', () => {
    try {
      grafik = grafikKaynaklariniKur();
      durumYaz('Sahne yeniden hazır.');
      onizlemeyiBaslat();
    } catch (hata) {
      durumYaz(`Sahne yeniden kurulamadı: ${hata.message}`);
    }
  });

  /* ---------- WebXR oturumu ---------- */
  let referansAlani = null;
  let kurulumSuruyorMu = false;
  let bitisMesaji = '';
  const destek = { vr: false, ar: false };

  function dugmeleriGuncelle() {
    const vrAcik = xrOturumu && oturumModu === 'vr';
    const arAcik = xrOturumu && oturumModu === 'ar';
    vrDugmesi.textContent = vrAcik ? "VR'dan Çık" : "VR'a Gir";
    arDugmesi.textContent = arAcik ? "AR'dan Çık" : "AR'da Gör";
    vrDugmesi.disabled = !destek.vr || kurulumSuruyorMu || arAcik;
    arDugmesi.disabled = !destek.ar || kurulumSuruyorMu || vrAcik;
  }

  /* Kumanda konumlarını her karede bir kez hesapla (iki göz için de aynı) */
  function kumandalariGuncelle(kare) {
    kumandaSayisi = 0;
    for (const kaynak of kare.session.inputSources) {
      if (kumandaSayisi >= EN_FAZLA_KUMANDA) break;
      const kumanda = kumandaCizimleri[kumandaSayisi];
      const isinPozu = kare.getPose(kaynak.targetRaySpace, referansAlani);
      const tutamakPozu = kaynak.gripSpace ? kare.getPose(kaynak.gripSpace, referansAlani) : null;
      kumanda.isinVar = Boolean(isinPozu) && kaynak.targetRayMode === 'tracked-pointer';
      kumanda.tutamakVar = Boolean(tutamakPozu) && !kaynak.hand;
      kumanda.basili = basiliKaynaklar.has(kaynak);
      if (kumanda.isinVar) {
        Matris.carpYaz(kumanda.isin, isinPozu.transform.matrix, ISIN_YEREL);
        Matris.carpYaz(kumanda.isinUcu, isinPozu.transform.matrix, ISIN_UCU_YEREL);
      }
      if (kumanda.tutamakVar) Matris.carpYaz(kumanda.tutamak, tutamakPozu.transform.matrix, TUTAMAK_YEREL);
      kumandaSayisi++;
    }
  }

  function xrKaresi(zamanMs, kare) {
    const oturum = kare.session;
    oturum.requestAnimationFrame(xrKaresi);
    if (!grafik || !referansAlani) return;

    const bakisPozu = kare.getViewerPose(referansAlani);
    if (!bakisPozu) return;

    sahneyiGuncelle(hareketAzaltilsinMi ? DURAGAN_ZAMAN : zamanMs);
    kumandalariGuncelle(kare);

    const katman = oturum.renderState.baseLayer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, katman.framebuffer);
    // AR'da arka plan saydam: kamera görüntüsü (passthrough) arkadan görünür
    if (oturumModu === 'ar') {
      gl.clearColor(0, 0, 0, 0);
    } else {
      gl.clearColor(ARKA_PLAN[0], ARKA_PLAN[1], ARKA_PLAN[2], 1);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sol ve sağ göz için ayrı ayrı çiz
    for (const gorunum of bakisPozu.views) {
      const alan = katman.getViewport(gorunum);
      gl.viewport(alan.x, alan.y, alan.width, alan.height);
      sahneyiCiz(gorunum.projectionMatrix, gorunum.transform.inverse.matrix);
    }
  }

  function oturumBitti() {
    if (!xrOturumu) return; // zaten kapatıldı (çift çağrı)
    xrOturumu = null;
    oturumModu = null;
    referansAlani = null;
    basiliKaynaklar.clear();
    durumYaz(bitisMesaji || 'Oturum kapandı. İstediğin zaman tekrar girebilirsin.');
    bitisMesaji = '';
    dugmeleriGuncelle();
    onizlemeyiBaslat();
  }

  async function referansAlaniAl(oturum) {
    try {
      return await oturum.requestReferenceSpace('local-floor');
    } catch (hata) {
      // Zemin bilgisi yoksa göz yüksekliğini 1,6 m kabul et: yeni başlangıç noktası başın 1,6 m altı
      const yerelAlan = await oturum.requestReferenceSpace('local');
      return yerelAlan.getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: -1.6, z: 0 }));
    }
  }

  async function oturumuBaslat(mod) {
    if (xrOturumu || kurulumSuruyorMu || !grafik) return;
    kurulumSuruyorMu = true;
    dugmeleriGuncelle();
    durumYaz(mod === 'ar' ? 'AR oturumu açılıyor…' : 'VR oturumu açılıyor…');

    let oturum = null;
    try {
      oturum = await navigator.xr.requestSession(mod === 'ar' ? 'immersive-ar' : 'immersive-vr', {
        optionalFeatures: ['local-floor']
      });
      xrOturumu = oturum;
      oturumModu = mod;
      yerlesim = mod === 'ar' ? YERLESIMLER.ar : YERLESIMLER.vr;

      // Bitiş dinleyicisi hemen eklenir: kurulum sırasında kapanırsa da yakalanır
      oturum.addEventListener('end', oturumBitti);
      oturum.addEventListener('select', temayiDegistir); // tetik veya el çimdikleme
      oturum.addEventListener('selectstart', (olay) => basiliKaynaklar.add(olay.inputSource));
      oturum.addEventListener('selectend', (olay) => basiliKaynaklar.delete(olay.inputSource));

      await gl.makeXRCompatible();
      oturum.updateRenderState({ baseLayer: new XRWebGLLayer(oturum, gl) });
      const alan = await referansAlaniAl(oturum);
      if (xrOturumu !== oturum) return; // kurulum sırasında kapatıldı

      referansAlani = alan;
      oturum.requestAnimationFrame(xrKaresi);
      durumYaz(mod === 'ar'
        ? "AR modundasın: sahne kendi odanda. Tetiğe basarak renkleri değiştir."
        : "VR modundasın. Kumandanı doğrult, tetiğe basarak renkleri değiştir.");
    } catch (hata) {
      // Kullanıcı kurulum sırasında oturumdan çıktıysa bu bir hata değildir
      if (oturum && xrOturumu !== oturum) return;
      bitisMesaji = `Oturum başlatılamadı: ${hata.message}`;
      if (oturum && xrOturumu === oturum) {
        // Oturum açıldı ama kurulum bozuldu: kullanıcıyı siyah ekranda bırakma
        try {
          await oturum.end(); // 'end' olayı oturumBitti'yi çağırır
        } catch (kapatmaHatasi) {
          oturumBitti();
        }
      } else {
        durumYaz(bitisMesaji);
        bitisMesaji = '';
      }
    } finally {
      kurulumSuruyorMu = false;
      dugmeleriGuncelle();
    }
  }

  function dugmeTiklandi(mod) {
    if (xrOturumu && oturumModu === mod) {
      xrOturumu.end().catch(() => oturumBitti());
    } else {
      oturumuBaslat(mod);
    }
  }

  vrDugmesi.addEventListener('click', () => dugmeTiklandi('vr'));
  arDugmesi.addEventListener('click', () => dugmeTiklandi('ar'));

  async function xrDesteginiDenetle() {
    if (!window.isSecureContext) {
      durumYaz('VR ve AR için sitenin HTTPS üzerinden açılması gerekir.');
      return;
    }
    if (!('xr' in navigator)) {
      durumYaz('Bu tarayıcı WebXR desteklemiyor. Siteyi Meta Quest 3 tarayıcısında açarak VR ve AR modlarına geçebilirsin.');
      return;
    }
    try {
      [destek.vr, destek.ar] = await Promise.all([
        navigator.xr.isSessionSupported('immersive-vr'),
        navigator.xr.isSessionSupported('immersive-ar')
      ]);
    } catch (hata) {
      destek.vr = false;
      destek.ar = false;
      durumYaz(`XR desteği denetlenemedi: ${hata.message}`);
      dugmeleriGuncelle();
      return;
    }
    dugmeleriGuncelle();
    if (xrOturumu) return;
    if (destek.vr && destek.ar) {
      durumYaz('Bu cihaz hem VR hem AR destekliyor. Hazırsan bir düğmeye bas!');
    } else if (destek.vr) {
      durumYaz('Bu cihaz VR destekliyor. Hazırsan düğmeye bas!');
    } else if (destek.ar) {
      durumYaz('Bu cihaz AR destekliyor: "AR\'da Gör" ile sahneyi kendi ortamında görebilirsin.');
    } else {
      durumYaz('Bu cihazda VR gözlük bulunamadı. Önizleme yine çalışır; tam deneyim için Meta Quest 3 kullan.');
    }
  }

  /* ---------- Başlat ---------- */
  try {
    grafik = grafikKaynaklariniKur();
  } catch (hata) {
    durumYaz(`3B sahne hazırlanamadı: ${hata.message}`);
    return;
  }

  onizlemeyiBaslat();
  xrDesteginiDenetle();
  // Gözlük sonradan bağlanırsa (ör. Quest Link) düğmeleri güncelle
  navigator.xr?.addEventListener('devicechange', xrDesteginiDenetle);
})();
