/* Little Bloom Valley — ระบบสัตว์ (Phase 5)
   ซื้อสัตว์ -> ให้อาหาร -> ลูบหัว (เพิ่มความสนิท) -> นอนข้ามวัน -> เก็บผลผลิต */
(function (L) {
  'use strict';
  var C = L.C, T = C.TILE, A = L.Animals = {};
  function st() { return L.state; }
  function bounds() { var P = C.PASTURE; return { x0: P.x0 * T + 6, x1: (P.x1 + 1) * T - 6, y0: P.y0 * T + 10, y1: (P.y1 + 1) * T - 1 }; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  A.hearts = function (a) { return Math.min(10, Math.floor(a.love / 100)); };
  A.count = function () { return st().animals.length; };

  A.buy = function (type) {
    var def = L.ANIMAL[type], s = st();
    if (s.animals.length >= L.BARN_CAPACITY) return { ok: false, text: 'โรงเลี้ยงเต็มแล้ว (สูงสุด ' + L.BARN_CAPACITY + ' ตัว)' };
    if (!L.Money.canAfford(def.price)) return { ok: false, text: 'เงินไม่พอ (ต้องการ ' + def.price + ')' };
    var same = s.animals.filter(function (a) { return a.type === type; }).length;
    var name = def.names[same % def.names.length] + (same >= def.names.length ? ' ' + (Math.floor(same / def.names.length) + 1) : '');
    L.Money.spend(def.price, 'ซื้อ' + def.name + ' "' + name + '"');
    var b = bounds();
    var a = { id: s.nextAnimalId++, type: type, name: name, love: 0, fed: false, petted: false, cd: def.every, items: [],
      x: rand(b.x0, b.x1), y: rand(b.y0, b.y1), tx: 0, ty: 0, dir: 1, wait: rand(0.5, 2), moving: false, t: 0 };
    a.tx = a.x; a.ty = a.y;
    s.animals.push(a); s.stats.bought++; s.stats.spent += def.price;
    return { ok: true, text: 'ซื้อ' + def.name + ' "' + name + '" แล้ว', animal: a };
  };

  A.get = function (id) { return st().animals.filter(function (a) { return a.id === id; })[0]; };

  A.feed = function (a) {
    if (a.fed) return { ok: false, text: a.name + ' อิ่มแล้ว' };
    if (!L.Inv.take('misc:feed', 1)) return { ok: false, text: 'ไม่มีอาหารสัตว์ — ซื้อได้ที่ร้านค้า' };
    a.heartT = 0.8; a.fed = true; a.love = Math.min(1000, a.love + 5);
    return { ok: true, text: 'ให้อาหาร ' + a.name + ' แล้ว', fx: 'feed' };
  };
  A.pet = function (a) {
    if (a.petted) return { ok: false, text: 'วันนี้ลูบ ' + a.name + ' ไปแล้ว' };
    a.heartT = 1.4; a.petted = true; a.love = Math.min(1000, a.love + 15); st().stats.petted++;
    return { ok: true, text: a.name + ' มีความสุข! ♥', fx: 'heart' };
  };
  A.feedAll = function () {
    var n = 0, last = null;
    st().animals.forEach(function (a) { if (!a.fed) { var r = A.feed(a); if (r.ok) n++; else last = r; } });
    if (n) return { ok: true, text: 'ให้อาหารสัตว์ ' + n + ' ตัว' };
    return last || { ok: false, text: 'สัตว์ทุกตัวอิ่มแล้ว' };
  };
  A.collect = function (a) {
    if (!a.items.length) return { ok: false, text: a.name + ' ยังไม่มีผลผลิต', n: 0 };
    var def = L.ANIMAL[a.type], got = 0, full = false;
    while (a.items.length) {
      var key = 'prod:' + def.prod + ':' + a.items[0];
      if (!L.Inv.add(key, 1)) { full = true; break; }
      a.items.shift(); got++;
    }
    st().stats.collected += got;
    if (!got) return { ok: false, text: 'กระเป๋าเต็ม — ขายหรือทิ้งของก่อน', n: 0 };
    return { ok: true, text: 'เก็บ' + L.PRODUCTS[def.prod].name + ' ×' + got + (full ? ' (กระเป๋าเต็ม เหลือไว้ก่อน)' : ''), n: got, fx: 'harvest' };
  };
  A.collectAll = function () {
    var n = 0, msg = '';
    st().animals.forEach(function (a) { var r = A.collect(a); n += r.n || 0; if (!r.ok && r.n === 0 && /เต็ม/.test(r.text)) msg = r.text; });
    return n ? { ok: true, text: 'เก็บผลผลิต ' + n + ' ชิ้น' } : { ok: false, text: msg || 'ยังไม่มีผลผลิตให้เก็บ' };
  };
  A.status = function (a) {
    return { hungry: !a.fed, ready: a.items.length > 0 };
  };

  /* ข้ามวัน: ตัวที่ได้กินจะให้ผลผลิตตามรอบ คุณภาพขึ้นกับความสนิท */
  A.endDay = function () {
    var produced = 0, hungry = 0;
    st().animals.forEach(function (a) {
      var def = L.ANIMAL[a.type];
      if (a.fed) {
        a.cd--;
        if (a.cd <= 0) {
          var roll = Math.random(), q = 0;
          if (roll < a.love / 2500) q = 2; else if (roll < a.love / 2500 + a.love / 1500) q = 1;
          if (a.items.length < 4) { a.items.push(q); produced++; }
          a.cd = def.every;
        }
      } else { hungry++; a.love = Math.max(0, a.love - 10); }
      a.fed = false; a.petted = false;
    });
    return { produced: produced, hungry: hungry };
  };

  /* สัตว์ใกล้จุดที่ผู้เล่นหันหน้าอยู่ (px) */
  A.near = function (px, py, radius) {
    var best = null, bd = radius || 20;
    st().animals.forEach(function (a) { var d = Math.hypot(a.x - px, (a.y - 5) - py); if (d < bd) { bd = d; best = a; } });
    return best;
  };

  /* เดินเล่นแบบสุ่มในทุ่ง */
  A.update = function (dt) {
    var b = bounds();
    st().animals.forEach(function (a) {
      if (a.heartT > 0) a.heartT -= dt;
      if (a.moving) {
        var dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = (a.type === 'rabbit' ? 20 : a.type === 'chicken' ? 17 : 12) * dt;
        if (d <= sp) { a.x = a.tx; a.y = a.ty; a.moving = false; a.wait = rand(1, 4); }
        else { a.x += dx / d * sp; a.y += dy / d * sp; if (Math.abs(dx) > 0.5) a.dir = dx < 0 ? -1 : 1; a.t += dt; }
      } else {
        a.wait -= dt;
        if (a.wait <= 0) {
          a.tx = Math.max(b.x0, Math.min(b.x1, a.x + rand(-48, 48)));
          a.ty = Math.max(b.y0, Math.min(b.y1, a.y + rand(-16, 16)));
          a.moving = true;
        }
      }
    });
  };
})(window.LBV);
