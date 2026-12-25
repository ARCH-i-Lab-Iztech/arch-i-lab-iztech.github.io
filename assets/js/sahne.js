/* ARCH~i Lab – ana sayfa sahnesi
   Tarayıcıda, kurallarla altı ölçek çizer: mahalle, ada, cephe, çatı, avlu ve plan.
   Ölçek değişince kamera yapıya yaklaşır ya da uzaklaşır; beş yöntem sekmesi her ölçeğin davranışını değiştirir.
   VR yöntemi, sahneyi bir VR gözlüğünün içinden gösterir.
   Değerler temsilidir; gerçek bir analiz değildir. */
(function () {
  var kok = document.querySelector('[data-sahne]');
  if (!kok) return;
  var tuval = kok.querySelector('canvas.sahne-tuval');
  var ctx = tuval.getContext('2d');
  var azHareket = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var en = function () { return document.documentElement.classList.contains('en'); };
  var t = function (tr, eng) { return en() ? eng : tr; };
  var fmt = function (v, n) { return v.toFixed(n == null ? 2 : n); };
  var sinir = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var yuzde = function (v) { return Math.round(v * 100) + '%'; };

  // Panel metinleri _data/elemanlar.yml dosyasından gelir
  var veri = {};
  try { JSON.parse(document.getElementById('sahne-veri').textContent).forEach(function (e) { veri[e.id] = e; }); } catch (e) {}

  // ---- Renkler ------------------------------------------------------
  var R = {
    zemin: '#f4f1ed', ada: '#e9e3da', sokak: '#fbfaf8', deniz: '#dde3e2', dalga: '#9fb3b4',
    komsu: '#d9d2c8', komsuKenar: '#b9afa4',
    ust: '#ffffff', sag: '#e6dfd6', sol: '#cfc6bb', kenar: '#2b231e',
    vurgu: '#b03a28', parsel: '#b03a28', yazi: '#241e1a', soluk: '#6b6058'
  };
  var RAMPA = ['#2f3a45', '#5b4b55', '#9a4a3c', '#d4623f', '#ec9a55', '#f6d39a'];
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rampa(v) {
    v = sinir(v, 0, 1) * (RAMPA.length - 1);
    var i = Math.min(RAMPA.length - 2, Math.floor(v)), f = v - i;
    var a = hex(RAMPA[i]), b = hex(RAMPA[i + 1]);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }
  function ton(h, k) {
    var a = hex(h);
    return 'rgb(' + Math.round(sinir(a[0] * k, 0, 255)) + ',' + Math.round(sinir(a[1] * k, 0, 255)) + ',' + Math.round(sinir(a[2] * k, 0, 255)) + ')';
  }
  function renkSeti(h) { return { ust: ton(h, 1.1), sag: ton(h, 0.95), sol: ton(h, 0.8) }; }

  // ---- Tohumlu rastgele sayı ---------------------------------------
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var x = Math.imul(seed ^ seed >>> 15, 1 | seed);
      x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---- İzometrik çizim yardımcıları ----------------------------------
  var KAT = 3.2;
  var C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  var gorunum = { s: 4, ox: 0, oy: 0 };
  function P(x, y, z) { if (x && x.length) { z = x[2]; y = x[1]; x = x[0]; } return [gorunum.ox + (x - y) * C30 * gorunum.s, gorunum.oy + (x + y) * S30 * gorunum.s - z * gorunum.s]; }
  function cokgen(noktalar, dolgu, kenar, kalinlik) {
    ctx.beginPath();
    noktalar.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.closePath();
    if (dolgu) { ctx.fillStyle = dolgu; ctx.fill(); }
    if (kenar) { ctx.strokeStyle = kenar; ctx.lineWidth = kalinlik || 1; ctx.stroke(); }
  }
  // Üç görünen yüzü olan kutu: +y (sol-ön), +x (sağ-ön), üst
  function prizma(x0, y0, x1, y1, z0, z1, c, kenar, kal) {
    if (z1 <= z0 + 0.001) return;
    cokgen([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], c.sol, kenar, kal);
    cokgen([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], c.sag, kenar, kal);
    cokgen([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], c.ust, kenar, kal);
  }
  function elips(x, y, z, yaricap, dolgu) { // yatay daire (izometrik elips)
    ctx.beginPath();
    for (var i = 0; i <= 20; i++) {
      var a = i / 20 * Math.PI * 2, p = P(x + Math.cos(a) * yaricap, y + Math.sin(a) * yaricap, z);
      if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
    }
    ctx.closePath(); ctx.fillStyle = dolgu; ctx.fill();
  }
  function yaziKutu(q, yazi, vurgulu) {
    ctx.save();
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var gen = ctx.measureText(yazi).width + 12, x = q[0] + 10, y = q[1] - 24;
    ctx.strokeStyle = vurgulu ? R.vurgu : 'rgba(36,30,26,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = vurgulu ? R.vurgu : '#ffffff';
    ctx.fillRect(x, y - 9, gen, 18); ctx.strokeRect(x, y - 9, gen, 18);
    ctx.fillStyle = vurgulu ? '#ffffff' : R.yazi;
    ctx.fillText(yazi, x + 6, y + 0.5);
    ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, Math.PI * 2); ctx.fillStyle = R.vurgu; ctx.fill();
    ctx.restore();
  }
  function dl(cift, uc) {
    return '<dl class="okuma-izgara' + (uc ? ' uc' : '') + '">' + cift.map(function (c) { return '<div><dt>' + c[0] + '</dt><dd>' + c[1] + '</dd></div>'; }).join('') + '</dl>';
  }

  // ---- Güneş ---------------------------------------------------------
  var GUNES_YUK = 35 * Math.PI / 180, TAN_A = Math.tan(GUNES_YUK), COS_A = Math.cos(GUNES_YUK);
  function gunesYonu(derece) { var a = derece * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; }
  // Bir noktadan güneşe doğru ışın izler: kutular (üst yüksekliği "top") tam gölge, küreler yarı geçirgen gölge verir
  function golgeOrani(px, py, pz, kutular, kureler, g) {
    var gol = 0;
    for (var d = 0.5; d <= 48; d += 0.5) {
      var qx = px + g[0] * d, qy = py + g[1] * d, qz = pz + d * TAN_A, i;
      for (i = 0; i < kutular.length; i++) {
        var b = kutular[i];
        if (qx > b.x0 && qx < b.x1 && qy > b.y0 && qy < b.y1 && qz < b.top) return 1;
      }
      for (i = 0; i < kureler.length; i++) {
        var k = kureler[i], dx = qx - k.x, dy = qy - k.y, dz = qz - k.z;
        if (dx * dx + dy * dy + dz * dz < k.r * k.r) gol = Math.max(gol, 0.65);
      }
    }
    return gol;
  }

  var durum = { eleman: 'mahalle', mod: 'bilisimsel', model: null, derece: 25, bakis: 0, egim: 0, bakisElle: false, kinetikG: null, kinetikZaman: 0, vr: null, buyume: 1, vurgulu: -1, seed: 0, carpan: null, secili: 0, varyant: {} };
  var EL = {};
  var ease = function (g) { return 1 - Math.pow(1 - g, 3); };

  /* ===================================================================
     ÖLÇEK 1: MAHALLE (adalar, sokaklar, park)
     =================================================================== */
  var MW = 178, MD = 134;
  function mahalleUret(seed, carpan) {
    var r = rng(seed * 29 + 13), i, j;
    carpan = carpan || 1;
    // Üç sütun ve üç sıra ada; aradaki boşluklar sokak, biri geniş cadde
    var gx = [46 + r() * 10, 48 + r() * 8], gy = [34 + r() * 7, 34 + r() * 6];
    var yolX = [9, 15], yolY = r() > 0.5 ? [9, 13] : [13, 9];
    gx.push(MW - gx[0] - gx[1] - yolX[0] - yolX[1]); gy.push(MD - gy[0] - gy[1] - yolY[0] - yolY[1]);
    var m = { seed: seed, adalar: [], kutular: [], komsu: [], agac: [], alan: MW * MD };
    var park = [0, 1, 2, 3, 5, 6, 7, 8][Math.floor(r() * 8)], meydan = [2, 6, 0, 8][Math.floor(r() * 4)];
    if (meydan === park) meydan = park === 8 ? 0 : 8;
    var y = 0;
    for (j = 0; j < 3; j++) {
      var x = 0;
      for (i = 0; i < 3; i++) {
        var no = j * 3 + i, tip = no === park ? 'park' : no === meydan ? 'meydan' : no === 4 ? 'cevre' : ['cevre', 'cevre', 'sira', 'nokta'][Math.floor(r() * 4)];
        m.adalar.push({ no: no, tip: tip, x0: x, x1: x + gx[i], y0: y, y1: y + gy[j] });
        x += gx[i] + (yolX[i] || 0);
      }
      y += gy[j] + (yolY[j] || 0);
    }
    function kat(a, b) { return Math.max(2, Math.round((a + Math.floor(r() * (b - a + 1))) * carpan)) * KAT; }
    function kutu(a, x0, x1, y0, y1, h) { m.kutular.push({ x0: x0, x1: x1, y0: y0, y1: y1, h: h, ada: a.no, gur: (r() - 0.5) * 0.06 }); }
    function agac(x, y) { var c = 1.7 + r() * 0.9; m.agac.push({ x: x, y: y, r: c, x0: x - 1, x1: x + 1, y0: y - 1, y1: y + 1, h: 5, agac: true }); }
    m.adalar.forEach(function (a) {
      var w = a.x1 - a.x0, d = a.y1 - a.y0, k, n, q;
      if (a.tip === 'cevre') {
        [[a.y0 + 1, a.y0 + 10], [a.y1 - 10, a.y1 - 1]].forEach(function (s) {
          n = 3; q = (w - 2) / n;
          for (k = 0; k < n; k++) kutu(a, a.x0 + 1 + k * q, a.x0 + 1 + (k + 1) * q - 0.3, s[0], s[1], kat(3, 6));
        });
        kutu(a, a.x0 + 1, a.x0 + 10, a.y0 + 10.3, a.y1 - 10.3, kat(3, 5));
        kutu(a, a.x1 - 10, a.x1 - 1, a.y0 + 10.3, a.y1 - 10.3, kat(3, 5));
        agac((a.x0 + a.x1) / 2 - 5, (a.y0 + a.y1) / 2); agac((a.x0 + a.x1) / 2 + 5, (a.y0 + a.y1) / 2);
      } else if (a.tip === 'sira') {
        n = Math.max(2, Math.floor((w + 4) / 15)); q = w / n;
        for (k = 0; k < n; k++) { kutu(a, a.x0 + k * q + 2, a.x0 + k * q + 11, a.y0 + 2, a.y1 - 2, kat(4, 7)); if (q > 14) agac(a.x0 + k * q + 13.2, (a.y0 + a.y1) / 2); }
      } else if (a.tip === 'nokta') {
        n = 3; q = w / n;
        for (k = 0; k < n; k++) for (var u = 0; u < 2; u++) {
          var cx = a.x0 + (k + 0.5) * q, cy = a.y0 + (u + 0.5) * d / 2;
          if ((k + u) % 2 === 0) kutu(a, cx - 6, cx + 6, cy - 6, cy + 6, kat(8, 12)); else agac(cx, cy);
        }
      } else if (a.tip === 'meydan') {
        kutu(a, a.x0 + 3, a.x0 + w * 0.55, a.y0 + 3, a.y0 + 14, kat(2, 3));
        for (k = 0; k < 4; k++) agac(a.x1 - 5, a.y0 + 5 + k * (d - 10) / 3);
        for (k = 0; k < 4; k++) agac(a.x0 + 5 + k * 6, a.y1 - 5);
      } else {
        for (k = 0; k < 40 && m.agac.length < 60; k++) {
          var tx = a.x0 + 4 + r() * (w - 8), ty = a.y0 + 4 + r() * (d - 8);
          if (m.agac.every(function (o) { return Math.hypot(o.x - tx, o.y - ty) > 4.6; })) agac(tx, ty);
        }
      }
    });
    // Geniş caddenin iki yanındaki ağaçlar
    var cad = m.adalar[1].x1;
    for (y = 6; y < MD; y += 11) { agac(cad + 3.4, y); agac(cad + 11.6, y); }
    m.cevre = mahalleCevre(seed);
    return m;
  }
  // Mahalleyi saran komşu adalar: yalnızca bağlam için, soluk çizilir ve hesaplara girmez. Deniz tarafı (+x) boş kalır.
  function mahalleCevre(seed) {
    var r = rng(seed * 41 + 3), arka = [], on = [], yer = [], ax = 52, ay = 38, sx = 11, sy = 10;
    for (var i = -5; i <= 2; i++) for (var j = -5; j <= 6; j++) {
      var x0 = 1 + i * (ax + sx), y0 = j < 0 ? j * (ay + sy) : j < 3 ? j * (MD + sy) / 3 : MD + sy + (j - 3) * (ay + sy);
      if (i >= 0 && j >= 0 && j < 3) continue;
      var x1 = x0 + ax, y1 = y0 + ay, hedef = y0 >= MD ? on : arka, k, q, n = 3 + Math.floor(r() * 2);
      yer.push({ x0: x0, x1: x1, y0: y0, y1: y1, yesil: r() < 0.1 });
      if (yer[yer.length - 1].yesil) { for (k = 0; k < 9; k++) hedef.push({ agac: true, x: x0 + 5 + r() * (ax - 10), y: y0 + 5 + r() * (ay - 10), r: 1.8 + r() * 0.7 }); }
      else for (k = 0; k < n; k++) {
        q = ax / n;
        [[y0 + 1, y0 + 12], [y1 - 12, y1 - 1]].forEach(function (s) {
          if (r() < 0.1) return;
          hedef.push({ x0: x0 + k * q + 0.4, x1: x0 + (k + 1) * q - 0.4, y0: s[0], y1: s[1], h: (2 + Math.floor(r() * 4)) * KAT });
        });
      }
    }
    [arka, on].forEach(function (l) { l.forEach(function (b) { if (b.agac) { b.x0 = b.x - 1; b.x1 = b.x + 1; b.y0 = b.y - 1; b.y1 = b.y + 1; b.h = 5; } }); });
    return { arka: adaSirala(arka), on: adaSirala(on), yer: yer };
  }
  function cevreCiz(liste) {
    var c = { ust: '#f6f2ec', sag: '#ece6de', sol: '#e3dcd3' };
    ctx.save();
    liste.forEach(function (b) { if (b.agac) { ctx.globalAlpha = 0.45; agacCiz(b, 1, false); ctx.globalAlpha = 1; } else prizma(b.x0, b.y0, b.x1, b.y1, 0, b.h, c, 'rgba(150,138,126,0.5)', 0.6); });
    ctx.restore();
  }
  function mahalleHesapla(m, derece) {
    adaHesapla(m, derece);
    m.derece = derece; m.zemin = null;
    m.adalar.forEach(function (a) {
      var t0 = 0, n = 0, g = 0; a.h = 0;
      m.kutular.forEach(function (b) {
        if (b.ada !== a.no) return;
        var al = (b.x1 - b.x0 + b.y1 - b.y0) * b.h; t0 += b.cephe * al; g += b.gur * al; n += al; a.h = Math.max(a.h, b.h);
      });
      a.sim = n ? t0 / n : 0; a.tah = sinir(a.sim + (n ? g / n : 0) * 2, 0, 1); a.dolu = n > 0;
    });
  }
  // Sokak zemininin güneşi yalnızca ekranda gerekince hesaplanır (Pareto varyantlarını yavaşlatmasın)
  function mahalleZemin(m) {
    if (m.zemin) return m.zemin;
    var g = gunesYonu(m.derece), adim = 7, x, y;
    var kutu = m.kutular.map(function (b) { return { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, top: b.h }; });
    m.zemin = [];
    for (x = -6; x < MW + 6; x += adim) for (y = -6; y < MD + 6; y += adim) {
      var cx = x + adim / 2, cy = y + adim / 2;
      m.zemin.push({ x: x, y: y, a: adim, v: 0.12 + 0.88 * (1 - golgeOrani(cx, cy, 0.1, kutu, [], g)) });
    }
    return m.zemin;
  }
  function mahalleOgeler(m) {
    return m.adalar.filter(function (a) { return a.dolu; }).map(function (a) {
      return { ref: a, w: [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, a.h], sim: a.sim, tah: a.tah, yazi: 'ŷ ' + fmt(a.tah) };
    });
  }
  function agacCiz(a, o, perf) {
    var k = P(a.x, a.y, 0), t0 = P(a.x, a.y, 3.6), rr = a.r * gorunum.s * Math.max(0.05, o);
    ctx.strokeStyle = '#5b4a3a'; ctx.lineWidth = Math.max(0.8, 0.3 * gorunum.s);
    ctx.beginPath(); ctx.moveTo(k[0], k[1]); ctx.lineTo(t0[0], t0[1]); ctx.stroke();
    ctx.beginPath(); ctx.arc(t0[0], t0[1], rr, 0, Math.PI * 2);
    ctx.fillStyle = perf ? 'rgba(60,92,58,0.85)' : '#7ea163'; ctx.fill(); ctx.strokeStyle = 'rgba(30,50,30,0.5)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(t0[0] - rr * 0.25, t0[1] - rr * 0.25, rr * 0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  }
  function dikdortgen(x0, y0, x1, y1, z, dolgu, kenar, kal) { cokgen([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], dolgu, kenar, kal); }
  function mahalleCiz(m) {
    var g = durum.buyume, perf = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    dikdortgen(-400, -400, MW + 14, MD + 400, 0, '#f1ede7');
    dikdortgen(MW + 14, -400, MW + 400, MD + 400, 0, R.deniz);
    m.cevre.yer.forEach(function (a) { dikdortgen(a.x0, a.y0, a.x1, a.y1, 0, a.yesil ? '#dfe6cf' : '#ebe5dc', 'rgba(150,138,126,0.35)', 0.5); });
    var dr = rng(7); ctx.strokeStyle = R.dalga; ctx.lineWidth = 1;
    for (var d = 0; d < 90; d++) { var q = P(MW + 20 + dr() * 130, -140 + dr() * (MD + 280), 0); ctx.beginPath(); ctx.moveTo(q[0] - 5, q[1]); ctx.quadraticCurveTo(q[0] - 2, q[1] - 3, q[0], q[1]); ctx.quadraticCurveTo(q[0] + 2, q[1] + 3, q[0] + 5, q[1]); ctx.stroke(); }
    if (perf) mahalleZemin(m).forEach(function (c) { dikdortgen(c.x, c.y, c.x + c.a, c.y + c.a, 0, rampa(c.v), rampa(c.v), 0.6); });
    else m.adalar.forEach(function (a) {
      dikdortgen(a.x0, a.y0, a.x1, a.y1, 0, a.tip === 'park' ? '#c3d3a8' : a.tip === 'meydan' ? '#f3e6d3' : R.ada, R.komsuKenar, 0.7);
    });
    var vur = durum.mod === 'ogrenme' ? (mahalleOgeler(m)[durum.vurgulu] || {}).ref : null, od = m.adalar[4];
    if (durum.mod !== 'ogrenme') { ctx.setLineDash([7, 4]); dikdortgen(od.x0 - 2, od.y0 - 2, od.x1 + 2, od.y1 + 2, 0, null, R.vurgu, 2); ctx.setLineDash([]); }
    cevreCiz(m.cevre.arka);
    if (!m.sira) m.sira = adaSirala(m.kutular.concat(m.agac));
    m.sira.forEach(function (b) {
      var o = ease(sinir((g - (b.x0 + b.y0) / (MW + MD) * 0.5) / 0.5, 0, 1));
      if (o < 0.02) return;
      if (b.agac) { agacCiz(b, o, perf); return; }
      var c = perf ? { ust: rampa(b.vu), sag: rampa(b.vx), sol: rampa(b.vy) } : { ust: R.ust, sag: R.sag, sol: R.sol };
      if (vur && b.ada === vur.no) c = { ust: '#fbe3dc', sag: '#efb9a9', sol: '#e29a86' };
      prizma(b.x0, b.y0, b.x1, b.y1, 0, b.h * o, c, perf ? 'rgba(30,25,21,0.7)' : R.kenar, 0.7);
    });
    cevreCiz(m.cevre.on);
  }
  EL.mahalle = {
    id: 'mahalle', carpanAralik: [0.55, 1.5],
    kadraj: function () { return { w: (MW + MD) * C30 * 1.04, h: (MW + MD) * S30 + 48, c: [MW / 2, MD / 2, 10] }; },
    gunesMerkez: [MW / 2, MD / 2],
    odak: function (m) { var a = m.adalar[4]; return [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, 6]; },
    uret: mahalleUret, hesapla: mahalleHesapla, ciz: mahalleCiz, ogeler: mahalleOgeler, pay: 40,
    aciklama: function (m) {
      var l = [], od = m.adalar[4], q = function (a, z) { return [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, z]; };
      m.adalar.forEach(function (a) { if (a.tip === 'park') l.push({ w: q(a, 3), b: t('Park', 'Park'), a: t('Alan payı ', 'Share of site ') + yuzde((a.x1 - a.x0) * (a.y1 - a.y0) / m.alan) }); if (a.tip === 'meydan') l.push({ w: q(a, 0), b: t('Meydan', 'Square'), a: t('Alçak kamu yapısı', 'Low public building') }); });
      l.push({ w: q(od, od.h), b: t('Odak ada', 'Focus block'), a: t('Bir sonraki ölçek', 'The next scale'), vur: true });
      return l;
    },
    metrik: function (m) { return { x: m.kaks, y: m.perf }; },
    amac: { x: ['yoğunluk (KAKS) →', 'density (FAR) →'], y: ['güneş erişimi →', 'solar access →'] },
    rampa: [['gölgeli', 'shaded'], ['güneşli', 'sunlit']],
    ag: ['4 girdi → ŷ', '4 inputs → ŷ'],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') {
        var yes = m.adalar.filter(function (a) { return a.tip === 'park'; }).reduce(function (s, a) { return s + (a.x1 - a.x0) * (a.y1 - a.y0); }, 0);
        return dl([[t('Ada', 'Blocks'), m.adalar.length], [t('Yapı', 'Buildings'), m.kutular.length], [t('KAKS', 'FAR'), fmt(m.kaks)], [t('Ağaç', 'Trees'), m.agac.length], [t('Park alanı', 'Park area'), yuzde(yes / m.alan)], [t('Tohum', 'Seed'), m.seed]]);
      }
      if (mod === 'performans') return dl([[t('Cephe ortalaması', 'Façade mean'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('KAKS', 'FAR'), fmt(m.kaks)], [t('Güneş erişimi', 'Solar access'), fmt(m.perf)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖLÇEK 2: ADA
     =================================================================== */
  var W = 76, D = 46, SOKAK = 13;
  var TIPLER = {
    blok:  { tr: 'Blok', en: 'Block' },
    lamel: { tr: 'Lamel', en: 'Slab' },
    L:     { tr: 'L', en: 'L' },
    nokta: { tr: 'Nokta', en: 'Point' },
    ikili: { tr: 'Ön-arka', en: 'Front-rear' }
  };

  function adaUret(seed, carpan) {
    var r = rng(seed);
    carpan = carpan || 1;
    var bolu = D * (0.42 + 0.16 * r());
    var siralar = [{ y0: 0, y1: bolu, on: 'eksi' }, { y0: bolu, y1: D, on: 'arti' }];
    var parseller = [], kutular = [];
    siralar.forEach(function (s) {
      var x = 0;
      while (x < W - 0.01) {
        var w = 9 + r() * 12, kalan = W - x;
        if (kalan < 14 || kalan - w < 9) w = kalan;
        parseller.push({ x0: x, x1: x + w, y0: s.y0, y1: s.y1, on: s.on });
        x += w;
      }
    });
    parseller.forEach(function (p, i) {
      var w = p.x1 - p.x0, d = p.y1 - p.y0;
      var secenek = ['blok', 'lamel', 'lamel', 'L', 'ikili'];
      if (w > 13 && d > 16) secenek.push('nokta', 'nokta');
      var tip = secenek[Math.floor(r() * secenek.length)];
      p.tip = tip;
      var kat = Math.max(2, Math.round((3 + Math.floor(r() * 5)) * carpan));
      function serit(a, b, h) {
        var y0 = p.on === 'eksi' ? p.y0 + a : p.y1 - b;
        var y1 = p.on === 'eksi' ? p.y0 + b : p.y1 - a;
        return { y0: y0, y1: y1, h: h };
      }
      var on = 2, kenar = 0.6;
      if (tip === 'blok') {
        var s = serit(on, Math.min(d - 3, on + 15), kat * KAT);
        kutular.push({ x0: p.x0 + kenar, x1: p.x1 - kenar, y0: s.y0, y1: s.y1, h: s.h, p: i });
      } else if (tip === 'lamel') {
        var s2 = serit(on, on + 9 + r() * 3, (kat + 1) * KAT);
        kutular.push({ x0: p.x0 + kenar, x1: p.x1 - kenar, y0: s2.y0, y1: s2.y1, h: s2.h, p: i });
      } else if (tip === 'L') {
        var s3 = serit(on, on + 9, kat * KAT);
        kutular.push({ x0: p.x0 + kenar, x1: p.x1 - kenar, y0: s3.y0, y1: s3.y1, h: s3.h, p: i });
        var kanat = serit(on + 9, Math.min(d - 2, on + 9 + 8 + r() * 6), Math.max(2, kat - 1) * KAT);
        var sagda = r() > 0.5;
        kutular.push({ x0: sagda ? p.x1 - kenar - 6.5 : p.x0 + kenar, x1: sagda ? p.x1 - kenar : p.x0 + kenar + 6.5, y0: kanat.y0, y1: kanat.y1, h: kanat.h, p: i });
      } else if (tip === 'nokta') {
        var k = Math.min(w - 4, d - 6, 13);
        var cx = (p.x0 + p.x1) / 2, cy = (p.y0 + p.y1) / 2;
        kutular.push({ x0: cx - k / 2, x1: cx + k / 2, y0: cy - k / 2, y1: cy + k / 2, h: Math.max(4, Math.round((7 + Math.floor(r() * 5)) * carpan)) * KAT, p: i });
      } else {
        var a1 = serit(on, on + 9, kat * KAT);
        kutular.push({ x0: p.x0 + kenar, x1: p.x1 - kenar, y0: a1.y0, y1: a1.y1, h: a1.h, p: i });
        var a2 = serit(on + 13, Math.min(d - 1.5, on + 21), 2 * KAT);
        if (a2.y1 - a2.y0 > 3) kutular.push({ x0: p.x0 + 1.5, x1: p.x1 - 1.5, y0: a2.y0, y1: a2.y1, h: a2.h, p: i });
      }
    });
    var komsu = [];
    [[-1, 0], [0, -1], [-1, -1]].forEach(function (o) {
      var bx = o[0] * (W + SOKAK), by = o[1] * (D + SOKAK);
      var x = 0;
      while (x < W - 1) {
        var w = Math.min(W - x, 12 + r() * 14);
        var h = (2 + Math.floor(r() * 3)) * KAT;
        komsu.push({ x0: bx + x + 0.6, x1: bx + x + w - 0.6, y0: by + 2, y1: by + 13, h: h, komsu: true });
        komsu.push({ x0: bx + x + 0.6, x1: bx + x + w - 0.6, y0: by + D - 13, y1: by + D - 2, h: (2 + Math.floor(r() * 3)) * KAT, komsu: true });
        x += w;
      }
    });
    var rt = rng(seed * 31 + 5);
    kutular.forEach(function (b) { b.gur = (rt() - 0.5) * 0.06; });
    return { seed: seed, parseller: parseller, kutular: kutular, komsu: komsu };
  }
  function adaEngel(b, digerleri, eksen) {
    var en = 0;
    for (var i = 0; i < digerleri.length; i++) {
      var o = digerleri[i];
      if (o === b) continue;
      var uz, ortusme;
      if (eksen === 'x') { if (o.x0 < b.x1 - 0.01) continue; uz = o.x0 - b.x1; ortusme = Math.min(o.y1, b.y1) - Math.max(o.y0, b.y0); }
      else { if (o.y0 < b.y1 - 0.01) continue; uz = o.y0 - b.y1; ortusme = Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0); }
      if (ortusme <= 0) continue;
      var pay = Math.max(0, (o.h - b.h * 0.45) / (Math.max(uz, 1) * 2.4));
      if (pay > en) en = pay;
    }
    return Math.min(0.85, en);
  }
  function adaHesapla(m, derece) {
    var g = gunesYonu(derece), hepsi = m.kutular.concat(m.komsu), toplam = 0, n = 0, taban = 0;
    m.kutular.forEach(function (b) {
      var px = Math.max(0, g[0]) * COS_A, py = Math.max(0, g[1]) * COS_A;
      b.vx = 0.18 + 0.82 * px * (1 - adaEngel(b, hepsi, 'x'));
      b.vy = 0.18 + 0.82 * py * (1 - adaEngel(b, hepsi, 'y'));
      var ustEngel = 0;
      hepsi.forEach(function (o) {
        if (o === b || o.h <= b.h) return;
        var dx = Math.max(0, Math.max(o.x0 - b.x1, b.x0 - o.x1)), dy = Math.max(0, Math.max(o.y0 - b.y1, b.y0 - o.y1));
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 14) ustEngel = Math.max(ustEngel, Math.min(0.35, (o.h - b.h) / (d * 3 + 6)));
      });
      b.vu = 0.72 + 0.28 * (1 - ustEngel / 0.35) * Math.sin(GUNES_YUK + 0.6);
      var alanX = (b.y1 - b.y0) * b.h, alanY = (b.x1 - b.x0) * b.h;
      b.cephe = (b.vx * alanX + b.vy * alanY) / (alanX + alanY);
      b.tahmin = sinir(b.cephe + b.gur, 0, 1);
      toplam += b.cephe * (alanX + alanY); n += alanX + alanY;
      taban += (b.x1 - b.x0) * (b.y1 - b.y0) * Math.round(b.h / KAT);
    });
    m.perf = n ? toplam / n : 0;
    m.kaks = taban / (m.alan || W * D);
  }
  function adaSirala(kutular) {
    var n = kutular.length, once = kutular.map(function () { return []; }), giris = new Array(n).fill(0);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      if (i === j) continue;
      var a = kutular[i], b = kutular[j];
      var yOrt = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > -0.01;
      var xOrt = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > -0.01;
      if ((a.x1 <= b.x0 + 0.01 && yOrt) || (a.y1 <= b.y0 + 0.01 && xOrt)) { once[i].push(j); giris[j]++; }
    }
    var kuyruk = [], sonuc = [];
    for (var k = 0; k < n; k++) if (!giris[k]) kuyruk.push(k);
    kuyruk.sort(function (p, q) { return (kutular[p].x0 + kutular[p].y0) - (kutular[q].x0 + kutular[q].y0); });
    while (kuyruk.length) {
      var u = kuyruk.shift(); sonuc.push(kutular[u]);
      once[u].forEach(function (v) { if (--giris[v] === 0) kuyruk.push(v); });
    }
    if (sonuc.length < n) return kutular.slice().sort(function (a, b) { return (a.x0 + a.y0 + a.x1 + a.y1) - (b.x0 + b.y0 + b.x1 + b.y1); });
    return sonuc;
  }
  function adaOgeler(m) {
    var s = m.kutular.filter(function (b) { return b.h > 2.5 * KAT; }).sort(function (a, b) { return b.h - a.h; }).slice(0, 7);
    return s.map(function (b) { return { ref: b, w: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.h], sim: b.cephe, tah: b.tahmin, yazi: 'ŷ ' + fmt(b.tahmin) }; });
  }
  function adaCiz(m, boyut) {
    var dx0 = W + SOKAK, dx1 = W + SOKAK + 90, yA = -D - SOKAK - 60, yB = 2 * D + 60;
    cokgen([P(dx0, yA, 0), P(dx1, yA, 0), P(dx1, yB, 0), P(dx0, yB, 0)], R.deniz);
    ctx.strokeStyle = R.dalga; ctx.lineWidth = 1;
    var dr = rng(7);
    for (var d = 0; d < 60; d++) {
      var wx = dx0 + 5 + dr() * 60, wy = yA + dr() * (yB - yA);
      var q = P(wx, wy, 0), u = 3 * gorunum.s / 4;
      ctx.beginPath(); ctx.moveTo(q[0] - 2.2 * u, q[1]);
      ctx.bezierCurveTo(q[0] - 1.1 * u, q[1] - 1.4 * u, q[0] - 0.4 * u, q[1] + 1.4 * u, q[0] + 0.6 * u, q[1]);
      ctx.bezierCurveTo(q[0] + 1.2 * u, q[1] - 0.8 * u, q[0] + 1.8 * u, q[1] - 0.4 * u, q[0] + 2.2 * u, q[1]);
      ctx.stroke();
    }
    ctx.beginPath(); var k0 = P(dx0, yA, 0), k1 = P(dx0, yB, 0);
    ctx.moveTo(k0[0], k0[1]); ctx.lineTo(k1[0], k1[1]); ctx.strokeStyle = R.komsuKenar; ctx.lineWidth = 1; ctx.stroke();
    [[-1, 0], [0, -1], [-1, -1], [-1, 1], [0, 1], [-2, 0], [-2, -1], [0, -2], [-1, -2]].forEach(function (o) {
      var bx = o[0] * (W + SOKAK), by = o[1] * (D + SOKAK);
      cokgen([P(bx, by, 0), P(bx + W, by, 0), P(bx + W, by + D, 0), P(bx, by + D, 0)], '#ece7e0', R.komsuKenar, 0.6);
    });
    cokgen([P(0, 0, 0), P(W, 0, 0), P(W, D, 0), P(0, D, 0)], R.ada, R.kenar, 1.2);
    var parselGoster = durum.mod === 'bilisimsel';
    m.parseller.forEach(function (p) {
      cokgen([P(p.x0, p.y0, 0), P(p.x1, p.y0, 0), P(p.x1, p.y1, 0), P(p.x0, p.y1, 0)], null, parselGoster ? R.parsel : '#b9afa4', parselGoster ? 1.1 : 0.6);
    });
    var g = durum.buyume;
    var hepsi = adaSirala(m.komsu.concat(m.kutular));
    var perfRenk = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    var vur = durum.mod === 'ogrenme' ? (adaOgeler(m)[durum.vurgulu] || {}).ref : null;
    hepsi.forEach(function (b) {
      var gecikme = b.komsu ? 0 : (b.x0 + b.y0) / (W + D) * 0.5;
      var oran = b.komsu ? 1 : Math.max(0, Math.min(1, (g - gecikme) / 0.5));
      oran = ease(oran);
      var h = b.h * oran;
      if (h < 0.05) return;
      var ust, sag, sol, kenar = R.kenar, kal = 0.9;
      if (b.komsu) { ust = '#f4f0ea'; sag = '#ebe5dd'; sol = '#e2dbd2'; kenar = 'rgba(150,138,126,0.55)'; kal = 0.6; }
      else if (perfRenk) { ust = rampa(b.vu); sag = rampa(b.vx); sol = rampa(b.vy); kenar = 'rgba(30,25,21,0.75)'; }
      else { ust = R.ust; sag = R.sag; sol = R.sol; }
      if (vur === b) { ust = '#fbe3dc'; sag = '#efb9a9'; sol = '#e29a86'; }
      prizma(b.x0, b.y0, b.x1, b.y1, 0, h, { ust: ust, sag: sag, sol: sol }, kenar, kal);
      if (!b.komsu && !perfRenk && oran === 1) {
        ctx.strokeStyle = 'rgba(43,35,30,0.18)'; ctx.lineWidth = 0.6;
        for (var z = KAT; z < h - 0.5; z += KAT) {
          var a = P(b.x0, b.y1, z), c = P(b.x1, b.y1, z), e = P(b.x1, b.y0, z);
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        }
      }
    });
    if (durum.mod === 'bilisimsel' && g >= 1) {
      ctx.font = '600 ' + Math.max(10, Math.round(gorunum.s * 2.6)) + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      m.parseller.forEach(function (p, i) {
        var q = P((p.x0 + p.x1) / 2, p.on === 'eksi' ? p.y0 - 3.5 : p.y1 + 3.5, 0);
        ctx.fillStyle = R.vurgu; ctx.fillText(String(i + 1).padStart(2, '0'), q[0], q[1]);
      });
    }
  }
  EL.ada = {
    id: 'ada', carpanAralik: [0.55, 1.55],
    kadraj: function () { return { w: (W + D) * C30 * 1.22, h: (W + D) * S30 + 52, c: [W / 2, D / 2, 16] }; },
    gunesMerkez: [W / 2, D / 2],
    odak: function (m) { var b = m.kutular.slice().sort(function (p, q) { return q.h - p.h; })[0]; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.h * 0.7]; },
    uret: function (seed, carpan) { return adaUret(seed, carpan); },
    hesapla: adaHesapla, ciz: adaCiz, ogeler: adaOgeler, pay: 40,
    aciklama: function (m) {
      var b = m.kutular.slice().sort(function (p, q) { return q.h - p.h; })[0];
      return [{ w: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.h], b: t('En yüksek kütle', 'Tallest mass'), a: Math.round(b.h / KAT) + t(' kat', ' floors') }, { w: [W, D * 0.75, 0], b: t('Ada sınırı', 'Block edge'), a: m.parseller.length + t(' parsel · KAKS ', ' parcels · FAR ') + fmt(m.kaks) }];
    },
    metrik: function (m) { return { x: m.kaks, y: m.perf }; },
    amac: { x: ['yoğunluk (KAKS) →', 'density (FAR) →'], y: ['güneş erişimi →', 'solar access →'] },
    rampa: [['az güneş', 'less sun'], ['çok güneş', 'more sun']],
    ag: ['4 girdi → ŷ', '4 inputs → ŷ'],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') {
        var sayim = {};
        m.parseller.forEach(function (p) { sayim[p.tip] = (sayim[p.tip] || 0) + 1; });
        return dl([[t('Parsel', 'Parcels'), m.parseller.length], [t('Kütle', 'Masses'), m.kutular.length], [t('KAKS', 'FAR'), fmt(m.kaks)], [t('Tohum', 'Seed'), m.seed]]) +
          '<ul class="tip-listesi">' + Object.keys(TIPLER).filter(function (k) { return sayim[k]; }).map(function (k) {
            return '<li><span>' + (en() ? TIPLER[k].en : TIPLER[k].tr) + '</span><span class="sayisal">' + sayim[k] + '</span></li>';
          }).join('') + '</ul>';
      }
      if (mod === 'performans') return dl([[t('Cephe ortalaması', 'Façade mean'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('KAKS', 'FAR'), fmt(m.kaks)], [t('Güneş erişimi', 'Solar access'), fmt(m.perf)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖLÇEK 3: CEPHE (kinetik gölgeleme, PV, yeşil cephe, cam ve pencere oranı)
     =================================================================== */
  var CW = 12, CD = 30, CELL = 3;
  var MODUL = { i: 7, k: 3 }; // katmanlarına ayrılarak gösterilen cephe modülü
  var MAT = [
    { tr: 'Tuğla', en: 'Brick', renk: '#c58a68', em: 0.78 },
    { tr: 'Ahşap', en: 'Timber', renk: '#c9a574', em: 0.62 },
    { tr: 'Beyaz sıva', en: 'White render', renk: '#ece7df', em: 0.30 },
    { tr: 'Metal panel', en: 'Metal panel', renk: '#98a3aa', em: 0.55 }
  ];
  var SISTEM = { kinetik: ['Kinetik gölgeleme', 'Kinetic shading'], pv: ['PV panel', 'PV panels'], yesil: ['Yeşil cephe', 'Green façade'], sabit: ['Sabit gölgeleme', 'Fixed shading'] };
  function cepheUret(seed, s) {
    var r = rng(seed * 7 + 3);
    if (s == null) s = 0.35 + 0.65 * r();
    var m = { seed: seed, s: s, kat: 6, hucre: [] };
    m.sis = ['kinetik', 'pv', 'yesil', 'sabit'][Math.floor(r() * 4)];
    m.wr = 0.25 + 0.5 * r(); m.tv = 0.3 + 0.5 * r();
    m.d = s * (0.5 + 1.1 * r()); m.f = s * (0.2 + 0.9 * r()); m.fs = 1 + Math.floor(r() * 2.99); m.mat = Math.floor(r() * 4);
    var rt = rng(seed * 13 + 1);
    [['y', 4], ['x', 10]].forEach(function (F) {
      for (var k = 0; k < m.kat; k++) for (var i = 0; i < F[1]; i++) m.hucre.push({ yuz: F[0], i: i, k: k, gur: (rt() - 0.5) * 0.08, tohum: rt() * 100 });
    });
    var rs = rng(seed * 5 + 2), secim = [];
    while (secim.length < 7) { var ix = Math.floor(rs() * m.hucre.length); if (secim.indexOf(ix) < 0 && m.hucre[ix].k > 1 && m.hucre[ix].k < 5 && (m.hucre[ix].yuz === 'y' ? m.hucre[ix].i > 1 : m.hucre[ix].i > 4)) secim.push(ix); }
    m.secim = secim;
    return m;
  }
  // Pencerenin hücre içindeki eni ve yüksekliği: alanları tam olarak WWR eder
  function pencereOlcu(wr) { var h = Math.max(0.35 + 0.5 * wr, wr / 0.94); return { w: wr / h, h: h }; }
  // Kinetik panelin açıklığı: güneş cepheye dik geldikçe kapanır
  function kinetikAcik(yuz, g) { return 1 - 0.88 * Math.pow(Math.max(0, yuz === 'y' ? g[1] : g[0]), 0.8); }
  function cepheHesapla(m, derece) {
    var g = gunesYonu(derece), em = MAT[m.mat].em, top = 0, pv = 0, acT = 0;
    var d = m.sis === 'sabit' ? m.d : m.sis === 'pv' ? 0.9 : 0, f = m.sis === 'sabit' ? m.f : 0;
    m.hucre.forEach(function (c) {
      var dot = c.yuz === 'y' ? g[1] : g[0], lat = c.yuz === 'y' ? g[0] : g[1], cos = Math.max(0, dot);
      var phi = Math.atan2(Math.abs(lat), Math.max(dot, 0.001));
      var drop = cos > 0.02 ? d * TAN_A / cos : 0;
      var sv = sinir((drop - 0.35) / 1.76, 0, 1), sh = sinir(f * Math.tan(Math.min(phi, 1.45)) / (m.fs * CELL), 0, 0.9);
      c.ham = 0.12 + 0.88 * cos * COS_A;
      c.ac = m.sis === 'kinetik' ? kinetikAcik(c.yuz, g) : 1;
      c.e = 0.12 + 0.88 * cos * COS_A * (1 - sv) * (1 - sh) * c.ac * (m.sis === 'yesil' ? 0.82 : 1);
      c.p = m.sis === 'yesil' ? c.ham * 0.45 : c.ham * (0.55 + 0.45 * em);
      c.tah = sinir(c.e + c.gur, 0, 1);
      top += c.e; acT += c.ac; pv += c.ham * (1 - m.wr);
    });
    var n = m.hucre.length;
    m.perf = top / n; m.acik = acT / n;
    m.yuk = m.perf * m.wr * (0.25 + 0.75 * m.tv);
    m.uretim = m.sis === 'pv' ? pv / n : 0;
    var kay = { kinetik: 0.55 + 0.45 * m.acik, pv: 0.85, yesil: 0.9, sabit: 1 - 0.3 * (m.d / 1.7) - 0.25 * (m.f / 1.1) }[m.sis];
    m.gunisigi = m.wr * m.tv * kay;
  }
  function cepheOgeler(m) {
    return m.secim.map(function (ix) {
      var c = m.hucre[ix], z = KAT * c.k + KAT * 0.5;
      var w = c.yuz === 'y' ? [CELL * c.i + CELL / 2, CD, z] : [CW, CELL * c.i + CELL / 2, z];
      return { ref: c, w: w, sim: c.e, tah: c.tah, yazi: 'ŷ ' + fmt(c.tah) };
    });
  }
  function camRengi(tv) { var k = sinir((tv - 0.15) / 0.7, 0, 1); return 'rgb(' + Math.round(62 + 146 * k) + ',' + Math.round(82 + 143 * k) + ',' + Math.round(92 + 138 * k) + ')'; }
  // Bir cephe hücresinin çizim yardımcıları. n: cephe yüzeyinden dışarı uzaklık
  function hucreGeo(m, c) {
    var pc = pencereOlcu(m.wr), y = c.yuz === 'y', g = { c: c, y: y, a: CELL * c.i, z: KAT * c.k, ww: CELL * pc.w, wh: KAT * pc.h };
    g.wz = KAT * (1 - pc.h) * 0.55; g.w0 = g.a + (CELL - g.ww) / 2;
    g.Q = function (u, v, n) { return y ? P(u, CD + (n || 0), v) : P(CW + (n || 0), u, v); };
    g.yuzey = function (u0, u1, v0, v1, n, dolgu, kenar, kal) { cokgen([g.Q(u0, v0, n), g.Q(u1, v0, n), g.Q(u1, v1, n), g.Q(u0, v1, n)], dolgu, kenar, kal); };
    g.cizgi = function (u0, v0, n0, u1, v1, n1, renk, kal) { var a = g.Q(u0, v0, n0), b = g.Q(u1, v1, n1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.strokeStyle = renk; ctx.lineWidth = kal; ctx.stroke(); };
    return g;
  }
  function bosluk(g) { ctx.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (k, i) { var q = g.Q(g.w0 + k[0] * g.ww, g.z + g.wz + k[1] * g.wh, 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); }
  function duvarDokusu(m, g, perf) {
    var u, v;
    if (perf) { g.yuzey(g.a, g.a + CELL, g.z, g.z + KAT, 0, rampa(g.c.p), 'rgba(30,25,21,0.22)', 0.5); return; }
    if (m.sis === 'yesil') {
      g.yuzey(g.a, g.a + CELL, g.z, g.z + KAT, 0, g.y ? '#6d8a50' : '#7d9b5e');
      for (var i = 0; i < 34; i++) {
        var q = g.Q(g.a + 0.12 + pr(g.c.tohum + i * 1.7) * (CELL - 0.24), g.z + 0.12 + pr(g.c.tohum + i * 2.9 + 3) * (KAT - 0.24), 0.12);
        ctx.beginPath(); ctx.arc(q[0], q[1], (0.1 + 0.11 * pr(g.c.tohum + i)) * gorunum.s, 0, Math.PI * 2); ctx.fillStyle = ['#8fb06a', '#5f7f43', '#a5c07f'][i % 3]; ctx.fill();
      }
      return;
    }
    if (m.mat === 0) for (v = 0.27; v < KAT; v += 0.27) g.cizgi(g.a, g.z + v, 0, g.a + CELL, g.z + v, 0, 'rgba(70,35,20,0.16)', 0.6);
    if (m.mat === 1) for (u = 0.25; u < CELL; u += 0.25) g.cizgi(g.a + u, g.z, 0, g.a + u, g.z + KAT, 0, 'rgba(70,45,20,0.2)', 0.6);
    if (m.mat === 3) g.yuzey(g.a, g.a + CELL, g.z, g.z + KAT, 0, null, 'rgba(43,50,56,0.35)', 0.8);
    g.cizgi(g.a, g.z, 0, g.a + CELL, g.z, 0, 'rgba(43,35,30,0.35)', 0.8);
  }
  // Pencere boşluğu: denizlik ve söve derinliğiyle; cam içeride kalır
  function pencereCiz(m, g, perf, vurgulu, camsiz) {
    var u0 = g.w0, u1 = u0 + g.ww, v0 = g.z + g.wz, v1 = v0 + g.wh, d = -0.32;
    ctx.save(); bosluk(g); ctx.clip();
    if (camsiz) { // cam dışarı alındığında oda görünür
      g.yuzey(u0 - 4, u1 + 4, g.z, g.z + KAT, -4, '#efe7da');
      cokgen([g.Q(u0 - 4, g.z + 0.1, 0), g.Q(u1 + 4, g.z + 0.1, 0), g.Q(u1 + 4, g.z + 0.1, -4), g.Q(u0 - 4, g.z + 0.1, -4)], '#cdb089');
      cokgen([g.Q(u0 - 4, g.z, 0), g.Q(u0 - 4, g.z, -4), g.Q(u0 - 4, g.z + KAT, -4), g.Q(u0 - 4, g.z + KAT, 0)], '#dfd5c5');
      var my = g.a + 1.1;
      if (!g.y) { prizma(CW - 2.3, my, CW - 1.5, my + 1.3, g.z + 0.78, g.z + 0.86, renkSeti('#b98b5e'), R.kenar, 0.7); prizma(CW - 2, my + 0.35, CW - 1.95, my + 0.95, g.z + 0.9, g.z + 1.3, renkSeti('#4a4f55'), R.kenar, 0.6); }
    }
    cokgen([g.Q(u0, v0, 0), g.Q(u1, v0, 0), g.Q(u1, v0, d), g.Q(u0, v0, d)], '#f1ece4', 'rgba(43,35,30,0.4)', 0.6);
    cokgen([g.Q(u0, v0, 0), g.Q(u0, v0, d), g.Q(u0, v1, d), g.Q(u0, v1, 0)], '#b5aa9c', 'rgba(43,35,30,0.4)', 0.6);
    if (!camsiz) camCiz(m, g, d, perf, vurgulu);
    ctx.restore();
    g.yuzey(u0, u1, v0, v1, 0, null, vurgulu ? R.vurgu : 'rgba(43,35,30,0.85)', vurgulu ? 2.6 : 1);
  }
  function camCiz(m, g, n, perf, vurgulu, saydam) {
    var u0 = g.w0, u1 = u0 + g.ww, v0 = g.z + g.wz, v1 = v0 + g.wh, o = (u0 + u1) / 2;
    if (saydam) ctx.globalAlpha = 0.9;
    g.yuzey(u0, u1, v0, v1, n, perf ? rampa(g.c.e) : vurgulu ? '#f3c9bf' : camRengi(m.tv), '#3a322c', saydam ? 1.6 : 1); ctx.globalAlpha = 1;
    if (perf) return;
    cokgen([g.Q(u0 + g.ww * 0.1, v0, n), g.Q(u0 + g.ww * 0.26, v0, n), g.Q(u0 + g.ww * 0.6, v1, n), g.Q(u0 + g.ww * 0.44, v1, n)], 'rgba(255,255,255,0.24)');
    g.cizgi(o, v0, n, o, v1, n, '#3a322c', saydam ? 2 : 1.3);
  }
  // Gölgeleme sistemi: cepheden n0 kadar dışarıda çizilir (0 = yerinde)
  function sistemCiz(m, g, n0, perf) {
    var c = g.c, Q = g.Q, a = g.a, z = g.z, ust = z + g.wz + g.wh, i, renk = perf ? rampa(c.ham) : null;
    if (m.sis === 'pv') {
      if (g.wz > 0.35) {
        g.yuzey(a + 0.12, a + CELL - 0.12, z + 0.1, z + g.wz - 0.1, n0 + 0.05, renk || '#2d4f7c', 'rgba(15,22,38,0.9)', 0.9);
        if (!perf) for (i = 1; i < 6; i++) g.cizgi(a + 0.12 + (CELL - 0.24) * i / 6, z + 0.1, n0 + 0.05, a + 0.12 + (CELL - 0.24) * i / 6, z + g.wz - 0.1, n0 + 0.05, 'rgba(170,198,230,0.5)', 0.7);
      }
      cokgen([Q(a + 0.1, ust + 0.1, n0), Q(a + CELL - 0.1, ust + 0.1, n0), Q(a + CELL - 0.1, ust - 0.4, n0 + 0.95), Q(a + 0.1, ust - 0.4, n0 + 0.95)], perf ? rampa(Math.min(1, c.ham * 1.1)) : '#34598b', 'rgba(15,22,38,0.9)', 1);
      if (!perf) { for (i = 1; i < 6; i++) { var pu = a + 0.1 + (CELL - 0.2) * i / 6; g.cizgi(pu, ust + 0.1, n0, pu, ust - 0.4, n0 + 0.95, 'rgba(170,198,230,0.6)', 0.7); } g.cizgi(a + 0.1, ust - 0.15, n0 + 0.475, a + CELL - 0.1, ust - 0.15, n0 + 0.475, 'rgba(170,198,230,0.6)', 0.7); }
    } else if (m.sis === 'kinetik') {
      var gn = durum.kinetikG && !perf ? durum.kinetikG : gunesYonu(durum.derece), faz = durum.kinetikG && !perf ? 0.1 * Math.sin(durum.kinetikZaman * 1.6 + c.i * 0.7 + c.k * 0.5) : 0;
      var aci = sinir(kinetikAcik(c.yuz, gn) + faz, 0.04, 0.96) * 1.38, yp = g.ww / 4, du = yp * Math.cos(aci), dn = yp * Math.sin(aci), v0 = z + g.wz - 0.08, v1 = ust + 0.08;
      [[g.w0, 1], [g.w0 + g.ww, -1]].forEach(function (h) {
        var u0 = h[0], u1 = u0 + h[1] * du, u2 = u1 + h[1] * du, sira = [[u0, 0.04, u1, 0.04 + dn, 0.9], [u1, 0.04 + dn, u2, 0.04, 1.08]];
        if (h[1] < 0) sira.reverse();
        sira.forEach(function (l) {
          cokgen([Q(l[0], v0, n0 + l[1]), Q(l[2], v0, n0 + l[3]), Q(l[2], v1, n0 + l[3]), Q(l[0], v1, n0 + l[1])], perf ? rampa(c.ham * l[4]) : ton('#d9a15c', l[4] * (g.y ? 0.95 : 1.05)), 'rgba(60,36,14,0.85)', 0.8);
          if (!perf) for (var q = 1; q < 6; q++) { var v = v0 + (v1 - v0) * q / 6; g.cizgi(l[0], v, n0 + l[1], l[2], v, n0 + l[3], 'rgba(90,55,20,0.4)', 0.6); }
        });
      });
    } else if (m.sis === 'yesil' && n0) { // yerindeyken yeşil doku duvarla birlikte çizilir
      cerceve(g, n0, '#7d9b5e', '#3f5a2a');
      for (i = 0; i < 70; i++) {
        var u = a + 0.12 + pr(c.tohum + i * 1.3) * (CELL - 0.24), v = z + 0.12 + pr(c.tohum + i * 2.3 + 1) * (KAT - 0.24);
        if (u > g.w0 - 0.1 && u < g.w0 + g.ww + 0.1 && v > z + g.wz - 0.1 && v < ust + 0.1) continue;
        var f = Q(u, v, n0 + 0.15); ctx.beginPath(); ctx.arc(f[0], f[1], (0.1 + 0.12 * pr(c.tohum + i)) * gorunum.s, 0, Math.PI * 2); ctx.fillStyle = ['#8fb06a', '#5f7f43', '#a5c07f'][i % 3]; ctx.fill();
      }
    } else if (m.sis === 'sabit' && n0) {
      cokgen([Q(a, z, n0), Q(a, z, n0 + Math.max(0.12, m.f)), Q(a, z + KAT, n0 + Math.max(0.12, m.f)), Q(a, z + KAT, n0)], '#6b6158', '#2b231e', 1);
      cokgen([Q(a, z + KAT, n0), Q(a + CELL, z + KAT, n0), Q(a + CELL, z + KAT, n0 + Math.max(0.12, m.d)), Q(a, z + KAT, n0 + Math.max(0.12, m.d))], '#8a7f74', '#2b231e', 1);
      cokgen([Q(a, z + KAT - 0.2, n0 + Math.max(0.12, m.d)), Q(a + CELL, z + KAT - 0.2, n0 + Math.max(0.12, m.d)), Q(a + CELL, z + KAT, n0 + Math.max(0.12, m.d)), Q(a, z + KAT, n0 + Math.max(0.12, m.d))], '#5b524a', '#2b231e', 1);
      cokgen([Q(a + CELL, z, n0), Q(a + CELL, z, n0 + Math.max(0.12, m.f)), Q(a + CELL, z + KAT, n0 + Math.max(0.12, m.f)), Q(a + CELL, z + KAT, n0)], '#6b6158', '#2b231e', 1);
    }
  }
  function cerceve(g, n, dolgu, kenar) { // ortası boş çerçeve
    var a = g.a + 0.05, b = g.a + CELL - 0.05, z0 = g.z + 0.05, z1 = g.z + KAT - 0.05, u0 = g.w0, u1 = u0 + g.ww, v0 = g.z + g.wz, v1 = v0 + g.wh;
    [[a, u0, z0, z1], [u1, b, z0, z1], [u0, u1, z0, v0], [u0, u1, v1, z1]].forEach(function (k) { if (k[1] > k[0] && k[3] > k[2]) g.yuzey(k[0], k[1], k[2], k[3], n, dolgu, dolgu, 0.7); });
    g.yuzey(a, b, z0, z1, n, null, kenar, 1.2); g.yuzey(u0, u1, v0, v1, n, null, kenar, 1.2);
  }
  var KATMAN = { cam: 1.9, sistem: 3.9 };
  function cephePatlat() { return durum.mod !== 'ogrenme'; }
  function cepheCiz(m) {
    var o = ease(durum.buyume), H = m.kat * KAT, k, b;
    var perf = durum.mod === 'performans' || durum.mod === 'optimizasyon', patlat = cephePatlat();
    dikdortgen(-60, -60, CW + 60, CD + 60, 0, '#f1ede7');
    dikdortgen(CW + 6, -60, CW + 15, CD + 60, 0, '#f8f6f2', R.komsuKenar, 0.6);
    // Komşu yapılar ince çizgiyle: bağlam görünür ama öne çıkmaz
    var hayal = { ust: '#f7f4ef', sag: '#f0ebe4', sol: '#e8e2d9' }, hk = 'rgba(150,138,126,0.5)';
    [[0, -22, CW, -1, 16], [-30, -20, -10, 12, 21], [-32, 16, -12, 40, 17], [0, -48, CW, -24, 22]].sort(function (p, q) { return p[0] + p[1] - q[0] - q[1]; }).forEach(function (y) {
      prizma(y[0], y[1], y[2], y[3], 0, y[4], hayal, hk, 0.7);
      for (var kz = 0; kz < Math.floor(y[4] / KAT); kz++) for (var u = y[1] + 1; u < y[3] - 1.6; u += 3) cokgen([P(y[2], u, kz * KAT + 0.9), P(y[2], u + 1.5, kz * KAT + 0.9), P(y[2], u + 1.5, kz * KAT + 2.6), P(y[2], u, kz * KAT + 2.6)], '#f8f6f2', hk, 0.6);
    });
    prizma(0, 0, CW, CD, 0, H * o, perf ? renkSeti('#e3ddd3') : renkSeti(MAT[m.mat].renk), R.kenar, 0.9);
    if (o < 1) return;
    dikdortgen(0, 0, CW, CD, H, '#ddd6cb', R.kenar, 0.9); dikdortgen(0.5, 0.5, CW - 0.5, CD - 0.5, H, '#cfc8bc', 'rgba(43,35,30,0.4)', 0.6);
    var vur = durum.mod === 'ogrenme' ? (cepheOgeler(m)[durum.vurgulu] || {}).ref : null, modul = null;
    m.hucre.forEach(function (c) { if (c.yuz === 'x' && c.i === MODUL.i && c.k === MODUL.k) modul = c; });
    var geo = m.hucre.map(function (c) { return hucreGeo(m, c); });
    geo.forEach(function (g) { duvarDokusu(m, g, perf); });
    geo.forEach(function (g) { pencereCiz(m, g, perf, g.c === vur, patlat && g.c === modul); if (!(patlat && g.c === modul)) sistemCiz(m, g, 0, perf); });
    if (m.sis === 'sabit') {
      var fin = renkSeti('#5b524a'), kn = 'rgba(30,25,21,0.7)';
      if (m.f > 0.05) for (b = 0; b <= CW / CELL; b += m.fs) prizma(CELL * b - 0.08, CD, CELL * b + 0.08, CD + m.f, 0, H, fin, kn, 0.6);
      if (m.d > 0.05) for (k = 1; k <= m.kat; k++) prizma(0, CD, CW, CD + m.d, KAT * k - 0.22, KAT * k, fin, kn, 0.6);
      if (m.f > 0.05) for (b = 0; b <= CD / CELL; b += m.fs) prizma(CW, CELL * b - 0.08, CW + m.f, CELL * b + 0.08, 0, H, fin, kn, 0.6);
      if (m.d > 0.05) for (k = 1; k <= m.kat; k++) prizma(CW, 0, CW + m.d, CD, KAT * k - 0.22, KAT * k, fin, kn, 0.6);
    }
    if (!patlat || !modul) return;
    // Yapının geri kalanı geri çekilir, seçili modül katman katman öne açılır: duvar, cam, gölgeleme
    if (!perf) { var pr0 = 'rgba(244,241,237,0.42)'; [[P(0, CD, 0), P(CW, CD, 0), P(CW, CD, H), P(0, CD, H)], [P(CW, 0, 0), P(CW, CD, 0), P(CW, CD, H), P(CW, 0, H)]].forEach(function (y) { cokgen(y, pr0); }); }
    var g = hucreGeo(m, modul), a0 = g.a, a1 = a0 + CELL, z0 = g.z, z1 = z0 + KAT, son = KATMAN.sistem;
    if (!perf) g.yuzey(a0, a1, z0, z1, 0, renkSeti(MAT[m.mat].renk).sag);
    duvarDokusu(m, g, perf); pencereCiz(m, g, perf, false, true);
    g.yuzey(a0, a1, z0, z1, 0, null, R.vurgu, 2.2);
    ctx.setLineDash([4, 4]);
    [[a0, z0], [a1, z0], [a1, z1], [a0, z1]].forEach(function (q) { g.cizgi(q[0], q[1], 0, q[0], q[1], son, 'rgba(176,58,40,0.65)', 1); });
    ctx.setLineDash([]);
    g.yuzey(a0, a1, z0, z1, KATMAN.cam, perf ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.28)', 'rgba(43,35,30,0.35)', 0.8);
    camCiz(m, g, KATMAN.cam, perf, false, true);
    g.yuzey(a0, a1, z0, z1, son, m.sis === 'yesil' ? null : perf ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.22)', 'rgba(176,58,40,0.7)', 1.2);
    sistemCiz(m, g, son, perf);
  }
  function cepheAciklama(m) {
    if (!cephePatlat()) return [];
    var a = CELL * MODUL.i, z = KAT * MODUL.k, pc = pencereOlcu(m.wr), ort = z + KAT * (1 - pc.h) * 0.55;
    var alt = m.sis === 'kinetik' ? t('Güneşe göre açılıp kapanır', 'Opens and closes with the sun') : m.sis === 'pv' ? t('Üretir ve gölgeler', 'Generates and shades') : m.sis === 'yesil' ? t('Yüzeyi serinletir', 'Cools the surface') : t('Çıkıntı ', 'Overhang ') + fmt(m.d, 1) + ' m · ' + t('kanat ', 'fin ') + fmt(m.f, 1) + ' m';
    return [
      { w: [CW, a + 0.15, z + KAT - 0.2], b: t('Duvar', 'Wall') + ' · ' + t(MAT[m.mat].tr, MAT[m.mat].en), a: 'WWR ' + yuzde(m.wr) },
      { w: [CW + KATMAN.cam, a + (CELL - CELL * pc.w) / 2 + 0.1, ort + KAT * pc.h * 0.75], b: t('Cam', 'Glazing'), a: 'Tvis ' + yuzde(m.tv) + ' · ' + t('gün ışığı ', 'daylight ') + fmt(m.gunisigi) },
      { w: [CW + KATMAN.sistem + 0.2, a + 0.4, ort + (m.sis === 'pv' ? KAT * pc.h : KAT * pc.h * 0.35)], b: t(SISTEM[m.sis][0], SISTEM[m.sis][1]), a: alt }
    ];
  }
  EL.cephe = {
    id: 'cephe', carpanAralik: [0, 1],
    kadraj: function () { return { w: 13.6, h: 12.6, c: [CW + 1.6, CELL * (MODUL.i + 0.5) + 0.6, KAT * (MODUL.k + 0.5)] }; },
    gunesMerkez: [CW / 2, CD / 2],
    odak: function (m, hedef) { return hedef === 'cati' ? [CW / 2, CD / 2, m.kat * KAT] : [CW, CELL * (MODUL.i + 0.5), KAT * (MODUL.k + 0.5)]; },
    uret: cepheUret, hesapla: cepheHesapla, ciz: cepheCiz, ogeler: cepheOgeler, aciklama: cepheAciklama, pay: 170,
    gun: function (m, d) { cepheHesapla(m, d); var p = m.hucre.reduce(function (s, c) { return s + c.ham; }, 0) / m.hucre.length; return [m.yuk, p * m.wr * (0.25 + 0.75 * m.tv)]; },
    gunAd: [['Güneş yükü', 'Solar load'], ['Gölgeleme olmasa', 'Without shading']],
    metrik: function (m) { return { x: m.gunisigi, y: 1 - m.yuk }; },
    amac: { x: ['gün ışığı →', 'daylight →'], y: ['güneş yükü azalması →', 'less solar load →'] },
    rampa: [['az güneş', 'less sun'], ['çok güneş', 'more sun']],
    ag: ['4 girdi → ŷ', '4 inputs → ŷ'],
    okuma: function (mod, m) {
      var ek = m.sis === 'kinetik' ? [t('Panel açıklığı', 'Panel opening'), yuzde(m.acik)] : m.sis === 'pv' ? [t('PV üretimi (göreli)', 'PV yield (relative)'), fmt(m.uretim)] : m.sis === 'sabit' ? [t('Çıkıntı / kanat', 'Overhang / fin'), fmt(m.d, 1) + ' / ' + fmt(m.f, 1) + ' m'] : [t('Yeşil yüzey', 'Green surface'), yuzde(1 - m.wr)];
      if (mod === 'bilisimsel') return dl([[t('Malzeme', 'Material'), t(MAT[m.mat].tr, MAT[m.mat].en)], ek, [t('Gün ışığı', 'Daylight'), fmt(m.gunisigi)], [t('Tohum', 'Seed'), m.seed]]);
      if (mod === 'performans') return dl([[t('Güneş yükü', 'Solar load'), fmt(m.yuk)], [t('Gün ışığı', 'Daylight'), fmt(m.gunisigi)], ek, [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('Gün ışığı', 'Daylight'), fmt(m.gunisigi)], [t('Güneş yükü', 'Solar load'), fmt(m.yuk)], [t('Sistem', 'System'), t(SISTEM[m.sis][0], SISTEM[m.sis][1])], ['WWR', yuzde(m.wr)], ['Tvis', yuzde(m.tv)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖLÇEK 4: ÇATI (yeşil çatı, PV)
     =================================================================== */
  var RW = 40, RD = 24, RH = 12.8, RNX = 8, RNY = 4, RCW = 5, RCH = 6;
  var CAT_KOMSU = [{ x0: 46, x1: 62, y0: 3, y1: 21, top: 24 }, { x0: 5, x1: 30, y0: 31, y1: 45, top: 19 }];
  var SINIF = { pv: ['PV panel', 'PV panel', 'PV'], yesil: ['Yeşil çatı', 'Green roof', 'YÇ'], cip: ['Çıplak yüzey', 'Bare surface', 'ÇY'] };
  function sinifAd(k, kisa) { return en() ? (kisa ? { pv: 'PV', yesil: 'GR', cip: 'BS' }[k] : SINIF[k][1]) : (kisa ? SINIF[k][2] : SINIF[k][0]); }
  function catiUret(seed, s) {
    var r = rng(seed * 11 + 7), i;
    if (s == null) s = 0.15 + 0.7 * r();
    var m = { seed: seed, s: s, hucre: [], eng: [] }, idx = [];
    for (i = 0; i < RNX * RNY; i++) idx.push(i);
    for (var j = idx.length - 1; j > 0; j--) { var q = Math.floor(r() * (j + 1)), tmp = idx[j]; idx[j] = idx[q]; idx[q] = tmp; }
    m.ys = 0.45 + 0.5 * r(); m.egim = 10 + Math.round(r() * 25);
    var engIdx = [idx[0], idx[1]];
    for (i = 0; i < RNX * RNY; i++) {
      var cx = i % RNX, cy = Math.floor(i / RNX);
      var h = { i: i, cx: cx, cy: cy, x0: cx * RCW, x1: (cx + 1) * RCW, y0: cy * RCH, y1: (cy + 1) * RCH, tip: 'cip', tohum: r() * 100 };
      var e = engIdx.indexOf(i);
      if (e >= 0) { h.tip = 'engel'; m.eng.push({ x0: h.x0 + 0.8, x1: h.x1 - 0.8, y0: h.y0 + 0.8, y1: h.y1 - 0.8, z1: e === 0 ? 3.2 : 1.6, top: RH + (e === 0 ? 3.2 : 1.6), merdiven: e === 0 }); }
      h.z = [r(), r(), r(), r(), r()];
      m.hucre.push(h);
    }
    catiDagit(m);
    return m;
  }
  // Hücrelere işlev atar: PV payı (m.s), kalan alanda yeşil çatı payı (m.ys). Panelden değiştirilince yeniden çağrılır.
  function catiDagit(m) {
    var bos = m.hucre.filter(function (h) { return h.tip !== 'engel'; }), nPv = Math.round(bos.length * m.s), kalan;
    bos.sort(function (a, b) { return a.z[0] - b.z[0]; });
    bos.forEach(function (h, i) { h.tip = i < nPv ? 'pv' : 'cip'; });
    kalan = bos.slice(nPv).sort(function (a, b) { return a.z[1] - b.z[1]; });
    kalan.slice(0, Math.round(kalan.length * m.ys)).forEach(function (h) { h.tip = 'yesil'; });
    bos.forEach(function (h) {
      h.tahTip = h.tip; h.guven = 0.84 + 0.15 * h.z[2];
      if (h.z[3] < 0.1) { h.tahTip = h.tip === 'cip' ? 'yesil' : 'cip'; h.guven = 0.55 + 0.15 * h.z[4]; }
    });
  }
  // Bir PV hücresindeki iki panel sırası; eğim arttıkça panelin izdüşümü kısalır
  function pvSiralari(h, egim) {
    var a = egim * Math.PI / 180, boy = 2.3;
    return [0.5, 3.2].map(function (y) { return { xa: h.x0 + 0.4, xb: h.x1 - 0.4, ya: h.y0 + y, yb: h.y0 + y + boy * Math.cos(a), z0: 0.35, z1: 0.35 + boy * Math.sin(a) }; });
  }
  function catiHesapla(m, derece) {
    var g = gunesYonu(derece), engeller = m.eng.concat(CAT_KOMSU), pv = 0, yes = 0, top = 0, n = 0, say = { pv: 0, yesil: 0, cip: 0 };
    m.hucre.forEach(function (h) {
      if (h.tip === 'engel') { h.v = null; return; }
      var gol = 0;
      [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].forEach(function (o) {
        gol += golgeOrani(h.x0 + o[0] * RCW, h.y0 + o[1] * RCH, RH, engeller, [], g) / 4;
      });
      h.v = 0.18 + 0.82 * (1 - gol);
      top += h.v; n++; say[h.tip]++;
      if (h.tip === 'pv') pv += h.v * Math.cos((m.egim - 32) * Math.PI / 180); else if (h.tip === 'yesil') yes += 0.7 + 0.3 * h.v;
    });
    m.perf = n ? top / n : 0; m.pvT = pv; m.yesT = yes; m.say = say; m.n = n;
  }
  function catiOgeler(m) {
    var sec = [], kota = { pv: 3, yesil: 3, cip: 2 };
    m.hucre.forEach(function (h) { if (h.tip !== 'engel' && kota[h.tip] > 0 && sec.length < 8) { sec.push(h); kota[h.tip]--; } });
    m.hucre.forEach(function (h) { if (sec.length < 8 && h.tip !== 'engel' && sec.indexOf(h) < 0) sec.push(h); });
    return sec.map(function (h) {
      return { ref: h, w: [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, RH + 1.4], sim: h.tip, tah: h.tahTip, guven: h.guven, yazi: 'ŷ ' + sinifAd(h.tahTip, true) + ' ' + Math.round(h.guven * 100) + '%' };
    });
  }
  function pr(a) { var x = Math.sin(a) * 43758.5453; return x - Math.floor(x); }
  function catiKaldir() { return durum.mod === 'ogrenme' ? 0 : 4.6; }
  function catiAciklama(m) {
    if (!catiKaldir()) return [];
    function ilk(tip) { return m.hucre.filter(function (h) { return h.tip === tip; }).sort(function (a, b) { return tip === 'pv' ? (b.x0 - b.y0) - (a.x0 - a.y0) : (b.x0 + b.y0) - (a.x0 + a.y0); })[0]; }
    var l = [], p = ilk('pv'), y = ilk('yesil'), c = ilk('cip'), e = m.eng[0], q = function (h, z) { return [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, z]; };
    if (p) l.push({ w: q(p, RH + catiKaldir() + 0.8), b: t('PV paneller', 'PV panels'), a: m.say.pv * 30 + ' m² · ' + t('eğim ', 'tilt ') + m.egim + '°' });
    if (y) l.push({ w: q(y, RH + 0.8), b: t('Yeşil çatı', 'Green roof'), a: m.say.yesil * 30 + ' m²' });
    if (c) l.push({ w: q(c, RH), b: t('Çıplak yüzey', 'Bare surface'), a: m.say.cip * 30 + ' m²' });
    l.push({ w: q(e, e.top), b: t('Teknik hacim', 'Technical volume'), a: t('Gölgesi PV yerini belirler', 'Its shade decides where PV goes') });
    return l;
  }
  function catiCiz(m) {
    var o = ease(durum.buyume), perf = durum.mod === 'performans' || durum.mod === 'optimizasyon', LK = catiKaldir();
    dikdortgen(-90, -90, 120, 120, 0, '#f1ede7');
    var cv = [[-34, -4, -8, 26, 9], [-4, -36, 22, -10, 11], [28, -34, 56, -10, 8]];
    cv.forEach(function (y) { prizma(y[0], y[1], y[2], y[3], 0, y[4], { ust: '#f7f4ef', sag: '#f0ebe4', sol: '#e8e2d9' }, 'rgba(150,138,126,0.5)', 0.7); });
    var gov = perf ? renkSeti('#e3ddd3') : renkSeti('#e8e2d8');
    gov.ust = '#d6d0c5';
    prizma(0, 0, RW, RD, 0, RH * o, gov, R.kenar, 0.9);
    var hayal = { ust: '#f4f0ea', sag: '#ebe5dd', sol: '#e2dbd2' }, hk = 'rgba(150,138,126,0.55)';
    function komsular() { ctx.save(); ctx.globalAlpha = 0.38; prizma(5, 31, 30, 45, 0, 19, hayal, hk, 0.6); prizma(46, 3, 62, 21, 0, 24, hayal, hk, 0.6); ctx.restore(); }
    if (o < 1) { komsular(); return; }
    var pc = renkSeti('#cfc8bb');
    prizma(0, 0, RW, 0.4, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    prizma(0, 0, 0.4, RD, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    var oge = (durum.mod === 'ogrenme' ? catiOgeler(m)[durum.vurgulu] : null), vur = oge ? oge.ref : null;
    var isler = [];
    m.hucre.forEach(function (h) { isler.push({ k: (h.x0 + h.x1 + h.y0 + h.y1) / 2, f: function () { hucreCiz(h); } }); });
    m.eng.forEach(function (b) { isler.push({ k: (b.x0 + b.x1 + b.y0 + b.y1) / 2 + 1, f: function () { prizma(b.x0, b.y0, b.x1, b.y1, RH, RH + b.z1, b.merdiven ? renkSeti('#d8d2c8') : renkSeti('#bfb8ad'), R.kenar, 0.8); } }); });
    isler.sort(function (a, b) { return a.k - b.k; }).forEach(function (i) { i.f(); });
    function hucreCiz(h) {
      var zemin = perf && h.v != null ? rampa(h.v) : '#d3cdc2';
      cokgen([P(h.x0, h.y0, RH), P(h.x1, h.y0, RH), P(h.x1, h.y1, RH), P(h.x0, h.y1, RH)], zemin, 'rgba(43,35,30,0.2)', 0.5);
      if (h.tip === 'yesil') {
        var rn = perf ? { ust: rampa(h.v), sag: rampa(h.v * 0.8), sol: rampa(h.v * 0.7) } : { ust: '#a3be7d', sag: '#789658', sol: '#68854c' };
        prizma(h.x0 + 0.3, h.y0 + 0.3, h.x1 - 0.3, h.y1 - 0.3, RH, RH + 0.7, rn, 'rgba(43,35,30,0.35)', 0.5);
        if (!perf) for (var j = 0; j < 6; j++) {
          var q = P(h.x0 + 0.9 + pr(h.tohum + j * 2.1) * (RCW - 1.8), h.y0 + 0.9 + pr(h.tohum + j * 3.7 + 1) * (RCH - 1.8), RH + 0.75);
          ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.5, 0.5 * gorunum.s), 0, Math.PI * 2); ctx.fillStyle = j % 2 ? '#6f8f4e' : '#88a863'; ctx.fill();
        }
      } else if (h.tip === 'pv' && !LK) pvCiz(h);
    }
    function pvCiz(h) {
      {
        pvSiralari(h, m.egim).forEach(function (s) {
          var xa = s.xa, xb = s.xb, ya = s.ya, yb = s.yb, zu = RH + LK + s.z1, za = RH + LK + s.z0;
          var kose = [P(xa, ya, zu), P(xb, ya, zu), P(xb, yb, za), P(xa, yb, za)];
          cokgen(kose, perf ? rampa(h.v) : '#2d4f7c', 'rgba(20,25,35,0.85)', 0.7);
          if (!perf) {
            ctx.strokeStyle = 'rgba(160,190,225,0.55)'; ctx.lineWidth = 0.6;
            for (var u = 1; u < 4; u++) {
              var fx = xa + (xb - xa) * u / 4, p1 = P(fx, ya, zu), p2 = P(fx, yb, za);
              ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
            }
          }
        });
      }
    }
    prizma(0, RD - 0.4, RW, RD, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    prizma(RW - 0.4, 0, RW, RD, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    if (LK) { // PV katmanı yerinden kaldırılır; kesik çizgiler oturduğu yeri gösterir
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(176,58,40,0.55)'; ctx.lineWidth = 1;
      [[0, 0], [RW, 0], [0, RD], [RW, RD]].forEach(function (k) { var a = P(k[0], k[1], RH + 0.6), b = P(k[0], k[1], RH + LK); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
      dikdortgen(0, 0, RW, RD, RH + LK, null, 'rgba(176,58,40,0.55)', 1); ctx.setLineDash([]);
      m.hucre.forEach(function (h) { if (h.tip === 'pv') { dikdortgen(h.x0 + 0.4, h.y0 + 0.5, h.x1 - 0.4, h.y1 - 0.5, RH + 0.02, 'rgba(45,79,124,0.16)', 'rgba(45,79,124,0.45)', 0.6); } });
      m.hucre.forEach(function (h) { if (h.tip === 'pv') pvCiz(h); });
    }
    if (vur) {
      var zz = RH + 1.5;
      cokgen([P(vur.x0, vur.y0, zz), P(vur.x1, vur.y0, zz), P(vur.x1, vur.y1, zz), P(vur.x0, vur.y1, zz)], 'rgba(176,58,40,0.12)', R.vurgu, 2.4);
    }
    komsular();
  }
  EL.cati = {
    id: 'cati', carpanAralik: [0.1, 0.9],
    kadraj: function () { return { w: 60, h: 42, c: [20, 12, 13] }; },
    gunesMerkez: [RW / 2, RD / 2],
    odak: function () { return [RW / 2, RD / 2, RH]; },
    uret: catiUret, hesapla: catiHesapla, ciz: catiCiz, ogeler: catiOgeler, aciklama: catiAciklama, pay: 150,
    gun: function (m, d) { catiHesapla(m, d); return [m.pvT / m.n, Math.cos((m.egim - 32) * Math.PI / 180) * m.say.pv / m.n]; },
    gunAd: [['PV üretimi', 'PV yield'], ['Gölge olmasa', 'Without shade']],
    metrik: function (m) { return { x: m.pvT, y: m.yesT }; },
    amac: { x: ['elektrik üretimi →', 'electricity yield →'], y: ['yeşil çatı faydası →', 'green roof benefit →'] },
    rampa: [['gölgeli', 'shaded'], ['güneşli', 'sunlit']],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') return dl([['PV', m.say.pv * 30 + ' m²'], [t('Yeşil çatı', 'Green roof'), m.say.yesil * 30 + ' m²'], [t('Çıplak', 'Bare'), m.say.cip * 30 + ' m²'], [t('PV üretimi (göreli)', 'PV yield (relative)'), fmt(m.pvT / m.n)]]);
      if (mod === 'performans') return dl([[t('Çatı ortalaması', 'Roof mean'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'ogrenme') {
        var g = catiOgeler(m)[durum.vurgulu];
        return dl([[t('Gerçek', 'Actual'), g ? sinifAd(g.sim, true) : '–'], [t('CNN', 'CNN'), g ? sinifAd(g.tah, true) : '–'], [t('Güven', 'Confidence'), g ? Math.round(g.guven * 100) + '%' : '–']], true);
      }
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('PV payı', 'PV share'), yuzde(m.say.pv / m.n)], [t('Yeşil payı', 'Green share'), yuzde(m.say.yesil / m.n)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖLÇEK 5: AVLU (bitki örtüsü, mikroiklim)
     =================================================================== */
  var AW = 48, AD = 40, AR = 11, AH = 9.6, ACX = 13, ACY = 9;
  var AVLU_KUTU = [
    { x0: 0, y0: 0, x1: AW, y1: AR, top: AH }, { x0: 0, y0: AR, x1: AR, y1: AD - AR, top: AH },
    { x0: 0, y0: AD - AR, x1: AW, y1: AD, top: AH }, { x0: AW - AR, y0: AR, x1: AW, y1: AD - AR, top: AH }
  ];
  function avluUret(seed, s) {
    var r = rng(seed * 17 + 9), i, j;
    if (s == null) s = r();
    var n = 3 + Math.floor(s * 11), m = { seed: seed, s: s, agac: [], hucre: [] }, deneme = 0;
    while (m.agac.length < n && deneme++ < 200) {
      var x = 12.5 + r() * 23, y = 12.5 + r() * 15, ok = true;
      for (i = 0; i < m.agac.length; i++) if (Math.hypot(m.agac[i].x - x, m.agac[i].y - y) < 3.2) ok = false;
      if (ok) m.agac.push({ x: x, y: y, r: 1.5 + 0.9 * r(), z: 3.6 });
    }
    var rt = rng(seed * 3 + 11);
    for (j = 0; j < ACY; j++) for (i = 0; i < ACX; i++) {
      var cx = AR + 2 * i + 1, cy = AR + 2 * j + 1, yakin = false;
      m.agac.forEach(function (a) { if (Math.hypot(a.x - cx, a.y - cy) < a.r + 1.4) yakin = true; });
      m.hucre.push({ cx: cx, cy: cy, x0: cx - 1, y0: cy - 1, cim: yakin, gur: (rt() - 0.5) * 0.08 });
    }
    var rs = rng(seed * 5 + 4), sec = [];
    while (sec.length < 7) { var ix = Math.floor(rs() * m.hucre.length); if (sec.indexOf(ix) < 0) sec.push(ix); }
    m.secim = sec;
    return m;
  }
  function avluHesapla(m, derece) {
    var g = gunesYonu(derece), kureler = m.agac.map(function (a) { return { x: a.x, y: a.y, z: a.z, r: a.r }; }), top = 0;
    m.hucre.forEach(function (c) {
      c.e = 1 - golgeOrani(c.cx, c.cy, 0.1, AVLU_KUTU, kureler, g);
      c.tah = sinir(c.e + c.gur, 0, 1);
      top += c.e;
    });
    m.perf = top / m.hucre.length;
    var pen = 0;
    m.agac.forEach(function (a) {
      var dm = Math.min(a.y - AR, AD - AR - a.y, a.x - AR, AW - AR - a.x);
      pen += Math.max(0, 1 - dm / 5);
    });
    m.cephe = 1 - 0.07 * pen;
  }
  function avluOgeler(m) {
    return m.secim.map(function (ix) {
      var c = m.hucre[ix];
      return { ref: c, w: [c.cx, c.cy, 0.3], sim: c.e, tah: c.tah, yazi: 'ŷ ' + fmt(c.tah) };
    });
  }
  function avluCiz(m) {
    var o = ease(durum.buyume), perf = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    cokgen([P(-16, -16, 0), P(AW + 16, -16, 0), P(AW + 16, AD + 16, 0), P(-16, AD + 16, 0)], '#ece7e0', R.komsuKenar, 0.6);
    var kal = renkSeti('#e4ded4'), kn = R.kenar;
    prizma(AVLU_KUTU[0].x0, AVLU_KUTU[0].y0, AVLU_KUTU[0].x1, AVLU_KUTU[0].y1, 0, AH * o, kal, kn, 0.9);
    prizma(AVLU_KUTU[1].x0, AVLU_KUTU[1].y0, AVLU_KUTU[1].x1, AVLU_KUTU[1].y1, 0, AH * o, kal, kn, 0.9);
    var vur = durum.mod === 'ogrenme' ? (avluOgeler(m)[durum.vurgulu] || {}).ref : null;
    m.hucre.forEach(function (c) {
      var renk = perf ? rampa(c.e) : (c.cim ? '#a9c08a' : '#d8d1c5');
      cokgen([P(c.x0, c.y0, 0), P(c.x0 + 2, c.y0, 0), P(c.x0 + 2, c.y0 + 2, 0), P(c.x0, c.y0 + 2, 0)], c === vur ? '#f3c9bf' : renk, 'rgba(43,35,30,0.18)', 0.4);
    });
    if (vur) cokgen([P(vur.x0, vur.y0, 0), P(vur.x0 + 2, vur.y0, 0), P(vur.x0 + 2, vur.y0 + 2, 0), P(vur.x0, vur.y0 + 2, 0)], null, R.vurgu, 2.2);
    m.agac.slice().sort(function (a, b) { return (a.x + a.y) - (b.x + b.y); }).forEach(function (a) {
      var k = P(a.x, a.y, 0), tepe = P(a.x, a.y, a.z + 0.4), rr = a.r * gorunum.s * Math.max(0.05, o);
      ctx.strokeStyle = '#5b4a3a'; ctx.lineWidth = Math.max(1.5, 0.35 * gorunum.s);
      ctx.beginPath(); ctx.moveTo(k[0], k[1]); ctx.lineTo(tepe[0], tepe[1] + rr * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(tepe[0], tepe[1], rr, 0, Math.PI * 2);
      ctx.fillStyle = perf ? 'rgba(60,92,58,0.82)' : '#7ea163'; ctx.fill(); ctx.strokeStyle = 'rgba(30,50,30,0.6)'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.beginPath(); ctx.arc(tepe[0] - rr * 0.25, tepe[1] - rr * 0.25, rr * 0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    });
    ctx.save(); ctx.globalAlpha = 0.34;
    prizma(AVLU_KUTU[2].x0, AVLU_KUTU[2].y0, AVLU_KUTU[2].x1, AVLU_KUTU[2].y1, 0, AH * o, kal, kn, 0.9);
    prizma(AVLU_KUTU[3].x0, AVLU_KUTU[3].y0, AVLU_KUTU[3].x1, AVLU_KUTU[3].y1, 0, AH * o, kal, kn, 0.9);
    ctx.restore();
  }
  EL.avlu = {
    id: 'avlu', carpanAralik: [0, 1],
    kadraj: function () { return { w: (AW + AD) * C30 * 1.2, h: (AW + AD) * S30 + 40, c: [AW / 2, AD / 2, 4] }; },
    gunesMerkez: [AW / 2, AD / 2],
    odak: function () { return [AW / 2, AD / 2, 2]; },
    uret: avluUret, hesapla: avluHesapla, ciz: avluCiz, ogeler: avluOgeler, pay: 60,
    aciklama: function (m) {
      var a = m.agac.slice().sort(function (p, q) { return (q.x - q.y) - (p.x - p.y); })[0], c = m.hucre.filter(function (h) { return h.cim; }), l = [];
      l.push({ w: [a.x, a.y, a.z + 1], b: t('Ağaçlar', 'Trees'), a: m.agac.length + t(' ağaç, zemini gölgeler', ' trees shading the ground') });
      if (c.length) l.push({ w: [c[c.length - 1].cx, c[c.length - 1].cy, 0], b: t('Yeşil zemin', 'Green ground'), a: t('Avludaki payı ', 'Share of yard ') + yuzde(c.length / m.hucre.length) });
      return l;
    },
    metrik: function (m) { return { x: 1 - m.perf, y: m.cephe }; },
    amac: { x: ['zemin gölgesi →', 'ground shade →'], y: ['cephe gün ışığı →', 'façade daylight →'] },
    rampa: [['gölgeli', 'shaded'], ['güneşli', 'sunlit']],
    ag: ['3 girdi → ŷ', '3 inputs → ŷ'],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') {
        var cim = m.hucre.filter(function (c) { return c.cim; }).length;
        return dl([[t('Ağaç', 'Trees'), m.agac.length], [t('Yeşil zemin', 'Green ground'), yuzde(cim / m.hucre.length)], [t('Avlu', 'Yard'), '26×18 m'], [t('Tohum', 'Seed'), m.seed]]);
      }
      if (mod === 'performans') return dl([[t('Zemin güneşi (ort.)', 'Ground sun (mean)'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('Zemin gölgesi', 'Ground shade'), fmt(1 - m.perf)], [t('Cephe ışığı', 'Façade light'), fmt(m.cephe)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖLÇEK 6: PLAN (kat planı üretimi)
     =================================================================== */
  var PW = 12, PD = 9, MIN = 2.4;
  var ODA = {
    salon: ['Salon', 'Living', '#efe3cf'], yatak: ['Yatak', 'Bed', '#e5e1ec'], mutfak: ['Mutfak', 'Kitchen', '#f0e7c9'],
    calisma: ['Çalışma', 'Study', '#dde7e4'], banyo: ['Banyo', 'Bath', '#d8e5ee']
  };
  function snap(v) { return Math.round(v * 2) / 2; }
  function planUret(seed, s) {
    var r = rng(seed * 19 + 3), i, j;
    if (s == null) s = r();
    var n = 4 + Math.floor(s * 2.99), odalar = [{ x0: 0, y0: 0, x1: PW, y1: PD }];
    while (odalar.length < n) {
      var aday = odalar.slice().sort(function (a, b) { return (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0); });
      var o = null;
      for (i = 0; i < aday.length; i++) { var w = aday[i].x1 - aday[i].x0, d = aday[i].y1 - aday[i].y0; if (w >= 2 * MIN || d >= 2 * MIN) { o = aday[i]; break; } }
      if (!o) break;
      var ow = o.x1 - o.x0, od = o.y1 - o.y0, dikey = ow >= 2 * MIN && (ow >= od || od < 2 * MIN), yeni;
      var oran = 0.4 + 0.2 * r();
      if (dikey) {
        var px = sinir(snap(o.x0 + oran * ow), o.x0 + MIN, o.x1 - MIN);
        yeni = { x0: px, y0: o.y0, x1: o.x1, y1: o.y1 }; o.x1 = px;
      } else {
        var py = sinir(snap(o.y0 + oran * od), o.y0 + MIN, o.y1 - MIN);
        yeni = { x0: o.x0, y0: py, x1: o.x1, y1: o.y1 }; o.y1 = py;
      }
      odalar.push(yeni);
    }
    var alan = function (a) { return (a.x1 - a.x0) * (a.y1 - a.y0); };
    odalar.sort(function (a, b) { return alan(b) - alan(a); });
    var sira = ['salon', 'yatak', 'mutfak', 'calisma', 'yatak', 'yatak'], rg = rng(seed * 23 + 1);
    odalar.forEach(function (a, k) {
      a.tip = k === odalar.length - 1 ? 'banyo' : sira[k];
      a.gur = (rg() - 0.5) * 0.08; a.ext = [];
      if (a.x0 <= 0.01) a.ext.push({ n: [-1, 0], len: a.y1 - a.y0, x: a.x0, y: (a.y0 + a.y1) / 2, dik: true });
      if (a.x1 >= PW - 0.01) a.ext.push({ n: [1, 0], len: a.y1 - a.y0, x: a.x1, y: (a.y0 + a.y1) / 2, dik: true });
      if (a.y0 <= 0.01) a.ext.push({ n: [0, -1], len: a.x1 - a.x0, x: (a.x0 + a.x1) / 2, y: a.y0, dik: false });
      if (a.y1 >= PD - 0.01) a.ext.push({ n: [0, 1], len: a.x1 - a.x0, x: (a.x0 + a.x1) / 2, y: a.y1, dik: false });
    });
    var m = { seed: seed, s: s, odalar: odalar, kapilar: [] }, gor = [0], kuyruk = [0];
    function komsu(a, b) {
      var yo = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), xo = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      if (Math.abs(a.x1 - b.x0) < 0.01 && yo >= 1.2) return { dik: true, x: a.x1, y: Math.max(a.y0, b.y0) + yo / 2 };
      if (Math.abs(b.x1 - a.x0) < 0.01 && yo >= 1.2) return { dik: true, x: a.x0, y: Math.max(a.y0, b.y0) + yo / 2 };
      if (Math.abs(a.y1 - b.y0) < 0.01 && xo >= 1.2) return { dik: false, y: a.y1, x: Math.max(a.x0, b.x0) + xo / 2 };
      if (Math.abs(b.y1 - a.y0) < 0.01 && xo >= 1.2) return { dik: false, y: a.y0, x: Math.max(a.x0, b.x0) + xo / 2 };
      return null;
    }
    while (kuyruk.length) {
      var u = kuyruk.shift();
      for (j = 0; j < odalar.length; j++) {
        if (gor.indexOf(j) >= 0) continue;
        var k = komsu(odalar[u], odalar[j]);
        if (k) { gor.push(j); kuyruk.push(j); m.kapilar.push(k); }
      }
    }
    var kok0 = odalar[0], ek = kok0.ext.filter(function (e) { return e.n[1] === 1; })[0] || kok0.ext[0];
    m.giris = ek || null;
    return m;
  }
  function planHesapla(m, derece) {
    var g = gunesYonu(derece), top = 0, a = 0, asp = 0;
    m.odalar.forEach(function (o) {
      var ham = 0, alan = (o.x1 - o.x0) * (o.y1 - o.y0);
      var wl = o.tip === 'banyo' ? 0.9 : 1.6;
      o.ext.forEach(function (e) { ham += Math.min(wl, e.len * 0.6) * (0.3 + 0.7 * Math.max(0, e.n[0] * g[0] + e.n[1] * g[1])); });
      o.d = sinir(ham / Math.sqrt(alan) / 0.8, 0.05, 1);
      o.tah = sinir(o.d + o.gur, 0, 1);
      top += o.d * alan; a += alan;
      asp += Math.min(o.x1 - o.x0, o.y1 - o.y0) / Math.max(o.x1 - o.x0, o.y1 - o.y0);
    });
    m.perf = top / a; m.oran = asp / m.odalar.length;
  }
  function planOgeler(m) {
    return m.odalar.map(function (o) {
      return { ref: o, w: [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 0], sim: o.d, tah: o.tah, yazi: 'ŷ ' + fmt(o.tah) };
    });
  }
  function planProje(w) { return [gorunum.mx + (w[0] - PW / 2) * gorunum.s, gorunum.my + (w[1] - PD / 2) * gorunum.s]; }
  function planCiz(m) {
    var o = ease(durum.buyume), s = gorunum.s, perf = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    var X = function (x) { return planProje([x, 0])[0]; }, Y = function (y) { return planProje([0, y])[1]; };
    var vur = durum.mod === 'ogrenme' ? (planOgeler(m)[durum.vurgulu] || {}).ref : null;
    ctx.save(); ctx.globalAlpha = o;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(X(-0.5), Y(-0.5), (PW + 1) * s, (PD + 1) * s);
    m.odalar.forEach(function (r) {
      ctx.fillStyle = r === vur ? '#f3c9bf' : (perf ? rampa(r.d) : ODA[r.tip][2]);
      ctx.fillRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * s, (r.y1 - r.y0) * s);
    });
    ctx.strokeStyle = R.kenar; ctx.lineWidth = 1.4;
    m.odalar.forEach(function (r) { ctx.strokeRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * s, (r.y1 - r.y0) * s); });
    ctx.lineWidth = 4; ctx.strokeRect(X(0), Y(0), PW * s, PD * s);
    m.odalar.forEach(function (r) {
      r.ext.forEach(function (e) {
        var wl = Math.min(r.tip === 'banyo' ? 0.9 : 1.6, e.len * 0.6) * s;
        ctx.strokeStyle = '#8fbad0'; ctx.lineWidth = 5; ctx.beginPath();
        if (e.dik) { ctx.moveTo(X(e.x), Y(e.y) - wl / 2); ctx.lineTo(X(e.x), Y(e.y) + wl / 2); }
        else { ctx.moveTo(X(e.x) - wl / 2, Y(e.y)); ctx.lineTo(X(e.x) + wl / 2, Y(e.y)); }
        ctx.stroke();
      });
    });
    var kapi = m.kapilar.concat(m.giris ? [{ dik: m.giris.dik, x: m.giris.x, y: m.giris.y, giris: true }] : []);
    kapi.forEach(function (k) {
      var h = 0.45 * s;
      ctx.strokeStyle = k.giris ? R.vurgu : '#ffffff'; ctx.lineWidth = 5; ctx.beginPath();
      if (k.dik) { ctx.moveTo(X(k.x), Y(k.y) - h); ctx.lineTo(X(k.x), Y(k.y) + h); } else { ctx.moveTo(X(k.x) - h, Y(k.y)); ctx.lineTo(X(k.x) + h, Y(k.y)); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(36,30,26,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath();
      if (k.dik) ctx.arc(X(k.x), Y(k.y) - h, 2 * h, 0, Math.PI / 2); else ctx.arc(X(k.x) - h, Y(k.y), 2 * h, 0, Math.PI / 2);
      ctx.stroke();
    });
    ctx.fillStyle = R.yazi; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var f = Math.max(10, Math.min(13, s * 0.36));
    m.odalar.forEach(function (r) {
      var cx = X((r.x0 + r.x1) / 2), cy = Y((r.y0 + r.y1) / 2), alan = (r.x1 - r.x0) * (r.y1 - r.y0);
      ctx.fillStyle = perf && r.d < 0.35 ? '#ffffff' : R.yazi;
      ctx.font = '600 ' + f + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(t(ODA[r.tip][0], ODA[r.tip][1]), cx, cy - f * 0.6);
      ctx.font = '500 ' + (f - 1) + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText(fmt(alan, 1) + ' m²', cx, cy + f * 0.7);
    });
    ctx.restore();
  }
  function planMl(c, gen, yuk) {
    var m = durum.model, ay = yuk / 2 - 8, kutu = Math.min(46, gen * 0.15), xs = [0.02, 0.27, 0.52, 0.77].map(function (f) { return f * gen; });
    var ad = ['z', 'G', 'plan', 'D'];
    c.font = '11px "IBM Plex Mono", ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    xs.forEach(function (x, i) {
      var w = i === 2 ? kutu * 1.3 : kutu;
      c.strokeStyle = '#241e1a'; c.lineWidth = 1; c.fillStyle = (i === 1 || i === 3) ? '#fbfaf8' : '#ffffff';
      c.fillRect(x, ay - kutu / 2, w, kutu); c.strokeRect(x, ay - kutu / 2, w, kutu);
      c.fillStyle = '#6b6058'; c.fillText(ad[i], x + w / 2, ay + kutu / 2 + 11);
      if (i < 3) {
        var x2 = xs[i + 1];
        c.strokeStyle = '#b03a28'; c.beginPath(); c.moveTo(x + w + 2, ay); c.lineTo(x2 - 3, ay); c.lineTo(x2 - 8, ay - 3); c.moveTo(x2 - 3, ay); c.lineTo(x2 - 8, ay + 3); c.stroke();
      }
    });
    var rr = rng(durum.seed + 5);
    c.fillStyle = '#b03a28';
    for (var q = 0; q < 10; q++) { c.beginPath(); c.arc(xs[0] + 6 + rr() * (kutu - 12), ay - kutu / 2 + 6 + rr() * (kutu - 12), 1.8, 0, Math.PI * 2); c.fill(); }
    var pw = kutu * 1.3 - 8, ph = pw * PD / PW, px = xs[2] + 4, py = ay - ph / 2;
    m.odalar.forEach(function (r) {
      c.fillStyle = ODA[r.tip][2]; c.fillRect(px + r.x0 / PW * pw, py + r.y0 / PD * ph, (r.x1 - r.x0) / PW * pw, (r.y1 - r.y0) / PD * ph);
      c.strokeStyle = '#241e1a'; c.lineWidth = 0.8; c.strokeRect(px + r.x0 / PW * pw, py + r.y0 / PD * ph, (r.x1 - r.x0) / PW * pw, (r.y1 - r.y0) / PD * ph);
    });
    var gerçek = (agAdim % 40) < 20;
    c.fillStyle = '#241e1a'; c.fillText(gerçek ? t('gerçek', 'real') : t('üretilmiş', 'fake'), xs[3] + kutu / 2, ay);
    c.fillStyle = '#6b6058'; c.textAlign = 'left';
    c.fillText(t('GAN + pekiştirmeli öğrenme', 'GAN + reinforcement learning'), 2, yuk - 8);
  }
  EL.plan = {
    id: 'plan', carpanAralik: [0, 1], duz: true,
    kadraj: function () { return { w: PW * 1.45, h: PD * 1.55, c: [PW / 2, PD / 2, 0] }; },
    gunesMerkez: [PW / 2, PD / 2], proje: planProje,
    uret: planUret, hesapla: planHesapla, ciz: planCiz, ogeler: planOgeler, mlCiz: planMl,
    metrik: function (m) { return { x: m.perf, y: m.oran }; },
    amac: { x: ['gün ışığı →', 'daylight →'], y: ['oda oranları →', 'room proportions →'] },
    rampa: [['az ışık', 'dim'], ['çok ışık', 'bright']],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') return dl([[t('Oda', 'Rooms'), m.odalar.length], [t('Alan', 'Area'), PW * PD + ' m²'], [t('Kapı', 'Doors'), m.kapilar.length + 1], [t('Tohum', 'Seed'), m.seed]]);
      if (mod === 'performans') return dl([[t('Gün ışığı (ort.)', 'Daylight (mean)'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('Gün ışığı', 'Daylight'), fmt(m.perf)], [t('Oran', 'Proportion'), fmt(m.oran)]], true);
      return null;
    }
  };

  // Çatı: CNN şeması (karo → evrişim haritaları → sınıf olasılıkları)
  EL.cati.mlCiz = function (c, gen, yuk) {
    var g = catiOgeler(durum.model)[durum.vurgulu];
    c.font = '11px "IBM Plex Mono", ui-monospace, monospace'; c.textBaseline = 'middle';
    if (!g) return;
    var renk = { pv: '#2d4f7c', yesil: '#88a863', cip: '#c9c2b6' }, kare = Math.min(54, yuk - 40), x0 = 2, y0 = 6, n = 6, hc = kare / n, rr = rng(g.ref.i * 7 + 1), a, b, k;
    for (a = 0; a < n; a++) for (b = 0; b < n; b++) {
      var kz = rr() < 0.82 ? g.sim : 'cip';
      c.fillStyle = renk[kz]; c.globalAlpha = 0.75 + 0.25 * rr(); c.fillRect(x0 + b * hc, y0 + a * hc, hc - 0.5, hc - 0.5);
    }
    c.globalAlpha = 1; c.fillStyle = '#6b6058'; c.textAlign = 'left'; c.fillText(t('karo', 'tile'), x0, y0 + kare + 12);
    var mx = x0 + kare + 18, mk = 26;
    for (k = 0; k < 3; k++) {
      var ox = mx + k * 8, oy = y0 + 6 + k * 8;
      c.fillStyle = '#ffffff'; c.strokeStyle = '#241e1a'; c.lineWidth = 0.8; c.fillRect(ox, oy, mk, mk); c.strokeRect(ox, oy, mk, mk);
      for (a = 0; a < 4; a++) for (b = 0; b < 4; b++) { c.fillStyle = 'rgba(176,58,40,' + (0.15 + 0.7 * pr(g.ref.i + k * 5 + a * 3 + b * 1.7)) + ')'; c.fillRect(ox + b * mk / 4, oy + a * mk / 4, mk / 4 - 0.5, mk / 4 - 0.5); }
    }
    c.fillStyle = '#6b6058'; c.fillText('conv', mx, y0 + kare + 12);
    var bx = mx + mk + 38, bw = gen - bx - 8, sinifler = ['pv', 'yesil', 'cip'], kalan = (1 - g.guven) / 2;
    sinifler.forEach(function (s, i) {
      var p = s === g.tah ? g.guven : kalan, yy = y0 + 6 + i * 17;
      c.fillStyle = 'rgba(36,30,26,0.1)'; c.fillRect(bx, yy, bw, 11);
      c.fillStyle = s === g.tah ? '#b03a28' : '#6b6058'; c.fillRect(bx, yy, bw * p, 11);
      c.textAlign = 'right'; c.fillStyle = '#6b6058'; c.fillText(sinifAd(s, true), bx - 5, yy + 6);
    });
    c.textAlign = 'left'; c.fillStyle = '#6b6058'; c.fillText(t('sınıf olasılığı', 'class probability'), bx, y0 + kare + 12);
  };

  /* ===================================================================
     ORTAK MOTOR: ölçek, çizim, panel, Pareto, yöntem ve öğe seçimi
     =================================================================== */
  function el(sec) { return kok.querySelector(sec); }
  function aktif() { return EL[durum.eleman]; }
  function olcekle() {
    var oran = window.devicePixelRatio || 1;
    var gen = tuval.clientWidth, yuk = tuval.clientHeight;
    if (tuval.width !== Math.round(gen * oran) || tuval.height !== Math.round(yuk * oran)) { tuval.width = Math.round(gen * oran); tuval.height = Math.round(yuk * oran); }
    ctx.setTransform(oran, 0, 0, oran, 0, 0);
    var panel = kok.querySelector('.sahne-panel');
    var panelGen = panel && getComputedStyle(panel).position === 'absolute' ? panel.offsetWidth + 40 : 0;
    var alanGen = gen - panelGen, k = aktif().kadraj(); gorunum.genis = alanGen > 620;
    if (gorunum.genis && durum.mod !== 'vr') alanGen -= aktif().pay || 0; // sağda açıklamalara yer
    gorunum.s = Math.max(1, Math.min(alanGen / k.w, yuk / k.h));
    gorunum.panel = panelGen;
    gorunum.mx = panelGen + alanGen / 2; gorunum.my = yuk / 2;
    gorunum.ox = 0; gorunum.oy = 0;
    if (!aktif().duz) { var c = P(k.c[0], k.c[1], k.c[2]); gorunum.ox = gorunum.mx - c[0]; gorunum.oy = gorunum.my - c[1]; }
    return { gen: gen, yuk: yuk };
  }
  function gunesOku(boyut) {
    var e = aktif(), pj = e.proje || P, g = gunesYonu(durum.derece), mc = e.gunesMerkez;
    var merkez = pj([mc[0], mc[1], 0]), uzak = pj([mc[0] + g[0] * 6, mc[1] + g[1] * 6, 0]);
    var yon = [uzak[0] - merkez[0], uzak[1] - merkez[1]], l = Math.hypot(yon[0], yon[1]) || 1;
    var x = boyut.gen - 60, y = 60;
    ctx.save(); ctx.strokeStyle = R.vurgu; ctx.fillStyle = R.vurgu; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fillStyle = 'rgba(250,248,245,0.92)'; ctx.fill(); ctx.fillStyle = R.vurgu;
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(176,58,40,0.25)'; ctx.stroke();
    var sx = x + yon[0] / l * 30, sy = y + yon[1] / l * 30;
    ctx.strokeStyle = R.vurgu; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x - yon[0] / l * 16, y - yon[1] / l * 16); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 8.5, sy + Math.sin(a) * 8.5); ctx.lineTo(sx + Math.cos(a) * 11.5, sy + Math.sin(a) * 11.5); ctx.stroke(); }
    ctx.restore();
  }
  function etiketler() {
    var e = aktif(), pj = e.proje || P;
    ctx.save();
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
    e.ogeler(durum.model).forEach(function (o, i) { yaziKutu(pj(o.w), o.yazi, i === durum.vurgulu); });
    ctx.restore();
  }

  /* ===================================================================
     VR: gözlüğün içinden, göz hizasında üç boyutlu görünüm
     Oda koordinatı: pencere duvarı y = 0, oda y > 0 yönünde, dışarısı y < 0.
     =================================================================== */
  var VR_GORUS = 95, VR_GOZ = 1.6, kam = null;
  function v3(p) { // dünya → kamera (sağ, yukarı, ileri)
    var x = p[0] - kam.x, y = p[1] - kam.y, z = p[2] - kam.z, il = x * kam.fx + y * kam.fy;
    return [x * kam.sx + y * kam.sy, z * kam.ce - il * kam.se, il * kam.ce + z * kam.se];
  }
  function cok3(noktalar, dolgu, kenar, kal) {
    var c = noktalar.map(v3), k = [], i, N = 0.06;
    for (i = 0; i < c.length; i++) {
      var a = c[i], b = c[(i + 1) % c.length];
      if (a[2] > N) k.push(a);
      if ((a[2] > N) !== (b[2] > N)) { var f = (N - a[2]) / (b[2] - a[2]); k.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, N]); }
    }
    if (k.length < 3) return;
    cokgen(k.map(function (p) { return [kam.cx + p[0] / p[2] * kam.F, kam.cy - p[1] / p[2] * kam.F]; }), dolgu, kenar, kal);
  }
  function uzaklik(x, y) { return Math.hypot(x - kam.x, y - kam.y); }
  function kutu3(b) { // yalnızca kameraya bakan yüzler
    var x0 = b.x0, x1 = b.x1, y0 = b.y0, y1 = b.y1, z0 = b.z0, z1 = b.z1, c = b.c, k = b.kenar || 'rgba(60,50,42,0.35)';
    if (kam.x < x0) cok3([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], ton(c, 0.84), k, 0.7);
    if (kam.x > x1) cok3([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], ton(c, 0.9), k, 0.7);
    if (kam.y < y0) cok3([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], ton(c, 0.78), k, 0.7);
    if (kam.y > y1) cok3([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], ton(c, 0.98), k, 0.7);
    if (kam.z > z1) cok3([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], ton(c, 1.08), k, 0.7);
    if (b.cam && kam.y > y1) { // dış yapıların pencereleri
      var n = Math.max(1, Math.round((x1 - x0) / 3.2)), q = (x1 - x0) / n;
      if (uzaklik((x0 + x1) / 2, y1) < 95) for (var z = z0 + 0.9; z < z1 - 1.6; z += KAT) for (var i = 0; i < n; i++)
        cok3([[x0 + (i + 0.25) * q, y1, z], [x0 + (i + 0.75) * q, y1, z], [x0 + (i + 0.75) * q, y1, z + 1.5], [x0 + (i + 0.25) * q, y1, z + 1.5]], 'rgba(96,120,130,0.55)');
    }
  }
  function agac3(a) {
    var c = v3([a.x, a.y, a.z]), k = v3([a.x, a.y, a.z0]);
    if (c[2] < 0.5) return;
    var x = kam.cx + c[0] / c[2] * kam.F, y = kam.cy - c[1] / c[2] * kam.F, r = a.r / c[2] * kam.F;
    if (k[2] > 0.3) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kam.cx + k[0] / k[2] * kam.F, kam.cy - k[1] / k[2] * kam.F); ctx.strokeStyle = '#5b4a3a'; ctx.lineWidth = Math.max(1, 0.25 / c[2] * kam.F); ctx.stroke(); }
    [[0, 0, 1, '#6d9152'], [-0.45, 0.2, 0.62, '#7ba35e'], [0.42, 0.12, 0.6, '#5f8247'], [-0.05, -0.38, 0.62, '#8bb26c']].forEach(function (d) {
      ctx.beginPath(); ctx.arc(x + d[0] * r, y + d[1] * r, r * d[2], 0, Math.PI * 2); ctx.fillStyle = d[3]; ctx.fill();
    });
  }
  function uzaktanYakina(liste) {
    liste.forEach(function (o) { o._d = o.agac ? uzaklik(o.x, o.y) : uzaklik(sinir(kam.x, o.x0, o.x1), sinir(kam.y, o.y0, o.y1)); });
    liste.sort(function (a, b) { return b._d - a._d; }).forEach(function (o) { if (o.ciz) o.ciz(); else if (o.agac) agac3(o); else kutu3(o); });
  }
  // Duvar: a→b doğrusu, içeri bakan normal n; delikler u (0..uzunluk) ve z aralığıyla verilir
  function duvar3(d, renk, H) {
    if ((kam.x - d.a[0]) * d.n[0] + (kam.y - d.a[1]) * d.n[1] <= 0.001) return;
    var L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ex = (d.b[0] - d.a[0]) / L, ey = (d.b[1] - d.a[1]) / L, u = 0;
    function q(u0, u1, z0, z1, dolgu, kenar, kal) {
      if (u1 - u0 < 0.001 || z1 - z0 < 0.001) return;
      cok3([[d.a[0] + ex * u0, d.a[1] + ey * u0, z0], [d.a[0] + ex * u1, d.a[1] + ey * u1, z0], [d.a[0] + ex * u1, d.a[1] + ey * u1, z1], [d.a[0] + ex * u0, d.a[1] + ey * u0, z1]], dolgu, kenar, kal);
    }
    d.delik.slice().sort(function (a, b) { return a.u0 - b.u0; }).forEach(function (h) {
      if (h.cam != null) q(h.u0, h.u1, h.z0, h.z1, 'rgba(38,58,66,' + (0.72 * (1 - h.cam)).toFixed(3) + ')');
      q(u, h.u0, 0, H, renk, renk, 0.8); q(h.u0, h.u1, 0, h.z0, renk, renk, 0.8); q(h.u0, h.u1, h.z1, H, renk, renk, 0.8);
      u = h.u1;
    });
    q(u, L, 0, H, renk, renk, 0.8);
    d.delik.forEach(function (h) {
      q(h.u0, h.u1, h.z0, h.z1, null, h.cam != null ? '#3a322c' : '#8a7460', 2.4);
      if (h.cam != null && h.u1 - h.u0 > 1) { var o = (h.u0 + h.u1) / 2; q(o - 0.025, o + 0.025, h.z0, h.z1, '#3a322c'); }
    });
    u = 0; // süpürgelik, kapı boşluklarını atlayarak
    d.delik.filter(function (h) { return h.z0 < 0.05; }).sort(function (a, b) { return a.u0 - b.u0; }).forEach(function (h) { q(u, h.u0, 0, 0.09, ton('#cfc4b6', 1)); u = h.u1; });
    q(u, L, 0, 0.09, '#cfc4b6');
  }
  // Pencereden giren güneşin zemindeki izi (odaya kırpılır)
  function gunesIzi(oda, d, h, g, guc) {
    var nx = d.n[0], ny = d.n[1], giren = -(g[0] * nx + g[1] * ny);
    if (giren < 0.08 || guc < 0.03) return;
    var L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ex = (d.b[0] - d.a[0]) / L, ey = (d.b[1] - d.a[1]) / L;
    var p = [[h.u0, h.z0], [h.u1, h.z0], [h.u1, h.z1], [h.u0, h.z1]].map(function (k) { return [d.a[0] + ex * k[0] - g[0] * k[1] / TAN_A, d.a[1] + ey * k[0] - g[1] * k[1] / TAN_A]; });
    [[0, oda.x0, 1], [0, oda.x1, -1], [1, oda.y0, 1], [1, oda.y1, -1]].forEach(function (s) {
      var c = [];
      p.forEach(function (a, i) {
        var b = p[(i + 1) % p.length], da = (a[s[0]] - s[1]) * s[2], db = (b[s[0]] - s[1]) * s[2];
        if (da >= 0) c.push(a);
        if ((da >= 0) !== (db >= 0)) { var f = da / (da - db); c.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
      });
      p = c;
    });
    if (p.length > 2) cok3(p.map(function (a) { return [a[0], a[1], 0.005]; }), 'rgba(255,226,150,' + (0.75 * guc).toFixed(3) + ')');
  }
  function odaDuvarlari(o) {
    return [
      { a: [o.x0, o.y0], b: [o.x1, o.y0], n: [0, 1], delik: [] }, { a: [o.x0, o.y1], b: [o.x1, o.y1], n: [0, -1], delik: [] },
      { a: [o.x0, o.y0], b: [o.x0, o.y1], n: [1, 0], delik: [] }, { a: [o.x1, o.y0], b: [o.x1, o.y1], n: [-1, 0], delik: [] }
    ];
  }
  function odaCiz(o, ay) {
    var k = ay.isik, H = ay.H;
    cok3([[o.x0, o.y0, 0], [o.x1, o.y0, 0], [o.x1, o.y1, 0], [o.x0, o.y1, 0]], ton(o.zemin || '#c9ab84', k), ton(o.zemin || '#c9ab84', k), 0.8);
    for (var x = o.x0 + 0.5; x < o.x1 - 0.1; x += 0.5) cok3([[x, o.y0, 0.002], [x + 0.012, o.y0, 0.002], [x + 0.012, o.y1, 0.002], [x, o.y1, 0.002]], 'rgba(80,55,30,0.35)');
    o.duvar.forEach(function (d) { d.delik.forEach(function (h) { if (h.cam != null) gunesIzi(o, d, h, ay.g, h.cam * ay.acik); }); });
    cok3([[o.x0, o.y0, H], [o.x1, o.y0, H], [o.x1, o.y1, H], [o.x0, o.y1, H]], ton('#f4f0ea', k), ton('#f4f0ea', k), 0.8);
    o.duvar.forEach(function (d) { duvar3(d, ton('#e9e1d6', k * (d.n[1] === 1 ? 0.86 : d.n[1] === -1 ? 1.02 : 0.95)), H); });
  }
  function K(x0, x1, y0, y1, z0, z1, c) { return { x0: x0, x1: x1, y0: y0, y1: y1, z0: z0, z1: z1, c: c }; }
  function mobilya(sol) { // masa, sandalye, kitaplık, saksı
    var s = sol ? -1 : 1, X = function (a, b) { return [Math.min(s * a, s * b), Math.max(s * a, s * b)]; }, q = [];
    function e(a, b, y0, y1, z0, z1, c) { var x = X(a, b); q.push(K(x[0], x[1], y0, y1, z0, z1, c)); }
    e(1.3, 2.7, 1.1, 1.8, 0.7, 0.75, '#b98b5e'); e(1.35, 1.42, 1.15, 1.22, 0, 0.7, '#6b4d33'); e(2.58, 2.65, 1.15, 1.22, 0, 0.7, '#6b4d33'); e(1.35, 1.42, 1.68, 1.75, 0, 0.7, '#6b4d33'); e(2.58, 2.65, 1.68, 1.75, 0, 0.7, '#6b4d33');
    e(1.75, 2.35, 1.2, 1.25, 0.8, 1.15, '#3b3f45');
    e(1.8, 2.25, 2.05, 2.5, 0.42, 0.48, '#b03a28'); e(1.8, 2.25, 2.5, 2.55, 0.48, 0.95, '#b03a28');
    e(-2.95, -2.6, 3.4, 5.2, 0, 1.9, '#a9825c');
    e(-2.75, -2.35, 0.35, 0.75, 0, 0.4, '#e0d6c8');
    q.push({ agac: true, x: -2.55 * s, y: 0.55, z: 0.85, z0: 0.4, r: 0.32 });
    return q;
  }
  function pencereler(m, H) { // cephedeki WWR'yi odaya taşır: iki pencere, toplam alan = WWR
    var o = pencereOlcu(m.wr), w = 3 * o.w, h = Math.min(H - 0.12, H * o.h), z = (H - h) * 0.55;
    return [0, 3].map(function (a) { return { u0: a + (3 - w) / 2, u1: a + (3 + w) / 2, z0: z, z1: z + h, cam: m.tv }; });
  }
  function cepheElemanlari(m, dl0, g) { // pencerenin dışındaki gölgeleme sistemi (y < 0)
    var ac = sinir(kinetikAcik('y', g), 0.04, 0.96), i;
    dl0.forEach(function (h, no) {
      var u0 = h.u0 - 3, u1 = h.u1 - 3, a = no * 3 - 3;
      if (m.sis === 'kinetik') {
        var w = (u1 - u0) / 4, aci = ac * 1.38, du = w * Math.cos(aci), dn = w * Math.sin(aci);
        [[u0, 1], [u1, -1]].forEach(function (k) {
          var p0 = k[0], p1 = p0 + k[1] * du, p2 = p1 + k[1] * du;
          cok3([[p0, -0.1, h.z0], [p1, -0.1 - dn, h.z0], [p1, -0.1 - dn, h.z1], [p0, -0.1, h.z1]], '#b9803f', 'rgba(60,36,14,0.8)', 1);
          cok3([[p1, -0.1 - dn, h.z0], [p2, -0.1, h.z0], [p2, -0.1, h.z1], [p1, -0.1 - dn, h.z1]], '#d39a55', 'rgba(60,36,14,0.8)', 1);
        });
      } else if (m.sis === 'pv') {
        cok3([[a + 0.1, -0.05, h.z1 + 0.1], [a + 2.9, -0.05, h.z1 + 0.1], [a + 2.9, -1, h.z1 - 0.4], [a + 0.1, -1, h.z1 - 0.4]], '#24405f', '#101a2a', 1.4);
        for (i = 1; i < 6; i++) { var x = a + 0.1 + 2.8 * i / 6; cok3([[x, -0.05, h.z1 + 0.1], [x + 0.02, -0.05, h.z1 + 0.1], [x + 0.02, -1, h.z1 - 0.4], [x, -1, h.z1 - 0.4]], '#9db8d6'); }
      } else if (m.sis === 'yesil') {
        for (i = 0; i < 46; i++) {
          var ky = pr(m.seed + no * 50 + i), yan = i % 3, gx = yan === 0 ? u0 + 0.16 * ky : yan === 1 ? u1 - 0.16 * ky : u0 + (u1 - u0) * pr(i * 3.1 + no);
          var gz = yan === 2 ? h.z1 - 0.3 * ky * ky : h.z0 + (h.z1 - h.z0) * pr(i * 2.3 + no);
          var c = v3([gx, -0.15, gz]); if (c[2] < 0.2) continue;
          ctx.beginPath(); ctx.ellipse(kam.cx + c[0] / c[2] * kam.F, kam.cy - c[1] / c[2] * kam.F, 0.1 / c[2] * kam.F, 0.06 / c[2] * kam.F, ky * 3, 0, Math.PI * 2);
          ctx.fillStyle = ['#7ba35e', '#5f8247', '#94b874'][i % 3]; ctx.fill();
        }
      } else {
        for (i = 0; i <= 1; i++) cok3([[a + 3 * i, 0, 0], [a + 3 * i, -m.f - 0.05, 0], [a + 3 * i, -m.f - 0.05, 3], [a + 3 * i, 0, 3]], '#5b524a', '#3a322c', 0.8);
        cok3([[a, 0, h.z1 + 0.05], [a + 3, 0, h.z1 + 0.05], [a + 3, -m.d, h.z1 + 0.05], [a, -m.d, h.z1 + 0.05]], '#6b6158', '#3a322c', 0.8);
      }
    });
  }
  // Seçili ölçeğin VR sahnesi: kamera yeri, dışarısı ve odalar
  function vrSahne(m) {
    var S = { goz: [0, 3.5, VR_GOZ], H: 2.9, zemin: 0, dis: [], odalar: [], esya: mobilya(false), isik: 1, acik: 1, zeminRenk: '#d9d2c6' };
    var oda = { x0: -3, x1: 3, y0: 0, y1: 6 }, id = durum.eleman, i;
    oda.duvar = odaDuvarlari(oda);
    oda.duvar[1].delik.push({ u0: 0.6, u1: 1.5, z0: 0, z1: 2.1 });
    function dis(b, dx, dy, dz) { S.dis.push({ x0: b.x0 - dx, x1: b.x1 - dx, y0: b.y0 - dy, y1: b.y1 - dy, z0: -dz, z1: b.h - dz, c: b.renk || '#e4ddd2', cam: true }); }
    if (id === 'mahalle' || id === 'ada') {
      var mh = id === 'mahalle', gx = mh ? MW / 2 : W / 2, gy = mh ? MD + 14 : D + SOKAK - 2, kot = 4 * KAT, r0 = rng(m.seed + 1);
      if (mh) S.egim = -8;
      if (mh) kot = sinir(4 + Math.max.apply(null, m.kutular.filter(function (b) { return b.ada > 5; }).map(function (b) { return b.h; })), 22, 40); // ön sıranın üstünden bakan kat
      S.zemin = -kot;
      m.kutular.forEach(function (b) { if (!b.renk) b.renk = ['#e8e1d6', '#d9c3ad', '#efe9e0', '#cfc7bb', '#dcb9a0'][Math.floor(r0() * 5)]; dis(b, gx, gy, kot); });
      if (mh) {
        m.cevre.arka.forEach(function (b) { if (!b.agac && Math.abs((b.x0 + b.x1) / 2 - gx) < 190) dis(b, gx, gy, kot); });
        m.agac.forEach(function (a) { S.dis.push({ agac: true, x: a.x - gx, y: a.y - gy, z: 3.6 - kot, z0: -kot, r: a.r }); });
        S.yer = m.adalar.map(function (a) { return { x0: a.x0 - gx, x1: a.x1 - gx, y0: a.y0 - gy, y1: a.y1 - gy, c: a.tip === 'park' ? '#a9c08a' : '#cfc7ba' }; });
      } else S.yer = [{ x0: -W / 2, x1: W / 2, y0: -gy, y1: D - gy, c: '#cfc7ba' }];
      oda.duvar[0].delik.push({ u0: 0.5, u1: 5.5, z0: 0.55, z1: 2.55, cam: 0.85 });
    } else if (id === 'cephe') {
      var rc = rng(m.seed + 3);
      S.zemin = -3 * KAT; S.cephe = m; S.isik = 0.62 + 0.75 * m.gunisigi;
      for (i = 0; i < 7; i++) S.dis.push({ x0: -52 + i * 15, x1: -40 + i * 15, y0: -34, y1: -22 - rc() * 3, z0: S.zemin, z1: S.zemin + (3 + Math.floor(rc() * 5)) * KAT, c: ['#e8e1d6', '#d9c3ad', '#cfc7bb', '#dcb9a0'][Math.floor(rc() * 4)], cam: true });
      for (i = 0; i < 6; i++) S.dis.push({ agac: true, x: -24 + i * 9.5, y: -13, z: S.zemin + 4.2, z0: S.zemin, r: 2.4 });
      S.yer = [{ x0: -80, x1: 80, y0: -12, y1: -6, c: '#b9b2a8' }];
      oda.duvar[0].delik = pencereler(m, S.H);
      S.acik = m.sis === 'kinetik' ? kinetikAcik('y', gunesYonu(durum.derece)) : m.sis === 'sabit' ? sinir(1 - m.d / 2.4, 0.2, 1) : m.sis === 'pv' ? 0.6 : 0.85;
    } else if (id === 'avlu') {
      S.zemin = -0.3; S.zeminRenk = '#d8d1c5';
      [AVLU_KUTU[0], { x0: 0, x1: AR, y0: AR, y1: AD - AR - 0.1 }, { x0: AW - AR, x1: AW, y0: AR, y1: AD - AR - 0.1 }].forEach(function (b) { dis({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, h: AH }, AW / 2, AD - AR, 0.3); });
      m.agac.forEach(function (a) { S.dis.push({ agac: true, x: a.x - AW / 2, y: a.y - (AD - AR) - 0.6, z: a.z - 0.3, z0: -0.3, r: a.r }); });
      S.yer = m.hucre.filter(function (c) { return c.cim; }).map(function (c) { return { x0: c.x0 - AW / 2, x1: c.x0 + 2 - AW / 2, y0: c.y0 - (AD - AR), y1: c.y0 + 2 - (AD - AR), c: '#a9c08a' }; });
      oda.duvar[0].delik.push({ u0: 0.6, u1: 5.4, z0: 0.12, z1: 2.55, cam: 0.85 });
    } else if (id === 'cati') {
      S.goz = [0, 0, VR_GOZ]; S.esya = []; S.acikHava = true; S.zemin = -RH;
      var ox = RW / 2, oy = RD / 2;
      S.teras = { x0: -ox, x1: ox, y0: -oy, y1: oy };
      CAT_KOMSU.concat([{ x0: -20, x1: -6, y0: -6, y1: 18, top: 17 }, { x0: 4, x1: 26, y0: -26, y1: -10, top: 20 }, { x0: 44, x1: 60, y0: 28, y1: 44, top: 12 }]).forEach(function (b) { S.dis.push({ x0: b.x0 - ox, x1: b.x1 - ox, y0: b.y0 - oy, y1: b.y1 - oy, z0: -RH, z1: b.top - RH, c: '#ddd4c8', cam: true }); });
      m.eng.forEach(function (b) { S.esya.push(K(b.x0 - ox, b.x1 - ox, b.y0 - oy, b.y1 - oy, 0, b.z1, '#cfc7ba')); });
      m.hucre.forEach(function (h) {
        if (Math.abs((h.x0 + h.x1) / 2 - ox) < 3 && Math.abs((h.y0 + h.y1) / 2 - oy) < 4) return; // ziyaretçinin durduğu hücreler boş
        if (h.tip === 'yesil') {
          S.esya.push(K(h.x0 - ox + 0.3, h.x1 - ox - 0.3, h.y0 - oy + 0.3, h.y1 - oy - 0.3, 0, 0.35, '#7f9d5c'));
          for (var j = 0; j < 5; j++) S.esya.push({ agac: true, x: h.x0 - ox + 0.9 + pr(h.tohum + j * 2.1) * (RCW - 1.8), y: h.y0 - oy + 0.9 + pr(h.tohum + j * 3.7 + 1) * (RCH - 1.8), z: 0.62, z0: 0.3, r: 0.38 });
        } else if (h.tip === 'pv') pvSiralari(h, m.egim).forEach(function (s) {
          S.esya.push({ x0: s.xa - ox, x1: s.xb - ox, y0: s.ya - oy, y1: s.yb - oy, ciz: function () {
            var a = this, onden = kam.y > (a.y0 + a.y1) / 2;
            cok3([[a.x0, a.y0, s.z1], [a.x1, a.y0, s.z1], [a.x1, a.y1, s.z0], [a.x0, a.y1, s.z0]], onden ? '#2d4f7c' : '#8d8a86', 'rgba(15,22,38,0.9)', 1);
            if (onden) for (var u = 1; u < 6; u++) { var fx = a.x0 + (a.x1 - a.x0) * u / 6; cok3([[fx, a.y0, s.z1], [fx + 0.03, a.y0, s.z1], [fx + 0.03, a.y1, s.z0], [fx, a.y1, s.z0]], '#86a5c8'); }
            [a.x0 + 0.1, a.x1 - 0.2].forEach(function (px) { cok3([[px, a.y0, 0], [px + 0.08, a.y0, 0], [px + 0.08, a.y0, s.z1], [px, a.y0, s.z1]], '#6b6158'); });
          } });
        });
      });
      return S;
    } else { // plan: odalar, kapılar ve pencereler doğrudan üretilen plandan
      var cx, cy, sal = m.odalar[0];
      cx = (sal.x0 + sal.x1) / 2; cy = (sal.y0 + sal.y1) / 2;
      S.goz = [cx, cy, VR_GOZ]; S.zemin = -2 * KAT; S.H = 2.7; S.esya = [];
      m.odalar.forEach(function (o) {
        var q = { x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, tip: o.tip, zemin: { salon: '#c9ab84', yatak: '#c4a98f', mutfak: '#d8cfc0', calisma: '#bfa27e', banyo: '#cfdadd' }[o.tip] };
        q.duvar = odaDuvarlari(q);
        o.ext.forEach(function (e) {
          var d = q.duvar[e.n[1] === -1 ? 0 : e.n[1] === 1 ? 1 : e.n[0] === -1 ? 2 : 3], w = Math.min(o.tip === 'banyo' ? 0.9 : 1.6, e.len * 0.6), c = e.dik ? e.y - o.y0 : e.x - o.x0;
          d.delik.push({ u0: c - w / 2, u1: c + w / 2, z0: o.tip === 'banyo' ? 1.3 : 0.75, z1: 2.25, cam: 0.85 });
        });
        m.kapilar.forEach(function (k) {
          q.duvar.forEach(function (d) {
            var dik = d.n[0] !== 0, sabit = dik ? d.a[0] : d.a[1], b0 = dik ? o.y0 : o.x0, b1 = dik ? o.y1 : o.x1, c = dik ? k.y : k.x;
            if (dik === k.dik && Math.abs(sabit - (dik ? k.x : k.y)) < 0.01 && c > b0 && c < b1) d.delik.push({ u0: c - b0 - 0.45, u1: c - b0 + 0.45, z0: 0, z1: 2.1 });
          });
        });
        S.odalar.push(q);
      });
      var gx0 = sal.x0 + 0.25, gy0 = sal.y0 + 0.25;
      S.esya.push(K(gx0, gx0 + 0.85, sal.y0 + 0.6, sal.y1 - 0.6 > sal.y0 + 2.6 ? sal.y0 + 2.6 : sal.y1 - 0.6, 0, 0.42, '#b03a28'), K(gx0, gx0 + 0.2, sal.y0 + 0.6, sal.y1 - 0.6 > sal.y0 + 2.6 ? sal.y0 + 2.6 : sal.y1 - 0.6, 0.42, 0.8, '#9c3323'));
      S.esya.push({ agac: true, x: sal.x1 - 0.45, y: gy0 + 0.2, z: 0.9, z0: 0, r: 0.34 });
      for (i = 0; i < 10; i++) { var ac = i / 10 * Math.PI * 2; S.dis.push({ agac: true, x: 6 + Math.cos(ac) * 19, y: 4.5 + Math.sin(ac) * 17, z: S.zemin + 5, z0: S.zemin, r: 2.6 }); }
      for (i = 0; i < 12; i++) { var ab = i / 12 * Math.PI * 2, bx = 6 + Math.cos(ab) * 44, by = 4.5 + Math.sin(ab) * 44; S.dis.push({ x0: bx - 7, x1: bx + 7, y0: by - 6, y1: by + 6, z0: S.zemin, z1: S.zemin + (3 + i % 4) * KAT, c: ['#e8e1d6', '#d9c3ad', '#cfc7bb'][i % 3], cam: true }); }
      return S;
    }
    S.odalar.push(oda);
    return S;
  }
  // Bakış, ilk açılışta en geniş pencereye döner
  function vrIlkYon(S) {
    var o = S.odalar[0], en0 = null, b = 0;
    if (!o) return 0;
    o.duvar.forEach(function (d) { d.delik.forEach(function (h) { if (h.cam != null && h.u1 - h.u0 > b) { b = h.u1 - h.u0; en0 = d; } }); });
    return en0 ? Math.atan2(-en0.n[0], en0.n[1]) * 180 / Math.PI : 0;
  }
  // Görüş alanındaki ışınların ne kadarı pencereden dışarı çıkıyor?
  function vrDisari(S) {
    var o = S.odalar[0], n = 0, top = 0;
    if (!o) return null;
    for (var a = -0.8; a <= 0.81; a += 0.1) for (var e = -0.5; e <= 0.51; e += 0.1) {
      var yon = kam.a + a, dx = Math.sin(yon), dy = -Math.cos(yon), dz = Math.tan(e + kam.e), best = 1e9, vur = false; top++;
      o.duvar.forEach(function (d) {
        var pay = dx * d.n[0] + dy * d.n[1]; if (pay >= -1e-6) return;
        var s = ((d.a[0] - kam.x) * d.n[0] + (d.a[1] - kam.y) * d.n[1]) / pay; if (s <= 0 || s >= best) return;
        var u = Math.abs(d.n[1]) ? kam.x + dx * s - d.a[0] : kam.y + dy * s - d.a[1], z = kam.z + dz * s;
        best = s; vur = d.delik.some(function (h) { return h.cam != null && u > h.u0 && u < h.u1 && z > h.z0 && z < h.z1; });
      });
      if (vur) n++;
    }
    return n / top;
  }
  function vrHazirla() {
    var m = durum.model;
    if (durum.vr && durum.vr.m === m && durum.vr.imza === durum.eleman + [m.wr, m.tv, m.sis, m.s, m.ys, m.egim, durum.derece].join()) return durum.vr;
    var S = vrSahne(m), eski = durum.vr;
    S.m = m; S.imza = durum.eleman + [m.wr, m.tv, m.sis, m.s, m.ys, m.egim, durum.derece].join();
    S.yon = eski && eski.m === m ? eski.yon : vrIlkYon(S);
    return (durum.vr = S);
  }
  function maskeYolu(cx, cy, w, h) { // iki merceği birleştiren gözlük penceresi
    var r = h * 0.46, x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, b = w * 0.1;
    ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0);
    ctx.bezierCurveTo(x1 - r * 0.3, y0, x1, y0 + r * 0.3, x1, y0 + r); ctx.lineTo(x1, y1 - r);
    ctx.bezierCurveTo(x1, y1 - r * 0.3, x1 - r * 0.3, y1, x1 - r, y1);
    ctx.lineTo(cx + b * 1.5, y1); ctx.bezierCurveTo(cx + b * 0.7, y1, cx + b * 0.7, y1 - h * 0.13, cx, y1 - h * 0.13); // burun boşluğu
    ctx.bezierCurveTo(cx - b * 0.7, y1 - h * 0.13, cx - b * 0.7, y1, cx - b * 1.5, y1); ctx.lineTo(x0 + r, y1);
    ctx.bezierCurveTo(x0 + r * 0.3, y1, x0, y1 - r * 0.3, x0, y1 - r); ctx.lineTo(x0, y0 + r);
    ctx.bezierCurveTo(x0, y0 + r * 0.3, x0 + r * 0.3, y0, x0 + r, y0); ctx.closePath();
  }
  function vrCiz(boyut) {
    var S = vrHazirla(), sol = gorunum.panel, alan = boyut.gen - sol, cx = sol + alan / 2, cy = boyut.yuk / 2;
    var w = alan * 0.93, h = Math.min(boyut.yuk * 0.88, w * 0.8), a = (S.yon + durum.bakis) * Math.PI / 180, e = (durum.egim + (S.egim || 0)) * Math.PI / 180;
    kam = { x: S.goz[0], y: S.goz[1], z: S.goz[2], a: a, e: e, fx: Math.sin(a), fy: -Math.cos(a), sx: Math.cos(a), sy: Math.sin(a), ce: Math.cos(e), se: Math.sin(e), cx: cx, cy: cy, F: w / 2 / Math.tan(VR_GORUS / 2 * Math.PI / 180) };
    var g = gunesYonu(durum.derece), ay = { isik: S.isik, H: S.H, g: [g[0] * 0.75, -Math.max(0.35, Math.abs(g[1]))], acik: S.acik };
    ctx.save(); ctx.beginPath(); maskeYolu(cx, cy, w, h); ctx.clip();
    var uf = cy + Math.tan(e) * kam.F, gk = ctx.createLinearGradient(0, uf - h * 0.8, 0, uf);
    gk.addColorStop(0, '#9cc3da'); gk.addColorStop(1, '#eef1ea'); ctx.fillStyle = gk; ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = S.zeminRenk; ctx.fillRect(cx - w / 2, uf, w, h * 2);
    (S.yer || []).forEach(function (y) { cok3([[y.x0, y.y0, S.zemin], [y.x1, y.y0, S.zemin], [y.x1, y.y1, S.zemin], [y.x0, y.y1, S.zemin]], y.c); });
    uzaktanYakina(S.dis);
    if (S.teras) {
      var T = S.teras;
      cok3([[T.x0, T.y0, 0], [T.x1, T.y0, 0], [T.x1, T.y1, 0], [T.x0, T.y1, 0]], '#cfc8bb');
      for (var gx = T.x0; gx <= T.x1; gx += 1) cok3([[gx, T.y0, 0.004], [gx + 0.02, T.y0, 0.004], [gx + 0.02, T.y1, 0.004], [gx, T.y1, 0.004]], 'rgba(90,78,66,0.28)');
      for (var gy = T.y0; gy <= T.y1; gy += 1) cok3([[T.x0, gy, 0.004], [T.x1, gy, 0.004], [T.x1, gy + 0.02, 0.004], [T.x0, gy + 0.02, 0.004]], 'rgba(90,78,66,0.28)');
      [K(T.x0, T.x1, T.y0, T.y0 + 0.3, 0, 0.9, '#d8d0c4'), K(T.x0, T.x1, T.y1 - 0.3, T.y1, 0, 0.9, '#d8d0c4'), K(T.x0, T.x0 + 0.3, T.y0, T.y1, 0, 0.9, '#d8d0c4'), K(T.x1 - 0.3, T.x1, T.y0, T.y1, 0, 0.9, '#d8d0c4')].forEach(kutu3);
    }
    if (S.cephe) cepheElemanlari(S.cephe, S.odalar[0].duvar[0].delik, [0, durum.derece > 0 ? Math.abs(g[1]) : 0.05]);
    S.odalar.slice().sort(function (p, q) { return (q === S.odalar[0] ? -1 : uzaklik((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)) - (p === S.odalar[0] ? -1 : uzaklik((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2)); }).forEach(function (o) { odaCiz(o, ay); });
    uzaktanYakina(S.esya);
    // Mercek kararması ve nişangâh
    var vg = ctx.createRadialGradient(cx, cy, h * 0.3, cx, cy, w * 0.56);
    vg.addColorStop(0, 'rgba(14,11,9,0)'); vg.addColorStop(0.7, 'rgba(14,11,9,0.12)'); vg.addColorStop(1, 'rgba(14,11,9,0.8)');
    ctx.fillStyle = vg; ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    // Üstte pusula şeridi
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var py = cy - h / 2 + 26, bak = Math.round(durum.bakis);
    for (var d = -40; d <= 40; d += 10) {
      var der = Math.round(bak / 10) * 10 + d, px = cx + (der - durum.bakis) * w * 0.005;
      ctx.globalAlpha = sinir(1 - Math.abs(px - cx) / (w * 0.21), 0, 1);
      ctx.fillStyle = '#2b231e'; ctx.fillRect(px - 0.5, py + 8, 1, der % 30 ? 4 : 8);
      if (der % 30 === 0) { var yz = (((der + 180) % 360 + 360) % 360 - 180) + '°'; ctx.fillText(yz, px, py); }
    }
    ctx.globalAlpha = 1; ctx.restore();
    // Gözlük gövdesi
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, boyut.gen, boyut.yuk); maskeYolu(cx, cy, w, h);
    var gv = ctx.createLinearGradient(0, 0, 0, boyut.yuk); gv.addColorStop(0, '#2a2420'); gv.addColorStop(1, '#0f0c0a');
    ctx.fillStyle = gv; ctx.fill('evenodd');
    ctx.beginPath(); maskeYolu(cx, cy, w + 5, h + 5); ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 10; ctx.stroke();
    ctx.beginPath(); maskeYolu(cx, cy, w + 18, h + 18); ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  function vrOkuma() {
    var S = vrHazirla(), c = [[t('Bakış yönü', 'Gaze'), Math.round(durum.bakis) + '°'], [t('Görüş alanı', 'Field of view'), VR_GORUS + '°'], [t('Göz yüksekliği', 'Eye height'), fmt(VR_GOZ, 1) + ' m']];
    if (S.odalar.length && kam && kam.x === S.goz[0]) c.push([t('Pencereden görünen', 'View out'), yuzde(vrDisari(S))]);
    return dl(c);
  }
  // ---- Açıklama çizgileri: noktadan sağdaki etikete ince çizgi (dar ekranda gösterilmez) ----
  function aciklamaCiz(boyut) {
    var e = aktif(); if (!e.aciklama || !gorunum.genis) return;
    var l = e.aciklama(durum.model).map(function (o) { o.q = (e.proje || P)(o.w); return o; }).sort(function (a, b) { return a.q[1] - b.q[1]; });
    if (!l.length) return;
    var x = boyut.gen - 208, ara = 56, y0 = 130, y1 = boyut.yuk - 40, i;
    l.forEach(function (o, k) { o.y = Math.max(o.q[1] + 20, y0, k ? l[k - 1].y + ara : 0); });
    for (i = l.length - 1; i >= 0; i--) l[i].y = Math.min(l[i].y, i === l.length - 1 ? y1 : l[i + 1].y - ara);
    ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    l.forEach(function (o) {
      var bas = o.b.toLocaleUpperCase(en() ? 'en' : 'tr'), f1 = '600 11px "IBM Plex Mono", ui-monospace, monospace', f2 = '400 11px "IBM Plex Mono", ui-monospace, monospace';
      ctx.font = f1; var g = ctx.measureText(bas).width; ctx.font = f2; g = Math.min(200, Math.max(g, ctx.measureText(o.a).width));
      ctx.strokeStyle = '#241e1a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(o.q[0], o.q[1]); ctx.lineTo(x - 16, o.y); ctx.lineTo(x - 4, o.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(o.q[0], o.q[1], 4, 0, Math.PI * 2); ctx.fillStyle = R.vurgu; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(250,248,245,0.92)'; ctx.fillRect(x - 4, o.y - 12, g + 10, 34);
      ctx.fillStyle = o.vur ? R.vurgu : '#241e1a'; ctx.font = f1; ctx.fillText(bas, x, o.y, 200);
      ctx.fillStyle = '#5a5049'; ctx.font = f2; ctx.fillText(o.a, x, o.y + 15, 200);
    });
    ctx.restore();
  }
  // ---- Gün boyu grafik (cephe ve çatı, performans yöntemi) ----
  function gunCiz() {
    var kutu = el('[data-gun]'), e = aktif(); if (!kutu) return;
    kutu.hidden = !e.gun || durum.mod !== 'performans'; if (kutu.hidden) return;
    var tv = kutu.querySelector('canvas'), c = tv.getContext('2d'), oran = window.devicePixelRatio || 1, gen = tv.clientWidth, yuk = tv.clientHeight;
    tv.width = gen * oran; tv.height = yuk * oran; c.setTransform(oran, 0, 0, oran, 0, 0); c.clearRect(0, 0, gen, yuk);
    var N = 26, m = durum.model, v = [], i, d0 = -20, d1 = 110, mx = 0.01;
    // Sabah 6'dan akşam 6'ya: güneşin yönü ve gün içindeki yüksekliği birlikte değişir
    for (i = 0; i <= N; i++) { var r = e.gun(m, d0 + (d1 - d0) * i / N), h = Math.sin(Math.PI * i / N); v.push([r[0] * h, r[1] * h]); mx = Math.max(mx, v[i][0], v[i][1]); }
    e.hesapla(m, durum.derece);
    var X = function (i) { return 4 + (gen - 8) * i / N; }, alt = yuk - 18, Y = function (q) { return alt - q / mx * (alt - 8); };
    function yol(k) { c.beginPath(); v.forEach(function (q, i) { if (i) c.lineTo(X(i), Y(q[k])); else c.moveTo(X(i), Y(q[k])); }); }
    yol(0); c.lineTo(X(N), alt); c.lineTo(X(0), alt); c.closePath(); c.fillStyle = 'rgba(176,58,40,0.12)'; c.fill();
    c.setLineDash([4, 3]); yol(1); c.strokeStyle = '#6b6058'; c.lineWidth = 1.2; c.stroke(); c.setLineDash([]);
    yol(0); c.strokeStyle = '#b03a28'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(0, alt); c.lineTo(gen, alt); c.strokeStyle = '#241e1a'; c.lineWidth = 1; c.stroke();
    var s = (durum.derece - d0) / (d1 - d0) * N, si = Math.floor(sinir(s, 0, N - 0.001)), sf = s - si, sy = Y(v[si][0] + (v[si + 1][0] - v[si][0]) * sf);
    c.setLineDash([2, 3]); c.beginPath(); c.moveTo(X(s), 4); c.lineTo(X(s), alt); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(X(s), sy, 4.5, 0, Math.PI * 2); c.fillStyle = '#b03a28'; c.fill();
    c.fillStyle = '#6b6058'; c.font = '10.5px "IBM Plex Mono", ui-monospace, monospace'; c.textBaseline = 'top';
    ['06', '09', '12', '15', '18'].forEach(function (q, i) { c.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center'; c.fillText(q + ':00', i === 0 ? 0 : i === 4 ? gen : X(N * i / 4), alt + 5); });
    kutu.querySelector('[data-gun-ad]').innerHTML = '<span class="gun-a">' + t(e.gunAd[0][0], e.gunAd[0][1]) + '</span><span class="gun-b">' + t(e.gunAd[1][0], e.gunAd[1][1]) + '</span>';
  }
  function ciz() {
    if (!durum.model) return;
    var boyut = olcekle();
    ctx.clearRect(0, 0, boyut.gen, boyut.yuk);
    if (durum.mod === 'vr') vrCiz(boyut);
    else {
      aktif().ciz(durum.model, boyut);
      if (durum.mod !== 'ogrenme' && durum.buyume >= 1) aciklamaCiz(boyut);
      if (durum.mod === 'performans') gunesOku(boyut);
      if (durum.mod === 'ogrenme' && durum.buyume >= 1) etiketler();
    }
    if (gecis) gecisCiz(boyut);
  }

  // ---- Kamera geçişi: eski görüntü odağa doğru büyüyüp kaybolur, yenisi yaklaşarak yerine oturur ----
  var gecis = null, gecisTuval = document.createElement('canvas');
  function kopya() { var c = document.createElement('canvas'); c.width = tuval.width; c.height = tuval.height; if (c.width && c.height) c.getContext('2d').drawImage(tuval, 0, 0); return c; }
  function odakNokta(e, m, hedef) { var o = e.odak ? e.odak(m, hedef) : null; return o ? (e.proje || P)(o) : [gorunum.mx, gorunum.my]; }
  // yakin = true: yapıya yaklaş, false: uzaklaş. degistir(), yeni durumu kurar.
  function gecisYap(yakin, hedef, degistir) {
    if (azHareket || !durum.model) { gecis = null; degistir(); return; }
    var img = kopya(), eskiOdak = durum.mod === 'vr' ? [gorunum.mx, gorunum.my] : odakNokta(aktif(), durum.model, hedef), onceki = durum.eleman;
    gecis = null; degistir();
    olcekle();
    gecis = { img: img, yakin: yakin, t0: performance.now(), g: 0, a: eskiOdak, b: durum.mod === 'vr' ? [gorunum.mx, gorunum.my] : odakNokta(aktif(), durum.model, onceki) };
    var bu = gecis;
    (function adim(now) {
      if (gecis !== bu) return;
      bu.g = sinir((now - bu.t0) / 950, 0, 1);
      if (bu.g >= 1) gecis = null;
      ciz();
      if (gecis) requestAnimationFrame(adim);
    })(performance.now());
  }
  function gecisCiz(boyut) {
    var g = gecis.g, e = g < 0.5 ? 2 * g * g : 1 - Math.pow(-2 * g + 2, 2) / 2, k = 3.4;
    var olcEski = gecis.yakin ? Math.pow(k, e) : Math.pow(1 / k, e), olcYeni = gecis.yakin ? Math.pow(1 / k, 1 - e) : Math.pow(k, 1 - e);
    gecisTuval.width = tuval.width; gecisTuval.height = tuval.height;
    gecisTuval.getContext('2d').drawImage(tuval, 0, 0);
    // Küçük görüntünün kenarları yumuşatılır; yerine oturdukça yumuşatma sıfırlanır
    function yumusat(c, f) {
      if (f < 0.01) return;
      var k = c.getContext('2d'); k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'destination-in';
      [[c.width, 0], [0, c.height]].forEach(function (u) {
        var gr = k.createLinearGradient(0, 0, u[0], u[1]);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(f, '#000'); gr.addColorStop(1 - f, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        k.fillStyle = gr; k.fillRect(0, 0, c.width, c.height);
      });
      k.restore();
    }
    // Yaklaşırken yeni görüntü eski odağın olduğu yerden açılır, uzaklaşırken eskisi yeni odağa kapanır
    function koy(img, olc, od, hedef, alfa) {
      ctx.save(); ctx.globalAlpha = alfa; ctx.translate(hedef[0], hedef[1]); ctx.scale(olc, olc); ctx.translate(-od[0], -od[1]);
      ctx.drawImage(img, 0, 0, boyut.gen, boyut.yuk); ctx.restore();
    }
    function ara(p, q, f) { return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }
    var orta = [gorunum.mx, gorunum.my], yol = gecis.yakin ? ara(gecis.a, orta, e) : ara(orta, gecis.b, e);
    var eski = [gecis.img, olcEski, gecis.yakin ? gecis.a : orta, yol], yeni = [gecisTuval, olcYeni, gecis.yakin ? orta : gecis.b, yol];
    ctx.clearRect(0, 0, boyut.gen, boyut.yuk);
    ctx.fillStyle = R.zemin; ctx.fillRect(0, 0, boyut.gen, boyut.yuk);
    var ust = sinir((g - 0.3) / 0.4, 0, 1);
    if (gecis.yakin) yumusat(gecisTuval, 0.4 * (1 - e));
    else { var kc = document.createElement('canvas'); kc.width = gecis.img.width; kc.height = gecis.img.height; if (kc.width && kc.height) kc.getContext('2d').drawImage(gecis.img, 0, 0); yumusat(kc, 0.4 * e); eski[0] = kc; }
    if (gecis.yakin) { koy(eski[0], eski[1], eski[2], eski[3], 1); koy(yeni[0], yeni[1], yeni[2], yeni[3], ust); }
    else { koy(yeni[0], yeni[1], yeni[2], yeni[3], 1); koy(eski[0], eski[1], eski[2], eski[3], 1 - ust); }
  }
  var buyumeBasla = 0, buyumeNo = 0;
  function buyut() {
    buyumeBasla = performance.now(); var no = ++buyumeNo;
    function adim(now) {
      if (no !== buyumeNo) return;
      durum.buyume = Math.min(1, (now - buyumeBasla) / 1100);
      ciz();
      if (durum.buyume < 1) requestAnimationFrame(adim); else paneliGuncelle();
    }
    requestAnimationFrame(adim);
  }
  function kur(seed, animasyon, carpan) {
    var e = aktif();
    durum.seed = seed; durum.carpan = carpan;
    var m = e.uret(seed, carpan);
    e.hesapla(m, durum.derece);
    durum.model = m; durum.vurgulu = -1;
    if (durum.mod === 'ogrenme') durum.vurgulu = 0;
    if (animasyon && !azHareket && durum.mod !== 'vr') { durum.buyume = 0; buyut(); } else { buyumeNo++; durum.buyume = 1; ciz(); }
    paneliGuncelle();
  }
  function yenidenHesapla() { aktif().hesapla(durum.model, durum.derece); }

  // ---- Panel ------------------------------------------------------------
  function metinGuncelle() {
    var v = veri[durum.eleman], dil = en() ? 'en' : 'tr';
    kok.querySelectorAll('[data-mod-icerik]').forEach(function (b) {
      var p = b.querySelector('[data-mod-metin]'), id = b.getAttribute('data-mod-icerik');
      if (p && v && v.mod && v.mod[id]) p.textContent = v.mod[id][dil] || '';
    });
    var nt = el('[data-eleman-not]');
    if (nt && v) nt.textContent = v['ad_' + dil] || '';
  }
  function varsayilanOgrenme(m) {
    var g = aktif().ogeler(m)[durum.vurgulu];
    return dl([[t('Simülasyon', 'Simulation'), g ? fmt(g.sim) : '–'], [t('Ağın tahmini', 'Network'), g ? fmt(g.tah) : '–'], [t('Fark', 'Error'), g ? fmt(Math.abs(g.sim - g.tah)) : '–']], true);
  }
  function paneliGuncelle() {
    var m = durum.model; if (!m) return;
    var e = aktif(), o;
    ['bilisimsel', 'performans', 'ogrenme', 'optimizasyon', 'vr'].forEach(function (mod) {
      o = el('[data-okuma="' + mod + '"]'); if (!o) return;
      var h = mod === 'vr' ? (durum.mod === 'vr' ? vrOkuma() : '') : e.okuma(mod, m);
      if (mod === 'performans') h = '<div class="rampa" aria-hidden="true"></div><div class="rampa-uc"><span>' + t(e.rampa[0][0], e.rampa[0][1]) + '</span><span>' + t(e.rampa[1][0], e.rampa[1][1]) + '</span></div>' + h;
      if (mod === 'ogrenme' && h == null) h = varsayilanOgrenme(m);
      o.innerHTML = h || '';
    });
    metinGuncelle(); ayarGuncelle(); gunCiz();
    if (durum.mod === 'ogrenme') agCiz();
    if (durum.mod === 'optimizasyon') paretoCiz();
  }

  // ---- Cephe ve çatı tasarım seçenekleri ------------------------------------
  var AYAR = {
    wwr: { oku: function (m) { return m.wr * 100; }, yaz: function (m, v) { m.wr = v / 100; }, birim: '%' },
    tv: { oku: function (m) { return m.tv * 100; }, yaz: function (m, v) { m.tv = v / 100; }, birim: '%' },
    pv: { oku: function (m) { return m.s * 100; }, yaz: function (m, v) { m.s = v / 100; catiDagit(m); }, birim: '%' },
    yesil: { oku: function (m) { return m.ys * 100; }, yaz: function (m, v) { m.ys = v / 100; catiDagit(m); }, birim: '%' },
    egim: { oku: function (m) { return m.egim; }, yaz: function (m, v) { m.egim = v; }, birim: '°' }
  };
  function ayarGuncelle() {
    // Optimizasyonda seçenekleri varyant belirler, o yüzden kutu gizlenir
    kok.querySelectorAll('[data-ayar-grubu]').forEach(function (g) {
      g.hidden = g.getAttribute('data-ayar-grubu') !== durum.eleman || durum.mod === 'optimizasyon';
      if (g.hidden) return;
      g.querySelectorAll('[data-sistem]').forEach(function (d) { d.setAttribute('aria-pressed', d.getAttribute('data-sistem') === durum.model.sis ? 'true' : 'false'); });
      g.querySelectorAll('[data-ayar]').forEach(function (k) {
        var id = k.getAttribute('data-ayar'), v = Math.round(AYAR[id].oku(durum.model));
        if (+k.value !== v) k.value = v;
        g.querySelector('[data-ayar-deger="' + id + '"]').textContent = v + AYAR[id].birim;
      });
    });
  }
  function ayarDegisti() { buyumeNo++; durum.buyume = 1; yenidenHesapla(); ciz(); paneliGuncelle(); }
  kok.querySelectorAll('[data-sistem]').forEach(function (d) { d.addEventListener('click', function () { durum.model.sis = d.getAttribute('data-sistem'); ayarDegisti(); }); });
  kok.querySelectorAll('[data-ayar]').forEach(function (k) { k.addEventListener('input', function () { AYAR[k.getAttribute('data-ayar')].yaz(durum.model, +k.value); ayarDegisti(); }); });

  // ---- Öğrenme: LHS + sinir ağı (öğeye göre değişen çizimler) ----------------
  var agTuval = el('canvas.ag-tuval'), agAdim = 0;
  function agCiz() {
    if (!agTuval) return;
    var c = agTuval.getContext('2d'), oran = window.devicePixelRatio || 1;
    var gen = agTuval.clientWidth, yuk = agTuval.clientHeight;
    agTuval.width = gen * oran; agTuval.height = yuk * oran; c.setTransform(oran, 0, 0, oran, 0, 0);
    c.clearRect(0, 0, gen, yuk);
    var e = aktif();
    if (e.mlCiz) { c.save(); e.mlCiz(c, gen, yuk); c.restore(); return; }
    var n = 8, kare = Math.min(yuk - 24, gen * 0.38), x0 = 0, y0 = 4;
    c.strokeStyle = 'rgba(36,30,26,0.15)'; c.lineWidth = 1;
    for (var i = 0; i <= n; i++) {
      c.beginPath(); c.moveTo(x0 + i * kare / n, y0); c.lineTo(x0 + i * kare / n, y0 + kare); c.stroke();
      c.beginPath(); c.moveTo(x0, y0 + i * kare / n); c.lineTo(x0 + kare, y0 + i * kare / n); c.stroke();
    }
    var r = rng(durum.seed + 99), perm = [];
    for (var j = 0; j < n; j++) perm.push(j);
    for (var k = n - 1; k > 0; k--) { var s = Math.floor(r() * (k + 1)); var tmp = perm[k]; perm[k] = perm[s]; perm[s] = tmp; }
    c.fillStyle = '#b03a28';
    for (var a = 0; a < n; a++) { c.beginPath(); c.arc(x0 + (a + 0.2 + r() * 0.6) * kare / n, y0 + (perm[a] + 0.2 + r() * 0.6) * kare / n, 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#6b6058'; c.font = '11px "IBM Plex Mono", ui-monospace, monospace'; c.textBaseline = 'top';
    c.fillText('LHS n=' + n, x0, y0 + kare + 6);
    var ax = kare + 34, aw = gen - ax - 16, katmanlar = [4, 5, 1], dugum = [];
    katmanlar.forEach(function (sayi, li) {
      var x = ax + li * aw / (katmanlar.length - 1), d = [];
      for (var q = 0; q < sayi; q++) d.push([x, y0 + (q + 0.5) * kare / sayi]);
      dugum.push(d);
    });
    for (var L = 0; L < dugum.length - 1; L++) dugum[L].forEach(function (p) { dugum[L + 1].forEach(function (q2) {
      c.strokeStyle = 'rgba(36,30,26,0.18)'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q2[0], q2[1]); c.stroke();
    }); });
    var faz = (agAdim % 60) / 60;
    for (var L2 = 0; L2 < dugum.length - 1; L2++) dugum[L2].forEach(function (p, pi) {
      var q3 = dugum[L2 + 1][(pi + L2) % dugum[L2 + 1].length], f = (faz * 2 - L2);
      if (f < 0 || f > 1) return;
      c.fillStyle = '#b03a28'; c.beginPath(); c.arc(p[0] + (q3[0] - p[0]) * f, p[1] + (q3[1] - p[1]) * f, 2.4, 0, Math.PI * 2); c.fill();
    });
    dugum.forEach(function (d, li) { d.forEach(function (p) {
      c.beginPath(); c.arc(p[0], p[1], li === 2 ? 7 : 5, 0, Math.PI * 2);
      c.fillStyle = li === 2 ? '#b03a28' : '#ffffff'; c.fill(); c.strokeStyle = '#241e1a'; c.lineWidth = 1; c.stroke();
    }); });
    c.fillStyle = '#6b6058'; c.textAlign = 'right';
    c.fillText('ŷ', ax + aw - 12, y0 + kare / 2 + 12);
    c.textAlign = 'left';
    var lb = e.ag || ['4 girdi → ŷ', '4 inputs → ŷ'];
    c.fillText(t(lb[0], lb[1]), ax - 4, y0 + kare + 6);
  }

  // ---- Optimizasyon: Pareto ------------------------------------------------
  var paretoTuval = el('canvas.pareto-tuval'), paretoNoktalar = [];
  function varyantlar() { return durum.varyant[durum.eleman]; }
  function varyantlariHazirla() {
    if (durum.varyant[durum.eleman]) return;
    var e = aktif(), v = [], rv = rng(4242), ar = e.carpanAralik;
    for (var i = 0; i < 64; i++) {
      var s = 1000 + i * 37, carp = ar[0] + rv() * (ar[1] - ar[0]), m = e.uret(s, carp);
      e.hesapla(m, 25);
      var mt = e.metrik(m);
      v.push({ seed: s, carpan: carp, x: mt.x, y: mt.y });
    }
    v.forEach(function (a) { a.pareto = !v.some(function (b) { return b !== a && b.x >= a.x && b.y >= a.y && (b.x > a.x || b.y > a.y); }); });
    durum.varyant[durum.eleman] = v;
  }
  function paretoCiz() {
    var v = varyantlar();
    if (!paretoTuval || !v) return;
    var c = paretoTuval.getContext('2d'), oran = window.devicePixelRatio || 1;
    var gen = paretoTuval.clientWidth, yuk = paretoTuval.clientHeight;
    paretoTuval.width = gen * oran; paretoTuval.height = yuk * oran; c.setTransform(oran, 0, 0, oran, 0, 0);
    c.clearRect(0, 0, gen, yuk);
    var sol = 30, alt = yuk - 24, ust = 6, sag = gen - 6, am = aktif().amac;
    var xs = v.map(function (a) { return a.x; }), ys = v.map(function (a) { return a.y; });
    var kMin = Math.min.apply(null, xs), kMax = Math.max.apply(null, xs), gMin = Math.min.apply(null, ys), gMax = Math.max.apply(null, ys);
    var px = function (k) { return sol + (k - kMin) / (kMax - kMin || 1) * (sag - sol - 6) + 3; };
    var py = function (g) { return alt - (g - gMin) / (gMax - gMin || 1) * (alt - ust - 6) - 3; };
    c.strokeStyle = 'rgba(36,30,26,0.12)'; c.lineWidth = 1;
    for (var i = 0; i <= 4; i++) { var yy = ust + i * (alt - ust) / 4; c.beginPath(); c.moveTo(sol, yy); c.lineTo(sag, yy); c.stroke(); }
    c.strokeStyle = '#241e1a'; c.beginPath(); c.moveTo(sol, ust); c.lineTo(sol, alt); c.lineTo(sag, alt); c.stroke();
    var cephe = v.filter(function (a) { return a.pareto; }).sort(function (a, b) { return a.x - b.x; });
    c.strokeStyle = '#b03a28'; c.lineWidth = 1.5; c.beginPath();
    cephe.forEach(function (a, j) { if (j) c.lineTo(px(a.x), py(a.y)); else c.moveTo(px(a.x), py(a.y)); });
    c.stroke();
    paretoNoktalar = [];
    v.forEach(function (a, j) {
      var x = px(a.x), y = py(a.y);
      paretoNoktalar.push({ x: x, y: y, j: j });
      c.beginPath(); c.arc(x, y, a.pareto ? 4 : 3, 0, Math.PI * 2);
      c.fillStyle = a.pareto ? '#b03a28' : 'rgba(107,96,88,0.45)'; c.fill();
      if (j === durum.secili) { c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.strokeStyle = '#241e1a'; c.lineWidth = 1.5; c.stroke(); }
    });
    c.fillStyle = '#6b6058'; c.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText(t(am.x[0], am.x[1]), sag, alt + 6);
    c.save(); c.translate(12, alt); c.rotate(-Math.PI / 2); c.textAlign = 'left'; c.fillText(t(am.y[0], am.y[1]), 0, -6); c.restore();
  }
  if (paretoTuval) paretoTuval.addEventListener('click', function (ev) {
    var r = paretoTuval.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, enY = null, d = 1e9;
    paretoNoktalar.forEach(function (p) { var dd = Math.hypot(p.x - x, p.y - y); if (dd < d) { d = dd; enY = p; } });
    if (enY && d < 24) varyantSec(enY.j);
  });
  function varyantSec(j) {
    var v = varyantlar(); durum.secili = j;
    kur(v[j].seed, true, v[j].carpan);
  }
  var oncekiV = el('[data-varyant="onceki"]'), sonrakiV = el('[data-varyant="sonraki"]'), paretoV = el('[data-varyant="pareto"]');
  if (oncekiV) oncekiV.addEventListener('click', function () { varyantSec((durum.secili + 63) % 64); });
  if (sonrakiV) sonrakiV.addEventListener('click', function () { varyantSec((durum.secili + 1) % 64); });
  if (paretoV) paretoV.addEventListener('click', function () {
    var cephe = varyantlar().map(function (a, j) { return { a: a, j: j }; }).filter(function (o) { return o.a.pareto; });
    var simdiki = cephe.findIndex(function (o) { return o.j === durum.secili; });
    varyantSec(cephe[(simdiki + 1) % cephe.length].j);
  });

  // ---- Yöntem (mod) ve öğe seçimi -------------------------------------------
  var sekmeler = kok.querySelectorAll('[data-mod]');
  function modSec(mod, disaridan, ilk) {
    if (!kok.querySelector('[data-mod="' + mod + '"]')) mod = 'bilisimsel';
    var eski = durum.mod, is = function () { modKur(mod, disaridan); };
    if (!ilk && eski !== mod && (eski === 'vr' || mod === 'vr')) { buyumeNo++; durum.buyume = 1; gecisYap(mod === 'vr', null, is); } else is();
  }
  function bakisSifirla() { durum.bakis = 0; durum.egim = 0; durum.bakisElle = false; durum.vr = null; vrZaman = 0; if (bakisKaydir) bakisKaydir.value = 0; }
  function modKur(mod, disaridan) {
    if (mod === 'vr' && durum.mod !== 'vr') bakisSifirla();
    durum.mod = mod;
    sekmeler.forEach(function (s) {
      var secili = s.getAttribute('data-mod') === mod;
      s.setAttribute('aria-selected', secili ? 'true' : 'false'); s.tabIndex = secili ? 0 : -1;
    });
    kok.querySelectorAll('[data-mod-icerik]').forEach(function (b) { b.hidden = b.getAttribute('data-mod-icerik') !== mod; });
    kok.setAttribute('data-aktif-mod', mod);
    if (mod === 'optimizasyon') {
      varyantlariHazirla();
      var v = varyantlar(), j = v.findIndex(function (a) { return a.seed === durum.seed; });
      if (j < 0) { durum.secili = v.findIndex(function (a) { return a.pareto; }); kur(v[durum.secili].seed, false, v[durum.secili].carpan); }
      else durum.secili = j;
    } else yenidenHesapla();
    if (mod === 'ogrenme' && durum.vurgulu < 0) durum.vurgulu = enYuksek();
    ciz(); paneliGuncelle();
    if (!disaridan) window.dispatchEvent(new CustomEvent('archi-yontem', { detail: mod }));
  }
  function enYuksek() { return 0; }
  sekmeler.forEach(function (s, i) {
    s.addEventListener('click', function () { modSec(s.getAttribute('data-mod')); });
    s.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      var n = sekmeler[(i + (ev.key === 'ArrowRight' ? 1 : sekmeler.length - 1)) % sekmeler.length];
      n.focus(); modSec(n.getAttribute('data-mod'));
    });
  });
  var elemanDugmeleri = kok.querySelectorAll('[data-eleman]');
  var SIRA = ['mahalle', 'ada', 'cephe', 'cati', 'avlu', 'plan'];
  function elemanSec(id, ilk) {
    if (!EL[id]) id = 'mahalle';
    if (ilk || id === durum.eleman) { elemanKur(id, ilk); return; }
    buyumeNo++; durum.buyume = 1;
    gecisYap(SIRA.indexOf(id) > SIRA.indexOf(durum.eleman), id, function () { elemanKur(id, ilk); });
  }
  function elemanKur(id, ilk) {
    durum.eleman = id; bakisSifirla();
    elemanDugmeleri.forEach(function (d) { d.setAttribute('aria-pressed', d.getAttribute('data-eleman') === id ? 'true' : 'false'); });
    if (!ilk && window.history && history.replaceState) {
      var u = new URL(location.href); u.searchParams.set('eleman', id); history.replaceState(null, '', u);
    }
    var seed = Math.floor(Math.random() * 99999);
    if (durum.mod === 'optimizasyon') {
      varyantlariHazirla();
      var v = varyantlar(); durum.secili = v.findIndex(function (a) { return a.pareto; });
      kur(v[durum.secili].seed, false, v[durum.secili].carpan);
    } else kur(seed, false);
    if (durum.mod === 'ogrenme') { durum.vurgulu = 0; ciz(); paneliGuncelle(); }
  }
  elemanDugmeleri.forEach(function (d) { d.addEventListener('click', function () { elemanSec(d.getAttribute('data-eleman')); }); });
  window.addEventListener('archi-yontem-disaridan', function (ev) { if (ev.detail) modSec(ev.detail, true); });
  window.addEventListener('archi-dil', function () { ciz(); paneliGuncelle(); });

  var uretDugme = el('[data-yeniden-uret]');
  if (uretDugme) uretDugme.addEventListener('click', function () { kur(Math.floor(Math.random() * 99999), true); });
  var gunesKaydir = el('[data-gunes]');
  if (gunesKaydir) gunesKaydir.addEventListener('input', function () {
    durum.derece = +gunesKaydir.value;
    yenidenHesapla(); ciz(); paneliGuncelle();
  });

  var bakisKaydir = el('[data-bakis]'), vrZaman = 0;
  function bakisYaz() { ciz(); var o = el('[data-okuma="vr"]'); if (o) o.innerHTML = vrOkuma(); }
  if (bakisKaydir) bakisKaydir.addEventListener('input', function () { durum.bakis = +bakisKaydir.value; durum.bakisElle = true; bakisYaz(); });
  // VR'de görüntüyü sürükleyerek çevreye bakma
  var surukle = null;
  tuval.addEventListener('pointerdown', function (ev) {
    if (durum.mod !== 'vr') return;
    surukle = { x: ev.clientX, y: ev.clientY, b: durum.bakis, e: durum.egim }; durum.bakisElle = true;
    if (tuval.setPointerCapture) tuval.setPointerCapture(ev.pointerId);
  });
  tuval.addEventListener('pointermove', function (ev) {
    if (!surukle || durum.mod !== 'vr') return;
    durum.bakis = ((surukle.b - (ev.clientX - surukle.x) * 0.16 + 180) % 360 + 360) % 360 - 180;
    durum.egim = sinir(surukle.e + (ev.clientY - surukle.y) * 0.12, -35, 35);
    if (bakisKaydir) bakisKaydir.value = Math.round(durum.bakis);
    bakisYaz();
  });
  ['pointerup', 'pointercancel'].forEach(function (a) { tuval.addEventListener(a, function () { surukle = null; }); });

  // Sürekli hareket: VR'de baş yavaşça sağa sola döner, kinetik cephe gün boyunca açılıp kapanır.
  // Sahne ekranda değilken ve "hareketi azalt" seçiliyken durur.
  var gorunur = true, sonKare = 0;
  if (window.IntersectionObserver) new IntersectionObserver(function (g) { gorunur = g[0].isIntersecting; }).observe(tuval);
  function dongu(now) {
    requestAnimationFrame(dongu);
    if (!gorunur || !durum.model || gecis || durum.buyume < 1 || now - sonKare < 32) return;
    var dt = Math.min(0.1, (now - sonKare) / 1000); sonKare = now;
    if (durum.mod === 'vr' && !durum.bakisElle) {
      vrZaman += dt; durum.bakis = 32 * Math.sin(vrZaman * 0.42); durum.egim = 3 * Math.sin(vrZaman * 0.27);
      if (bakisKaydir) bakisKaydir.value = Math.round(durum.bakis);
      bakisYaz();
    } else if (durum.eleman === 'cephe' && durum.model.sis === 'kinetik' && (durum.mod === 'bilisimsel' || durum.mod === 'ogrenme')) {
      durum.kinetikZaman += dt;
      durum.kinetikG = gunesYonu(45 + 65 * Math.sin(durum.kinetikZaman * 0.5));
      ciz();
    }
  }
  if (!azHareket) requestAnimationFrame(dongu);

  // Öğrenme modunda vurgulanan öğeyi sırayla değiştir
  setInterval(function () {
    if (durum.mod !== 'ogrenme' || document.hidden || !durum.model) return;
    agAdim++;
    if (!azHareket) agCiz();
    if (agAdim % 90 === 0) {
      var say = aktif().ogeler(durum.model).length;
      if (durum.eleman === 'plan' && !azHareket) { kur(Math.floor(Math.random() * 99999), false); durum.vurgulu = 0; ciz(); paneliGuncelle(); return; }
      durum.vurgulu = (durum.vurgulu + 1) % say;
      ciz(); paneliGuncelle();
    }
  }, 33);

  if (window.ResizeObserver) new ResizeObserver(function () { ciz(); if (durum.mod === 'ogrenme') agCiz(); if (durum.mod === 'optimizasyon') paretoCiz(); }).observe(kok);
  else window.addEventListener('resize', ciz);

  // Başlangıç: ?yontem=… ve ?eleman=… varsa onlarla aç
  var qs = new URLSearchParams(location.search);
  durum.mod = qs.get('yontem') && kok.querySelector('[data-mod="' + qs.get('yontem') + '"]') ? qs.get('yontem') : 'bilisimsel';
  elemanSec(qs.get('eleman') || 'mahalle', true);
  modSec(durum.mod, true, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ciz(); });
})();
