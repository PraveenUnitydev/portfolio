/* ════════════════════════════════════════════════════════
   hero-scene.js — a drafting table of the work

   Six wireframe objects on one ground grid, all generated in
   code (no model files):
     vehicles    SUV with overall dimensions
     industry    factory with a turning gear
     simulation  robot arm tracing its path
     maths       a ripple surface plotted in a bounding box
     XR          headset
     games       controller

   Needs three.js (r128).
════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var stage  = document.getElementById('stage');
  var canvas = document.getElementById('scene3d');
  if (!stage || !canvas || !window.THREE) return;
  var T = THREE;

  var renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  } catch (err) {
    stage.classList.add('no-gl');
    return;
  }

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PAPER = 0xe8ecf0;
  var INK   = 0x1d3f7a;
  var RED   = 0xc8281d;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  var scene  = new T.Scene();
  scene.fog  = new T.Fog(PAPER, 10, 30);
  var camera = new T.PerspectiveCamera(24, 1, 0.1, 80);

  /* ── helpers ───────────────────────────────────────── */
  function sp(c, n) { return (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / n); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(t) { return Math.max(0, Math.min(1, t)); }

  function group(x, y, z, s, ry) {
    var g = new T.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s || 1);
    g.rotation.y = ry || 0;
    scene.add(g);
    return g;
  }
  function lines(parent, segs, color, opacity) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(segs), 3));
    var m = new T.LineBasicMaterial({ color: color, transparent: true, opacity: opacity, fog: true });
    var l = new T.LineSegments(g, m);
    parent.add(l);
    return l;
  }
  function seg(arr, a, b) { arr.push(a[0], a[1], a[2], b[0], b[1], b[2]); }
  function poly(arr, pts, closed) {
    for (var i = 0; i < pts.length - 1; i++) seg(arr, pts[i], pts[i + 1]);
    if (closed) seg(arr, pts[pts.length - 1], pts[0]);
  }
  function dashed(arr, a, b, dash) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var n = Math.max(1, Math.floor(len / (dash * 2)));
    for (var i = 0; i < n; i++) {
      var t0 = (i * 2) / (n * 2), t1 = (i * 2 + 1) / (n * 2);
      seg(arr,
        [a[0] + dx * t0, a[1] + dy * t0, a[2] + dz * t0],
        [a[0] + dx * t1, a[1] + dy * t1, a[2] + dz * t1]);
    }
  }
  function circleXY(cx, cy, z, r, n) {
    var p = [];
    for (var i = 0; i < n; i++) { var t = (i / n) * Math.PI * 2; p.push([cx + r * Math.cos(t), cy + r * Math.sin(t), z]); }
    return p;
  }
  function circleXZ(cx, y, cz, r, n) {
    var p = [];
    for (var i = 0; i < n; i++) { var t = (i / n) * Math.PI * 2; p.push([cx + r * Math.cos(t), y, cz + r * Math.sin(t)]); }
    return p;
  }
  function chaikin(pts, it) {
    for (var k = 0; k < it; k++) {
      var o = [];
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = pts[(i + 1) % pts.length];
        o.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]]);
        o.push([0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]);
      }
      pts = o;
    }
    return pts;
  }

  /* ── ground grid ───────────────────────────────────── */
  (function () {
    var grid = [];
    for (var x = -8; x <= 8.001; x += 0.5) seg(grid, [x, 0, -6], [x, 0, 6]);
    for (var z = -6; z <= 6.001; z += 0.5) seg(grid, [-8, 0, z], [8, 0, z]);
    lines(scene, grid, INK, 0.15);

    // XYZ triad at the front-left corner
    var O = [1.6, 0, 3.7];
    [[[1, 0, 0], 0xc8281d], [[0, 1, 0], 0x2f8f56], [[0, 0, 1], 0x2b57c9]].forEach(function (ax) {
      lines(scene, [O[0], O[1], O[2], O[0] + ax[0][0], O[1] + ax[0][1], O[2] + ax[0][2]], ax[1], 0.95);
    });
  }());

  /* ══════════════════════════════════════════════════════
     VEHICLES — compact SUV lofted from cross-sections
  ══════════════════════════════════════════════════════ */
  var car = group(-1.32, 0, 1.43, 0.72, 0.62);
  var HL = 2.15, HW = 0.91, ROOF = 1.70, WB = 1.35, WR = 0.36;
  var CAR_DIMS = { zL: 2.3, zW: 1.28, xH: -2.7 };

  (function buildCar() {
    function bodyBottom(x) { return 0.26 + 0.20 * Math.pow(Math.abs(x) / HL, 4); }
    function bodyTop(x) {
      if (x > 0) return 1.04 - 0.30 * Math.pow(clamp01((x - 1.1) / 1.05), 2);
      return 1.06 - 0.14 * Math.pow(clamp01((-x - 1.55) / 0.6), 2);
    }
    function bodyHalfWidth(x) { return HW * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / HL, 4)), 0.25); }
    function roofLine(x) {
      var belt = bodyTop(x);
      if (x > 0.5)  return lerp(belt, ROOF, clamp01((0.98 - x) / 0.48));
      if (x > -1.78) { var u = (x + 0.6) / 1.2; return ROOF - 0.035 * u * u; }
      return lerp(ROOF - 0.03, belt, clamp01((-1.78 - x) / 0.22));
    }

    var body = [], bodyLong = [], K = 48, NS = 26, prev = null, i;
    for (i = 0; i <= NS; i++) {
      var x = -HL + (i / NS) * (2 * HL);
      var a = bodyHalfWidth(x), yb = bodyBottom(x), yt = bodyTop(x);
      var b = (yt - yb) / 2, yc = (yt + yb) / 2, ring = [];
      for (var j = 0; j < K; j++) {
        var th = (j / K) * Math.PI * 2;
        ring.push([x, yc + b * sp(Math.sin(th), 4), a * sp(Math.cos(th), 4)]);
      }
      if (i > 0 && i < NS) poly(body, ring, true);
      if (prev) for (var k = 0; k < K; k += 4) seg(bodyLong, prev[k], ring[k]);
      prev = ring;
    }
    lines(car, body, INK, 0.34);
    lines(car, bodyLong, INK, 0.72);

    var glass = [], glassLong = [], K2 = 24, prevG = null;
    for (var gx = 0.98; gx >= -2.0; gx -= 0.186) {
      var belt = bodyTop(gx), top = roofLine(gx), h = top - belt, arc = [];
      for (var m = 0; m <= K2; m++) {
        var t = (m / K2) * Math.PI;
        arc.push([gx, belt + h * Math.pow(Math.sin(t), 0.66), 0.76 * sp(Math.cos(t), 3)]);
      }
      poly(glass, arc, false);
      if (prevG) for (var q = 0; q <= K2; q += 4) seg(glassLong, prevG[q], arc[q]);
      prevG = arc;
    }
    lines(car, glass, INK, 0.42);
    lines(car, glassLong, INK, 0.85);

    var wheels = [];
    [[WB, 0.80], [WB, -0.80], [-WB, 0.80], [-WB, -0.80]].forEach(function (w) {
      var cx = w[0], cz = w[1], out = cz > 0 ? 1 : -1;
      [0.11, -0.11].forEach(function (dz) {
        var c = [];
        for (var n = 0; n < 36; n++) { var t = (n / 36) * Math.PI * 2; c.push([cx + WR * Math.cos(t), WR + WR * Math.sin(t), cz + dz]); }
        poly(wheels, c, true);
      });
      var rim = [];
      for (var n = 0; n < 30; n++) { var t = (n / 30) * Math.PI * 2; rim.push([cx + 0.22 * Math.cos(t), WR + 0.22 * Math.sin(t), cz + 0.11 * out]); }
      poly(wheels, rim, true);
      for (var s = 0; s < 5; s++) {
        var ta = (s / 5) * Math.PI * 2 + 0.3;
        seg(wheels, [cx + 0.05 * Math.cos(ta), WR + 0.05 * Math.sin(ta), cz + 0.11 * out],
                    [cx + 0.22 * Math.cos(ta), WR + 0.22 * Math.sin(ta), cz + 0.11 * out]);
      }
      for (var d = 0; d < 36; d += 6) {
        var td = (d / 36) * Math.PI * 2;
        seg(wheels, [cx + WR * Math.cos(td), WR + WR * Math.sin(td), cz + 0.11],
                    [cx + WR * Math.cos(td), WR + WR * Math.sin(td), cz - 0.11]);
      }
    });
    lines(car, wheels, INK, 0.7);

    var cabin = [], DZ = 0.40;
    var seatProfile = [[0.28, 0.50], [-0.28, 0.50], [-0.44, 1.12], [-0.34, 1.14], [-0.20, 0.62], [0.28, 0.62]];
    [DZ - 0.24, DZ + 0.24].forEach(function (z) {
      poly(cabin, seatProfile.map(function (p) { return [p[0], p[1], z]; }), true);
    });
    seatProfile.forEach(function (p) { seg(cabin, [p[0], p[1], DZ - 0.24], [p[0], p[1], DZ + 0.24]); });
    var wheelC = [0.62, 1.0, DZ], v = [0.38, 0.92, 0], sw = [];
    for (var sn = 0; sn < 40; sn++) {
      var st = (sn / 40) * Math.PI * 2, r = 0.19;
      sw.push([wheelC[0] + r * Math.sin(st) * v[0], wheelC[1] + r * Math.sin(st) * v[1], wheelC[2] + r * Math.cos(st)]);
    }
    poly(cabin, sw, true);
    seg(cabin, wheelC, [0.92, 0.80, DZ]);
    poly(cabin, [[0.95, 0.95, -0.7], [1.02, 1.02, -0.2], [1.02, 1.02, 0.7], [0.95, 0.95, 0.74]], false);
    lines(car, cabin, INK, 0.55);

    // measurements
    var dim = [];
    function tick(p, dir, s) {
      seg(dim, [p[0] - dir[0] * s, p[1] - dir[1] * s, p[2] - dir[2] * s], [p[0] + dir[0] * s, p[1] + dir[1] * s, p[2] + dir[2] * s]);
    }
    var zL = CAR_DIMS.zL, zW = CAR_DIMS.zW, xH = CAR_DIMS.xH;
    seg(dim, [-HL, 0, zL], [HL, 0, zL]);
    tick([-HL, 0, zL], [0, 0, 1], 0.12); tick([HL, 0, zL], [0, 0, 1], 0.12);
    dashed(dim, [-HL, 0, HW], [-HL, 0, zL + 0.12], 0.06);
    dashed(dim, [HL, 0, HW], [HL, 0, zL + 0.12], 0.06);
    seg(dim, [-WB, 0, zW], [WB, 0, zW]);
    tick([-WB, 0, zW], [0, 0, 1], 0.1); tick([WB, 0, zW], [0, 0, 1], 0.1);
    dashed(dim, [-WB, 0, 0.92], [-WB, 0, zW + 0.1], 0.06);
    dashed(dim, [WB, 0, 0.92], [WB, 0, zW + 0.1], 0.06);
    seg(dim, [xH, 0, 0], [xH, ROOF, 0]);
    tick([xH, 0, 0], [1, 0, 0], 0.12); tick([xH, ROOF, 0], [1, 0, 0], 0.12);
    dashed(dim, [-1.75, ROOF, 0], [xH + 0.12, ROOF, 0], 0.06);
    // seat reference point
    var H = [-0.18, 0.60, DZ], hp = [];
    for (var hn = 0; hn < 24; hn++) { var ht = (hn / 24) * Math.PI * 2; hp.push([H[0] + 0.08 * Math.cos(ht), H[1] + 0.08 * Math.sin(ht), H[2]]); }
    poly(dim, hp, true);
    seg(dim, [H[0] - 0.14, H[1], H[2]], [H[0] + 0.14, H[1], H[2]]);
    seg(dim, [H[0], H[1] - 0.14, H[2]], [H[0], H[1] + 0.14, H[2]]);
    lines(car, dim, RED, 0.92);
  }());

  /* ══════════════════════════════════════════════════════
     INDUSTRY — sawtooth-roof factory, chimney, gear
  ══════════════════════════════════════════════════════ */
  var factory = group(-4.36, 0, -0.95, 0.6, 0.4);
  (function buildFactory() {
    var a = [], W = 2.5, D = 1.3, WH = 1.2;
    var rectBot = [[-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D]];
    var rectTop = [[-W, WH, -D], [W, WH, -D], [W, WH, D], [-W, WH, D]];
    poly(a, rectBot, true); poly(a, rectTop, true);
    for (var i = 0; i < 4; i++) seg(a, rectBot[i], rectTop[i]);
    for (var vx = -W + 1.25; vx < W - 0.1; vx += 1.25) { seg(a, [vx, 0, D], [vx, WH, D]); seg(a, [vx, 0, -D], [vx, WH, -D]); }

    // sawtooth roof: four teeth, vertical glazing on the left of each
    var TW = (2 * W) / 4;
    for (var t = 0; t < 4; t++) {
      var x0 = -W + t * TW, x1 = x0 + TW, hh = WH + 0.7;
      [D, -D].forEach(function (z) { poly(a, [[x0, WH, z], [x0, hh, z], [x1, WH, z]], false); });
      seg(a, [x0, hh, -D], [x0, hh, D]);
      seg(a, [x0, WH, -D], [x0, WH, D]);
      for (var s = 1; s < 4; s++) {
        var xs = lerp(x0, x1, s / 4), ys = lerp(hh, WH, s / 4);
        seg(a, [xs, ys, -D], [xs, ys, D]);
      }
    }
    // windows and a door on the front wall
    for (var w = 0; w < 4; w++) {
      var wx = -W + 0.35 + w * 0.95;
      poly(a, [[wx, 0.5, D], [wx + 0.6, 0.5, D], [wx + 0.6, 0.98, D], [wx, 0.98, D]], true);
    }
    poly(a, [[1.75, 0, D], [2.3, 0, D], [2.3, 0.95, D], [1.75, 0.95, D]], true);

    // chimney
    var cx = 3.05, cz = -0.5, ch = 3.2, rings = 7;
    var prev = null;
    for (var r = 0; r <= rings; r++) {
      var y = (r / rings) * ch, rad = lerp(0.26, 0.17, r / rings);
      var ring = circleXZ(cx, y, cz, rad, 16);
      poly(a, ring, true);
      if (prev) for (var k = 0; k < 16; k += 2) seg(a, prev[k], ring[k]);
      prev = ring;
    }
    lines(factory, a, INK, 0.78);
  }());

  var gear = group(-2.16, 1.1, -2.52, 0.8, 0.2);
  (function buildGear() {
    var a = [], N = 12, Ro = 0.8, Rr = 0.62, outline = [];
    for (var i = 0; i < N; i++) {
      var p = (i / N) * Math.PI * 2, step = (Math.PI * 2) / N;
      [[0, Rr], [0.16, Ro], [0.5, Ro], [0.66, Rr]].forEach(function (q) {
        var ang = p + q[0] * step * 1.5;
        outline.push([q[1] * Math.cos(ang), q[1] * Math.sin(ang)]);
      });
    }
    [0.09, -0.09].forEach(function (z) { poly(a, outline.map(function (o) { return [o[0], o[1], z]; }), true); });
    for (var j = 0; j < outline.length; j += 2) seg(a, [outline[j][0], outline[j][1], 0.09], [outline[j][0], outline[j][1], -0.09]);
    [0.09, -0.09].forEach(function (z) {
      poly(a, circleXY(0, 0, z, 0.44, 32), true);
      poly(a, circleXY(0, 0, z, 0.18, 20), true);
      poly(a, circleXY(0, 0, z, 0.08, 14), true);
    });
    for (var s = 0; s < 6; s++) {
      var sa = (s / 6) * Math.PI * 2;
      [0.09, -0.09].forEach(function (z) { seg(a, [0.18 * Math.cos(sa), 0.18 * Math.sin(sa), z], [0.44 * Math.cos(sa), 0.44 * Math.sin(sa), z]); });
    }
    lines(gear, a, INK, 0.8);
  }());

  /* ══════════════════════════════════════════════════════
     MATHS — a ripple surface in a plotting box
  ══════════════════════════════════════════════════════ */
  var plot = group(0.52, 0, -4.43, 0.85, 0.2);
  var PS = 3.2, PH = 1.7, PN = 24;
  var surface;
  (function buildPlot() {
    var a = [], h = PS / 2;
    var floor = [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]];
    var top   = [[-h, PH, -h], [h, PH, -h], [h, PH, h], [-h, PH, h]];
    poly(a, floor, true);
    for (var i = 0; i < 4; i++) seg(a, floor[i], top[i]);
    lines(plot, a, INK, 0.8);

    var faint = [];
    poly(faint, top, true);
    for (var g = 1; g < 4; g++) {
      var f = -h + (g / 4) * PS;
      seg(faint, [f, 0, -h], [f, 0, h]); seg(faint, [-h, 0, f], [h, 0, f]);
    }
    lines(plot, faint, INK, 0.28);

    // tick marks along the front edge
    var ticks = [];
    for (var tk = 0; tk <= 8; tk++) {
      var tx = -h + (tk / 8) * PS;
      seg(ticks, [tx, 0, h], [tx, 0, h + (tk % 2 === 0 ? 0.14 : 0.08)]);
    }
    for (var tz = 0; tz <= 8; tz++) {
      var zz = -h + (tz / 8) * PS;
      seg(ticks, [h, 0, zz], [h + (tz % 2 === 0 ? 0.14 : 0.08), 0, zz]);
    }
    lines(plot, ticks, INK, 0.75);

    surface = lines(plot, new Array(2 * (PN + 1) * PN * 6), INK, 0.9);
    surface.frustumCulled = false;
  }());
  function updateSurface(t) {
    var pos = surface.geometry.attributes.position.array, idx = 0;
    var h = PS / 2, x, z, i, j;
    function f(px, pz) {
      var r = Math.sqrt(px * px + pz * pz);
      return 0.82 + 0.62 * Math.exp(-0.45 * r) * Math.cos(2.6 * r - t * 1.3);
    }
    for (j = 0; j <= PN; j++) {
      z = -h + (j / PN) * PS;
      for (i = 0; i < PN; i++) {
        var x0 = -h + (i / PN) * PS, x1 = -h + ((i + 1) / PN) * PS;
        pos[idx++] = x0; pos[idx++] = f(x0, z); pos[idx++] = z;
        pos[idx++] = x1; pos[idx++] = f(x1, z); pos[idx++] = z;
      }
    }
    for (i = 0; i <= PN; i++) {
      x = -h + (i / PN) * PS;
      for (j = 0; j < PN; j++) {
        var z0 = -h + (j / PN) * PS, z1 = -h + ((j + 1) / PN) * PS;
        pos[idx++] = x; pos[idx++] = f(x, z0); pos[idx++] = z0;
        pos[idx++] = x; pos[idx++] = f(x, z1); pos[idx++] = z1;
      }
    }
    surface.geometry.attributes.position.needsUpdate = true;
  }

  /* ══════════════════════════════════════════════════════
     SIMULATION — robot arm tracing its path
  ══════════════════════════════════════════════════════ */
  var robot = group(3.29, 0, -0.38, 0.75, 0);
  var L1 = 1.15, L2 = 1.0, L3 = 0.38, BASE_H = 0.55, REACH = 2.1;
  var armLines, traceLines;
  var TRACE_N = 150;
  (function buildRobot() {
    var a = [];
    // working area on the floor
    var reach = circleXZ(0, 0, 0, REACH, 72);
    for (var i = 0; i < reach.length; i += 2) seg(a, reach[i], reach[(i + 1) % reach.length]);
    // base
    var prev = null;
    [0, 0.14, 0.3].forEach(function (y) {
      var ring = circleXZ(0, y, 0, 0.34, 20);
      poly(a, ring, true);
      if (prev) for (var k = 0; k < 20; k += 4) seg(a, prev[k], ring[k]);
      prev = ring;
    });
    var turret = circleXZ(0, BASE_H, 0, 0.22, 16);
    poly(a, turret, true);
    for (var k2 = 0; k2 < 16; k2 += 4) seg(a, prev[k2 * 20 / 16 | 0], turret[k2]);
    lines(robot, a, INK, 0.75);

    armLines = lines(robot, new Array(520), INK, 0.9);
    armLines.frustumCulled = false;

    var tg = new T.BufferGeometry();
    tg.setAttribute('position', new T.BufferAttribute(new Float32Array((TRACE_N - 1) * 6), 3));
    tg.setAttribute('color',    new T.BufferAttribute(new Float32Array((TRACE_N - 1) * 6), 3));
    traceLines = new T.LineSegments(tg, new T.LineBasicMaterial({ vertexColors: true }));
    traceLines.frustumCulled = false;
    robot.add(traceLines);
  }());

  function armPose(t) {
    var yaw = 0.8 * Math.sin(0.55 * t);
    var a1  = 0.95 + 0.28 * Math.sin(0.9 * t + 1.3);
    var a2  = -0.95 + 0.4 * Math.sin(0.7 * t + 0.4);
    var d = [Math.cos(yaw), 0, Math.sin(yaw)];
    var u = [-Math.sin(yaw), 0, Math.cos(yaw)];
    function at(p, len, ang) {
      return [p[0] + len * Math.cos(ang) * d[0], p[1] + len * Math.sin(ang), p[2] + len * Math.cos(ang) * d[2]];
    }
    var p0 = [0, BASE_H, 0];
    var p1 = at(p0, L1, a1);
    var p2 = at(p1, L2, a1 + a2);
    var p3 = [p2[0], p2[1] - L3, p2[2]];
    return { d: d, u: u, p0: p0, p1: p1, p2: p2, p3: p3 };
  }
  function put(arr, i, a, b) {
    arr[i++] = a[0]; arr[i++] = a[1]; arr[i++] = a[2];
    arr[i++] = b[0]; arr[i++] = b[1]; arr[i++] = b[2];
    return i;
  }
  function putBox(arr, i, a, b, w) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l; dy /= l; dz /= l;
    var rx = 0, ry = 1, rz = 0;
    if (Math.abs(dy) > 0.95) { rx = 1; ry = 0; }
    var ux = dy * rz - dz * ry, uy = dz * rx - dx * rz, uz = dx * ry - dy * rx;
    var ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    var c = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    var A = [], B = [];
    for (var k = 0; k < 4; k++) {
      var sx = ux * c[k][0] * w + vx * c[k][1] * w, sy = uy * c[k][0] * w + vy * c[k][1] * w, sz = uz * c[k][0] * w + vz * c[k][1] * w;
      A.push([a[0] + sx, a[1] + sy, a[2] + sz]);
      B.push([b[0] + sx, b[1] + sy, b[2] + sz]);
    }
    for (k = 0; k < 4; k++) {
      i = put(arr, i, A[k], A[(k + 1) % 4]);
      i = put(arr, i, B[k], B[(k + 1) % 4]);
      i = put(arr, i, A[k], B[k]);
    }
    return i;
  }
  function putRing(arr, i, p, d, n) {
    var pts = [];
    for (var k = 0; k < 16; k++) {
      var t = (k / 16) * Math.PI * 2, c = Math.cos(t) * n, s = Math.sin(t) * n;
      pts.push([p[0] + c * d[0], p[1] + s, p[2] + c * d[2]]);
    }
    for (k = 0; k < 16; k++) i = put(arr, i, pts[k], pts[(k + 1) % 16]);
    return i;
  }

  var traceBuf = [];
  function updateRobot(t, push) {
    var P = armPose(t);
    var arr = armLines.geometry.attributes.position.array, i = 0;
    i = putBox(arr, i, P.p0, P.p1, 0.1);
    i = putBox(arr, i, P.p1, P.p2, 0.08);
    i = putBox(arr, i, P.p2, P.p3, 0.05);
    i = putRing(arr, i, P.p0, P.d, 0.14);
    i = putRing(arr, i, P.p1, P.d, 0.12);
    i = putRing(arr, i, P.p2, P.d, 0.1);
    var f1 = [P.p3[0] + P.u[0] * 0.1, P.p3[1] - 0.12, P.p3[2] + P.u[2] * 0.1];
    var f2 = [P.p3[0] - P.u[0] * 0.1, P.p3[1] - 0.12, P.p3[2] - P.u[2] * 0.1];
    i = put(arr, i, P.p3, f1);
    i = put(arr, i, P.p3, f2);
    armLines.geometry.setDrawRange(0, i / 3);
    armLines.geometry.attributes.position.needsUpdate = true;
    if (push) traceBuf.push([P.p3[0], P.p3[1] - 0.12, P.p3[2]]);
    return P;
  }
  function updateTrace() {
    while (traceBuf.length > TRACE_N) traceBuf.shift();
    var pos = traceLines.geometry.attributes.position.array;
    var col = traceLines.geometry.attributes.color.array;
    var pr = 0xc8 / 255, pg = 0x28 / 255, pb = 0x1d / 255;
    var br = 0xe8 / 255, bg = 0xec / 255, bb = 0xf0 / 255;
    var n = traceBuf.length, i = 0;
    for (var k = 0; k < n - 1; k++) {
      var a = traceBuf[k], b = traceBuf[k + 1];
      pos[i] = a[0]; pos[i + 1] = a[1]; pos[i + 2] = a[2];
      pos[i + 3] = b[0]; pos[i + 4] = b[1]; pos[i + 5] = b[2];
      var ta = k / (TRACE_N - 1), tb = (k + 1) / (TRACE_N - 1);
      col[i]     = lerp(br, pr, ta); col[i + 1] = lerp(bg, pg, ta); col[i + 2] = lerp(bb, pb, ta);
      col[i + 3] = lerp(br, pr, tb); col[i + 4] = lerp(bg, pg, tb); col[i + 5] = lerp(bb, pb, tb);
      i += 6;
    }
    traceLines.geometry.setDrawRange(0, i / 3);
    traceLines.geometry.attributes.position.needsUpdate = true;
    traceLines.geometry.attributes.color.needsUpdate = true;
  }

  /* ══════════════════════════════════════════════════════
     XR — headset
  ══════════════════════════════════════════════════════ */
  var headset = group(1.04, 0.5, 4.9, 0.95, 0.5);
  (function buildHeadset() {
    var a = [], rings = [];
    function rr(w, h, z) {
      var p = [];
      for (var j = 0; j < 48; j++) { var th = (j / 48) * Math.PI * 2; p.push([(w / 2) * sp(Math.cos(th), 4.5), (h / 2) * sp(Math.sin(th), 4.5), z]); }
      return p;
    }
    for (var i = 0; i <= 5; i++) {
      var t = i / 5, ring = rr(lerp(1.5, 1.28, t), lerp(0.82, 0.7, t), lerp(0.42, -0.2, t));
      rings.push(ring); poly(a, ring, true);
      if (i > 0) for (var k = 0; k < 48; k += 4) seg(a, rings[i - 1][k], ring[k]);
    }
    // face cushion
    var foam = rr(1.2, 0.62, -0.36);
    poly(a, foam, true);
    for (var f = 0; f < 48; f += 6) seg(a, rings[5][f], foam[f]);
    // lenses
    [-0.36, 0.36].forEach(function (x) {
      poly(a, circleXY(x, 0, -0.2, 0.21, 28), true);
      poly(a, circleXY(x, 0, -0.2, 0.13, 20), true);
    });
    // front cameras
    [[-0.6, 0.2], [0.6, 0.2], [-0.32, -0.2], [0.32, -0.2]].forEach(function (c) { poly(a, circleXY(c[0], c[1], 0.42, 0.045, 12), true); });
    // head strap: around the back, plus an over-the-top strap
    var C = -0.95, ea = 0.74, ec = 0.8;
    [0.09, -0.09].forEach(function (y) {
      var p = [];
      for (var s = 0; s <= 28; s++) {
        var ang = lerp(1.12, Math.PI * 2 - 1.12, s / 28);
        p.push([ea * Math.sin(ang), y, C + ec * Math.cos(ang)]);
      }
      poly(a, p, false);
    });
    var top = [];
    for (var s2 = 0; s2 <= 20; s2++) {
      var bb = lerp(0.85, 2.7, s2 / 20);
      top.push([0, 0.88 * Math.sin(bb), C + 0.8 * Math.cos(bb) + 0.35]);
    }
    poly(a, top, false);
    lines(headset, a, INK, 0.78);
  }());

  /* ══════════════════════════════════════════════════════
     GAMES — controller
  ══════════════════════════════════════════════════════ */
  var pad = group(3.34, 0.5, 3.13, 1.0, 0.4);
  (function buildPad() {
    var a = [];
    var R = [[0, -0.40], [0.45, -0.43], [0.8, -0.38], [1.0, -0.2], [1.1, 0.1], [1.2, 0.5], [1.18, 0.72],
             [1.05, 0.78], [0.9, 0.62], [0.75, 0.32], [0.55, 0.2], [0.25, 0.17], [0, 0.17]];
    var left = R.slice(1, -1).reverse().map(function (p) { return [-p[0], p[1]]; });
    var outline = chaikin(R.concat(left), 3);
    var layers = [[0, 0.94], [0.12, 1.0], [0.24, 0.98], [0.32, 0.9]];
    var prev = null;
    layers.forEach(function (L) {
      var pts = outline.map(function (p) { return [p[0] * L[1], L[0], (p[1] - 0.1) * L[1] + 0.1]; });
      poly(a, pts, true);
      if (prev) for (var k = 0; k < pts.length; k += 6) seg(a, prev[k], pts[k]);
      prev = pts;
    });
    var Y = 0.32;
    function circ(cx, cz, r, y) { poly(a, circleXZ(cx, y || Y, cz, r, 20), true); }
    // thumbsticks
    [[-0.55, -0.08], [0.3, 0.27]].forEach(function (s) {
      circ(s[0], s[1], 0.17); circ(s[0], s[1], 0.11, Y + 0.06); circ(s[0], s[1], 0.11, Y + 0.12);
      for (var k = 0; k < 20; k += 5) {
        var an = (k / 20) * Math.PI * 2;
        seg(a, [s[0] + 0.11 * Math.cos(an), Y + 0.06, s[1] + 0.11 * Math.sin(an)], [s[0] + 0.11 * Math.cos(an), Y + 0.12, s[1] + 0.11 * Math.sin(an)]);
      }
    });
    // face buttons
    [[0, -0.15], [0, 0.15], [-0.15, 0], [0.15, 0]].forEach(function (o) { circ(0.55 + o[0], -0.08 + o[1], 0.065); });
    // d-pad
    var L = 0.21, w = 0.07, dp = [[-w, -L], [w, -L], [w, -w], [L, -w], [L, w], [w, w], [w, L], [-w, L], [-w, w], [-L, w], [-L, -w], [-w, -w]];
    poly(a, dp.map(function (p) { return [-0.3 + p[0], Y, 0.27 + p[1]]; }), true);
    // centre buttons and guide
    circ(-0.13, -0.1, 0.04); circ(0.13, -0.1, 0.04); circ(0, -0.22, 0.06);
    // bumpers
    [-1, 1].forEach(function (sd) {
      var x0 = sd * 0.55, x1 = sd * 0.95;
      var A = [[x0, 0.26, -0.42], [x1, 0.26, -0.36], [x1, 0.4, -0.36], [x0, 0.4, -0.42]];
      poly(a, A, true);
      poly(a, A.map(function (p) { return [p[0], p[1], p[2] - 0.1]; }), true);
      for (var q = 0; q < 4; q++) seg(a, A[q], [A[q][0], A[q][1], A[q][2] - 0.1]);
    });
    lines(pad, a, INK, 0.8);
  }());

  /* projection lines under the floating objects */
  (function () {
    var a = [];
    [[headset, 0.5], [pad, 0.35]].forEach(function (o) {
      var g = o[0], p = g.position;
      dashed(a, [p.x, 0, p.z], [p.x, p.y - o[1], p.z], 0.07);
      var ring = circleXZ(p.x, 0, p.z, 0.55, 28);
      for (var i = 0; i < ring.length; i += 2) seg(a, ring[i], ring[(i + 1) % ring.length]);
    });
    lines(scene, a, INK, 0.5);
  }());

  /* ── HTML labels projected from 3D ─────────────────── */
  var labels = [];
  function addLabel(mm, parent, pos, cls) {
    var el = document.createElement('span');
    el.className = 'vlabel' + (cls ? ' ' + cls : '');
    stage.appendChild(el);
    labels.push({ el: el, mm: mm, parent: parent, pos: new T.Vector3(pos[0], pos[1], pos[2]) });
  }
  addLabel(4300, car, [0, 0, CAR_DIMS.zL + 0.02]);
  addLabel(2700, car, [0, 0, CAR_DIMS.zW + 0.02], 'vlabel--opt');
  addLabel(1700, car, [CAR_DIMS.xH, ROOF * 0.5, 0]);

  /* The dimension numbers follow the page language: 4,300 / 4.300 / 4 300. */
  function setLabelLocale(lang) {
    var loc = lang === 'zh' ? 'zh-CN' : (lang || 'en');
    var nf;
    try { nf = new Intl.NumberFormat(loc); } catch (e) { nf = new Intl.NumberFormat('en'); }
    for (var i = 0; i < labels.length; i++) labels[i].el.textContent = nf.format(labels[i].mm) + ' mm';
  }
  setLabelLocale(window.__pkLang || 'en');
  document.addEventListener('pk:lang', function (e) { setLabelLocale(e.detail.lang); });

  /* ── sizing, camera, render loop ───────────────────── */
  var W = 1, Hh = 1;
  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); Hh = Math.max(1, r.height);
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    camera.updateProjectionMatrix();
    draw(performance.now());
  }

  var target = new T.Vector3(0.1, -0.1, -0.1);
  var LOOK_MAX = 0.22;     // how far the view can turn either way, in radians
  var look = 0;            // eased turn the camera actually uses
  var lookTarget = 0;      // set by the cursor or a drag; stays put when the pointer leaves
  var tmp = new T.Vector3();
  var T0 = 3.2;
  var clock = T0;          // animation time in seconds; only advances while drawing
  var lastNow = 0;
  var lastSample = -1;

  // pre-fill the arm's trace so the path is visible from the first frame
  for (var pi = -TRACE_N; pi < 0; pi++) updateRobot(T0 + pi * 0.05, true);

  function draw(now) {
    // Time comes from the frames actually drawn, capped per frame, so pausing
    // (scrolled away, tab hidden) never makes the scene jump when it resumes.
    var dt = lastNow ? Math.min(0.05, Math.max(0, (now - lastNow) / 1000)) : 0;
    lastNow = now;
    if (!reduceMotion) clock += dt;
    var t = clock;
    // Ease toward the target so moving the pointer never snaps.
    look += (lookTarget - look) * (1 - Math.exp(-dt * 4));
    var aspect = W / Hh;
    var dist = Math.max(24 / Math.max(0.95, aspect), 17.4);
    var az = 0.62 + (reduceMotion ? 0 : Math.sin(t * 0.17) * 0.08) + look;
    var el = 0.5;
    camera.position.set(
      target.x + dist * Math.cos(el) * Math.sin(az),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    scene.fog.near = dist - 7;
    scene.fog.far  = dist + 14;

    if (!reduceMotion) {
      gear.rotation.z = -t * 0.45;
      headset.position.y = 0.5 + Math.sin(t * 0.9) * 0.09;
      headset.rotation.y = 0.5 + Math.sin(t * 0.35) * 0.5;
      pad.position.y = 0.5 + Math.sin(t * 0.8 + 1) * 0.09;
      pad.rotation.y = 0.4 + t * 0.32;
      var step = Math.floor(t / 0.05);
      updateSurface(t);
      if (step !== lastSample) { lastSample = step; updateRobot(t, true); updateTrace(); }
      else updateRobot(t, false);
    } else if (lastSample === -1) {
      lastSample = 0; updateSurface(t); updateRobot(t, false); updateTrace();
    }

    renderer.render(scene, camera);

    for (var i = 0; i < labels.length; i++) {
      var L = labels[i];
      tmp.copy(L.pos);
      L.parent.localToWorld(tmp);
      tmp.project(camera);
      var px = (tmp.x * 0.5 + 0.5) * W, py = (-tmp.y * 0.5 + 0.5) * Hh;
      L.el.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translate(-50%,-50%)';
    }
  }

  var running = false, visible = true, raf = 0;
  function loop(now) {
    if (!running) return;
    draw(now);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (reduceMotion || running || !visible || document.hidden) return;
    running = true; lastNow = 0; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      visible ? start() : stop();
    }, { threshold: 0 }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  window.addEventListener('resize', resize);
  // Turning the view: moving the mouse across the scene turns it, and so does
  // dragging sideways on a touch screen. Where it stops is where it stays, so
  // nothing resets when the pointer leaves.
  if (!reduceMotion) {
    var drag = null;
    function clampLook(v) { return Math.max(-LOOK_MAX, Math.min(LOOK_MAX, v)); }
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      drag = { id: e.pointerId, x: e.clientX, base: lookTarget };
    });
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      if (e.pointerType === 'touch') {
        if (drag && drag.id === e.pointerId) lookTarget = clampLook(drag.base + ((e.clientX - drag.x) / r.width) * 2 * LOOK_MAX);
      } else {
        lookTarget = clampLook((((e.clientX - r.left) / r.width) * 2 - 1) * LOOK_MAX);
      }
    });
    function endDrag(e) { if (drag && drag.id === e.pointerId) drag = null; }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
  }

  resize();
  start();
  stage.classList.add('is-ready');
}());
