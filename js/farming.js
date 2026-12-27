/* Little Bloom Valley — ระบบปลูกผัก (Phase 2)
   พรวนดิน -> เลือกเมล็ด -> ปลูก -> รดน้ำ -> นอนเพื่อข้ามวัน -> พืชโต -> เก็บเกี่ยว */
(function (L) {
  'use strict';
  var C = L.C, CROP = L.CROP, F = L.Farming = {};

  function st() { return L.state; }
  function key(x, y) { return y * C.W + x; }
  F.key = key;

  F.cropStage = function (c) {
    var d = CROP[c.id];
    if (c.age >= d.days) return 3;
    return Math.min(2, Math.floor(c.age / d.days * 3));
  };
  F.isMature = function (c) { return c.age >= CROP[c.id].days; };

  F.tile = function (x, y) {
    var k = key(x, y), s = st();
    return { k: k, soil: s.soil[k], crop: s.crops[k], weed: s.weeds[k] !== undefined, farm: L.World.isFarm(x, y), water: L.World.isWater(x, y), blocked: L.World.isBlocked(x, y) };
  };

  F.describe = function (x, y) {
    if (!L.World.inb(x, y)) return '';
    var t = F.tile(x, y);
    if (t.crop) {
      var d = CROP[t.crop.id];
      var s = d.name + ' ' + Math.min(t.crop.age, d.days) + '/' + d.days + ' วัน' + (F.isMature(t.crop) ? ' (พร้อมเก็บ)' : (t.soil && t.soil.w ? ' (รดน้ำแล้ว)' : ' (ยังไม่ได้รดน้ำ)'));
      return s;
    }
    if (t.weed) return 'หญ้ารก';
    if (t.soil) return t.soil.w ? 'ดินชื้น' : 'ดินพรวนแล้ว';
    return '';
  };

  function seedName() { var d = CROP[st().seedSel]; return d ? d.name : ''; }

  /* ตรวจว่าทำได้ไหม โดยไม่เปลี่ยนสถานะ (ใช้ทำ cursor และ tooltip) */
  F.preview = function (tool, x, y) {
    if (!L.World.inb(x, y)) return { ok: false, text: '' };
    var t = F.tile(x, y), s = st();
    switch (tool) {
      case 'hoe':
        if (t.crop) return { ok: false, text: 'มีพืชอยู่แล้ว' };
        if (t.weed) return { ok: false, text: 'มีหญ้ารก — ใช้เคียวตัดก่อน' };
        if (t.soil) return { ok: false, text: 'พรวนดินแล้ว' };
        if (t.water) return { ok: false, text: '' };
        if (!t.farm) return { ok: false, text: 'พรวนได้เฉพาะในรั้วฟาร์ม' };
        if (t.blocked) return { ok: false, text: 'มีของขวางอยู่' };
        return { ok: true, text: 'พรวนดิน' };
      case 'can':
        if (t.water) return s.water < L.maxWater() ? { ok: true, text: 'เติมน้ำ' } : { ok: false, text: 'บัวรดน้ำเต็มแล้ว' };
        if (t.soil) {
          if (t.crop && F.isMature(t.crop)) return { ok: false, text: 'โตเต็มที่แล้ว ไม่ต้องรดน้ำ' };
          if (t.soil.w) return { ok: false, text: 'รดน้ำแล้ว' };
          return s.water > 0 ? { ok: true, text: 'รดน้ำ' } : { ok: false, text: 'น้ำหมด — ไปเติมที่บ่อ' };
        }
        return { ok: false, text: t.farm ? 'ต้องพรวนดินก่อน' : '' };
      case 'shovel':
        if (t.crop) return { ok: true, text: 'ขุดต้นพืชทิ้ง' };
        if (t.soil) return { ok: true, text: 'คืนดินเป็นหญ้า' };
        return { ok: false, text: '' };
      case 'scythe':
        return t.weed ? { ok: true, text: 'ตัดหญ้ารก' } : { ok: false, text: '' };
      case 'basket':
        if (t.crop) {
          if (!F.isMature(t.crop)) return { ok: false, text: 'ยังไม่โตเต็มที่' };
          for (var q = 0; q < 3; q++) if (!L.Inv.canAdd('crop:' + t.crop.id + ':' + q, 1)) return { ok: false, text: 'กระเป๋าเต็ม — ทิ้งของหรือขายก่อน' };
          return { ok: true, text: 'เก็บเกี่ยว' };
        }
        return { ok: false, text: '' };
      case 'seeds':
        if (!s.seedSel || L.Inv.count('seed:' + s.seedSel) < 1) return { ok: false, text: 'ไม่มีเมล็ดพันธุ์ชนิดนี้ — กด R เปลี่ยนชนิด' };
        if (t.crop) return { ok: false, text: 'มีพืชอยู่แล้ว' };
        if (t.weed) return { ok: false, text: 'มีหญ้ารก — ใช้เคียวตัดก่อน' };
        if (!t.soil) return { ok: false, text: t.farm ? 'ต้องพรวนดินก่อน' : '' };
        if (L.SEASON_ENFORCED && CROP[s.seedSel].seasons.indexOf(L.SEASONS[s.season].id) < 0) return { ok: false, text: 'ปลูกไม่ได้ในฤดูนี้' };
        return { ok: true, text: 'ปลูก' + seedName() };
    }
    return { ok: false, text: '' };
  };

  function toolCost(tool, x, y) {
    var def = L.TOOLS.filter(function (t) { return t.id === tool; })[0];
    if (!C.ENERGY_DRAIN) return 0;
    if (tool === 'can' && L.World.isWater(x, y)) return 0;
    return def ? def.cost : 0;
  }

  /* ใช้เครื่องมือจริง คืนค่า {ok,text,fx,floats[],cost} */
  F.use = function (tool, x, y) {
    var s = st(), p = F.preview(tool, x, y);
    if (!p.ok) return { ok: false, text: p.text, fx: null };
    var cost = toolCost(tool, x, y);
    if (s.energy < cost) return { ok: false, text: 'พลังงานไม่พอ — กลับไปนอนที่บ้านนะ', fx: null };
    var k = key(x, y), res = { ok: true, text: p.text, fx: null, floats: [], cost: cost };

    switch (tool) {
      case 'hoe':
        s.soil[k] = { w: 0 }; s.stats.tilled++; res.fx = 'dig'; break;
      case 'can':
        if (L.World.isWater(x, y)) { s.water = L.maxWater(); res.fx = 'splash'; res.floats.push({ text: 'น้ำเต็ม', color: '#7ec8e3' }); }
        else { s.water--; s.soil[k].w = 1; s.stats.watered++; res.fx = 'water'; }
        break;
      case 'shovel':
        if (s.crops[k]) { delete s.crops[k]; res.fx = 'dig'; res.floats.push({ text: 'ขุดทิ้งแล้ว', color: '#fff3dc' }); }
        else { delete s.soil[k]; res.fx = 'dig'; }
        break;
      case 'scythe':
        delete s.weeds[k]; s.stats.cut++; res.fx = 'cut';
        if (Math.random() < 0.5 && L.Inv.add('misc:fiber', 1)) { res.floats.push({ text: '+1 เส้นใยหญ้า', color: '#8fdb82' }); }
        break;
      case 'basket':
        var c = s.crops[k], d = CROP[c.id], q = 0, roll = Math.random();
        if (roll < 0.07) q = 2; else if (roll < 0.25) q = 1;
        L.Inv.add('crop:' + c.id + ':' + q, 1);
        s.stats.harvested++;
        res.fx = 'harvest';
        res.floats.push({ text: '+1 ' + d.name + (q ? ' (' + L.QUALITY[q].name + ')' : ''), color: q === 2 ? '#ffd24a' : q === 1 ? '#d6e4f0' : '#ffffff' });
        if (Math.random() < 0.3 && L.Inv.add('seed:' + c.id, 1)) { res.floats.push({ text: '+1 เมล็ด', color: '#ffe08a' }); }
        if (d.regrow > 0) c.age = d.days - d.regrow; else delete s.crops[k];
        break;
      case 'seeds':
        L.Inv.take('seed:' + s.seedSel, 1);
        s.crops[k] = { id: s.seedSel, age: 0 };
        s.stats.planted++; res.fx = 'plant';
        if (L.Inv.count('seed:' + s.seedSel) < 1) F.autoSelectSeed();
        break;
    }
    s.energy = Math.max(0, s.energy - cost);
    return res;
  };

  /* รายการเมล็ดที่มีในกระเป๋า (ตามลำดับพืช) */
  F.seedList = function () {
    return L.CROPS.filter(function (c) { return L.Inv.count('seed:' + c.id) > 0; }).map(function (c) { return c.id; });
  };
  F.cycleSeed = function (dir) {
    var list = F.seedList(), s = st();
    if (!list.length) return false;
    var i = list.indexOf(s.seedSel);
    i = i < 0 ? 0 : (i + (dir || 1) + list.length) % list.length;
    s.seedSel = list[i];
    return true;
  };
  F.autoSelectSeed = function () {
    var list = F.seedList(), s = st();
    if (list.length && list.indexOf(s.seedSel) < 0) s.seedSel = list[0];
  };

  /* ข้ามวัน: พืชที่ "ได้รดน้ำ" จะโตขึ้น 1 วัน ดินแห้ง หญ้าขึ้นใหม่ พลังงานเต็ม */
  F.endDay = function () {
    var s = st(), grown = 0, dry = 0, ready = 0;
    Object.keys(s.crops).forEach(function (k) {
      var c = s.crops[k], d = CROP[c.id], soil = s.soil[k];
      if (soil && soil.w) { if (c.age < d.days) { c.age++; grown++; } }
      else if (c.age < d.days) dry++;
      if (c.age >= d.days) ready++;
    });
    Object.keys(s.soil).forEach(function (k) { s.soil[k].w = 0; });
    var Fz = L.World.FARM, add = 0, tries = 0, total = Object.keys(s.weeds).length;
    while (add < 3 && total + add < 24 && tries++ < 60) {
      var x = Fz.x0 + ((Math.random() * (Fz.x1 - Fz.x0 + 1)) | 0), y = Fz.y0 + ((Math.random() * (Fz.y1 - Fz.y0 + 1)) | 0), k = key(x, y);
      if (!s.soil[k] && !s.crops[k] && s.weeds[k] === undefined) { s.weeds[k] = (Math.random() * 3) | 0; add++; }
    }
    s.day++;
    s.energy = C.ENERGY_MAX;
    var an = L.Animals ? L.Animals.endDay() : { produced: 0, hungry: 0 };
    return { grown: grown, dry: dry, ready: ready, weeds: add, produced: an.produced, hungry: an.hungry };
  };
})(window.LBV);
