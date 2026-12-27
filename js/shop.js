/* Little Bloom Valley — ร้านค้าและเศรษฐกิจ (Phase 4)
   ทุกการซื้อ/ขายผ่าน L.Money (ตรวจเงิน) และ L.Inv (ตรวจช่องกระเป๋า) */
(function (L) {
  'use strict';
  var Shop = L.Shop = {};
  Shop.CATS = [
    { id: 'seed', name: 'เมล็ดพันธุ์' }, { id: 'feed', name: 'อาหารสัตว์' },
    { id: 'deco', name: 'ของตกแต่ง' }, { id: 'upg', name: 'อัปเกรด' }, { id: 'sell', name: 'ขายของ' }
  ];

  /* รายการสินค้าในหมวดซื้อ: {key,kind,id,name,desc,price,upg?} */
  Shop.catalog = function (cat) {
    var out = [];
    if (cat === 'seed') {
      L.CROPS.forEach(function (c) {
        if (c.rarity > 2) return; // เมล็ดหายากมาจากร้านพิเศษ/กล่องสมบัติ (Phase 6)
        var i = L.Inv.info('seed:' + c.id);
        out.push({ key: 'seed:' + c.id, kind: 'seed', id: c.id, name: i.name, desc: i.desc + ' · ขาย ' + c.sell, price: c.seed });
      });
    } else if (cat === 'feed') {
      out.push({ key: 'misc:feed', kind: 'misc', id: 'feed', name: L.MISC.feed.name, desc: L.MISC.feed.desc, price: L.MISC.feed.buy });
    } else if (cat === 'deco') {
      L.DECO.forEach(function (d) { out.push({ key: 'deco:' + d.id, kind: 'deco', id: d.id, name: d.name, desc: d.desc, price: d.buy }); });
    } else if (cat === 'upg') {
      var u = L.state.upg;
      ['can', 'bag'].forEach(function (t) {
        var lv = u[t], list = L.UPGRADES[t];
        if (lv >= list.length) out.push({ upg: t, kind: t === 'can' ? 'tool' : 'misc', id: t === 'can' ? 'can' : 'bag', name: (t === 'can' ? 'บัวรดน้ำ' : 'กระเป๋า') + ' (สูงสุดแล้ว)', desc: 'อัปเกรดครบทุกระดับแล้ว', price: 0, maxed: true });
        else out.push({ upg: t, kind: t === 'can' ? 'tool' : 'misc', id: t === 'can' ? 'can' : 'bag', name: list[lv].name, desc: list[lv].desc, price: list[lv].price });
      });
    }
    return out;
  };

  /* ของที่ขายได้ในกระเป๋า */
  Shop.sellables = function () {
    return Object.keys(L.state.inv).map(function (k) { return L.Inv.info(k); }).filter(function (i) { return i.sell > 0; });
  };

  Shop.buy = function (item, n) {
    var s = L.state;
    n = Math.max(1, n | 0);
    if (item.maxed) return { ok: false, text: 'อัปเกรดครบแล้ว' };
    if (item.upg) {
      var lv = s.upg[item.upg];
      if (!L.Money.spend(item.price, 'อัปเกรด ' + item.name)) return { ok: false, text: 'เงินไม่พอ (ต้องการ ' + item.price + ')' };
      s.upg[item.upg] = lv + 1; s.stats.bought++; s.stats.spent += item.price;
      if (item.upg === 'can') s.water = L.maxWater();
      return { ok: true, text: 'อัปเกรด ' + item.name + ' แล้ว' };
    }
    var total = item.price * n;
    if (!L.Money.canAfford(total)) return { ok: false, text: 'เงินไม่พอ (ต้องการ ' + total + ')' };
    if (!L.Inv.canAdd(item.key, n)) return { ok: false, text: 'กระเป๋าเต็ม — ขายหรือทิ้งของก่อน' };
    L.Money.spend(total, 'ซื้อ ' + item.name + ' ×' + n);
    L.Inv.add(item.key, n);
    s.stats.bought += n; s.stats.spent += total;
    if (item.kind === 'seed') L.Farming.autoSelectSeed();
    return { ok: true, text: 'ซื้อ ' + item.name + ' ×' + n + ' (−' + total + ')' };
  };

  Shop.sell = function (key, n) {
    var have = L.Inv.count(key), info = L.Inv.info(key);
    n = Math.min(Math.max(1, n | 0), have);
    if (!have || info.sell <= 0) return { ok: false, text: 'ขายสิ่งนี้ไม่ได้' };
    var total = info.sell * n;
    L.Inv.take(key, n);
    L.Money.add(total, 'ขาย ' + info.name + (info.q ? '(' + L.QUALITY[info.q].name + ')' : '') + ' ×' + n);
    L.state.stats.sold += n; L.state.stats.earned += total;
    return { ok: true, text: 'ขาย ' + info.name + ' ×' + n + ' (+' + total + ')' };
  };

  Shop.sellAllTotal = function () {
    var t = 0, inv = L.state.inv;
    Object.keys(inv).forEach(function (k) { if (/^(crop|prod|food):/.test(k)) t += L.Inv.info(k).sell * inv[k]; });
    return t;
  };
  Shop.sellAll = function () {
    var inv = L.state.inv, n = 0, total = 0;
    Object.keys(inv).slice().forEach(function (k) {
      if (!/^(crop|prod|food):/.test(k)) return;
      var c = inv[k], r = Shop.sell(k, c);
      if (r.ok) { n += c; total += L.Inv.info(k).sell * c; }
    });
    return { ok: n > 0, text: n ? 'ขายผลผลิต ' + n + ' ชิ้น (+' + total + ')' : 'ไม่มีผลผลิตให้ขาย' };
  };
})(window.LBV);
