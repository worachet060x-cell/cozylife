/* Little Bloom Valley — แผนที่ฟาร์ม (สร้างแบบ deterministic: seed คงที่ เพื่อให้ Save/Load ในอนาคตตรงกัน) */
(function (L) {
  'use strict';
  var C = L.C, T = C.TILE, W = C.W, H = C.H, S = L.Sprites;
  var w = L.World = { W: W, H: H, T: T };

  var blocked, water, path, farm, fenceGrid, reserved;
  w.FARM = { x0: 13, x1: 30, y0: 10, y1: 20 };   // พื้นที่ดินที่พรวนได้ (ด้านใน)
  w.START = { x: 8, y: 7 };                        // ตำแหน่งเริ่ม (tile) หน้าบ้าน
  w.objects = [];        // สิ่งของคงที่ที่ต้องเรียงลำดับความลึก
  w.interact = {};       // tile index -> {id,label}
  w.waterTiles = [];
  w.ground = null;

  function I(x, y) { return y * W + x; }
  w.idx = I;
  w.inb = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H; };
  w.walkable = function (x, y) { return w.inb(x, y) && !blocked[I(x, y)] && !water[I(x, y)]; };
  w.isWater = function (x, y) { return w.inb(x, y) && !!water[I(x, y)]; };
  w.isFarm = function (x, y) { return w.inb(x, y) && !!farm[I(x, y)]; };
  w.isPath = function (x, y) { return w.inb(x, y) && !!path[I(x, y)]; };
  w.isBlocked = function (x, y) { return !w.inb(x, y) || !!blocked[I(x, y)]; };
  w.blockedCell = function (x, y) { return !w.inb(x, y) || !!blocked[I(x, y)] || !!water[I(x, y)]; };
  // ใช้สำหรับ Phase 7 (ตกแต่ง): ตรวจว่าช่องว่างจริง ๆ
  w.isFree = function (x, y) { return w.inb(x, y) && !blocked[I(x, y)] && !water[I(x, y)] && !path[I(x, y)]; };

  function fillRect(arr, x0, y0, x1, y1, v) {
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (w.inb(x, y)) arr[I(x, y)] = v === undefined ? 1 : v;
  }

  w.build = function () {
    blocked = new Uint8Array(W * H); water = new Uint8Array(W * H); path = new Uint8Array(W * H);
    farm = new Uint8Array(W * H); fenceGrid = new Uint8Array(W * H); reserved = new Uint8Array(W * H);
    w.objects = []; w.interact = {}; w.waterTiles = [];
    var r = L.rng(2024), F = w.FARM;

    /* 1) พื้นที่ฟาร์ม + รั้ว */
    fillRect(farm, F.x0, F.y0, F.x1, F.y1);
    var gaps = { '21,21': 1, '22,21': 1, '31,12': 1, '31,13': 1, '12,14': 1, '12,15': 1, '21,26': 1, '22,26': 1 };
    var PA = C.PASTURE;
    function addFence(x, y) { if (!gaps[x + ',' + y]) { fenceGrid[I(x, y)] = 1; blocked[I(x, y)] = 1; } }
    for (var x = F.x0 - 1; x <= F.x1 + 1; x++) { addFence(x, F.y0 - 1); addFence(x, F.y1 + 1); }
    for (var y = F.y0 - 1; y <= F.y1 + 1; y++) { addFence(F.x0 - 1, y); addFence(F.x1 + 1, y); }

    // รั้วทุ่งสัตว์ (ด้านล่างชนขอบแผนที่ที่เป็นต้นไม้)
    for (x = PA.x0 - 1; x <= PA.x1 + 1; x++) addFence(x, PA.y0 - 1);
    for (y = PA.y0 - 1; y <= PA.y1; y++) { addFence(PA.x0 - 1, y); addFence(PA.x1 + 1, y); }

    /* 2) ทางเดิน */
    fillRect(path, 21, 26, 22, 26);   // ประตูทุ่งสัตว์
    fillRect(path, 8, 6, 9, 25);      // ถนนหน้าบ้าน
    fillRect(path, 4, 14, 12, 15);    // ทางไปประตูฟาร์มฝั่งตะวันตก
    fillRect(path, 4, 24, 40, 25);    // ถนนใต้
    fillRect(path, 21, 21, 22, 23);   // ประตูฟาร์มด้านใต้
    fillRect(path, 37, 23, 38, 23);   // ทางเข้าร้านค้า
    fillRect(path, 31, 12, 33, 13);   // ทางไปบ่อน้ำ
    fillRect(path, 4, 22, 5, 23);     // ทางเข้าโรงสัตว์
    fillRect(path, 4, 13, 4, 13);     // ทางเข้าโรงเก็บของ

    /* 3) บ่อน้ำ */
    var cx = 37, cy = 12, rx = 3.4, ry = 2.9;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) { water[I(x, y)] = 1; w.waterTiles.push([x, y]); }
    }

    /* 4) อาคาร */
    function building(name, spr, bx, by, bw, bh, doorTiles, label) {
      fillRect(blocked, bx, by, bx + bw - 1, by + bh - 1);
      w.objects.push({ kind: name, x: bx * T, y: (by + bh) * T - spr.height, spr: spr, sortY: (by + bh) * T });
      doorTiles.forEach(function (d) { w.interact[I(d[0], d[1])] = { id: name, label: label }; });
    }
    building('house', S.house(), 6, 2, 6, 4, [[8, 5], [9, 5]], 'บ้านของฉัน');
    building('shed', S.shed(), 3, 10, 3, 3, [[4, 12]], 'โรงเก็บของ');
    building('barn', S.barn(), 2, 18, 6, 4, [[4, 21], [5, 21]], 'โรงเลี้ยงสัตว์');
    building('kitchen', S.kitchen(), 12, 4, 2, 2, [[12, 5], [13, 5]], 'ครัวกลางแจ้ง');
    building('shop', S.shop(), 36, 20, 4, 3, [[37, 22], [38, 22]], 'ร้านค้า');

    /* 5) รั้ว -> object */
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!fenceGrid[I(x, y)]) continue;
      var m = 0;
      if (y > 0 && fenceGrid[I(x, y - 1)]) m |= 1;
      if (x < W - 1 && fenceGrid[I(x + 1, y)]) m |= 2;
      if (y < H - 1 && fenceGrid[I(x, y + 1)]) m |= 4;
      if (x > 0 && fenceGrid[I(x - 1, y)]) m |= 8;
      w.objects.push({ kind: 'fence', x: x * T, y: y * T, spr: S.fence(m), sortY: (y + 1) * T });
    }

    /* 6) ต้นไม้ขอบแผนที่ */
    function placeTree(tx, ty, v) {
      blocked[I(tx, ty + 1)] = 1; blocked[I(tx + 1, ty + 1)] = 1;
      w.objects.push({ kind: 'tree', x: tx * T, y: ty * T, spr: S.tree(v), sortY: (ty + 2) * T });
    }
    fillRect(blocked, 0, 0, W - 1, 1); fillRect(blocked, 0, H - 2, W - 1, H - 1);
    fillRect(blocked, 0, 0, 1, H - 1); fillRect(blocked, W - 2, 0, W - 1, H - 1);
    var tx, ty;
    for (tx = 0; tx < W; tx += 2) { placeTree(tx, 0, (r() * 3) | 0); placeTree(tx, H - 2, (r() * 3) | 0); }
    for (ty = 2; ty < H - 2; ty += 2) { placeTree(0, ty, (r() * 3) | 0); placeTree(W - 2, ty, (r() * 3) | 0); }

    /* 7) กันพื้นที่รอบสิ่งปลูกสร้าง ก่อนสุ่มของตกแต่ง */
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var i = I(x, y);
      if (blocked[i] || water[i] || path[i] || farm[i] || fenceGrid[i]) {
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) if (w.inb(x + ox, y + oy)) reserved[I(x + ox, y + oy)] = 1;
      }
    }
    fillRect(reserved, PA.x0 - 2, PA.y0 - 2, PA.x1 + 2, PA.y1 + 1);
    fillRect(reserved, w.START.x - 3, w.START.y - 2, w.START.x + 3, w.START.y + 3);

    function free1(x, y) { return w.inb(x, y) && !reserved[I(x, y)] && !blocked[I(x, y)] && !water[I(x, y)] && !path[I(x, y)] && !farm[I(x, y)]; }
    var n = 0, tries = 0;
    while (n < 20 && tries++ < 400) {
      tx = 2 + ((r() * (W - 6)) | 0); ty = 2 + ((r() * (H - 6)) | 0);
      if (free1(tx, ty) && free1(tx + 1, ty) && free1(tx, ty + 1) && free1(tx + 1, ty + 1) && free1(tx, ty + 2) && free1(tx + 1, ty + 2)) {
        placeTree(tx, ty, (r() * 3) | 0); n++;
        fillRect(reserved, tx - 1, ty - 1, tx + 2, ty + 3);
      }
    }
    n = 0; tries = 0;
    while (n < 16 && tries++ < 400) {
      tx = 2 + ((r() * (W - 4)) | 0); ty = 2 + ((r() * (H - 4)) | 0);
      if (free1(tx, ty)) { blocked[I(tx, ty)] = 1; w.objects.push({ kind: 'bush', x: tx * T, y: ty * T, spr: S.bush((r() * 3) | 0), sortY: (ty + 1) * T }); reserved[I(tx, ty)] = 1; n++; }
    }
    n = 0; tries = 0;
    while (n < 9 && tries++ < 400) {
      tx = 2 + ((r() * (W - 4)) | 0); ty = 2 + ((r() * (H - 4)) | 0);
      if (free1(tx, ty)) { blocked[I(tx, ty)] = 1; w.objects.push({ kind: 'rock', x: tx * T, y: ty * T, spr: S.rock((r() * 2) | 0), sortY: (ty + 1) * T }); reserved[I(tx, ty)] = 1; n++; }
    }

    /* 8) พื้นหลังสถิต: หญ้า ทางเดิน น้ำ ดอกไม้ */
    var a = document.createElement('canvas'); a.width = W * T; a.height = H * T;
    var g = a.getContext('2d'); g.imageSmoothingEnabled = false;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = I(x, y);
      if (water[i]) {
        m = 0;
        if (y > 0 && water[I(x, y - 1)]) m |= 1; if (x < W - 1 && water[I(x + 1, y)]) m |= 2;
        if (y < H - 1 && water[I(x, y + 1)]) m |= 4; if (x > 0 && water[I(x - 1, y)]) m |= 8;
        g.drawImage(S.waterTile(m), x * T, y * T);
      } else if (path[i]) {
        m = 0;
        if (y > 0 && path[I(x, y - 1)]) m |= 1; if (x < W - 1 && path[I(x + 1, y)]) m |= 2;
        if (y < H - 1 && path[I(x, y + 1)]) m |= 4; if (x > 0 && path[I(x - 1, y)]) m |= 8;
        g.drawImage(S.path(m), x * T, y * T);
      } else {
        g.drawImage(S.grass[((x * 7 + y * 13 + ((x * y) % 5)) % 8 + 8) % 8], x * T, y * T);
      }
    }
    var flowerCols = [['#f4a6b7', '#ffd0da'], ['#ffffff', '#ffe08a'], ['#ffe08a', '#fff6c9'], ['#c9a6f4', '#e4d0ff']];
    n = 0; tries = 0;
    while (n < 170 && tries++ < 2000) {
      tx = 2 + ((r() * (W - 4)) | 0); ty = 2 + ((r() * (H - 4)) | 0);
      i = I(tx, ty);
      if (blocked[i] || water[i] || path[i] || farm[i]) continue;
      var fc = flowerCols[(r() * flowerCols.length) | 0], fx = tx * T + 3 + ((r() * 9) | 0), fy = ty * T + 4 + ((r() * 8) | 0);
      g.fillStyle = L.PAL.leafD; g.fillRect(fx, fy + 1, 1, 3);
      g.fillStyle = fc[0]; g.fillRect(fx - 1, fy, 3, 1); g.fillRect(fx, fy - 1, 1, 3);
      g.fillStyle = fc[1]; g.fillRect(fx, fy, 1, 1);
      n++;
    }
    w.ground = a;
    w.objects.sort(function (p, q) { return p.sortY - q.sortY; });
    return w;
  };
})(window.LBV);
