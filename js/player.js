/* Little Bloom Valley — ผู้เล่น (เดิน ชนสิ่งกีดขวาง แอนิเมชัน) และ Input */
(function (L) {
  'use strict';
  var C = L.C, T = C.TILE;
  var DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]]; // ลง ขึ้น ซ้าย ขวา
  L.DIRS = DIRS;

  /* ---------- Input ---------- */
  var Input = L.Input = { keys: {}, joy: { x: 0, y: 0 }, lastDevice: 'kb' };
  Input.move = function () {
    var k = Input.keys, x = 0, y = 0;
    if (k.KeyA || k.ArrowLeft) x -= 1;
    if (k.KeyD || k.ArrowRight) x += 1;
    if (k.KeyW || k.ArrowUp) y -= 1;
    if (k.KeyS || k.ArrowDown) y += 1;
    if (!x && !y) { x = Input.joy.x; y = Input.joy.y; }
    var m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x: x, y: y };
  };
  window.addEventListener('blur', function () { Input.keys = {}; });

  /* ---------- Player ---------- */
  var P = L.Player = { x: 0, y: 0, dir: 0, t: 0, moving: false, frame: 0, act: 0, actTool: null, bump: 0 };

  P.reset = function (s) {
    P.x = s.player.x; P.y = s.player.y; P.dir = s.player.dir; P.t = 0; P.act = 0; P.moving = false;
  };

  function hits(nx, ny) {
    var pts = [[nx - 4, ny - 4], [nx + 4, ny - 4], [nx - 4, ny + 1], [nx + 4, ny + 1]];
    for (var i = 0; i < 4; i++) {
      if (L.World.blockedCell(Math.floor(pts[i][0] / T), Math.floor(pts[i][1] / T))) return true;
    }
    return false;
  }

  P.update = function (dt, mv) {
    var vx = mv.x, vy = mv.y;
    P.moving = !!(vx || vy);
    if (P.act > 0) P.act = Math.max(0, P.act - dt);
    if (P.moving) {
      // ทิศที่หัน
      if (Math.abs(vx) > Math.abs(vy) + 0.01) P.dir = vx < 0 ? 2 : 3;
      else if (Math.abs(vy) > Math.abs(vx) + 0.01) P.dir = vy < 0 ? 1 : 0;
      else { // เดินเฉียง 45°: คงทิศเดิมถ้ายังตรงกับแกนที่กด
        var okH = (P.dir === 2 && vx < 0) || (P.dir === 3 && vx > 0), okV = (P.dir === 1 && vy < 0) || (P.dir === 0 && vy > 0);
        if (!okH && !okV) P.dir = vx < 0 ? 2 : 3;
      }
      var sp = C.SPEED * dt, nx = P.x + vx * sp, ny = P.y + vy * sp;
      if (!hits(nx, P.y)) P.x = nx;
      if (!hits(P.x, ny)) P.y = ny;
      P.t += dt;
      P.frame = Math.floor(P.t / 0.13) % 4;
    } else { P.frame = 0; P.t = 0; }
    P.x = Math.max(8, Math.min(C.W * T - 8, P.x));
    P.y = Math.max(8, Math.min(C.H * T - 2, P.y));
  };

  /* tile ด้านหน้าตัวละคร (ช่องที่เครื่องมือจะทำงาน) */
  P.target = function () {
    var d = DIRS[P.dir];
    return { x: Math.floor(P.x / T) + d[0], y: Math.floor(P.y / T) + d[1] };
  };
  P.tile = function () { return { x: Math.floor(P.x / T), y: Math.floor(P.y / T) }; };
  P.face = function (tx, ty) {
    var dx = tx + 0.5 - P.x / T, dy = ty + 0.5 - (P.y / T - 0.2);
    if (Math.abs(dx) > Math.abs(dy)) P.dir = dx < 0 ? 2 : 3; else P.dir = dy < 0 ? 1 : 0;
  };
  P.save = function (s) { s.player.x = P.x; s.player.y = P.y; s.player.dir = P.dir; };
})(window.LBV);
