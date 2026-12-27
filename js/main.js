/* Little Bloom Valley — main loop, การวาดภาพ, การรับ input ระดับเกม */
(function (L) {
  'use strict';
  var C = L.C, T = C.TILE, S = L.Sprites, P = L.Player, Wd = L.World, UI = L.UI, F = L.Farming, Input = L.Input;
  var cv = document.getElementById('game'), ctx = cv.getContext('2d');
  var scale = 3, dpr = 1, camX = 0, camY = 0, vw = 0, vh = 0, time = 0, last = 0;
  var particles = [], floats = [];
  var mouse = { cx: 0, cy: 0, active: false, down: false };
  var actCd = 0, useHeld = false, useQueued = false;

  /* ---------- เริ่มเกม ---------- */
  function init() {
    Wd.build();
    L.state = L.newState();
    P.reset(L.state);
    UI.init({
      onSelectTool: selectTool, onSeed: cycleSeed, onUse: function (d) { useHeld = d; if (d) useQueued = true; },
      onInteract: interact, onStart: function () { cv.focus(); }
    });
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 150); });
    bindInput();
    requestAnimationFrame(function (t) { last = t; loop(t); });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.floor(window.innerWidth * dpr); cv.height = Math.floor(window.innerHeight * dpr);
    var css = Math.max(2, Math.floor(Math.min(window.innerWidth / (T * 22), window.innerHeight / (T * 13))));
    scale = Math.max(1, Math.round(css * dpr));
    vw = cv.width / scale; vh = cv.height / scale;
  }

  /* ---------- การเลือกเครื่องมือ ---------- */
  function selectTool(i, fromClick) {
    var s = L.state;
    if (fromClick && s.tool === i && L.TOOLS[i].id === 'seeds') { cycleSeed(1); return; }
    s.tool = i;
    if (L.TOOLS[i].id === 'seeds') F.autoSelectSeed();
    UI.refresh();
  }
  function cycleSeed(dir) {
    if (!F.cycleSeed(dir)) { UI.toast('ไม่มีเมล็ดพันธุ์เหลือแล้ว', 'warn'); return; }
    var d = L.CROP[L.state.seedSel];
    L.state.tool = L.TOOLS.length - 1;
    UI.toast('เมล็ด' + d.name + ' ×' + L.Inv.count('seed:' + d.id));
    UI.refresh();
  }

  /* ---------- การใช้เครื่องมือ ---------- */
  function useTool(tx, ty) {
    if (actCd > 0 || UI.blocking()) return;
    var tool = L.TOOLS[L.state.tool];
    P.face(tx, ty);
    if (tool.id === 'basket') {
      var an = L.Animals.near(tx * T + 8, ty * T + 8, 14);
      if (an && an.items.length) {
        var rc = L.Animals.collect(an); actCd = C.ACT_CD;
        if (rc.ok) { P.act = 0.24; P.actTool = 'basket'; spawnFx('harvest', tx, ty); addFloat(an.x, an.y - 16, '+' + rc.n + ' ' + L.PRODUCTS[L.ANIMAL[an.type].prod].name, '#ffffff'); UI.refresh(); }
        else UI.toast(rc.text, 'warn');
        return;
      }
    }
    var r = F.use(tool.id, tx, ty);
    actCd = C.ACT_CD;
    if (r.ok) {
      P.act = 0.24; P.actTool = tool.id;
      spawnFx(r.fx, tx, ty);
      (r.floats || []).forEach(function (f, i) { addFloat(tx * T + 8, ty * T - 2 - i * 8, f.text, f.color); });
      UI.refresh();
    } else if (r.text) {
      UI.toast(r.text, 'warn');
    }
  }

  function interact() {
    if (UI.blocking()) return;
    var t = P.target(), s = L.state;
    if (Wd.isWater(t.x, t.y)) {
      if (s.water >= L.maxWater()) { UI.toast('บัวรดน้ำเต็มแล้ว'); return; }
      s.water = L.maxWater(); P.act = 0.24; P.actTool = 'can'; spawnFx('splash', t.x, t.y);
      addFloat(t.x * T + 8, t.y * T, 'น้ำเต็ม', '#7ec8e3'); UI.refresh(); return;
    }
    var d0 = L.DIRS[P.dir], an = L.Animals.near(P.x + d0[0] * 12, P.y - 6 + d0[1] * 12, 20);
    if (an) { UI.openBarn(an.id); return; }
    var it = Wd.interact[Wd.idx(t.x, t.y)];
    if (!it) { UI.toast('ไม่มีอะไรให้โต้ตอบตรงนี้'); return; }
    if (it.id === 'house') {
      UI.confirm('เข้านอนหรือยัง?', 'พืชที่รดน้ำแล้วจะโตขึ้นอีกหนึ่งวัน ดินจะแห้ง และพลังงานจะเต็มอีกครั้ง', 'นอนเลย', 'ยังก่อน', sleep);
    } else if (it.id === 'shop') {
      UI.openShop();
    } else if (it.id === 'barn') {
      UI.openBarn();
    } else if (it.id === 'kitchen') {
      UI.openKitchen();
    } else {
      UI.toast(it.label + 'กำลังตกแต่ง — เปิดให้บริการเร็ว ๆ นี้');
    }
  }

  function sleep() {
    UI.fade('ราตรีสวัสดิ์…', function () {
      var info = F.endDay();
      P.x = 8 * T + 8; P.y = 6 * T + 8; P.dir = 0; P.moving = false; P.act = 0;
      return info;
    }, function (info) {
      UI.refresh();
      var msg = 'วันที่ ' + L.state.day + ' — อรุณสวัสดิ์!';
      UI.toast(msg, 'good');
      if (info.grown) UI.toast('พืชโตขึ้น ' + info.grown + ' ต้น', 'good');
      if (info.ready) UI.toast('มี ' + info.ready + ' ต้นพร้อมเก็บเกี่ยวแล้ว', 'good');
      if (info.produced) UI.toast('สัตว์ให้ผลผลิตใหม่ ' + info.produced + ' ชิ้น รอเก็บที่ทุ่ง', 'good');
      if (info.hungry) UI.toast('สัตว์หิว ' + info.hungry + ' ตัว (ไม่ได้กินอาหารเมื่อวาน)', 'warn');
      if (info.dry) UI.toast(info.dry + ' ต้นไม่ได้รดน้ำเมื่อวาน เลยไม่โต', 'warn');
    });
  }

  /* ---------- Input ---------- */
  function screenToTile(cx, cy) {
    var wx = camX + (cx * dpr) / scale, wy = camY + (cy * dpr) / scale;
    return { x: Math.floor(wx / T), y: Math.floor(wy / T) };
  }
  function inReach(tx, ty) {
    var dx = tx + 0.5 - P.x / T, dy = ty + 0.5 - (P.y - 4) / T;
    return Math.hypot(dx, dy) <= C.REACH;
  }
  function hoverTile() { return screenToTile(mouse.cx, mouse.cy); }
  function activeTile() { return mouse.active ? hoverTile() : P.target(); }

  function bindInput() {
    var gameKeys = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, Tab: 1 };
    window.addEventListener('keydown', function (e) {
      if (UI.introOpen()) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); document.getElementById('intro-go').click(); } return; }
      if (UI.modalOpen()) { if (e.code === 'Escape') UI.closeModal(); if (e.code === 'Enter') document.getElementById('modal-yes').click(); e.preventDefault(); return; }
      if (UI.panelOpen()) { if (e.code === 'Escape') UI.closePanels(); e.preventDefault(); return; }
      if (gameKeys[e.code]) e.preventDefault();
      if (UI.locked) return;
      var first = !e.repeat;
      Input.keys[e.code] = true; Input.lastDevice = 'kb';
      if (/^(KeyW|KeyA|KeyS|KeyD|Arrow)/.test(e.code)) mouse.active = false;
      if (!first) return;
      if (e.code.indexOf('Digit') === 0) { var n = +e.code.slice(5); if (n >= 1 && n <= L.TOOLS.length) selectTool(n - 1, false); }
      else if (e.code === 'KeyR' || e.code === 'Tab') cycleSeed(e.shiftKey ? -1 : 1);
      else if (e.code === 'BracketLeft') cycleSeed(-1);
      else if (e.code === 'BracketRight') cycleSeed(1);
      else if (e.code === 'KeyE' || e.code === 'Enter') interact();
      else if (e.code === 'KeyB') UI.toggleBag();
      else if (e.code === 'KeyH' || e.code === 'F1') { UI.showIntro(true); }
      else if (e.code === 'Escape') UI.toggleBag(false);
      else if (e.code === 'Space' || e.code === 'KeyJ') { mouse.active = false; useQueued = true; }
    });
    window.addEventListener('keyup', function (e) { Input.keys[e.code] = false; });

    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointermove', function (e) {
      mouse.cx = e.clientX; mouse.cy = e.clientY;
      if (e.pointerType === 'mouse') mouse.active = true;
    });
    cv.addEventListener('pointerdown', function (e) {
      if (UI.blocking()) return;
      mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.down = true;
      var t = hoverTile();
      if (e.pointerType === 'mouse') mouse.active = true;
      var wx = camX + (e.clientX * dpr) / scale, wy = camY + (e.clientY * dpr) / scale;
      var clicked = L.Animals.near(wx, wy, 11);
      if (clicked && inReach(Math.floor(clicked.x / T), Math.floor(clicked.y / T))) { mouse.down = false; UI.openBarn(clicked.id); return; }
      if (!inReach(t.x, t.y)) { UI.toast('ไกลเกินไป เดินเข้าไปใกล้อีกนิด'); mouse.down = false; return; }
      useTool(t.x, t.y);
    });
    window.addEventListener('pointerup', function () { mouse.down = false; if (!mouse.active) mouse.active = false; });
    cv.addEventListener('pointerleave', function () { mouse.active = false; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (UI.blocking()) return;
      selectTool((L.state.tool + (e.deltaY > 0 ? 1 : -1) + L.TOOLS.length) % L.TOOLS.length, false);
    }, { passive: false });
  }

  /* ---------- Effects ---------- */
  function addP(x, y, vx, vy, g, life, col, sz) { particles.push({ x: x, y: y, vx: vx, vy: vy, g: g, life: life, max: life, col: col, sz: sz || 1 }); }
  function spawnFx(type, tx, ty) {
    var cx = tx * T + 8, cy = ty * T + 8, i;
    if (type === 'dig') for (i = 0; i < 9; i++) addP(cx + (Math.random() - .5) * 8, cy + 2, (Math.random() - .5) * 40, -30 - Math.random() * 30, 180, 0.5, i % 2 ? '#a0734a' : '#cb9e72', 2);
    else if (type === 'water') for (i = 0; i < 10; i++) addP(cx + (Math.random() - .5) * 10, cy - 12 - Math.random() * 4, (Math.random() - .5) * 8, 10 + Math.random() * 20, 160, 0.45, i % 2 ? '#7ec8e3' : '#c4f0fa', 1);
    else if (type === 'splash') for (i = 0; i < 12; i++) addP(cx + (Math.random() - .5) * 10, cy, (Math.random() - .5) * 50, -40 - Math.random() * 30, 200, 0.55, i % 2 ? '#c4f0fa' : '#ffffff', 1);
    else if (type === 'plant') for (i = 0; i < 7; i++) addP(cx + (Math.random() - .5) * 8, cy + 2, (Math.random() - .5) * 24, -20 - Math.random() * 20, 80, 0.6, i % 2 ? '#8fdb82' : '#ffe08a', 1);
    else if (type === 'cut') for (i = 0; i < 9; i++) addP(cx + (Math.random() - .5) * 8, cy, (Math.random() - .5) * 50, -25 - Math.random() * 25, 140, 0.55, i % 2 ? '#6fbf6a' : '#8fdb82', 2);
    else if (type === 'harvest') for (i = 0; i < 12; i++) addP(cx + (Math.random() - .5) * 8, cy - 2, (Math.random() - .5) * 40, -30 - Math.random() * 30, 90, 0.8, i % 3 ? '#ffe08a' : '#ffffff', 1);
  }
  function addFloat(x, y, text, col) { floats.push({ x: x, y: y, text: text, col: col || '#fff', life: 1.3, max: 1.3 }); }

  /* ---------- Update ---------- */
  function update(dt) {
    actCd = Math.max(0, actCd - dt);
    var busy = UI.blocking();
    var mv = busy ? { x: 0, y: 0 } : Input.move();
    P.update(dt, mv);
    L.Animals.update(dt);
    if (!busy) {
      var held = Input.keys.Space || Input.keys.KeyJ || useHeld || (mouse.down && mouse.active);
      if (useQueued || held) {
        if (actCd <= 0) {
          var t = activeTile();
          if (mouse.active && !inReach(t.x, t.y)) { if (useQueued) UI.toast('ไกลเกินไป เดินเข้าไปใกล้อีกนิด'); }
          else useTool(t.x, t.y);
          useQueued = false;
        } else if (!held) { /* คิวไว้ใช้ทันทีเมื่อคูลดาวน์หมด */ }
      }
    } else useQueued = false;
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = floats.length - 1; i >= 0; i--) { var f = floats[i]; f.life -= dt; f.y -= 12 * dt; if (f.life <= 0) floats.splice(i, 1); }
  }

  /* ---------- Render ---------- */
  function render() {
    var s = L.state, mapW = C.W * T, mapH = C.H * T;
    camX = vw >= mapW ? (mapW - vw) / 2 : Math.max(0, Math.min(mapW - vw, P.x - vw / 2));
    camY = vh >= mapH ? (mapH - vh) / 2 : Math.max(0, Math.min(mapH - vh, P.y - 6 - vh / 2));
    camX = Math.round(camX * scale) / scale; camY = Math.round(camY * scale) / scale;

    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#8cc46a'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(scale, 0, 0, scale, -camX * scale, -camY * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(Wd.ground, 0, 0);

    var x0 = Math.max(0, Math.floor(camX / T) - 1), x1 = Math.min(C.W - 1, Math.ceil((camX + vw) / T) + 1);
    var y0 = Math.max(0, Math.floor(camY / T) - 1), y1 = Math.min(C.H - 1, Math.ceil((camY + vh) / T) + 1);
    var x, y, k;

    // ประกายน้ำ
    ctx.fillStyle = '#ffffff';
    for (var wi = 0; wi < Wd.waterTiles.length; wi++) {
      var wt = Wd.waterTiles[wi];
      if (wt[0] < x0 || wt[0] > x1 || wt[1] < y0 || wt[1] > y1) continue;
      var h = wt[0] * 31 + wt[1] * 17, ph = (time * 0.6 + (h % 100) / 100) % 1;
      if (ph < 0.14) ctx.fillRect(wt[0] * T + 2 + (h % 11), wt[1] * T + 3 + ((h * 7) % 10), ph < 0.07 ? 2 : 1, 1);
    }

    // ดินพรวน
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      k = y * C.W + x; var so = s.soil[k]; if (!so) continue;
      var m = 0;
      if (s.soil[k - C.W]) m |= 1; if (x < C.W - 1 && s.soil[k + 1]) m |= 2; if (s.soil[k + C.W]) m |= 4; if (x > 0 && s.soil[k - 1]) m |= 8;
      ctx.drawImage(S.soil(so.w, m), x * T, y * T);
    }

    // ช่องที่เลือก (ไฮไลต์พื้นก่อนวาดของ เพื่อไม่บังพืช)
    var cur = null;
    if (!UI.blocking()) {
      var ct = activeTile(), tool = L.TOOLS[s.tool];
      if (Wd.inb(ct.x, ct.y)) {
        var pv = F.preview(tool.id, ct.x, ct.y), reach = mouse.active ? inReach(ct.x, ct.y) : true;
        cur = { x: ct.x, y: ct.y, pv: pv, reach: reach, good: pv.ok && reach };
        ctx.globalAlpha = (0.55 + Math.sin(time * 6) * 0.15) * 0.45;
        ctx.fillStyle = cur.good ? '#fff6a8' : (pv.text ? '#ff8a8a' : '#ffffff');
        ctx.fillRect(ct.x * T, ct.y * T, T, T); ctx.globalAlpha = 1;
      }
    }

    // เรียงตามความลึก
    var list = [], i;
    for (i = 0; i < Wd.objects.length; i++) {
      var o = Wd.objects[i];
      if (o.x > camX + vw + 32 || o.x + o.spr.width < camX - 32 || o.sortY < camY - 8 || o.sortY - o.spr.height > camY + vh + 8) continue;
      list.push({ y: o.sortY, o: o });
    }
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      k = y * C.W + x;
      if (s.crops[k]) list.push({ y: (y + 1) * T - 2, crop: s.crops[k], x: x, ty: y, k: k });
      else if (s.weeds[k] !== undefined) list.push({ y: (y + 1) * T - 3, weed: s.weeds[k], x: x, ty: y });
    }
    L.state.animals.forEach(function (a) { if (a.x > camX - 16 && a.x < camX + vw + 16 && a.y > camY - 8 && a.y < camY + vh + 24) list.push({ y: a.y, animal: a }); });
    list.push({ y: P.y, player: true });
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.o) ctx.drawImage(it.o.spr, it.o.x, it.o.y);
      else if (it.crop) {
        var st = F.cropStage(it.crop);
        ctx.drawImage(S.crop(it.crop.id, st), it.x * T, it.ty * T - 8);
        if (st === 3) { var ph2 = (time * 1.6 + it.k * 0.37) % 2; if (ph2 < 0.5) { var sx = it.x * T + 11, sy = it.ty * T - 3; ctx.fillStyle = ph2 < 0.25 ? '#ffffff' : '#ffe08a'; ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1); } }
      }
      else if (it.animal) drawAnimal(it.animal);
      else if (it.weed !== undefined) ctx.drawImage(S.weed(it.weed), it.x * T, it.ty * T);
      else drawPlayer();
    }

    // ควันปล่องบ้าน
    for (i = 0; i < 3; i++) {
      var tt = (time * 0.35 + i / 3) % 1;
      ctx.globalAlpha = (1 - tt) * 0.65; ctx.fillStyle = '#ffffff';
      var sz = 2 + Math.round(tt * 3);
      ctx.fillRect(Math.round(167 + Math.sin(tt * 6 + i) * 2), Math.round(14 - tt * 20), sz, sz);
    }
    ctx.globalAlpha = 1;

    // เส้นขอบเคอร์เซอร์เลือกช่อง + tooltip
    if (cur) {
      ctx.globalAlpha = 0.95; ctx.strokeStyle = cur.good ? '#ffffff' : (cur.pv.text ? '#e0566a' : '#ffffffaa'); ctx.lineWidth = 1;
      ctx.strokeRect(cur.x * T + 0.5, cur.y * T + 0.5, T - 1, T - 1); ctx.globalAlpha = 1;
      var d = F.describe(cur.x, cur.y), txt = (d ? d + (cur.pv.text ? ' · ' : '') : '') + (cur.pv.text || '');
      if (!cur.reach && txt) txt = 'ไกลเกินไป';
      UI.hint(txt, (!cur.pv.text && cur.reach) ? true : (cur.pv.ok && cur.reach));
    } else UI.hint('', true);

    // อนุภาค
    for (i = 0; i < particles.length; i++) {
      var p = particles[i]; ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5); ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    }
    ctx.globalAlpha = 1;

    // ตัวหนังสือลอย (วาดในพิกัดหน้าจอให้คมชัด)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = '800 ' + Math.round(4.6 * scale) + 'px Sarabun, "Noto Sans Thai", Tahoma, sans-serif';
    ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, scale * 1.2);
    for (i = 0; i < floats.length; i++) {
      var f = floats[i], fx = (f.x - camX) * scale, fy = (f.y - camY) * scale;
      ctx.globalAlpha = Math.min(1, f.life / f.max * 2);
      ctx.strokeStyle = '#5b3f2c'; ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.col; ctx.fillText(f.text, fx, fy);
    }
    ctx.globalAlpha = 1;
  }

  function drawAnimal(a) {
    var fr = a.moving ? Math.floor(a.t * 5) % 2 : 0, bob = Math.sin(time * 3 + a.id) * 0.6;
    ctx.drawImage(S.animal(a.type, fr, a.dir < 0), Math.round(a.x - 8), Math.round(a.y - 14));
    var iy = Math.round(a.y - 24 + bob), ix = Math.round(a.x - 4);
    if (a.heartT > 0) ctx.drawImage(S.indicator('heart'), ix, iy - Math.round((1.4 - a.heartT) * 4));
    else if (!a.fed) ctx.drawImage(S.indicator('hungry'), ix, iy);
    else if (a.items.length) ctx.drawImage(S.indicator('ready'), ix, iy);
  }

  function drawPlayer() {
    var px = Math.round(P.x - 8), py = Math.round(P.y - 21);
    ctx.drawImage(S.player[P.dir][P.frame], px, py);
    if (P.act > 0) {
      var t = 1 - P.act / 0.24, d = L.DIRS[P.dir], id = P.actTool;
      var icon = id === 'seeds' ? S.seedIcon(L.state.seedSel) : S.toolIcon(id);
      var ang = (t * 2 - 1) * 0.9 * (P.dir === 2 ? -1 : 1);
      ctx.save();
      ctx.translate(Math.round(P.x + d[0] * 9), Math.round(P.y - 9 + d[1] * 7));
      ctx.rotate(ang);
      ctx.drawImage(icon, -8, -13);
      ctx.restore();
    }
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts; time += dt;
    try { update(dt); render(); } catch (err) { console.error(err); }
    requestAnimationFrame(loop);
  }

  // เปิดให้ทดสอบ/ดีบัก
  L.game = { update: update, render: render, useTool: useTool, interact: interact, selectTool: selectTool, sleep: sleep, camera: function () { return { x: camX, y: camY, scale: scale }; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window.LBV);
