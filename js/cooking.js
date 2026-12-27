/* Little Bloom Valley — ระบบทำอาหาร (Phase 5) */
(function (L) {
  'use strict';
  var K = L.Cooking = {};

  /* ชื่อ/ไอคอนของวัตถุดิบ: base = 'crop:carrot' | 'prod:egg' */
  K.ingInfo = function (base) {
    var p = base.split(':');
    if (p[0] === 'crop') return { name: L.CROP[p[1]].name, kind: 'crop', id: p[1] };
    return { name: L.PRODUCTS[p[1]].name, kind: 'prod', id: p[1] };
  };
  /* ทำได้สูงสุดกี่จาน */
  K.maxCraft = function (food) {
    var m = Infinity;
    Object.keys(food.ing).forEach(function (b) { m = Math.min(m, Math.floor(L.Inv.countAny(b) / food.ing[b])); });
    return m === Infinity ? 0 : m;
  };
  K.cook = function (id, n) {
    var food = L.FOODS[id]; n = Math.max(1, n | 0);
    if (K.maxCraft(food) < n) return { ok: false, text: 'วัตถุดิบไม่พอ' };
    if (!L.Inv.canAdd('food:' + id, n)) return { ok: false, text: 'กระเป๋าเต็ม — ขายหรือทิ้งของก่อน' };
    Object.keys(food.ing).forEach(function (b) { L.Inv.takeAny(b, food.ing[b] * n); });
    L.Inv.add('food:' + id, n);
    L.state.stats.cooked += n;
    return { ok: true, text: 'ทำ' + food.name + ' ×' + n + ' เสร็จแล้ว!' };
  };
  /* กินอาหาร (ใช้ได้เมื่อเปิดระบบหักพลังงาน) */
  K.eat = function (id) {
    var food = L.FOODS[id];
    if (!L.C.ENERGY_DRAIN) return { ok: false, text: 'ตอนนี้ไม่ต้องใช้พลังงาน เก็บไว้ขายหรือทำภารกิจได้' };
    if (L.state.energy >= L.C.ENERGY_MAX) return { ok: false, text: 'พลังงานเต็มอยู่แล้ว' };
    if (!L.Inv.take('food:' + id, 1)) return { ok: false, text: 'ไม่มีอาหารนี้' };
    L.state.energy = Math.min(L.C.ENERGY_MAX, L.state.energy + food.energy);
    return { ok: true, text: 'กิน' + food.name + ' ฟื้นพลังงาน +' + food.energy };
  };
})(window.LBV);
