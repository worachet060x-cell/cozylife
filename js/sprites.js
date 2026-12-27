/* Little Bloom Valley — Pixel art สร้างด้วยโค้ดทั้งหมด (ไม่ใช้รูป/Emoji/Asset ลิขสิทธิ์) */
(function (L) {
  'use strict';
  var P = L.PAL, T = L.C.TILE;

  /* ---------- helpers ---------- */
  function mk(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return [c, g];
  }
  function rect(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function px(g, col, x, y) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  function disc(g, col, cx, cy, r) {
    g.fillStyle = col;
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.7) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function ell(g, col, cx, cy, rx, ry) {
    g.fillStyle = col;
    for (var y = -ry; y <= ry; y++) for (var x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx + 0.5) + (y * y) / (ry * ry + 0.5) <= 1) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function line(g, col, x0, y0, x1, y1) {
    g.fillStyle = col;
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    for (;;) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  L.rng = rng;

  var S = L.Sprites = {};

  /* ---------- พื้นหญ้า ---------- */
  S.grass = [];
  for (var gv = 0; gv < 8; gv++) {
    (function (v) {
      var a = mk(T, T), c = a[0], g = a[1], r = rng(1000 + v * 77);
      rect(g, P.grass1, 0, 0, T, T);
      for (var i = 0; i < 7; i++) rect(g, P.grass2, (r() * 14) | 0, (r() * 15) | 0, 2, 1);
      for (i = 0; i < 4; i++) rect(g, P.grass3, (r() * 14) | 0, (r() * 15) | 0, 2, 1);
      if (v % 2 === 0) {
        var x = 2 + ((r() * 11) | 0), y = 3 + ((r() * 9) | 0);
        px(g, P.grassD, x, y); px(g, P.grassD, x - 1, y - 1); px(g, P.grassD, x + 1, y - 1);
      }
      S.grass.push(c);
    })(gv);
  }

  /* ---------- ทางเดิน ---------- */
  S.path = function (mask) { // mask: n1 e2 s4 w8 = เพื่อนบ้านที่เป็นทางเดิน
    var key = 'p' + mask;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1], r = rng(50 + mask);
    rect(g, P.dirt, 0, 0, T, T);
    for (var i = 0; i < 5; i++) rect(g, P.dirtL, (r() * 13) | 0, (r() * 14) | 0, 2, 1);
    for (i = 0; i < 4; i++) rect(g, P.dirtD, (r() * 13) | 0, (r() * 14) | 0, 2, 1);
    for (i = 0; i < 2; i++) { var sx = (r() * 12) | 0, sy = (r() * 12) | 0; rect(g, P.stoneL, sx, sy, 2, 2); rect(g, P.stoneD, sx, sy + 2, 2, 1); }
    if (!(mask & 1)) { rect(g, P.dirtD, 0, 0, T, 1); }
    if (!(mask & 4)) { rect(g, P.dirtD, 0, T - 1, T, 1); }
    if (!(mask & 8)) { rect(g, P.dirtD, 0, 0, 1, T); }
    if (!(mask & 2)) { rect(g, P.dirtD, T - 1, 0, 1, T); }
    S._c[key] = c; return c;
  };
  S._c = {};

  /* ---------- ดินพรวน ---------- */
  S.soil = function (wet, mask) {
    var key = 's' + (wet ? 1 : 0) + '_' + mask;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1], r = rng(7 + mask);
    var base = wet ? P.soilWet : P.soilDry, D = wet ? P.soilWetD : P.soilDryD, Lt = wet ? P.soilWetL : P.soilDryL;
    rect(g, base, 0, 0, T, T);
    [3, 7, 11].forEach(function (y) { rect(g, D, 1, y, 14, 1); rect(g, Lt, 1, y + 1, 14, 1); });
    for (var i = 0; i < 6; i++) px(g, Lt, (r() * 14 + 1) | 0, (r() * 14 + 1) | 0);
    if (!(mask & 1)) rect(g, D, 0, 0, T, 1);
    if (!(mask & 4)) { rect(g, D, 0, T - 2, T, 2); }
    if (!(mask & 8)) rect(g, D, 0, 0, 1, T);
    if (!(mask & 2)) rect(g, D, T - 1, 0, 1, T);
    if (!(mask & 1) && !(mask & 8)) g.clearRect(0, 0, 1, 1);
    if (!(mask & 1) && !(mask & 2)) g.clearRect(T - 1, 0, 1, 1);
    if (!(mask & 4) && !(mask & 8)) g.clearRect(0, T - 1, 1, 1);
    if (!(mask & 4) && !(mask & 2)) g.clearRect(T - 1, T - 1, 1, 1);
    S._c[key] = c; return c;
  };

  /* ---------- น้ำ / ริมน้ำ ---------- */
  S.waterTile = function (mask) { // mask = เพื่อนบ้านที่เป็นน้ำ
    var key = 'w' + mask;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1], r = rng(300 + mask);
    rect(g, P.water, 0, 0, T, T);
    for (var i = 0; i < 4; i++) rect(g, P.waterD, (r() * 12) | 0, (r() * 15) | 0, 3, 1);
    if (!(mask & 1)) { rect(g, P.sand, 0, 0, T, 3); rect(g, P.sandD, 0, 3, T, 1); rect(g, P.waterL, 0, 4, T, 1); }
    if (!(mask & 4)) { rect(g, P.sand, 0, T - 2, T, 2); rect(g, P.sandD, 0, T - 3, T, 1); }
    if (!(mask & 8)) { rect(g, P.sand, 0, 0, 3, T); rect(g, P.sandD, 3, 0, 1, T); }
    if (!(mask & 2)) { rect(g, P.sand, T - 3, 0, 3, T); rect(g, P.sandD, T - 4, 0, 1, T); }
    S._c[key] = c; return c;
  };

  /* ---------- ต้นไม้ 32x32 ---------- */
  S.tree = function (v) {
    var key = 't' + v;
    if (S._c[key]) return S._c[key];
    var a = mk(32, 32), c = a[0], g = a[1], r = rng(900 + v);
    var cols = [['#4f9a58', '#6fbf6a', '#9be08e'], ['#e07f9a', '#f4a6b7', '#ffd0da'], ['#6fa84f', '#8fcf62', '#bdee8c']][v % 3];
    ell(g, 'rgba(60,90,50,0.28)', 16, 29, 11, 2);
    rect(g, '#8a5a3c', 13, 19, 6, 11); rect(g, '#a97a4b', 13, 19, 2, 11); rect(g, '#6f4630', 18, 19, 1, 11);
    rect(g, '#8a5a3c', 11, 29, 3, 2); rect(g, '#8a5a3c', 18, 29, 3, 2);
    disc(g, cols[0], 16, 11, 11);
    disc(g, cols[1], 15, 10, 9);
    disc(g, cols[2], 11, 6, 4);
    for (var i = 0; i < 8; i++) px(g, cols[0], 6 + ((r() * 20) | 0), 6 + ((r() * 14) | 0));
    for (i = 0; i < 6; i++) px(g, cols[2], 8 + ((r() * 14) | 0), 3 + ((r() * 12) | 0));
    if (v % 3 === 1) for (i = 0; i < 9; i++) px(g, '#ffffff', 7 + ((r() * 18) | 0), 4 + ((r() * 14) | 0));
    S._c[key] = c; return c;
  };
  S.bush = function (v) {
    var key = 'b' + v;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1];
    ell(g, 'rgba(60,90,50,0.25)', 8, 14, 7, 1);
    disc(g, P.leafD, 8, 9, 6); disc(g, P.leaf, 6, 8, 4); disc(g, P.leaf, 10, 8, 4); disc(g, P.leafL, 5, 6, 2);
    if (v === 1) { [[4, 9], [9, 6], [11, 10], [7, 11]].forEach(function (p) { px(g, P.pink, p[0], p[1]); px(g, '#ffffff', p[0], p[1] - 1); }); }
    if (v === 2) { [[4, 9], [9, 6], [11, 10]].forEach(function (p) { px(g, '#ef6a6a', p[0], p[1]); px(g, '#ef6a6a', p[0] + 1, p[1]); }); }
    S._c[key] = c; return c;
  };
  S.rock = function (v) {
    var key = 'r' + v;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1];
    ell(g, 'rgba(60,70,50,0.25)', 8, 14, 7, 1);
    ell(g, P.stoneD, 8, 10, 6, 4); ell(g, P.stone, 7, 9, 5, 3); ell(g, P.stoneL, 5, 7, 2, 1);
    if (v) { ell(g, P.stoneD, 12, 12, 3, 2); ell(g, P.stone, 12, 11, 2, 1); }
    S._c[key] = c; return c;
  };
  S.weed = function (v) {
    var key = 'wd' + v;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1];
    [[4, 14, 2, 5], [7, 14, 7, 3], [9, 14, 11, 6], [11, 14, 13, 8], [8, 14, 5, 7]].forEach(function (b) { line(g, P.leafD, b[0], b[1], b[2], b[3]); });
    [[6, 14, 4, 8], [10, 14, 9, 7], [8, 14, 8, 6]].forEach(function (b) { line(g, P.leaf, b[0], b[1], b[2], b[3]); });
    if (v === 1) { px(g, P.pink, 5, 6); px(g, '#fff', 5, 5); }
    if (v === 2) { px(g, P.yellow, 10, 5); px(g, '#fff', 10, 4); }
    S._c[key] = c; return c;
  };

  /* ---------- รั้วไม้ ---------- */
  S.fence = function (mask) {
    var key = 'f' + mask;
    if (S._c[key]) return S._c[key];
    var a = mk(T, T), c = a[0], g = a[1];
    function rail(x, w) {
      rect(g, P.woodL, x, 6, w, 1); rect(g, P.wood, x, 7, w, 2); rect(g, P.woodD, x, 9, w, 1);
      rect(g, P.woodL, x, 10, w, 1); rect(g, P.wood, x, 11, w, 2); rect(g, P.woodD, x, 13, w, 1);
    }
    if (mask & 2) rail(8, 8);
    if (mask & 8) rail(0, 8);
    if (mask & 1) { rect(g, P.wood, 6, 0, 4, 7); rect(g, P.woodD, 9, 0, 1, 7); }
    if (mask & 4) { rect(g, P.wood, 6, 12, 4, 4); rect(g, P.woodD, 9, 12, 1, 4); }
    rect(g, 'rgba(60,90,50,0.22)', 5, 15, 7, 1);
    rect(g, P.wood, 6, 3, 4, 12); rect(g, P.woodL, 6, 3, 4, 2); rect(g, P.woodL, 6, 3, 1, 12); rect(g, P.woodD, 9, 5, 1, 10);
    px(g, P.woodL, 7, 2); px(g, P.woodL, 8, 2);
    S._c[key] = c; return c;
  };

  /* ---------- อาคาร ---------- */
  function building(o) {
    var W = o.w * T, FH = o.h * T, H = FH + o.extra;
    var a = mk(W, H), c = a[0], g = a[1];
    var rt = o.roofTop || 2, rb = o.roofBottom; // แถวบนสุด/ล่างสุดของหลังคา
    // ผนัง
    var wallY = rb - 2;
    rect(g, o.wall, 3, wallY, W - 6, H - wallY - 3);
    for (var y = wallY + 4; y < H - 6; y += 6) rect(g, o.wallD, 3, y, W - 6, 1);
    rect(g, o.wallD, 3, wallY, 1, H - wallY - 3); rect(g, o.wallD, W - 4, wallY, 1, H - wallY - 3);
    // ฐานหิน
    rect(g, P.stoneD, 2, H - 6, W - 4, 6); rect(g, P.stone, 2, H - 6, W - 4, 3);
    for (var x = 4; x < W - 6; x += 8) rect(g, P.stoneD, x, H - 6, 1, 3);
    // หน้าต่าง
    (o.windows || []).forEach(function (w) {
      rect(g, P.cream, w.x - 1, w.y - 1, w.w + 2, w.h + 2);
      rect(g, '#bfe6f5', w.x, w.y, w.w, w.h);
      rect(g, '#e4f6fc', w.x, w.y, w.w, 2);
      rect(g, P.cream, w.x + ((w.w / 2) | 0), w.y, 1, w.h); rect(g, P.cream, w.x, w.y + ((w.h / 2) | 0), w.w, 1);
      rect(g, P.woodD, w.x - 2, w.y + w.h + 1, w.w + 4, 3);
      rect(g, P.leaf, w.x - 1, w.y + w.h, w.w + 2, 1);
      for (var i = 0; i < w.w; i += 3) { px(g, i % 6 === 0 ? P.pink : P.yellow, w.x + i, w.y + w.h - 1); }
    });
    // ประตู
    var d = o.door;
    rect(g, o.doorC || P.woodD, d.x, d.y, d.w, d.h);
    rect(g, P.wood, d.x + 2, d.y + 2, d.w - 4, d.h - 3);
    rect(g, P.woodL, d.x + 2, d.y + 2, d.w - 4, 1);
    if (d.w >= 20) { rect(g, P.woodD, d.x + ((d.w / 2) | 0), d.y + 2, 1, d.h - 3); rect(g, P.woodD, d.x + 2, d.y + ((d.h / 2) | 0), d.w - 4, 1); }
    if (o.barnX) { line(g, P.cream, d.x + 2, d.y + 2, d.x + d.w - 3, d.y + d.h - 2); line(g, P.cream, d.x + d.w - 3, d.y + 2, d.x + 2, d.y + d.h - 2); rect(g, P.cream, d.x + 2, d.y + 2, d.w - 4, 1); }
    else { px(g, P.yellow, d.x + d.w - 5, d.y + ((d.h / 2) | 0)); px(g, P.yellowD, d.x + d.w - 5, d.y + ((d.h / 2) | 0) + 1); }
    if (o.mat) { rect(g, P.pink, d.x + 2, H - 3, d.w - 4, 3); rect(g, P.pinkD, d.x + 2, H - 1, d.w - 4, 1); }
    // หลังคา
    for (y = rt; y < rb; y++) {
      var ins = Math.round(((rb - y) / (rb - rt)) * o.roofInset);
      var row = Math.floor((y - rt) / 5) % 2;
      rect(g, o.roof, ins, y, W - ins * 2, 1);
      if ((y - rt) % 5 === 4) rect(g, o.roofD, ins, y, W - ins * 2, 1);
      else if ((y - rt) % 5 === 0) rect(g, o.roofL, ins + 1, y, W - ins * 2 - 2, 1);
      for (x = ins + (row ? 4 : 0); x < W - ins; x += 8) if ((y - rt) % 5 < 4) px(g, o.roofD, x, y);
      px(g, o.roofL, ins, y); px(g, o.roofD, W - ins - 1, y);
    }
    rect(g, o.roofD, 0, rb - 3, W, 4); rect(g, o.roofL, 0, rb - 3, W, 1);
    rect(g, 'rgba(70,50,40,0.18)', 3, rb + 1, W - 6, 3);
    if (o.chimney) { var ch = o.chimney; rect(g, P.stoneD, ch.x, ch.y, 10, 14); rect(g, P.stone, ch.x, ch.y, 8, 14); rect(g, P.stoneL, ch.x - 1, ch.y - 2, 12, 3); for (var yy = ch.y + 3; yy < ch.y + 13; yy += 4) rect(g, P.stoneD, ch.x, yy, 8, 1); }
    if (o.deco) o.deco(g, W, H);
    return c;
  }

  S.house = function () {
    return S._c.house || (S._c.house = building({
      w: 6, h: 4, extra: 16, roofTop: 3, roofBottom: 38, roofInset: 20,
      wall: P.cream, wallD: P.creamD, roof: P.roof, roofD: P.roofD, roofL: P.roofL,
      door: { x: 34, y: 46, w: 28, h: H_(80) - 46 }, mat: true,
      windows: [{ x: 10, y: 46, w: 16, h: 12 }, { x: 70, y: 46, w: 16, h: 12 }],
      chimney: { x: 66, y: 0 }
    }));
  };
  function H_(n) { return n; }
  S.shed = function () {
    return S._c.shed || (S._c.shed = building({
      w: 3, h: 3, extra: 16, roofTop: 3, roofBottom: 26, roofInset: 10,
      wall: '#d9b98a', wallD: '#c19e6c', roof: '#9fb7c9', roofD: '#82a0b6', roofL: '#bdd1df',
      door: { x: 17, y: 34, w: 14, h: 30 }, windows: [{ x: 5, y: 34, w: 8, h: 8 }]
    }));
  };
  S.barn = function () {
    return S._c.barn || (S._c.barn = building({
      w: 6, h: 4, extra: 16, roofTop: 3, roofBottom: 36, roofInset: 24, barnX: true,
      wall: '#eaa3a3', wallD: '#d98c8c', roof: '#a9bccf', roofD: '#8aa2b9', roofL: '#c6d5e3',
      door: { x: 30, y: 44, w: 36, h: 36 }, doorC: '#c97b7b',
      windows: [{ x: 10, y: 48, w: 12, h: 10 }, { x: 74, y: 48, w: 12, h: 10 }],
      deco: function (g) { rect(g, P.cream, 40, 38, 16, 4); rect(g, P.creamD, 40, 41, 16, 1); }
    }));
  };
  S.shop = function () {
    return S._c.shop || (S._c.shop = building({
      w: 4, h: 3, extra: 16, roofTop: 3, roofBottom: 24, roofInset: 12,
      wall: '#fff0e0', wallD: '#f0d9bd', roof: '#9fd6b0', roofD: '#7fbf94', roofL: '#bfe9cb',
      door: { x: 20, y: 34, w: 24, h: 30 }, windows: [{ x: 5, y: 36, w: 10, h: 12 }, { x: 49, y: 36, w: 10, h: 12 }],
      deco: function (g, W) {
        for (var x = 2; x < W - 2; x += 6) { rect(g, ((x / 6) | 0) % 2 ? P.cream : P.pink, x, 26, 6, 6); rect(g, ((x / 6) | 0) % 2 ? P.creamD : P.pinkD, x, 31, 6, 1); px(g, 'rgba(0,0,0,0)', x, 32); }
        rect(g, P.woodD, 22, 12, 20, 9); rect(g, P.woodL, 23, 13, 18, 7);
        disc(g, P.yellow, 32, 16, 3); px(g, P.yellowD, 32, 17); px(g, P.yellowD, 31, 16);
      }
    }));
  };

  /* ---------- พืช 16x24 (ฐานอยู่ที่ y=21) ---------- */
  S.crop = function (id, stage) {
    var key = 'c' + id + stage;
    if (S._c[key]) return S._c[key];
    var def = L.CROP[id], k = def.c, a = mk(16, 24), c = a[0], g = a[1], by = 21;
    function stem(x1, y1, x2, y2, col) { line(g, col || k.leafD, x1, y1, x2, y2); }
    function lf(x, y, col) { rect(g, col || k.leaf, x - 1, y - 1, 3, 2); px(g, k.leafD, x + 1, y); }
    if (stage === 0) {
      rect(g, P.soilDryD, 6, by - 1, 4, 2); rect(g, k.leaf, 7, by - 3, 2, 3); px(g, k.leafD, 6, by - 4); px(g, k.leaf, 9, by - 4);
      S._c[key] = c; return c;
    }
    switch (def.shape) {
      case 'root':
        var hs = stage === 1 ? 5 : 8, ns = stage === 1 ? 3 : 5;
        var xs = [8, 5, 11, 3, 13].slice(0, ns);
        xs.forEach(function (x, i) { var tx = x, ty = by - hs + (i > 2 ? 2 : 0); stem(8, by - 1, tx, ty); lf(tx, ty, i % 2 ? k.leaf : k.leafD); });
        if (stage === 3) { ell(g, k.fruitD, 8, by, 4, 2); ell(g, k.fruit, 8, by - 1, 3, 2); px(g, '#fff', 7, by - 2); }
        break;
      case 'bush':
        var r = stage === 1 ? 3 : stage === 2 ? 5 : 6;
        if (id === 'tomato') rect(g, P.woodD, 12, by - 13, 1, 13);
        disc(g, k.leafD, 8, by - r, r); disc(g, k.leaf, 7, by - r - 1, Math.max(1, r - 2));
        if (stage === 2) { px(g, '#fff', 5, by - 6); px(g, '#fff', 10, by - 8); px(g, P.yellow, 8, by - 4); }
        if (stage === 3) {
          [[5, by - 5], [10, by - 6], [7, by - 9], [11, by - 3], [4, by - 9]].forEach(function (p) {
            if (id === 'blueberry') { disc(g, k.fruitD, p[0], p[1], 1); px(g, k.fruit, p[0], p[1] - 1); }
            else { rect(g, k.fruitD, p[0] - 1, p[1] - 1, 3, 3); rect(g, k.fruit, p[0] - 1, p[1] - 1, 2, 2); px(g, '#9be08e', p[0], p[1] - 2); if (id === 'strawberry') px(g, '#ffe08a', p[0], p[1]); }
          });
        }
        break;
      case 'ground':
        if (stage === 1) { ell(g, k.leafD, 5, by - 2, 4, 2); ell(g, k.leaf, 11, by - 3, 4, 2); }
        else if (stage === 2) { ell(g, k.leafD, 4, by - 3, 4, 3); ell(g, k.leaf, 12, by - 3, 4, 3); ell(g, k.leaf, 8, by - 5, 4, 3); ell(g, k.fruitD, 8, by - 1, 2, 1); }
        else {
          ell(g, k.leafD, 3, by - 2, 3, 2); ell(g, k.leafD, 13, by - 2, 3, 2);
          if (id === 'cabbage') {
            ell(g, k.leafD, 8, by - 4, 6, 5); ell(g, k.leaf, 8, by - 5, 5, 4); ell(g, k.fruit, 8, by - 6, 4, 3);
            line(g, k.leafD, 6, by - 8, 8, by - 4); line(g, k.leafD, 10, by - 8, 8, by - 4);
          } else if (id === 'pumpkin') {
            ell(g, k.fruitD, 8, by - 4, 7, 5); ell(g, k.fruit, 8, by - 5, 6, 4);
            rect(g, k.fruitD, 5, by - 8, 1, 7); rect(g, k.fruitD, 8, by - 9, 1, 8); rect(g, k.fruitD, 11, by - 8, 1, 7);
            rect(g, P.leafD, 7, by - 11, 2, 3); px(g, '#ffd9a0', 4, by - 7);
          } else {
            ell(g, k.fruitD, 8, by - 4, 7, 5); ell(g, k.fruit, 8, by - 5, 6, 4);
            [5, 8, 11].forEach(function (x) { rect(g, k.fruitD, x, by - 8, 1, 7); });
            px(g, '#b9f0c3', 5, by - 7); px(g, '#b9f0c3', 6, by - 7); rect(g, P.leafD, 8, by - 10, 1, 2);
          }
        }
        break;
      case 'tall':
        var h = stage === 1 ? 6 : stage === 2 ? 12 : 17;
        stem(8, by, 8, by - h, k.leafD); stem(9, by, 9, by - h, k.leaf);
        for (var y = by - 3; y > by - h + 2; y -= 4) { lf(5, y, k.leaf); px(g, k.leaf, 4, y); lf(12, y - 2, k.leaf); px(g, k.leaf, 13, y - 2); }
        if (stage === 3) {
          if (id === 'corn') {
            rect(g, k.leafD, 4, by - 10, 3, 6); rect(g, k.fruit, 5, by - 10, 2, 5); rect(g, k.fruitD, 5, by - 10, 1, 5);
            rect(g, k.leafD, 11, by - 12, 3, 6); rect(g, k.fruit, 11, by - 12, 2, 5); rect(g, k.fruitD, 12, by - 12, 1, 5);
            line(g, k.fruitD, 8, by - 17, 6, by - 15); line(g, k.fruitD, 9, by - 17, 11, by - 15);
          } else {
            var hy = by - 15;
            for (var an = 0; an < 12; an++) { var ax = Math.round(8.5 + Math.cos(an / 12 * 6.283) * 5), ay = Math.round(hy + Math.sin(an / 12 * 6.283) * 5); rect(g, k.fruit, ax - 1, ay - 1, 3, 3); }
            disc(g, k.fruit, 8, hy, 4); disc(g, k.fruitD, 8, hy, 3); px(g, '#b88a5c', 7, hy - 1); px(g, '#b88a5c', 9, hy + 1);
          }
        }
        break;
      case 'flower':
        var fh = stage === 1 ? 5 : stage === 2 ? 9 : 10;
        stem(8, by, 8, by - fh, k.leafD); stem(9, by, 9, by - fh, k.leaf);
        lf(5, by - 3, k.leaf); lf(12, by - 4, k.leaf);
        if (stage === 2) { disc(g, k.leaf, 8, by - 10, 2); px(g, k.fruit, 8, by - 11); }
        if (stage === 3) {
          var fy = by - 13;
          for (an = 0; an < 8; an++) { ax = Math.round(8 + Math.cos(an / 8 * 6.283) * 4); ay = Math.round(fy + Math.sin(an / 8 * 6.283) * 4); disc(g, k.fruit, ax, ay, 1); }
          disc(g, k.fruitD, 8, fy, 2); px(g, '#fff', 7, fy - 1);
          px(g, '#fff', 2, by - 15); px(g, '#fff', 13, by - 17); px(g, '#fff', 14, by - 11);
        }
        break;
    }
    S._c[key] = c; return c;
  };

  /* ---------- ตัวละคร 16x24 : dir 0=ลง 1=ขึ้น 2=ซ้าย 3=ขวา ---------- */
  var SK = '#ffd9b8', SKD = '#f0b996', HAIR = '#7a4a2b', HAIRL = '#935d38', HAT = P.yellow, HATD = P.yellowD,
      SHIRT = P.cream, SHIRTD = P.creamD, OV = '#7fc8a9', OVD = '#5fa98b', BOOT = '#8a5a3c', EYE = '#4a3326', SH = 'rgba(60,80,50,0.28)';
  function playerFrame(dir, f) {
    var a = mk(16, 24), c = a[0], g = a[1];
    var step = [0, 1, 0, -1][f], bob = (f === 1 || f === 3) ? -1 : 0;
    var side = dir >= 2;
    ell(g, SH, 8, 21, 5, 1);
    function hat(bx) {
      rect(g, HATD, 2 + bx, 6, 12, 1);
      rect(g, HAT, 2 + bx, 4, 12, 2); rect(g, HAT, 4, 1, 8, 3);
      rect(g, P.pink, 4, 3, 8, 1); rect(g, '#fff6c9', 5, 1, 3, 1);
    }
    if (!side) {
      // ขา
      var lEnd = 20 + (step === 1 ? 1 : step === -1 ? -1 : 0), rEnd = 20 + (step === -1 ? 1 : step === 1 ? -1 : 0);
      rect(g, OV, 5, 17, 3, 2); rect(g, OV, 9, 17, 3, 2);
      rect(g, BOOT, 5, 19, 3, lEnd - 19 + 1); rect(g, BOOT, 9, 19, 3, rEnd - 19 + 1);
      // ตัว
      rect(g, SHIRT, 4, 11 + bob, 9, 6); rect(g, SHIRTD, 4, 16 + bob, 9, 1);
      rect(g, OV, 5, 13 + bob, 7, 5); rect(g, OVD, 5, 17 + bob, 7, 1);
      rect(g, OV, 5, 11 + bob, 2, 3); rect(g, OV, 10, 11 + bob, 2, 3);
      if (dir === 0) { px(g, P.yellow, 6, 13 + bob); px(g, P.yellow, 11, 13 + bob); rect(g, OVD, 7, 14 + bob, 3, 1); px(g, P.pink, 8, 15 + bob); }
      // แขน
      var aL = step, aR = -step;
      rect(g, SHIRT, 2, 12 + bob + aL, 2, 3); rect(g, SK, 2, 15 + bob + aL, 2, 2);
      rect(g, SHIRT, 13, 12 + bob + aR, 2, 3); rect(g, SK, 13, 15 + bob + aR, 2, 2);
      // หัว
      rect(g, SK, 4, 6 + bob, 9, 6);
      g.clearRect(4, 11 + bob, 1, 1); g.clearRect(12, 11 + bob, 1, 1);
      if (dir === 0) {
        rect(g, HAIR, 3, 7 + bob, 2, 4); rect(g, HAIR, 12, 7 + bob, 2, 4); rect(g, HAIR, 4, 6 + bob, 9, 1);
        rect(g, EYE, 6, 8 + bob, 1, 2); rect(g, EYE, 10, 8 + bob, 1, 2);
        px(g, '#fff', 6, 8 + bob); px(g, '#fff', 10, 8 + bob);
        px(g, P.pinkL, 5, 10 + bob); px(g, P.pinkL, 11, 10 + bob); px(g, SKD, 8, 10 + bob);
      } else {
        rect(g, HAIR, 3, 6 + bob, 11, 6); rect(g, HAIRL, 5, 8 + bob, 2, 2); g.clearRect(3, 11 + bob, 1, 1); g.clearRect(13, 11 + bob, 1, 1);
      }
      hat(0);
      if (bob) { /* หมวกกระเด้งตามตัว */ }
    } else {
      var rEndB = 20 + (step === 1 ? 1 : 0), rEndA = 20 + (step === -1 ? 1 : 0);
      rect(g, OVD, 6 - step, 17, 3, 2); rect(g, BOOT, 6 - step, 19, 3, 2 + (step === -1 ? 0 : 0) + (rEndA - 20));
      rect(g, OV, 8 + step, 17, 3, 2); rect(g, BOOT, 8 + step, 19, 3, 2 + (rEndB - 20));
      rect(g, SHIRT, 5, 11 + bob, 7, 6); rect(g, SHIRTD, 5, 16 + bob, 7, 1);
      rect(g, OV, 5, 13 + bob, 7, 5); rect(g, OVD, 5, 17 + bob, 7, 1); rect(g, OV, 7, 11 + bob, 2, 3);
      px(g, P.yellow, 8, 13 + bob);
      rect(g, SHIRT, 6 + step, 12 + bob, 3, 3); rect(g, SK, 6 + step, 15 + bob, 3, 2);
      rect(g, SK, 5, 6 + bob, 8, 6); g.clearRect(12, 11 + bob, 1, 1);
      rect(g, HAIR, 4, 6 + bob, 5, 6); rect(g, HAIRL, 5, 8 + bob, 2, 2);
      rect(g, EYE, 11, 8 + bob, 1, 2); px(g, '#fff', 11, 8 + bob); px(g, P.pinkL, 10, 10 + bob); px(g, SKD, 13, 9 + bob);
      hat(1);
      if (dir === 2) { var a2 = mk(16, 24); a2[1].translate(16, 0); a2[1].scale(-1, 1); a2[1].drawImage(c, 0, 0); return a2[0]; }
    }
    return c;
  }
  S.player = [];
  for (var d = 0; d < 4; d++) { S.player[d] = []; for (var f = 0; f < 4; f++) S.player[d][f] = playerFrame(d, f); }

  /* ---------- ไอคอนเครื่องมือ 16x16 ---------- */
  S.toolIcon = function (id) {
    var key = 'ti' + id;
    if (S._c[key]) return S._c[key];
    var a = mk(16, 16), c = a[0], g = a[1];
    var M = '#c3cfdb', MD = '#8fa0b3';
    switch (id) {
      case 'hoe':
        line(g, P.woodD, 2, 14, 10, 6); line(g, P.wood, 3, 14, 11, 6); line(g, P.woodL, 3, 13, 10, 6);
        rect(g, MD, 9, 2, 6, 2); rect(g, M, 9, 2, 6, 1); rect(g, MD, 13, 4, 2, 4); rect(g, M, 13, 4, 1, 4); rect(g, MD, 10, 4, 2, 2);
        break;
      case 'can':
        rect(g, '#5aa6c8', 3, 6, 8, 8); rect(g, '#7ec8e3', 3, 6, 8, 6); rect(g, '#b9ebf7', 4, 7, 2, 4);
        rect(g, '#5aa6c8', 3, 5, 8, 1); rect(g, '#7ec8e3', 4, 4, 6, 1);
        line(g, '#5aa6c8', 3, 9, 1, 6); line(g, '#7ec8e3', 3, 8, 1, 5); rect(g, '#5aa6c8', 0, 3, 3, 2); px(g, '#b9ebf7', 0, 2); px(g, '#b9ebf7', 2, 1);
        rect(g, '#5aa6c8', 11, 6, 2, 1); rect(g, '#5aa6c8', 13, 7, 1, 4); rect(g, '#5aa6c8', 11, 11, 2, 1);
        break;
      case 'shovel':
        line(g, P.woodD, 4, 3, 10, 9); line(g, P.wood, 5, 3, 11, 9);
        rect(g, P.woodD, 2, 1, 4, 2); rect(g, P.woodL, 2, 1, 4, 1);
        rect(g, MD, 9, 8, 5, 6); rect(g, M, 9, 8, 4, 5); rect(g, MD, 10, 14, 3, 1); px(g, '#fff', 10, 9);
        break;
      case 'scythe':
        line(g, P.woodD, 3, 14, 10, 3); line(g, P.wood, 4, 14, 11, 3);
        rect(g, MD, 8, 1, 6, 2); rect(g, M, 8, 1, 6, 1); rect(g, MD, 13, 2, 2, 4); rect(g, M, 13, 3, 1, 3);
        px(g, MD, 14, 6); px(g, MD, 12, 6);
        rect(g, P.woodL, 5, 11, 2, 1);
        break;
      case 'basket':
        rect(g, '#b9893f', 2, 7, 12, 7); rect(g, '#e8c978', 2, 7, 12, 2);
        for (var x = 2; x < 14; x += 3) { rect(g, '#b9893f', x, 9, 1, 5); }
        for (var y = 9; y < 14; y += 2) rect(g, '#d6a95a', 2, y, 12, 1);
        rect(g, '#8a6a2a', 2, 13, 12, 1);
        rect(g, '#b9893f', 4, 3, 1, 5); rect(g, '#b9893f', 11, 3, 1, 5); rect(g, '#b9893f', 4, 2, 8, 1); rect(g, '#e8c978', 5, 3, 6, 1);
        px(g, P.leaf, 5, 6); px(g, P.leafL, 6, 5); px(g, '#f4a259', 9, 6); px(g, '#ef6a6a', 11, 6);
        break;
    }
    S._c[key] = c; return c;
  };

  /* ---------- ไอคอนผลผลิต 16x16 ---------- */
  S.produceIcon = function (id) {
    var key = 'pi' + id;
    if (S._c[key]) return S._c[key];
    var def = L.CROP[id], k = def.c, a = mk(16, 16), c = a[0], g = a[1];
    switch (id) {
      case 'carrot':
        line(g, k.fruitD, 4, 3, 11, 13); line(g, k.fruit, 5, 3, 12, 13); line(g, k.fruit, 5, 4, 11, 12); line(g, k.fruit, 6, 3, 11, 11);
        rect(g, k.fruit, 3, 3, 4, 3); rect(g, k.fruitD, 3, 5, 4, 1); line(g, k.leaf, 3, 3, 1, 0); line(g, k.leafD, 4, 3, 4, 0); line(g, k.leaf, 5, 3, 7, 0);
        break;
      case 'radish':
        disc(g, k.fruitD, 8, 9, 5); disc(g, k.fruit, 7, 8, 4); rect(g, '#fff6f0', 7, 12, 3, 3); line(g, k.leaf, 8, 4, 5, 0); line(g, k.leafD, 8, 4, 8, 0); line(g, k.leaf, 8, 4, 11, 0);
        break;
      case 'potato':
        ell(g, k.fruitD, 8, 9, 6, 4); ell(g, k.fruit, 7, 8, 5, 3); px(g, k.fruitD, 5, 8); px(g, k.fruitD, 9, 10); px(g, k.fruitD, 11, 8);
        break;
      case 'cabbage':
        disc(g, k.leafD, 8, 9, 6); disc(g, k.leaf, 8, 8, 5); disc(g, k.fruit, 8, 8, 3); line(g, k.leafD, 6, 5, 8, 9); line(g, k.leafD, 10, 5, 8, 9);
        break;
      case 'tomato':
        disc(g, k.fruitD, 8, 9, 5); disc(g, k.fruit, 7, 8, 4); px(g, '#fff', 5, 6); rect(g, P.leafD, 6, 4, 5, 1); rect(g, P.leaf, 7, 3, 3, 1); px(g, P.leafD, 8, 2);
        break;
      case 'strawberry':
        for (var y = 0; y < 9; y++) { var w = Math.max(2, 10 - y); rect(g, k.fruitD, 8 - ((w / 2) | 0), 5 + y, w, 1); rect(g, k.fruit, 8 - ((w / 2) | 0), 5 + y, Math.max(1, w - 2), 1); }
        rect(g, P.leaf, 5, 3, 7, 2); rect(g, P.leafD, 7, 2, 2, 1); [[6, 8], [9, 8], [7, 10], [10, 10], [8, 12]].forEach(function (p) { px(g, P.yellow, p[0], p[1]); });
        break;
      case 'pumpkin':
        ell(g, k.fruitD, 8, 9, 7, 5); ell(g, k.fruit, 8, 8, 6, 4); rect(g, k.fruitD, 5, 5, 1, 8); rect(g, k.fruitD, 8, 4, 1, 9); rect(g, k.fruitD, 11, 5, 1, 8); rect(g, P.leafD, 7, 1, 3, 3);
        break;
      case 'corn':
        ell(g, k.leafD, 8, 9, 4, 6); ell(g, k.fruit, 8, 7, 3, 5); for (var yy = 3; yy < 11; yy += 2) { px(g, k.fruitD, 7, yy); px(g, k.fruitD, 9, yy + 1); }
        line(g, k.leaf, 8, 15, 3, 9); line(g, k.leaf, 8, 15, 13, 9);
        break;
      case 'watermelon':
        ell(g, k.fruitD, 8, 9, 7, 5); ell(g, k.fruit, 8, 8, 6, 4); [4, 7, 10, 13].forEach(function (x) { rect(g, k.fruitD, x, 5, 1, 8); }); px(g, '#c8f5cf', 5, 6);
        break;
      case 'sunflower':
        for (var an = 0; an < 12; an++) { var ax = Math.round(8 + Math.cos(an / 12 * 6.283) * 5.5), ay = Math.round(8 + Math.sin(an / 12 * 6.283) * 5.5); rect(g, k.fruit, ax - 1, ay - 1, 3, 3); }
        disc(g, '#8a5a3c', 8, 8, 3); px(g, '#b88a5c', 7, 7); px(g, '#b88a5c', 9, 9);
        break;
      case 'blueberry':
        [[5, 9], [10, 9], [7, 5], [8, 11]].forEach(function (p) { disc(g, k.fruitD, p[0], p[1], 3); disc(g, k.fruit, p[0] - 1, p[1] - 1, 2); px(g, '#fff', p[0] - 2, p[1] - 2); });
        break;
      case 'goldenflower':
        for (an = 0; an < 8; an++) { ax = Math.round(8 + Math.cos(an / 8 * 6.283) * 4.5); ay = Math.round(8 + Math.sin(an / 8 * 6.283) * 4.5); disc(g, k.fruit, ax, ay, 2); }
        disc(g, k.fruitD, 8, 8, 3); px(g, '#fff', 7, 7); px(g, '#fff', 14, 2); px(g, '#fff', 1, 13);
        break;
    }
    S._c[key] = c; return c;
  };
  S.seedIcon = function (id) {
    var key = 'si' + id;
    if (S._c[key]) return S._c[key];
    var def = L.CROP[id], k = def.c, a = mk(16, 16), c = a[0], g = a[1];
    rect(g, P.outline, 3, 1, 10, 14); rect(g, P.cream, 4, 3, 8, 11); rect(g, k.leaf, 4, 1, 8, 3); rect(g, k.leafD, 4, 3, 8, 1);
    disc(g, k.fruitD, 8, 9, 3); disc(g, k.fruit, 7, 8, 2); px(g, '#fff', 6, 7);
    rect(g, P.creamD, 5, 12, 6, 1);
    S._c[key] = c; return c;
  };
  S.miscIcon = function (id) {
    var key = 'mi' + id;
    if (S._c[key]) return S._c[key];
    var a = mk(16, 16), c = a[0], g = a[1];
    if (id === 'feed') {
      [[3, 14, 2, 3], [5, 14, 5, 2], [7, 14, 8, 1], [9, 14, 11, 2], [11, 14, 14, 4], [4, 14, 3, 5], [10, 14, 9, 4]].forEach(function (b) { line(g, '#c9a24f', b[0], b[1], b[2], b[3]); line(g, '#e8c978', b[0] + 1, b[1], b[2] + 1, b[3]); });
      rect(g, '#e8c978', 3, 8, 10, 6); rect(g, '#c9a24f', 3, 13, 10, 1);
      for (var hx = 4; hx < 13; hx += 3) rect(g, '#c9a24f', hx, 8, 1, 5);
      rect(g, P.pinkD, 3, 10, 10, 2); rect(g, P.pink, 3, 10, 10, 1);
    } else if (id === 'bag') {
      rect(g, P.brown, 3, 2, 10, 13); rect(g, '#d9a37c', 4, 3, 8, 11); rect(g, P.pink, 4, 3, 8, 5); rect(g, P.pinkD, 4, 7, 8, 1);
      rect(g, P.woodD, 5, 9, 6, 4); rect(g, P.woodL, 5, 9, 6, 1); px(g, P.yellow, 8, 8);
      rect(g, P.woodD, 6, 0, 4, 2); rect(g, P.cream, 7, 1, 2, 1);
    } else {
      [[3, 14, 2, 4], [5, 14, 5, 2], [8, 14, 8, 3], [10, 14, 12, 4], [12, 14, 14, 7]].forEach(function (b) { line(g, P.leafD, b[0], b[1], b[2], b[3]); line(g, P.leaf, b[0] + 1, b[1], b[2] + 1, b[3]); });
      rect(g, P.woodL, 3, 11, 10, 2); rect(g, P.woodD, 3, 13, 10, 1);
    }
    S._c[key] = c; return c;
  };
  S.decoIcon = function (id) {
    var key = 'di' + id;
    if (S._c[key]) return S._c[key];
    var a = mk(16, 16), c = a[0], g = a[1];
    switch (id) {
      case 'tree':
        ell(g, 'rgba(60,90,50,0.3)', 8, 14, 5, 1); rect(g, '#8a5a3c', 7, 9, 2, 6);
        disc(g, '#4f9a58', 8, 6, 5); disc(g, '#6fbf6a', 7, 5, 4); disc(g, '#9be08e', 5, 3, 1); break;
      case 'flower':
        rect(g, P.woodD, 4, 10, 8, 5); rect(g, P.woodL, 4, 10, 8, 1); rect(g, P.wood, 5, 14, 6, 1);
        line(g, P.leafD, 8, 10, 8, 6); line(g, P.leafD, 6, 10, 5, 7); line(g, P.leafD, 10, 10, 11, 7);
        disc(g, P.pink, 8, 5, 2); px(g, P.yellow, 8, 5); disc(g, P.yellow, 5, 6, 1); disc(g, '#c9a6f4', 11, 6, 1); break;
      case 'fence': g.drawImage(S.fence(10), 0, 0); break;
      case 'lamp':
        rect(g, P.woodD, 7, 6, 2, 9); rect(g, P.woodD, 5, 14, 6, 1);
        rect(g, P.woodD, 4, 2, 8, 1); rect(g, P.woodD, 4, 8, 8, 1); rect(g, '#fff0a8', 5, 3, 6, 5); rect(g, P.yellow, 6, 4, 4, 3); px(g, '#ffffff', 7, 4);
        rect(g, P.woodD, 5, 1, 6, 1); px(g, P.woodD, 7, 0); px(g, P.woodD, 8, 0); break;
      case 'path': g.drawImage(S.path(15), 0, 0); break;
      case 'chair':
        rect(g, P.woodD, 4, 2, 2, 12); rect(g, P.woodD, 10, 8, 2, 6); rect(g, P.wood, 4, 2, 8, 2); rect(g, P.wood, 4, 5, 8, 1);
        rect(g, P.woodL, 3, 8, 10, 2); rect(g, P.woodD, 3, 10, 10, 1); rect(g, P.pink, 5, 7, 6, 1); break;
    }
    S._c[key] = c; return c;
  };
  /* ---------- ครัวกลางแจ้ง 32x32 ---------- */
  S.kitchen = function () {
    if (S._c.kitchen) return S._c.kitchen;
    var a = mk(32, 32), c = a[0], g = a[1];
    rect(g, P.stoneD, 3, 14, 26, 18); rect(g, P.stone, 3, 14, 26, 14); rect(g, P.stoneL, 3, 14, 26, 2);
    for (var y = 18; y < 30; y += 4) rect(g, P.stoneD, 3, y, 26, 1);
    for (var x = 8; x < 28; x += 8) rect(g, P.stoneD, x, 14, 1, 14);
    rect(g, '#4a3a33', 10, 19, 12, 12); rect(g, '#2f2420', 11, 20, 10, 11);
    rect(g, '#ffb347', 13, 25, 6, 6); rect(g, '#ffe08a', 14, 27, 4, 4); rect(g, '#ff7a5a', 15, 23, 2, 3); px(g, '#fff6c9', 16, 29);
    rect(g, '#6b5a52', 8, 8, 16, 7); rect(g, '#8a7a72', 8, 8, 16, 2); rect(g, '#4a3a33', 8, 14, 16, 1);
    rect(g, '#6b5a52', 6, 9, 2, 3); rect(g, '#6b5a52', 24, 9, 2, 3);
    rect(g, P.pink, 14, 5, 4, 3); rect(g, P.pinkD, 14, 7, 4, 1);
    rect(g, P.woodD, 25, 1, 5, 9); rect(g, P.woodL, 25, 1, 2, 9);
    S._c.kitchen = c; return c;
  };

  /* ---------- สัตว์ 16x16 (หันขวา, f = 0/1) ---------- */
  function animalFrame(type, f, flip) {
    var a = mk(16, 16), c = a[0], g = a[1], bob = f ? -1 : 0;
    ell(g, 'rgba(60,90,50,0.28)', 8, 14, 6, 1);
    if (type === 'chicken') {
      rect(g, '#d7d2c8', 2, 7 + bob, 3, 3); rect(g, '#e8e3d8', 3, 6 + bob, 2, 2);
      ell(g, '#ece8de', 7, 9 + bob, 5, 3); ell(g, '#ffffff', 7, 8 + bob, 4, 2);
      disc(g, '#ffffff', 11, 6 + bob, 2); rect(g, '#e8566a', 10, 3 + bob, 1, 2); rect(g, '#e8566a', 11, 3 + bob, 2, 1);
      rect(g, '#f4a259', 13, 6 + bob, 2, 1); px(g, '#4a3326', 12, 5 + bob); px(g, '#e8566a', 12, 8 + bob);
      rect(g, '#f4b44a', f ? 6 : 7, 12, 1, 2); rect(g, '#f4b44a', f ? 9 : 8, 12, 1, 2);
    } else if (type === 'cow') {
      rect(g, '#5a4a45', f ? 4 : 3, 11, 2, 3); rect(g, '#5a4a45', f ? 9 : 10, 11, 2, 3); rect(g, '#5a4a45', 6, 11, 2, 3 - f); rect(g, '#5a4a45', 11, 11, 2, 2 + f);
      rect(g, '#ffffff', 2, 5 + bob, 10, 6); rect(g, '#f0ece4', 2, 10 + bob, 10, 1);
      rect(g, '#4a403c', 4, 5 + bob, 3, 3); rect(g, '#4a403c', 8, 8 + bob, 3, 2);
      rect(g, '#ffffff', 11, 3 + bob, 4, 5); rect(g, '#f4a6b7', 12, 6 + bob, 3, 2); px(g, '#4a3326', 13, 4 + bob);
      px(g, '#4a403c', 12, 2 + bob); px(g, '#ffe08a', 11, 2 + bob); px(g, '#ffe08a', 14, 2 + bob);
      rect(g, '#4a403c', 1, 6 + bob, 1, 4); rect(g, '#f4a6b7', 1, 10 + bob, 1, 1);
    } else if (type === 'sheep') {
      rect(g, '#5a4a45', f ? 4 : 5, 11, 2, 3); rect(g, '#5a4a45', f ? 10 : 9, 11, 2, 3);
      disc(g, '#e8e4dc', 7, 8 + bob, 5); disc(g, '#ffffff', 6, 7 + bob, 4); disc(g, '#ffffff', 10, 8 + bob, 3); disc(g, '#ffffff', 4, 9 + bob, 3);
      ell(g, '#5a4a45', 12, 8 + bob, 2, 2); px(g, '#fff', 12, 7 + bob); px(g, '#fff', 13, 7 + bob); px(g, '#ffffff', 11, 5 + bob);
      px(g, '#f4a6b7', 13, 9 + bob);
    } else {
      rect(g, '#cfc8bd', f ? 4 : 5, 12, 2, 2); rect(g, '#cfc8bd', f ? 9 : 8, 12, 2, 2);
      ell(g, '#f2eee6', 7, 10 + bob, 5, 3); ell(g, '#ffffff', 6, 9 + bob, 4, 2); disc(g, '#ffffff', 2, 9 + bob, 1);
      disc(g, '#f2eee6', 11, 8 + bob, 2);
      rect(g, '#f2eee6', 10, 1 + bob, 2, 5); rect(g, '#f4a6b7', 11, 2 + bob, 1, 3); rect(g, '#f2eee6', 12, 2 + bob, 2, 4); rect(g, '#f4a6b7', 13, 3 + bob, 1, 2);
      px(g, '#4a3326', 12, 8 + bob); px(g, '#f4a6b7', 13, 9 + bob);
    }
    if (flip) { var b = mk(16, 16); b[1].translate(16, 0); b[1].scale(-1, 1); b[1].drawImage(c, 0, 0); return b[0]; }
    return c;
  }
  S.animal = function (type, f, flip) {
    var key = 'an' + type + f + (flip ? 1 : 0);
    return S._c[key] || (S._c[key] = animalFrame(type, f, flip));
  };

  /* ---------- ไอคอนผลผลิตสัตว์ / อาหาร ---------- */
  S.prodIcon = function (id) {
    var key = 'pr' + id;
    if (S._c[key]) return S._c[key];
    var a = mk(16, 16), c = a[0], g = a[1];
    if (id === 'egg') { ell(g, '#d9c9a8', 8, 9, 4, 5); ell(g, '#fff6e4', 8, 8, 4, 5); px(g, '#ffffff', 6, 5); px(g, '#ffffff', 6, 6); rect(g, '#efdcb8', 6, 12, 4, 1); }
    else if (id === 'milk') {
      rect(g, '#9fd0e8', 5, 2, 6, 2); rect(g, '#7ec8e3', 5, 1, 6, 1);
      rect(g, '#cfe6ee', 4, 4, 8, 11); rect(g, '#ffffff', 5, 5, 6, 9); rect(g, '#cfe6ee', 4, 14, 8, 1);
      rect(g, '#f4a6b7', 5, 8, 6, 3); px(g, '#ffffff', 6, 9);
    } else if (id === 'wool') {
      disc(g, '#e6dfd2', 8, 8, 6); disc(g, '#ffffff', 7, 7, 5); line(g, '#cfc7b8', 3, 9, 10, 4); line(g, '#cfc7b8', 4, 12, 12, 6); line(g, '#cfc7b8', 6, 13, 13, 9); px(g, '#f4a6b7', 12, 3);
    } else if (id === 'fur') {
      disc(g, '#c9bde0', 8, 9, 5); disc(g, '#e4daf4', 7, 8, 4); for (var i = 0; i < 9; i++) px(g, '#b3a5d0', 3 + i, 12 + (i % 2));
      px(g, '#ffffff', 5, 6); px(g, '#ffffff', 13, 2); px(g, '#ffffff', 2, 3); px(g, '#ffe08a', 12, 12);
    }
    S._c[key] = c; return c;
  };
  S.foodIcon = function (id) {
    var key = 'fo' + id;
    if (S._c[key]) return S._c[key];
    var a = mk(16, 16), c = a[0], g = a[1];
    function bowl(col, rim) { rect(g, rim, 2, 9, 12, 2); for (var y = 0; y < 4; y++) rect(g, col, 3 + y * 0, 11 + y, 10 - y * 2 + 0, 1); rect(g, rim, 3, 11, 10, 1); }
    function plate() { ell(g, '#e8e0d0', 8, 11, 7, 3); ell(g, '#ffffff', 8, 10, 6, 2); }
    switch (id) {
      case 'salad': bowl('#ffffff', '#b9e0f0'); disc(g, '#8fdb82', 6, 8, 3); disc(g, '#6fbf6a', 10, 8, 3); disc(g, '#ef6a6a', 8, 6, 2); px(g, '#f4a259', 5, 6); px(g, '#f4a259', 11, 6); break;
      case 'soup': bowl('#ffffff', '#f4a6b7'); rect(g, '#f4a259', 3, 8, 10, 2); rect(g, '#ffd09a', 4, 8, 8, 1); px(g, '#fff', 6, 4); px(g, '#fff', 9, 3); px(g, '#fff', 8, 5); break;
      case 'pasta': plate(); ell(g, '#f2b34a', 8, 9, 5, 2); ell(g, '#ef6a6a', 8, 8, 4, 2); px(g, '#6fbf6a', 7, 7); px(g, '#6fbf6a', 10, 8); px(g, '#fff', 9, 7); break;
      case 'pie': plate(); ell(g, '#d79a4a', 8, 9, 6, 3); ell(g, '#f6a04a', 8, 8, 5, 3); line(g, '#d79a4a', 5, 7, 11, 9); line(g, '#d79a4a', 11, 7, 5, 9); rect(g, '#fff0d0', 7, 5, 2, 1); break;
      case 'cake': plate(); rect(g, '#fff0d0', 4, 6, 8, 5); rect(g, '#ffd9e1', 4, 6, 8, 2); rect(g, '#f4a6b7', 4, 8, 8, 1); rect(g, '#efdcb8', 4, 11, 8, 1); disc(g, '#ff6b81', 8, 4, 2); px(g, '#8fdb82', 8, 2); break;
      case 'omelette': plate(); ell(g, '#d9a83a', 8, 9, 6, 3); ell(g, '#ffd95a', 8, 8, 5, 3); px(g, '#fff6c9', 6, 7); px(g, '#6fbf6a', 10, 8); px(g, '#ef6a6a', 7, 9); break;
    }
    S._c[key] = c; return c;
  };
  S.indicator = function (kind) {
    var key = 'ind' + kind;
    if (S._c[key]) return S._c[key];
    var a = mk(9, 9), c = a[0], g = a[1];
    if (kind === 'heart') { [[1, 1], [2, 1], [5, 1], [6, 1]].forEach(function (p) { rect(g, '#ef6a8a', p[0], p[1], 2, 2); }); rect(g, '#ef6a8a', 1, 2, 7, 2); rect(g, '#ef6a8a', 2, 4, 5, 1); rect(g, '#ef6a8a', 3, 5, 3, 1); px(g, '#ef6a8a', 4, 6); px(g, '#ffd0da', 2, 2); }
    else if (kind === 'hungry') { rect(g, P.outline, 0, 1, 9, 7); rect(g, '#fff3dc', 1, 2, 7, 5); rect(g, '#e8566a', 4, 2, 1, 3); px(g, '#e8566a', 4, 6); }
    else if (kind === 'ready') { rect(g, P.outline, 0, 0, 9, 9); rect(g, '#ffe08a', 1, 1, 7, 7); rect(g, '#fff', 4, 2, 1, 5); rect(g, '#fff', 2, 4, 5, 1); }
    S._c[key] = c; return c;
  };
  S.coin = function () {
    if (S._c.coin) return S._c.coin;
    var a = mk(16, 16), c = a[0], g = a[1];
    disc(g, P.yellowD, 8, 8, 6); disc(g, P.yellow, 8, 8, 5); rect(g, P.yellowD, 7, 5, 2, 6); px(g, '#fff6c9', 5, 5);
    return (S._c.coin = c);
  };

  /* canvas -> dataURL (ใช้กับ <img> ใน UI) */
  var urlCache = {};
  S.url = function (kind, id) {
    var key = kind + ':' + id;
    if (urlCache[key]) return urlCache[key];
    var cv = kind === 'prod' ? S.prodIcon(id) : kind === 'food' ? S.foodIcon(id) : kind === 'animal' ? S.animal(id, 0, false) : kind === 'deco' ? S.decoIcon(id) : kind === 'tool' ? S.toolIcon(id) : kind === 'seed' ? S.seedIcon(id) : kind === 'crop' ? S.produceIcon(id) : kind === 'coin' ? S.coin() : S.miscIcon(id);
    return (urlCache[key] = cv.toDataURL());
  };
})(window.LBV);
