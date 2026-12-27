/* Little Bloom Valley — สถานะเกมทั้งหมดอยู่ใน object เดียวที่ serialize ได้ (JSON)
   Phase 9 จะเพิ่ม LocalStorage โดยไม่ต้องแก้ระบบอื่น */
(function (L) {
  'use strict';
  var C = L.C;

  L.newState = function () {
    var st = {
      v: C.SAVE_VERSION,
      day: 1, season: 0,
      money: C.START_MONEY,
      ledger: [{ d: 1, t: 'เงินเริ่มต้น', a: C.START_MONEY, b: C.START_MONEY }],
      energy: C.ENERGY_MAX,
      water: C.WATER_LEVELS[0],
      upg: { can: 0, bag: 0 },
      animals: [], nextAnimalId: 1,
      player: { x: (L.World.START.x + 0.5) * C.TILE, y: L.World.START.y * C.TILE + 8, dir: 0 },
      tool: 0,
      seedSel: 'carrot',
      inv: {},        // key: 'seed:<id>' | 'crop:<id>:<quality>' | 'misc:<id>'
      soil: {},       // tileIndex -> { w: 0|1 }
      crops: {},      // tileIndex -> { id, age }
      weeds: {},      // tileIndex -> variant
      stats: { tilled: 0, planted: 0, watered: 0, harvested: 0, cut: 0, sold: 0, earned: 0, bought: 0, spent: 0, cooked: 0, collected: 0, petted: 0 }
    };
    // เมล็ดพันธุ์เริ่มต้น (ร้านค้าจะเปิดใน Phase 4)
    var starter = { carrot: 10, radish: 8, potato: 6, cabbage: 5, tomato: 5, strawberry: 5, pumpkin: 3, corn: 4, watermelon: 3, sunflower: 4, blueberry: 3, goldenflower: 2 };
    Object.keys(starter).forEach(function (id) { st.inv['seed:' + id] = starter[id]; });
    // หญ้ารกเริ่มต้นในแปลง
    var r = L.rng(77), F = L.World.FARM, n = 0, tries = 0;
    while (n < 16 && tries++ < 300) {
      var x = F.x0 + ((r() * (F.x1 - F.x0 + 1)) | 0), y = F.y0 + ((r() * (F.y1 - F.y0 + 1)) | 0), k = y * C.W + x;
      if (!st.weeds[k]) { st.weeds[k] = (r() * 3) | 0; n++; }
    }
    return st;
  };

  var QN = ['ปกติ', 'เงิน', 'ทอง'];
  var Inv = L.Inv = {
    count: function (key) { return L.state.inv[key] || 0; },
    slotsUsed: function () {
      var n = 0, inv = L.state.inv;
      Object.keys(inv).forEach(function (k) { n += Math.ceil(inv[k] / C.STACK); });
      return n;
    },
    canAdd: function (key, n) {
      n = n || 1;
      var have = L.state.inv[key] || 0, need = Math.ceil((have + n) / C.STACK) - Math.ceil(have / C.STACK);
      return Inv.slotsUsed() + need <= L.invSlots();
    },
    add: function (key, n) {
      n = n || 1;
      if (!Inv.canAdd(key, n)) return false;
      L.state.inv[key] = (L.state.inv[key] || 0) + n; return true;
    },
    /* รวมของชนิดเดียวกันทุกคุณภาพ (base = 'crop:carrot') */
    countAny: function (base) { var n = 0; for (var q = 0; q < 3; q++) n += L.state.inv[base + ':' + q] || 0; return n; },
    takeAny: function (base, n) {
      if (Inv.countAny(base) < n) return false;
      for (var q = 0; q < 3 && n > 0; q++) { var k = base + ':' + q, have = L.state.inv[k] || 0, t = Math.min(have, n); if (t) { Inv.take(k, t); n -= t; } }
      return true;
    },
    take: function (key, n) {
      var have = L.state.inv[key] || 0;
      if (n < 1 || have < n) return false;
      if (have === n) delete L.state.inv[key]; else L.state.inv[key] = have - n;
      return true;
    },
    /* ข้อมูลแสดงผลของไอเทม: kind seed|crop|misc */
    info: function (key) {
      var p = key.split(':'), kind = p[0], id = p[1], q = +p[2] || 0, d, out;
      if (kind === 'seed') {
        d = L.CROP[id];
        out = { kind: kind, id: id, q: 0, name: 'เมล็ด' + d.name, sell: 0, buy: d.seed, rarity: d.rarity,
          desc: 'โตเต็มที่ใน ' + d.days + ' วัน' + (d.regrow ? ' · ออกผลซ้ำทุก ' + d.regrow + ' วัน' : '') + ' · ฤดู' + d.seasons.map(function (sid) { return L.SEASONS.filter(function (x) { return x.id === sid; })[0].name.replace('ฤดู', ''); }).join('/') };
      } else if (kind === 'crop') {
        d = L.CROP[id];
        out = { kind: kind, id: id, q: q, name: d.name, sell: Math.round(d.sell * L.QUALITY[q].mult), rarity: d.rarity, desc: 'ผลผลิตสดจากฟาร์ม · คุณภาพ' + QN[q] };
      } else if (kind === 'prod') {
        d = L.PRODUCTS[id];
        out = { kind: 'prod', id: id, q: q, name: d.name, sell: Math.round(d.sell * L.QUALITY[q].mult), rarity: d.rarity, desc: 'ผลผลิตจาก' + d.from + ' · คุณภาพ' + QN[q] };
      } else if (kind === 'food') {
        d = L.FOODS[id];
        out = { kind: 'food', id: id, q: 0, name: d.name, sell: d.sell, rarity: 1, energy: d.energy, desc: 'อาหารที่ทำเองจากครัว · ฟื้นพลังงาน ' + d.energy };
      } else if (kind === 'deco') {
        d = L.DECO_BY[id];
        out = { kind: 'deco', id: id, q: 0, name: d.name, sell: 0, buy: d.buy, rarity: 0, desc: d.desc + ' · วางได้ใน Phase ตกแต่ง' };
      } else {
        d = L.MISC[id] || { name: id, sell: 0 };
        out = { kind: 'misc', id: id, q: 0, name: d.name, sell: d.sell || 0, buy: d.buy, rarity: 0, desc: d.desc || '' };
      }
      out.key = key; return out;
    },
    /* แตกเป็นสแต็ก (≤ STACK ต่อช่อง) */
    stacks: function () {
      var out = [], inv = L.state.inv;
      Object.keys(inv).forEach(function (k) {
        var n = inv[k];
        while (n > 0) { var c = Math.min(n, C.STACK); out.push({ key: k, n: c }); n -= c; }
      });
      return out;
    },
    value: function () {
      var v = 0, inv = L.state.inv;
      Object.keys(inv).forEach(function (k) { if (k.indexOf('seed:') !== 0 && k.indexOf('deco:') !== 0) v += Inv.info(k).sell * inv[k]; });
      return v;
    }
  };

  /* ระบบเงิน: ทุกธุรกรรมต้องผ่านที่นี่ (ร้านค้า Phase 4 จะเรียกใช้) */
  function logMoney(amt, reason) {
    var s = L.state;
    if (!s.ledger) s.ledger = [];
    s.ledger.unshift({ d: s.day, t: reason || '', a: amt, b: s.money });
    if (s.ledger.length > 40) s.ledger.length = 40;
    if (L.UI && L.UI.refresh) L.UI.refresh();
  }
  L.Money = {
    get: function () { return L.state.money; },
    canAfford: function (n) { return L.state.money >= n; },
    add: function (n, reason) {
      n = Math.round(n); if (!(n > 0)) return false;
      L.state.money += n; logMoney(n, reason); return true;
    },
    spend: function (n, reason) {
      n = Math.round(n); if (!(n > 0) || L.state.money < n) return false;
      L.state.money -= n; logMoney(-n, reason); return true;
    }
  };
})(window.LBV);
