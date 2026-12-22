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

    function ad(eksen, deger) {
      var k = alan.querySelector('[data-eksen="' + eksen + '"][data-deger="' + deger + '"] .mk-ad');
      if (!k) return deger;
      var dil = kok.classList.contains('en') ? '.l-en' : '.l-tr';
      var p = k.querySelector(dil);
      return (p || k).textContent.trim();
    }
    function yaz() {
      var gorunen = 0;
      ogeler.forEach(function (o) {
        var ko = (o.getAttribute('data-konu') || '').split(' ');
        var yo = (o.getAttribute('data-yontem') || '').split(' ');
        var goster = (!secim.konu || ko.indexOf(secim.konu) > -1) && (!secim.yontem || yo.indexOf(secim.yontem) > -1) && (!secim.alt || o.getAttribute('data-alt') === secim.alt);
        o.hidden = !goster;
        if (goster) gorunen++;
      });
      kartlar.forEach(function (k) {
        k.setAttribute('aria-pressed', secim[k.getAttribute('data-eksen')] === k.getAttribute('data-deger') ? 'true' : 'false');
      });
      if (bos) bos.hidden = gorunen > 0 || ogeler.length === 0;
      var parca = [];
      if (secim.konu) parca.push(ad('konu', secim.konu));
      if (secim.yontem) parca.push(ad('yontem', secim.yontem));
      if (secim.alt) parca.push(ad('alt', secim.alt));
      if (durumKutu) {
        durumKutu.hidden = parca.length === 0;
        var en = kok.classList.contains('en');
        durumMetin.textContent = (en ? 'Showing: ' : 'Gösterilen: ') + parca.join(' × ') + ' (' + gorunen + ')';
      }
    }
    window.archiMatrisYaz = yaz;
    function adresYaz() {
      var p = new URLSearchParams(location.search);
      ['konu', 'yontem', 'alt'].forEach(function (e) { if (secim[e]) p.set(e, secim[e]); else p.delete(e); });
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
    if (temizle) temizle.addEventListener('click', function () { secim.konu = ''; secim.yontem = ''; secim.alt = ''; yaz(); adresYaz(); });
    // Sahnedeki yöntem sekmesi değişince tabloyu da o yönteme getir
    window.addEventListener('archi-yontem', function (ev) { secim.yontem = ev.detail; yaz(); adresYaz(); });
    yaz();
  }
})();
