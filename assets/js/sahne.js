/* ARCH~i Lab – ana sayfa sahnesi
   Tarayıcıda, kurallarla beş yapı öğesi çizer: ada, cephe, çatı, avlu ve plan.
   Beş yöntem sekmesi her öğenin davranışını değiştirir.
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

  var durum = { eleman: 'ada', mod: 'bilisimsel', model: null, derece: 25, bakis: 35, bakisElle: false, buyume: 1, vurgulu: -1, seed: 0, carpan: null, secili: 0, varyant: {} };
  var EL = {};
  var ease = function (g) { return 1 - Math.pow(1 - g, 3); };

  /* ===================================================================
     ÖĞE 1: ADA VE MAHALLE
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
    m.kaks = taban / (W * D);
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
    uret: function (seed, carpan) { return adaUret(seed, carpan); },
    hesapla: adaHesapla, ciz: adaCiz, ogeler: adaOgeler,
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
     ÖĞE 2: CEPHE (malzeme, pencere, gölgeleme elemanı)
     =================================================================== */
  var CW = 30, CD = 12, CELL = 3;
  var MAT = [
    { tr: 'Tuğla', en: 'Brick', renk: '#c58a68', em: 0.78 },
    { tr: 'Ahşap', en: 'Timber', renk: '#c9a574', em: 0.62 },
    { tr: 'Beyaz sıva', en: 'White render', renk: '#ece7df', em: 0.30 },
    { tr: 'Metal panel', en: 'Metal panel', renk: '#98a3aa', em: 0.55 }
  ];
  function cepheUret(seed, s) {
    var r = rng(seed * 7 + 3);
    if (s == null) s = r();
    var m = { seed: seed, s: s, kat: 8, wr: 0.42 + 0.34 * r(), d: s * (0.5 + 1.1 * r()), f: s * (0.2 + 0.9 * r()), fs: 1 + Math.floor(r() * 2.99), mat: Math.floor(r() * 4), hucre: [] };
    var rt = rng(seed * 13 + 1);
    [['y', 10], ['x', 4]].forEach(function (F) {
      for (var k = 0; k < m.kat; k++) for (var i = 0; i < F[1]; i++) m.hucre.push({ yuz: F[0], i: i, k: k, gur: (rt() - 0.5) * 0.08 });
    });
    var rs = rng(seed * 5 + 2), secim = [];
    while (secim.length < 7) { var ix = Math.floor(rs() * m.hucre.length); if (secim.indexOf(ix) < 0) secim.push(ix); }
    m.secim = secim;
    return m;
  }
  function cepheHesapla(m, derece) {
    var g = gunesYonu(derece), em = MAT[m.mat].em, top = 0, yuzler = { y: [0, 1], x: [1, 0] };
    m.hucre.forEach(function (c) {
      var n = yuzler[c.yuz], dot = g[0] * n[0] + g[1] * n[1], cos = Math.max(0, dot);
      var lat = c.yuz === 'y' ? g[0] : g[1];
      var phi = Math.atan2(Math.abs(lat), Math.max(dot, 0.001));
      var drop = cos > 0.02 ? m.d * TAN_A / cos : 0;
      var sv = sinir((drop - 0.65) / 1.76, 0, 1);
      var sh = sinir(m.f * Math.tan(Math.min(phi, 1.45)) / (m.fs * CELL), 0, 0.9);
      c.e = 0.12 + 0.88 * cos * COS_A * (1 - sv) * (1 - sh);
      c.p = c.e * (0.55 + 0.45 * em);
      c.tah = sinir(c.e + c.gur, 0, 1);
      top += c.e;
    });
    m.perf = top / m.hucre.length;
    m.gunisigi = m.wr * (1 - 0.3 * (m.d / 1.7) - 0.25 * (m.f / 1.1));
  }
  function cepheOgeler(m) {
    return m.secim.map(function (ix) {
      var c = m.hucre[ix], z = KAT * c.k + KAT * 0.5;
      var w = c.yuz === 'y' ? [CELL * c.i + CELL / 2, CD, z] : [CW, CELL * c.i + CELL / 2, z];
      return { ref: c, w: w, sim: c.e, tah: c.tah, yazi: 'ŷ ' + fmt(c.tah) };
    });
  }
  function cepheCiz(m) {
    var o = ease(durum.buyume), H = m.kat * KAT;
    cokgen([P(-18, -18, 0), P(CW + 26, -18, 0), P(CW + 26, CD + 26, 0), P(-18, CD + 26, 0)], '#ece7e0', R.komsuKenar, 0.6);
    var perf = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    prizma(0, 0, CW, CD, 0, H * o, perf ? renkSeti('#e3ddd3') : renkSeti(MAT[m.mat].renk), R.kenar, 0.9);
    if (o < 1) return;
    var vur = durum.mod === 'ogrenme' ? (cepheOgeler(m)[durum.vurgulu] || {}).ref : null;
    var ww = CELL * (0.35 + 0.6 * m.wr), wh = 0.55 * KAT, wz = 0.25 * KAT;
    m.hucre.forEach(function (c) {
      var z = KAT * c.k, a = CELL * c.i, w0 = a + (CELL - ww) / 2, panel, win;
      if (c.yuz === 'y') {
        panel = [P(a, CD, z), P(a + CELL, CD, z), P(a + CELL, CD, z + KAT), P(a, CD, z + KAT)];
        win = [P(w0, CD, z + wz), P(w0 + ww, CD, z + wz), P(w0 + ww, CD, z + wz + wh), P(w0, CD, z + wz + wh)];
      } else {
        panel = [P(CW, a, z), P(CW, a + CELL, z), P(CW, a + CELL, z + KAT), P(CW, a, z + KAT)];
        win = [P(CW, w0, z + wz), P(CW, w0 + ww, z + wz), P(CW, w0 + ww, z + wz + wh), P(CW, w0, z + wz + wh)];
      }
      if (perf) cokgen(panel, rampa(c.p), 'rgba(30,25,21,0.22)', 0.4); else cokgen(panel, null, 'rgba(43,35,30,0.16)', 0.4);
      cokgen(win, perf ? rampa(c.e) : (c === vur ? '#f3c9bf' : '#c9d7db'), c === vur ? R.vurgu : 'rgba(43,35,30,0.6)', c === vur ? 2 : 0.6);
    });
    var fin = renkSeti('#5b524a'), kn = 'rgba(30,25,21,0.7)', b, k;
    if (m.f > 0.05) for (b = 0; b <= 10; b += m.fs) prizma(CELL * b - 0.08, CD, CELL * b + 0.08, CD + m.f, 0, H, fin, kn, 0.5);
    if (m.d > 0.05) for (k = 1; k <= m.kat; k++) prizma(0, CD, CW, CD + m.d, KAT * k - 0.22, KAT * k, fin, kn, 0.5);
    if (m.f > 0.05) for (b = 0; b <= 4; b += m.fs) prizma(CW, CELL * b - 0.08, CW + m.f, CELL * b + 0.08, 0, H, fin, kn, 0.5);
    if (m.d > 0.05) for (k = 1; k <= m.kat; k++) prizma(CW, 0, CW + m.d, CD, KAT * k - 0.22, KAT * k, fin, kn, 0.5);
  }
  EL.cephe = {
    id: 'cephe', carpanAralik: [0, 1],
    kadraj: function () { return { w: (CW + CD) * C30 * 1.5, h: 62, c: [15, 6, 12] }; },
    gunesMerkez: [CW / 2, CD / 2],
    uret: cepheUret, hesapla: cepheHesapla, ciz: cepheCiz, ogeler: cepheOgeler,
    metrik: function (m) { return { x: m.gunisigi, y: 1 - m.perf }; },
    amac: { x: ['gün ışığı →', 'daylight →'], y: ['güneş yükü azalması →', 'less solar load →'] },
    rampa: [['az güneş', 'less sun'], ['çok güneş', 'more sun']],
    ag: ['4 girdi → ŷ', '4 inputs → ŷ'],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') {
        return dl([[t('Pencere oranı', 'Window ratio'), yuzde(m.wr)], [t('Malzeme', 'Material'), t(MAT[m.mat].tr, MAT[m.mat].en)],
          [t('Çıkıntı / kanat', 'Overhang / fin'), fmt(m.d, 1) + ' / ' + fmt(m.f, 1) + ' m'], [t('Tohum', 'Seed'), m.seed]]);
      }
      if (mod === 'performans') return dl([[t('Güneş yükü (ort.)', 'Solar load (mean)'), fmt(m.perf)], [t('Güneş yönü', 'Sun azimuth'), durum.derece + '°']]);
      if (mod === 'optimizasyon') return dl([[t('Varyant', 'Variant'), (durum.secili + 1) + ' / 64'], [t('Gün ışığı', 'Daylight'), fmt(m.gunisigi)], [t('Güneş yükü', 'Solar load'), fmt(m.perf)]], true);
      return null;
    }
  };

  /* ===================================================================
     ÖĞE 3: ÇATI (yeşil çatı, PV)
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
    var engIdx = [idx[0], idx[1]];
    for (i = 0; i < RNX * RNY; i++) {
      var cx = i % RNX, cy = Math.floor(i / RNX);
      var h = { i: i, cx: cx, cy: cy, x0: cx * RCW, x1: (cx + 1) * RCW, y0: cy * RCH, y1: (cy + 1) * RCH, tip: 'cip', tohum: r() * 100 };
      var e = engIdx.indexOf(i);
      if (e >= 0) { h.tip = 'engel'; m.eng.push({ x0: h.x0 + 0.8, x1: h.x1 - 0.8, y0: h.y0 + 0.8, y1: h.y1 - 0.8, z1: e === 0 ? 3.2 : 1.6, top: RH + (e === 0 ? 3.2 : 1.6), merdiven: e === 0 }); }
      else if (r() < s) h.tip = 'pv';
      else h.tip = r() < 0.72 ? 'yesil' : 'cip';
      h.tahTip = h.tip; h.guven = 0.84 + 0.15 * r();
      if (h.tip !== 'engel' && r() < 0.1) { h.tahTip = h.tip === 'cip' ? 'yesil' : 'cip'; h.guven = 0.55 + 0.15 * r(); }
      m.hucre.push(h);
    }
    return m;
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
      if (h.tip === 'pv') pv += h.v; else if (h.tip === 'yesil') yes += 0.7 + 0.3 * h.v;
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
  function catiCiz(m) {
    var o = ease(durum.buyume), perf = durum.mod === 'performans' || durum.mod === 'optimizasyon';
    cokgen([P(-20, -20, 0), P(78, -20, 0), P(78, 60, 0), P(-20, 60, 0)], '#ece7e0', R.komsuKenar, 0.6);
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
      } else if (h.tip === 'pv') {
        [[0.7, 2.9], [3.2, 5.4]].forEach(function (s) {
          var xa = h.x0 + 0.5, xb = h.x1 - 0.5, ya = h.y0 + s[0], yb = h.y0 + s[1];
          var kose = [P(xa, ya, RH + 1.3), P(xb, ya, RH + 1.3), P(xb, yb, RH + 0.35), P(xa, yb, RH + 0.35)];
          cokgen(kose, perf ? rampa(h.v) : '#2d4f7c', 'rgba(20,25,35,0.85)', 0.7);
          if (!perf) {
            ctx.strokeStyle = 'rgba(160,190,225,0.55)'; ctx.lineWidth = 0.6;
            for (var u = 1; u < 4; u++) {
              var fx = xa + (xb - xa) * u / 4, p1 = P(fx, ya, RH + 1.3), p2 = P(fx, yb, RH + 0.35);
              ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
            }
          }
        });
      }
    }
    prizma(0, RD - 0.4, RW, RD, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    prizma(RW - 0.4, 0, RW, RD, RH, RH + 0.6, pc, 'rgba(43,35,30,0.5)', 0.5);
    if (vur) {
      var zz = RH + 1.5;
      cokgen([P(vur.x0, vur.y0, zz), P(vur.x1, vur.y0, zz), P(vur.x1, vur.y1, zz), P(vur.x0, vur.y1, zz)], 'rgba(176,58,40,0.12)', R.vurgu, 2.4);
    }
    komsular();
  }
  EL.cati = {
    id: 'cati', carpanAralik: [0.1, 0.9],
    kadraj: function () { return { w: 78, h: 62, c: [24, 16, 8] }; },
    gunesMerkez: [RW / 2, RD / 2],
    uret: catiUret, hesapla: catiHesapla, ciz: catiCiz, ogeler: catiOgeler,
    metrik: function (m) { return { x: m.pvT, y: m.yesT }; },
    amac: { x: ['elektrik üretimi →', 'electricity yield →'], y: ['yeşil çatı faydası →', 'green roof benefit →'] },
    rampa: [['gölgeli', 'shaded'], ['güneşli', 'sunlit']],
    okuma: function (mod, m) {
      if (mod === 'bilisimsel') return dl([['PV', m.say.pv * 30 + ' m²'], [t('Yeşil çatı', 'Green roof'), m.say.yesil * 30 + ' m²'], [t('Çıplak', 'Bare'), m.say.cip * 30 + ' m²'], [t('Tohum', 'Seed'), m.seed]]);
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
     ÖĞE 4: AVLU (bitki örtüsü, mikroiklim)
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
    uret: avluUret, hesapla: avluHesapla, ciz: avluCiz, ogeler: avluOgeler,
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
     ÖĞE 5: PLAN (kat planı üretimi)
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
    var alanGen = gen - panelGen, k = aktif().kadraj();
    gorunum.s = Math.max(1, Math.min(alanGen / k.w, yuk / k.h));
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

  // ---- VR: göz hizasında bakış (görüş alanı konisi) -----------------------------
  var VR_YARICAP = { ada: 17, cephe: 9, cati: 11, avlu: 13, plan: 3.4 }, VR_GORUS = 110, VR_GOZ = 1.6;
  // Gözlemcinin durduğu nokta [x, y, zemin yüksekliği]: cephede cephenin önü, çatıda çatı terasının üstü
  function vrNokta() {
    return { ada: [W / 2, D / 2, 0], cephe: [CW / 2, CD + 8, 0], cati: [RW / 2, RD / 2, RH], avlu: [AW / 2, AD / 2, 0], plan: [PW / 2, PD / 2, 0] }[durum.eleman];
  }
  function vrKoni(a) {
    var d = ((a - durum.bakis) % 360 + 540) % 360 - 180;
    return Math.abs(d) <= VR_GORUS / 2;
  }
  function vrGorunen(m) {
    var e = aktif(), mc = vrNokta(), r = VR_YARICAP[durum.eleman] || 10, liste = e.ogeler ? e.ogeler(m) : [], n = 0;
    liste.forEach(function (o) {
      var dx = o.w[0] - mc[0], dy = o.w[1] - mc[1];
      if (Math.hypot(dx, dy) <= r * 2.4 && vrKoni(Math.atan2(dy, dx) * 180 / Math.PI)) n++;
    });
    return [n, liste.length];
  }
  function vrCiz() {
    var e = aktif(), pj = e.proje || P, mc = vrNokta(), r = VR_YARICAP[durum.eleman] || 10, z = mc[2];
    var a0 = durum.bakis * Math.PI / 180, yari = VR_GORUS / 2 * Math.PI / 180, adim = 28, i, q;
    ctx.save();
    ctx.beginPath(); q = pj([mc[0], mc[1], z]); ctx.moveTo(q[0], q[1]);
    for (i = 0; i <= adim; i++) {
      var a = a0 - yari + i * 2 * yari / adim;
      q = pj([mc[0] + Math.cos(a) * r, mc[1] + Math.sin(a) * r, z]); ctx.lineTo(q[0], q[1]);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(91,74,138,0.20)'; ctx.fill();
    ctx.strokeStyle = 'rgba(91,74,138,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
    var ok = pj([mc[0] + Math.cos(a0) * r * 1.15, mc[1] + Math.sin(a0) * r * 1.15, z]), z0 = pj([mc[0], mc[1], z]), z1 = pj([mc[0], mc[1], z + VR_GOZ * 1.6]);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#5b4a8a'; ctx.beginPath(); ctx.moveTo(z1[0], z1[1]); ctx.lineTo(ok[0], ok[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#241e1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(z0[0], z0[1]); ctx.lineTo(z1[0], z1[1]); ctx.stroke();
    var vx = ok[0] - z1[0], vy = ok[1] - z1[1], vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    ctx.save(); ctx.translate(z1[0], z1[1]); ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = '#5b4a8a'; ctx.strokeStyle = '#241e1a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(-5, -7, 12, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(4, -5, 2.5, 10);
    ctx.restore();
    ctx.beginPath(); ctx.arc(z0[0], z0[1], 3, 0, Math.PI * 2); ctx.fillStyle = '#241e1a'; ctx.fill();
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5b4a8a'; ctx.fillText('VR · ' + VR_GORUS + '° · ' + fmt(VR_GOZ, 1) + ' m', z1[0] + 12, z1[1] - 8);
    ctx.restore();
  }
  function vrOkuma(m) {
    var g = vrGorunen(m), d = Math.round(durum.bakis);
    return dl([[t('Bakış yönü', 'Gaze'), d + '°'], [t('Görüş alanı', 'Field of view'), VR_GORUS + '°'], [t('Göz yüksekliği', 'Eye height'), fmt(VR_GOZ, 1) + ' m'], [t('Görüşteki öğe', 'Elements in view'), g[0] + ' / ' + g[1]]]);
  }
  function ciz() {
    if (!durum.model) return;
    var boyut = olcekle();
    ctx.clearRect(0, 0, boyut.gen, boyut.yuk);
    aktif().ciz(durum.model, boyut);
    if (durum.mod === 'performans') gunesOku(boyut);
    if (durum.mod === 'vr') vrCiz();
    if (durum.mod === 'ogrenme' && durum.buyume >= 1) etiketler();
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
    if (animasyon && !azHareket) { durum.buyume = 0; buyut(); } else { buyumeNo++; durum.buyume = 1; ciz(); }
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
      var h = mod === 'vr' ? vrOkuma(m) : e.okuma(mod, m);
      if (mod === 'performans') h = '<div class="rampa" aria-hidden="true"></div><div class="rampa-uc"><span>' + t(e.rampa[0][0], e.rampa[0][1]) + '</span><span>' + t(e.rampa[1][0], e.rampa[1][1]) + '</span></div>' + h;
      if (mod === 'ogrenme' && h == null) h = varsayilanOgrenme(m);
      o.innerHTML = h || '';
    });
    metinGuncelle();
    if (durum.mod === 'ogrenme') agCiz();
    if (durum.mod === 'optimizasyon') paretoCiz();
  }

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
  function modSec(mod, disaridan) {
    if (!kok.querySelector('[data-mod="' + mod + '"]')) mod = 'bilisimsel';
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
  function elemanSec(id, ilk) {
    if (!EL[id]) id = 'ada';
    durum.eleman = id;
    elemanDugmeleri.forEach(function (d) { d.setAttribute('aria-pressed', d.getAttribute('data-eleman') === id ? 'true' : 'false'); });
    if (!ilk && window.history && history.replaceState) {
      var u = new URL(location.href); u.searchParams.set('eleman', id); history.replaceState(null, '', u);
    }
    var seed = Math.floor(Math.random() * 99999);
    if (durum.mod === 'optimizasyon') {
      varyantlariHazirla();
      var v = varyantlar(); durum.secili = v.findIndex(function (a) { return a.pareto; });
      kur(v[durum.secili].seed, !ilk, v[durum.secili].carpan);
    } else kur(seed, !ilk);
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

  var bakisKaydir = el('[data-bakis]');
  if (bakisKaydir) bakisKaydir.addEventListener('input', function () {
    durum.bakis = +bakisKaydir.value; durum.bakisElle = true;
    ciz(); var o = el('[data-okuma="vr"]'); if (o && durum.model) o.innerHTML = vrOkuma(durum.model);
  });
  // VR modunda, kullanıcı kaydırıcıya dokunana kadar bakış yavaşça döner
  setInterval(function () {
    if (durum.mod !== 'vr' || durum.bakisElle || azHareket || document.hidden || !durum.model || durum.buyume < 1) return;
    durum.bakis = ((durum.bakis + 1.5 + 180) % 360) - 180;
    if (bakisKaydir) bakisKaydir.value = Math.round(durum.bakis);
    ciz(); var o = el('[data-okuma="vr"]'); if (o) o.innerHTML = vrOkuma(durum.model);
  }, 90);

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
  elemanSec(qs.get('eleman') || 'ada', true);
  modSec(durum.mod, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ciz(); });
})();
