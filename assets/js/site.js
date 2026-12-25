(function () {
  var kok = document.documentElement;

  // --- Dil düğmesi (TR / EN) ---------------------------------------
  function dilAyarla(dil, ilk) {
    kok.classList.toggle('en', dil === 'en');
    kok.lang = dil;
    document.querySelectorAll('[data-dil]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-dil') === dil ? 'true' : 'false');
    });
    try { localStorage.setItem('archi-dil', dil); } catch (e) {}
    if (!ilk) window.dispatchEvent(new CustomEvent('archi-dil'));
    if (window.archiMatrisYaz) window.archiMatrisYaz();
  }
  dilAyarla(kok.classList.contains('en') ? 'en' : 'tr', true);
  document.querySelectorAll('[data-dil]').forEach(function (b) {
    b.addEventListener('click', function () { dilAyarla(b.getAttribute('data-dil')); });
  });

  // --- ARCH~i açılımı: dokunmatik ekranda harfe dokununca açıklama açılır -----
  var acilimDugmeleri = document.querySelectorAll('.acilim-parca');
  function acilimKapat() { acilimDugmeleri.forEach(function (d) { d.setAttribute('aria-expanded', 'false'); }); }
  acilimDugmeleri.forEach(function (d) {
    d.addEventListener('click', function (e) {
      e.stopPropagation();
      var ac = d.getAttribute('aria-expanded') !== 'true';
      acilimKapat(); d.setAttribute('aria-expanded', ac ? 'true' : 'false');
    });
  });
  document.addEventListener('click', acilimKapat);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') acilimKapat(); });

  // --- Tür süzgeci (üye sayfası) -----------------------------------
  document.querySelectorAll('[data-suzgec-alani]').forEach(function (alan) {
    var dugmeler = alan.querySelectorAll('[data-filtre]');
    var ogeler = alan.querySelectorAll('[data-tur]');
    var bos = alan.querySelector('[data-bos]');
    var yillar = alan.querySelectorAll('[data-yil]');
    function uygula(secim) {
      var gorunen = 0;
      ogeler.forEach(function (o) {
        var goster = secim === 'hepsi' || o.getAttribute('data-tur') === secim;
        o.hidden = !goster;
        if (goster && !o.hasAttribute('data-sabit')) gorunen++;
      });
      yillar.forEach(function (y) { y.hidden = !y.querySelector('[data-tur]:not([hidden])'); });
      dugmeler.forEach(function (d) { d.setAttribute('aria-pressed', d.getAttribute('data-filtre') === secim ? 'true' : 'false'); });
      if (bos) bos.hidden = gorunen > 0;
    }
    dugmeler.forEach(function (d) { d.addEventListener('click', function () { uygula(d.getAttribute('data-filtre')); }); });
  });

  // --- Çalışma ayrıntı penceresi -----------------------------------
  document.querySelectorAll('[data-detay-ac]').forEach(function (a) {
    var pencere = a.closest('.calisma-kart').querySelector('.detay');
    if (!pencere || !pencere.showModal) return;
    a.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;   // yeni sekmede açma isteği yayına gider
      e.preventDefault();
      pencere.showModal();
      pencere.scrollTop = 0;
    });
    pencere.querySelector('[data-detay-kapat]').addEventListener('click', function () { pencere.close(); });
    pencere.addEventListener('click', function (e) { if (e.target === pencere) pencere.close(); });
  });

  // --- Konu × yöntem tablosu ---------------------------------
  // Kartlar çalışmaları süzer, adresi ?konu=…&yontem=… olarak günceller
  // ve ana sayfadaki sahneyle (yöntem sekmeleri) eşlenir.
  var alan = document.querySelector('[data-matris-alani]');
  if (alan) {
    var kartlar = alan.querySelectorAll('[data-eksen]');
    var ogeler = alan.querySelectorAll('[data-konu]');
    var bos = alan.querySelector('[data-bos]');
    var durumKutu = alan.querySelector('[data-matris-durum]');
    var durumMetin = alan.querySelector('[data-matris-metin]');
    var params = new URLSearchParams(location.search);
    var secim = { konu: params.get('konu') || '', yontem: params.get('yontem') || '', alt: params.get('alt') || '' };

    // --- Yıl çubuğu + arama (çalışmalar sayfası) -------------------
    function norm(t) {
      return (t || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    }
    var araKutu = alan.querySelector('[data-ara-kutu]');
    var sayEl = alan.querySelector('[data-say]');
    var zaman = alan.querySelector('[data-zaman]');
    var yillar = [], yilSayi = {};
    ogeler.forEach(function (o) {
      o._ara = norm(o.getAttribute('data-ara'));
      var y = parseInt(o.getAttribute('data-cal-yil'), 10);
      o._yil = isNaN(y) ? 0 : y;
      if (o._yil) yilSayi[o._yil] = (yilSayi[o._yil] || 0) + 1;
    });
    Object.keys(yilSayi).forEach(function (y) { yillar.push(parseInt(y, 10)); });
    yillar.sort(function (a, b) { return a - b; });
    var ya = 0, yb = Math.max(yillar.length - 1, 0);      // seçili aralık (yillar dizisinde sıra)
    var araMetin = params.get('ara') || '';
    if (araKutu) araKutu.value = araMetin;
    var yilParam = (params.get('yil') || '').split('-');
    if (yillar.length > 1 && yilParam.length === 2) {
      var ia = yillar.indexOf(parseInt(yilParam[0], 10)), ib = yillar.indexOf(parseInt(yilParam[1], 10));
      if (ia > -1 && ib > -1 && ia <= ib) { ya = ia; yb = ib; }
    }
    var zGirA, zGirB, zSec, zBalA, zBalB, zRay, zTik = [];
    function zamanKur() {
      if (!zaman || yillar.length < 2) return;
      zaman.hidden = false;
      zRay = zaman.querySelector('[data-zaman-ray]');
      zSec = zaman.querySelector('[data-zaman-sec]');
      zBalA = zaman.querySelector('[data-zaman-bal-a]'); zBalB = zaman.querySelector('[data-zaman-bal-b]');
      zGirA = zaman.querySelector('[data-zaman-a]'); zGirB = zaman.querySelector('[data-zaman-b]');
      var n = yillar.length, adim = Math.ceil(n / 8);
      [zGirA, zGirB].forEach(function (g) { g.min = 0; g.max = n - 1; });
      yillar.forEach(function (y, i) {
        var sol = (i / (n - 1) * 100) + '%';
        var nokta = document.createElement('span'); nokta.className = 'zaman-nokta'; nokta.style.left = sol;
        zRay.insertBefore(nokta, zSec.nextSibling);
        var et = document.createElement('span'); et.className = 'zaman-yil'; et.style.left = sol;
        if (i % adim !== 0 && i !== n - 1) et.classList.add('gizli');
        et.innerHTML = y + '<i>' + yilSayi[y] + '</i>';
        zRay.insertBefore(et, zSec.nextSibling);
        zTik.push({ nokta: nokta, et: et });
      });
      function girdi(kim) {
        var a = parseInt(zGirA.value, 10), b = parseInt(zGirB.value, 10);
        if (kim === 'a' && a > b) a = b;
        if (kim === 'b' && b < a) b = a;
        ya = a; yb = b; yaz(); adresYaz();
      }
      zGirA.addEventListener('input', function () { girdi('a'); });
      zGirB.addEventListener('input', function () { girdi('b'); });
    }
    function zamanCiz() {
      if (!zGirA) return;
      var n = yillar.length;
      zGirA.value = ya; zGirB.value = yb;
      var pa = ya / (n - 1) * 100, pb = yb / (n - 1) * 100;
      zSec.style.left = pa + '%'; zSec.style.width = (pb - pa) + '%';
      zBalA.style.left = pa + '%'; zBalB.style.left = pb + '%';
      zBalA.textContent = yillar[ya]; zBalB.textContent = yillar[yb];
      zBalA.hidden = zBalB.hidden = false;
      if (ya === yb) zBalB.hidden = true;
      zTik.forEach(function (t, i) {
        var disarda = i < ya || i > yb;
        t.nokta.classList.toggle('disarda', disarda); t.et.classList.toggle('disarda', disarda);
      });
      // iki uç üst üste gelirse sağdaki uç, ortanın sağındaysa soldakini öne al
      zGirA.style.zIndex = ya > (n - 1) / 2 ? 3 : 1; zGirB.style.zIndex = 2;
    }
    function yilKisitli() { return yillar.length > 1 && (ya > 0 || yb < yillar.length - 1); }

    function ad(eksen, deger) {
      var k = alan.querySelector('[data-eksen="' + eksen + '"][data-deger="' + deger + '"] .mk-ad');
      if (!k) return deger;
      var dil = kok.classList.contains('en') ? '.l-en' : '.l-tr';
      var p = k.querySelector(dil);
      return (p || k).textContent.trim();
    }
    function yaz() {
      var gorunen = 0, en = kok.classList.contains('en');
      var kisitli = yilKisitli();
      var araN = norm(araMetin).trim().split(/\s+/).filter(Boolean);
      ogeler.forEach(function (o) {
        var ko = (o.getAttribute('data-konu') || '').split(' ');
        var yo = (o.getAttribute('data-yontem') || '').split(' ');
        var yilTamam = !kisitli || (o._yil && o._yil >= yillar[ya] && o._yil <= yillar[yb]);
        var araTamam = araN.every(function (k) { return o._ara.indexOf(k) > -1; });
        var goster = (!secim.konu || ko.indexOf(secim.konu) > -1) && (!secim.yontem || yo.indexOf(secim.yontem) > -1) && (!secim.alt || o.getAttribute('data-alt') === secim.alt) && yilTamam && araTamam;
        o.hidden = !goster;
        if (goster) gorunen++;
      });
      if (sayEl) sayEl.textContent = en ? (gorunen + ' / ' + ogeler.length + ' works listed') : (gorunen + ' / ' + ogeler.length + ' çalışma listeleniyor');
      if (araKutu) araKutu.placeholder = araKutu.getAttribute(en ? 'data-ph-en' : 'data-ph-tr');
      zamanCiz();
      kartlar.forEach(function (k) {
        k.setAttribute('aria-pressed', secim[k.getAttribute('data-eksen')] === k.getAttribute('data-deger') ? 'true' : 'false');
      });
      if (bos) bos.hidden = gorunen > 0 || ogeler.length === 0;
      var parca = [];
      if (secim.konu) parca.push(ad('konu', secim.konu));
      if (secim.yontem) parca.push(ad('yontem', secim.yontem));
      if (secim.alt) parca.push(ad('alt', secim.alt));
      if (kisitli) parca.push(yillar[ya] === yillar[yb] ? String(yillar[ya]) : yillar[ya] + '–' + yillar[yb]);
      if (araMetin.trim()) parca.push('“' + araMetin.trim() + '”');
      if (durumKutu) {
        durumKutu.hidden = parca.length === 0;
        durumMetin.textContent = (en ? 'Showing: ' : 'Gösterilen: ') + parca.join(' × ') + ' (' + gorunen + ')';
      }
    }
    window.archiMatrisYaz = yaz;
    function adresYaz() {
      var p = new URLSearchParams(location.search);
      ['konu', 'yontem', 'alt'].forEach(function (e) { if (secim[e]) p.set(e, secim[e]); else p.delete(e); });
      if (yilKisitli()) p.set('yil', yillar[ya] + '-' + yillar[yb]); else p.delete('yil');
      if (araMetin.trim()) p.set('ara', araMetin.trim()); else p.delete('ara');
      var q = p.toString();
      try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) {}
    }
    kartlar.forEach(function (k) {
      k.addEventListener('click', function () {
        var e = k.getAttribute('data-eksen'), d = k.getAttribute('data-deger');
        secim[e] = secim[e] === d ? '' : d;
        yaz(); adresYaz();
        if (e === 'yontem' && secim.yontem) window.dispatchEvent(new CustomEvent('archi-yontem-disaridan', { detail: secim.yontem }));
      });
    });
    var temizle = alan.querySelector('[data-matris-temizle]');
    if (temizle) temizle.addEventListener('click', function () { secim.konu = ''; secim.yontem = ''; secim.alt = ''; araMetin = ''; if (araKutu) araKutu.value = ''; ya = 0; yb = Math.max(yillar.length - 1, 0); yaz(); adresYaz(); });
    if (araKutu) araKutu.addEventListener('input', function () { araMetin = araKutu.value; yaz(); adresYaz(); });
    // Sahnedeki yöntem sekmesi değişince tabloyu da o yönteme getir
    window.addEventListener('archi-yontem', function (ev) { secim.yontem = ev.detail; yaz(); adresYaz(); });
    zamanKur();
    yaz();
  }
})();
