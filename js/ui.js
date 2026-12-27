/* Little Bloom Valley — UI (DOM overlay): top bar, hotbar, bag, toast, modal, touch controls */
(function (L) {
  'use strict';
  var C = L.C, UI = L.UI = { locked: false };
  var $ = function (id) { return document.getElementById(id); };
  var slots = [], H = {}, lastToast = '', lastToastAt = 0;

  UI.init = function (handlers) {
    H = handlers;
    $('i-coin').src = L.Sprites.url('coin', 'coin');

    // แถบเครื่องมือ
    var bar = $('hotbar');
    L.TOOLS.forEach(function (t, i) {
      var el = document.createElement('div');
      el.className = 'slot'; el.dataset.i = i;
      el.innerHTML = '<img alt=""><span class="key">' + (i + 1) + '</span><span class="count"></span>';
      if (t.id === 'seeds') {
        el.insertAdjacentHTML('beforeend', '<button class="arrow l" type="button" aria-label="เมล็ดก่อนหน้า">‹</button><button class="arrow r" type="button" aria-label="เมล็ดถัดไป">›</button>');
        el.querySelector('.arrow.l').addEventListener('pointerdown', function (e) { e.stopPropagation(); H.onSeed(-1); });
        el.querySelector('.arrow.r').addEventListener('pointerdown', function (e) { e.stopPropagation(); H.onSeed(1); });
      }
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); H.onSelectTool(i, true); });
      bar.appendChild(el); slots.push(el);
    });

    $('btn-bag').addEventListener('click', function () { UI.toggleBag(); });
    $('shop-close').addEventListener('click', function () { UI.closeShop(); });
    $('shop-sellall').addEventListener('click', sellAll);
    $('barn-close').addEventListener('click', function () { UI.closePanels(); });
    $('kitchen-close').addEventListener('click', function () { UI.closePanels(); });
    $('barn-feedall').addEventListener('click', function () { var r = L.Animals.feedAll(); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh(); });
    $('barn-collectall').addEventListener('click', function () { var r = L.Animals.collectAll(); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh(); });
    $('bag-close').addEventListener('click', function () { UI.toggleBag(false); });
    $('btn-help').addEventListener('click', function () { UI.showIntro(true); });
    $('intro-go').addEventListener('click', function () { $('intro').classList.add('hidden'); if (H.onStart) H.onStart(); });

    // ปุ่มสัมผัส
    var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || /[?&]touch=1/.test(location.search);
    if (touch) { $('touch').classList.remove('hidden'); document.body.classList.add('touch'); }
    var use = $('btn-use');
    use.addEventListener('pointerdown', function (e) { e.preventDefault(); H.onUse(true); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { use.addEventListener(ev, function () { H.onUse(false); }); });
    $('btn-interact').addEventListener('pointerdown', function (e) { e.preventDefault(); H.onInteract(); });
    initJoystick();
    UI.bindBag();
    UI.refresh();
  };

  function initJoystick() {
    var joy = $('joy'), knob = $('joy-knob'), active = null, R = 42;
    function setVec(e) {
      var r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, m = Math.hypot(dx, dy);
      if (m > R) { dx = dx / m * R; dy = dy / m * R; m = R; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      var dz = 0.18;
      L.Input.joy.x = Math.abs(dx / R) < dz ? 0 : dx / R;
      L.Input.joy.y = Math.abs(dy / R) < dz ? 0 : dy / R;
    }
    function end() { active = null; knob.style.transform = ''; L.Input.joy.x = 0; L.Input.joy.y = 0; }
    joy.addEventListener('pointerdown', function (e) { active = e.pointerId; joy.setPointerCapture(e.pointerId); L.Input.lastDevice = 'touch'; setVec(e); e.preventDefault(); });
    joy.addEventListener('pointermove', function (e) { if (active === e.pointerId) setVec(e); });
    joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  }

  /* ---------- ข้อมูลบนจอ ---------- */
  function meter(id, val, max) { var el = $(id); el.style.width = Math.max(0, Math.min(100, val / max * 100)) + '%'; return el; }
  UI.refresh = function () {
    var s = L.state; if (!s) return;
    $('v-day').textContent = s.day;
    $('v-season').textContent = L.SEASONS[s.season].name;
    $('v-money').textContent = s.money.toLocaleString('en-US'); moneyDelta();
    $('p-energy').classList.toggle('hidden', !C.ENERGY_DRAIN);
    var en = meter('m-energy', s.energy, C.ENERGY_MAX);
    en.className = 'fill energy' + (s.energy < 20 ? ' low' : s.energy < 50 ? ' mid' : '');
    $('v-energy').textContent = Math.ceil(s.energy);
    meter('m-water', s.water, L.maxWater()); $('v-water').textContent = s.water;

    L.TOOLS.forEach(function (t, i) {
      var el = slots[i], img = el.querySelector('img'), cnt = el.querySelector('.count');
      el.classList.toggle('sel', s.tool === i);
      if (t.id === 'seeds') {
        var d = L.CROP[s.seedSel], n = d ? L.Inv.count('seed:' + d.id) : 0;
        img.src = d ? L.Sprites.url('seed', d.id) : L.Sprites.url('seed', 'carrot');
        cnt.textContent = n; el.title = d ? 'เมล็ด' + d.name : 'เมล็ดพันธุ์';
        img.style.opacity = n > 0 ? 1 : 0.4;
      } else {
        img.src = L.Sprites.url('tool', t.id); el.title = t.name + ' — ' + t.desc; cnt.textContent = '';
      }
    });
    if (!$('bag').classList.contains('hidden')) renderBag();
    if (UI.shopOpen()) renderShop();
    if (UI.barnOpen()) renderBarn();
    if (UI.kitchenOpen()) renderKitchen();
  };

  /* ---------- กระเป๋า (Phase 3) ---------- */
  var tab = 'all', selKey = null, sortMode = 0, SORTS = ['ตามชนิด', 'ตามจำนวน', 'ตามมูลค่า'];
  function rarityOf(info) { return L.RARITY[info.rarity]; }
  function icon(info) { return L.Sprites.url(info.kind, info.id); }
  function sortStacks(arr) {
    var order = { crop: 0, prod: 0, food: 0, misc: 1, deco: 1, seed: 2 };
    arr.sort(function (a, b) {
      var A = a.info, B = b.info;
      if (sortMode === 1) return b.n - a.n || (A.name < B.name ? -1 : 1);
      if (sortMode === 2) return (B.sell * b.n) - (A.sell * a.n) || (A.name < B.name ? -1 : 1);
      return order[A.kind] - order[B.kind] || (A.name < B.name ? -1 : A.name > B.name ? 1 : 0) || B.q - A.q;
    });
  }
  function renderBag() {
    var s = L.state, grid = $('bag-grid'), det = $('bag-detail');
    var used = L.Inv.slotsUsed();
    $('bag-cap').textContent = 'ช่อง ' + used + '/' + L.invSlots();
    $('bag-money').textContent = s.money.toLocaleString('en-US');
    $('bag-value').textContent = L.Inv.value().toLocaleString('en-US');
    $('bag-sort').textContent = 'จัดเรียง: ' + SORTS[sortMode];
    Array.prototype.forEach.call(document.querySelectorAll('#bag-tabs button'), function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    if (tab === 'money') { renderLedger(grid, det); return; }

    var stacks = L.Inv.stacks().map(function (st) { st.info = L.Inv.info(st.key); return st; });
    sortStacks(stacks);
    var shown = stacks.filter(function (st) { var k = st.info.kind; return tab === 'all' || k === tab || (tab === 'misc' && k === 'deco') || (tab === 'crop' && (k === 'prod' || k === 'food')); });
    if (selKey && !s.inv[selKey]) selKey = null;
    grid.innerHTML = '';
    shown.forEach(function (st) {
      var el = document.createElement('div'); el.className = 'cell' + (st.key === selKey ? ' sel' : ''); el.title = st.info.name;
      el.innerHTML = '<img alt=""><span class="n">' + st.n + '</span>' + (st.info.q ? '<i class="qs q' + st.info.q + '"></i>' : '');
      el.querySelector('img').src = icon(st.info);
      el.addEventListener('click', function () { selKey = st.key; renderBag(); });
      grid.appendChild(el);
    });
    if (tab === 'all') for (var i = used; i < L.invSlots(); i++) { var e = document.createElement('div'); e.className = 'cell empty'; grid.appendChild(e); }
    else if (!shown.length) grid.innerHTML = '<div class="muted" style="grid-column:1/-1;text-align:center;padding:20px 0;opacity:.65;font-weight:700">ไม่มีของในหมวดนี้</div>';

    // รายละเอียด
    if (!selKey) { det.innerHTML = '<div class="muted">เลือกไอเทมเพื่อดูรายละเอียด</div>'; return; }
    var info = L.Inv.info(selKey), n = s.inv[selKey], r = rarityOf(info);
    det.innerHTML = '<img class="big" alt=""><h3></h3><div class="rar"></div><div class="row"><span>จำนวน</span><b>' + n + '</b></div>' +
      (info.sell <= 0 ? '<div class="row"><span>ราคาซื้อที่ร้าน</span><b>' + (info.buy || '-') + '</b></div>' : '<div class="row"><span>ราคาขาย/ชิ้น</span><b>' + info.sell + '</b></div><div class="row"><span>รวม</span><b>' + info.sell * n + '</b></div>') +
      '<div class="d" style="margin-top:6px;opacity:.8"></div><div class="btns"></div>';
    det.querySelector('img').src = icon(info);
    det.querySelector('h3').textContent = info.name + (info.q ? ' (' + L.QUALITY[info.q].name + ')' : '');
    var re = det.querySelector('.rar'); re.textContent = r.name; re.style.color = r.color;
    det.querySelector('.d').textContent = info.desc;
    var btns = det.querySelector('.btns');
    function btn(label, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); btns.appendChild(b); }
    if (info.kind === 'seed') btn('เลือกปลูก (ใส่ช่อง 6)', function () { L.state.seedSel = info.id; L.state.tool = L.TOOLS.length - 1; UI.toast('เลือก' + info.name + ' แล้ว'); UI.refresh(); });
    if (info.kind === 'food' && C.ENERGY_DRAIN) btn('กิน (+' + info.energy + ' พลังงาน)', function () { var r = L.Cooking.eat(info.id); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh(); });
    btn('ทิ้ง 1 ชิ้น', function () { L.Inv.take(selKey, 1); L.Farming.autoSelectSeed(); UI.refresh(); });
    if (n > 1) btn('ทิ้งทั้งหมด (' + n + ')', function () {
      var key = selKey;
      UI.confirm('ทิ้ง' + info.name + '?', 'ทิ้ง ' + n + ' ชิ้น จะเอากลับคืนไม่ได้', 'ทิ้งเลย', 'ยกเลิก', function () { L.Inv.take(key, L.state.inv[key] || 0); L.Farming.autoSelectSeed(); UI.refresh(); });
    });
  }
  function renderLedger(grid, det) {
    var s = L.state;
    grid.innerHTML = '<div id="ledger"><div class="bal">' + s.money.toLocaleString('en-US') + '</div></div>';
    var box = grid.firstChild;
    (s.ledger || []).forEach(function (e) {
      var row = document.createElement('div'); row.className = 'ent';
      row.innerHTML = '<span class="d">วันที่ ' + e.d + '</span><span class="t"></span><span class="' + (e.a > 0 ? 'pos' : 'neg') + '">' + (e.a > 0 ? '+' : '') + e.a + '</span>';
      row.querySelector('.t').textContent = e.t; box.appendChild(row);
    });
    det.innerHTML = '<div class="row"><span>เงินปัจจุบัน</span><b>' + s.money + '</b></div><div class="row"><span>มูลค่าผลผลิต</span><b>' + L.Inv.value() + '</b></div><div class="d" style="margin-top:8px;opacity:.75">ทุกการรับ/จ่ายเงินจะถูกบันทึกไว้ที่นี่ (40 รายการล่าสุด)</div>';
  }
  UI.toggleBag = function (force) {
    var el = $('bag'), open = force === undefined ? el.classList.contains('hidden') : force;
    el.classList.toggle('hidden', !open);
    if (open) renderBag();
  };
  UI.bindBag = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#bag-tabs button'), function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; renderBag(); }); });
    $('bag-sort').addEventListener('click', function () { sortMode = (sortMode + 1) % SORTS.length; renderBag(); });
  };

  /* ---------- ร้านค้า (Phase 4) ---------- */
  var shopTab = 'seed', qty = {};
  UI.shopOpen = function () { return !$('shop').classList.contains('hidden'); };
  UI.openShop = function () { UI.toggleBag(false); $('shop').classList.remove('hidden'); renderShop(); };
  UI.closeShop = function () { $('shop').classList.add('hidden'); };
  function sellAll() {
    var t = L.Shop.sellAllTotal();
    if (!t) { UI.toast('ไม่มีผลผลิตให้ขาย', 'warn'); return; }
    UI.confirm('ขายผลผลิตทั้งหมด?', 'ผลผลิตทุกชนิดในกระเป๋ารวมมูลค่า ' + t + ' เหรียญ', 'ขายเลย', 'ยกเลิก', function () {
      var r = L.Shop.sellAll(); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh();
    });
  }
  function coinImg() { return '<img alt="" src="' + L.Sprites.url('coin', 'coin') + '">'; }
  function renderShop() {
    var s = L.state, list = $('shop-list'), scroll = list.scrollTop;
    $('shop-money').innerHTML = 'เงิน <b>' + s.money.toLocaleString('en-US') + '</b> · ช่องกระเป๋า ' + L.Inv.slotsUsed() + '/' + L.invSlots();
    var tabs = $('shop-tabs'); tabs.innerHTML = '';
    L.Shop.CATS.forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c.name; b.className = c.id === shopTab ? 'on' : '';
      b.addEventListener('click', function () { shopTab = c.id; renderShop(); list.scrollTop = 0; }); tabs.appendChild(b);
    });
    $('shop-sellall').classList.toggle('hidden', shopTab !== 'sell');
    $('shop-info').textContent = shopTab === 'sell' ? 'มูลค่าผลผลิตทั้งหมด ' + L.Shop.sellAllTotal() : 'ราคาขายผักขึ้นกับคุณภาพ (เงิน ×1.25 · ทอง ×1.5)';
    list.innerHTML = '';
    var rows = [];
    if (shopTab === 'sell') {
      L.Shop.sellables().sort(function (a, b) { return a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.name < b.name ? -1 : 1; }).forEach(function (i) { rows.push({ sell: true, key: i.key, info: i }); });
      if (!rows.length) { list.innerHTML = '<div style="text-align:center;padding:30px 0;opacity:.65;font-weight:700">ไม่มีของที่ขายได้ในกระเป๋า<br>ลองปลูกผักแล้วเก็บเกี่ยวดูนะ</div>'; return; }
    } else rows = L.Shop.catalog(shopTab).map(function (it) { return { item: it }; });
    rows.forEach(function (r) {
      var el = document.createElement('div'), info = r.sell ? r.info : null, it = r.item;
      var key = r.sell ? r.key : (it.key || 'upg:' + it.upg), name = r.sell ? info.name + (info.q ? ' (' + L.QUALITY[info.q].name + ')' : '') : it.name;
      var have = r.sell ? s.inv[r.key] : (it.key ? L.Inv.count(it.key) : 0);
      var max = r.sell ? have : 99, single = !!(it && (it.upg));
      var n = single ? 1 : Math.max(1, Math.min(qty[key] || 1, max));
      var unit = r.sell ? info.sell : it.price, total = unit * n;
      var desc = r.sell ? info.desc : it.desc;
      var kind = r.sell ? info.kind : it.kind, id = r.sell ? info.id : it.id;
      el.className = 'srow';
      el.innerHTML = '<img alt=""><div class="inf"><b></b><div class="d"></div><div class="own"></div></div><div class="price"></div><div class="stepper"></div><button class="go primary" type="button"></button>';
      el.querySelector('img').src = L.Sprites.url(kind, id);
      el.querySelector('b').textContent = name; el.querySelector('.d').textContent = desc;
      el.querySelector('.own').textContent = single ? '' : 'มีอยู่ ' + have;
      el.querySelector('.price').innerHTML = coinImg() + (it && it.maxed ? '—' : total);
      var st = el.querySelector('.stepper'), go = el.querySelector('.go');
      if (!single) {
        st.innerHTML = '<button type="button">−</button><b>' + n + '</b><button type="button">+</button>';
        st.children[0].addEventListener('click', function () { qty[key] = Math.max(1, n - (n > 10 ? 10 : 1)); renderShop(); });
        st.children[2].addEventListener('click', function () { qty[key] = Math.min(max, n + (n >= 10 ? 10 : 1)); renderShop(); });
      }
      go.textContent = r.sell ? 'ขาย' : (it.maxed ? 'ครบแล้ว' : 'ซื้อ');
      if (!r.sell && !it.maxed && !L.Money.canAfford(total)) go.classList.add('dis');
      if (!r.sell && it.maxed) go.classList.add('dis');
      go.addEventListener('click', function () {
        var res = r.sell ? L.Shop.sell(r.key, n) : L.Shop.buy(it, n);
        UI.toast(res.text, res.ok ? 'good' : 'warn');
        if (res.ok) { qty[key] = 1; UI.refresh(); } else renderShop();
      });
      list.appendChild(el);
    });
    list.scrollTop = scroll;
  }

  /* ---------- โรงเลี้ยงสัตว์ + ครัว (Phase 5) ---------- */
  var barnTab = 'mine', barnFocus = null, ckQty = {};
  UI.barnOpen = function () { return !$('barn').classList.contains('hidden'); };
  UI.kitchenOpen = function () { return !$('kitchen').classList.contains('hidden'); };
  UI.panelOpen = function () { return UI.shopOpen() || UI.barnOpen() || UI.kitchenOpen(); };
  UI.closePanels = function () { UI.closeShop(); $('barn').classList.add('hidden'); $('kitchen').classList.add('hidden'); };
  UI.openBarn = function (focusId) { UI.toggleBag(false); UI.closePanels(); barnFocus = focusId || null; if (focusId) barnTab = 'mine'; $('barn').classList.remove('hidden'); renderBarn(); };
  UI.openKitchen = function () { UI.toggleBag(false); UI.closePanels(); $('kitchen').classList.remove('hidden'); renderKitchen(); };
  function heartsHtml(a) { var h = L.Animals.hearts(a); return '<span class="hearts">' + new Array(h + 1).join('♥') + '<i>' + new Array(11 - h).join('♥') + '</i></span>'; }
  function renderBarn() {
    var s = L.state, list = $('barn-list'), scroll = list.scrollTop;
    $('barn-cap').textContent = 'สัตว์ ' + s.animals.length + '/' + L.BARN_CAPACITY + ' · อาหารสัตว์ ' + L.Inv.count('misc:feed');
    var tabs = $('barn-tabs'); tabs.innerHTML = '';
    [['mine', 'สัตว์ของฉัน'], ['buy', 'ซื้อสัตว์']].forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = t[1]; b.className = t[0] === barnTab ? 'on' : '';
      b.addEventListener('click', function () { barnTab = t[0]; barnFocus = null; renderBarn(); list.scrollTop = 0; }); tabs.appendChild(b);
    });
    $('barn-feedall').style.display = $('barn-collectall').style.display = barnTab === 'mine' ? '' : 'none';
    var waiting = s.animals.reduce(function (n, a) { return n + a.items.length; }, 0), hungry = s.animals.filter(function (a) { return !a.fed; }).length;
    $('barn-info').textContent = barnTab === 'mine' ? 'หิว ' + hungry + ' ตัว · ผลผลิตรอเก็บ ' + waiting + ' ชิ้น' : 'ซื้อแล้วสัตว์จะออกไปเดินเล่นในทุ่งหญ้าทางใต้';
    list.innerHTML = '';
    if (barnTab === 'buy') {
      L.ANIMALS.forEach(function (d) {
        var p = L.PRODUCTS[d.prod], el = document.createElement('div'); el.className = 'srow';
        el.innerHTML = '<img alt=""><div class="inf"><b></b><div class="d"></div></div><div class="price"></div><button class="go primary" type="button">ซื้อ</button>';
        el.querySelector('img').src = L.Sprites.url('animal', d.id);
        el.querySelector('b').textContent = d.name; el.querySelector('.d').textContent = 'ให้' + p.name + ' ทุก ' + d.every + ' วัน (ขาย ' + p.sell + ') · ต้องให้อาหารทุกวัน';
        el.querySelector('.price').innerHTML = coinImg() + d.price;
        var go = el.querySelector('.go'); if (!L.Money.canAfford(d.price) || s.animals.length >= L.BARN_CAPACITY) go.classList.add('dis');
        go.addEventListener('click', function () { var r = L.Animals.buy(d.id); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh(); });
        list.appendChild(el);
      });
    } else if (!s.animals.length) {
      list.innerHTML = '<div style="text-align:center;padding:30px 0;opacity:.7;font-weight:700">ยังไม่มีสัตว์<br>ไปที่แท็บ "ซื้อสัตว์" ได้เลย</div>';
    } else {
      s.animals.forEach(function (a) {
        var d = L.ANIMAL[a.type], p = L.PRODUCTS[d.prod], el = document.createElement('div');
        el.className = 'srow' + (a.id === barnFocus ? ' focus' : '');
        el.innerHTML = '<img alt=""><div class="inf"><b></b><span class="tagr"></span><div class="d"></div><div class="own"></div></div><div class="btns2"></div>';
        el.querySelector('img').src = L.Sprites.url('animal', a.type);
        el.querySelector('b').textContent = a.name + ' (' + d.name + ')';
        var tag = el.querySelector('.tagr'); tag.textContent = a.fed ? 'อิ่มแล้ว' : 'หิว'; tag.className = 'tagr ' + (a.fed ? 'ok' : 'bad');
        el.querySelector('.d').innerHTML = 'ความสนิท ' + heartsHtml(a) + ' · ' + (a.items.length ? 'ผลผลิตรอเก็บ ' + p.name + ' ×' + a.items.length : (a.fed ? 'พรุ่งนี้อาจมีผลผลิต' : 'ให้อาหารเพื่อให้ผลิต'));
        var box = el.querySelector('.btns2');
        function act(label, fn, dis) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (dis) b.classList.add('dis'); b.addEventListener('click', function () { var r = fn(a); UI.toast(r.text, r.ok ? 'good' : 'warn'); UI.refresh(); }); box.appendChild(b); }
        act('ให้อาหาร', L.Animals.feed, a.fed); act('ลูบหัว', L.Animals.pet, a.petted); act('เก็บ', L.Animals.collect, !a.items.length);
        list.appendChild(el);
      });
    }
    list.scrollTop = scroll;
  }
  function renderKitchen() {
    var list = $('kitchen-list'), scroll = list.scrollTop;
    $('kitchen-cap').textContent = 'ทำอาหารแล้ว ' + L.state.stats.cooked + ' จาน';
    list.innerHTML = '';
    L.FOOD_LIST.forEach(function (f) {
      var max = L.Cooking.maxCraft(f), n = Math.max(1, Math.min(ckQty[f.id] || 1, Math.max(1, max))), el = document.createElement('div');
      el.className = 'srow';
      el.innerHTML = '<img alt=""><div class="inf"><b></b><div class="d"></div><div class="ings"></div></div><div class="stepper"></div><button class="go primary" type="button">ทำอาหาร</button>';
      el.querySelector('img').src = L.Sprites.url('food', f.id);
      el.querySelector('b').textContent = f.name + ' (มี ' + L.Inv.count('food:' + f.id) + ')';
      el.querySelector('.d').textContent = 'ขายได้ ' + f.sell + ' · ฟื้นพลังงาน ' + f.energy;
      var ings = el.querySelector('.ings');
      Object.keys(f.ing).forEach(function (b) {
        var info = L.Cooking.ingInfo(b), have = L.Inv.countAny(b), need = f.ing[b] * n, chip = document.createElement('span');
        chip.className = 'ing' + (have < need ? ' lack' : ''); chip.innerHTML = '<img alt="">' + info.name + ' ' + have + '/' + need;
        chip.querySelector('img').src = L.Sprites.url(info.kind, info.id); ings.appendChild(chip);
      });
      var st = el.querySelector('.stepper');
      st.innerHTML = '<button type="button">−</button><b>' + n + '</b><button type="button">+</button>';
      st.children[0].addEventListener('click', function () { ckQty[f.id] = Math.max(1, n - 1); renderKitchen(); });
      st.children[2].addEventListener('click', function () { ckQty[f.id] = Math.min(Math.max(1, max), n + 1); renderKitchen(); });
      var go = el.querySelector('.go'); if (max < n) go.classList.add('dis');
      go.addEventListener('click', function () { var r = L.Cooking.cook(f.id, n); UI.toast(r.text, r.ok ? 'good' : 'warn'); if (r.ok) ckQty[f.id] = 1; UI.refresh(); });
      list.appendChild(el);
    });
    list.scrollTop = scroll;
  }

  /* ---------- ตัวเลขเงินเปลี่ยน ---------- */
  var lastMoney = null;
  function moneyDelta() {
    var m = L.state.money;
    if (lastMoney !== null && m !== lastMoney) {
      var d = m - lastMoney, el = document.createElement('span');
      el.className = 'delta ' + (d > 0 ? 'pos' : 'neg'); el.textContent = (d > 0 ? '+' : '') + d;
      $('p-money').appendChild(el); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1400);
    }
    lastMoney = m;
  }

  /* ---------- Toast / Hint ---------- */
  UI.toast = function (text, kind) {
    var now = performance.now();
    if (text === lastToast && now - lastToastAt < 1400) return;
    lastToast = text; lastToastAt = now;
    var box = $('toasts'), el = document.createElement('div');
    el.className = 'toast ' + (kind || ''); el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(function () { el.style.opacity = 0; }, 2100);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2600);
  };
  var lastHint = '';
  UI.hint = function (text, ok) {
    var el = $('hint'), key = text + '|' + ok;
    if (key === lastHint) return; lastHint = key;
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text; el.classList.remove('hidden'); el.classList.toggle('bad', ok === false);
  };

  /* ---------- Modal / Fade / Intro ---------- */
  UI.confirm = function (title, text, yes, no, cb) {
    $('modal-title').textContent = title; $('modal-text').textContent = text;
    $('modal-yes').textContent = yes; $('modal-no').textContent = no;
    $('modal').classList.remove('hidden');
    function close(v) { $('modal').classList.add('hidden'); $('modal-yes').onclick = $('modal-no').onclick = null; if (v) cb(); }
    $('modal-yes').onclick = function () { close(true); };
    $('modal-no').onclick = function () { close(false); };
  };
  UI.modalOpen = function () { return !$('modal').classList.contains('hidden'); };
  UI.closeModal = function () { if (UI.modalOpen()) $('modal-no').click(); };

  UI.fade = function (msgDuring, work, done) {
    var f = $('fade'); UI.locked = true; f.textContent = '';
    f.classList.add('on');
    setTimeout(function () {
      var info = work();
      f.textContent = msgDuring;
      setTimeout(function () {
        f.classList.remove('on');
        setTimeout(function () { f.textContent = ''; UI.locked = false; if (done) done(info); }, 600);
      }, 900);
    }, 650);
  };

  UI.showIntro = function (isHelp) {
    $('intro').classList.remove('hidden');
    $('intro-go').textContent = isHelp ? 'กลับไปเล่น' : 'เริ่มเล่น';
  };
  UI.introOpen = function () { return !$('intro').classList.contains('hidden'); };

  UI.blocking = function () { return UI.locked || UI.panelOpen() || UI.modalOpen() || UI.introOpen() || !$('bag').classList.contains('hidden'); };
})(window.LBV);
