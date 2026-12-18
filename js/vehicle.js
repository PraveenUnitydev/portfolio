/* ════════════════════════════════════════════════════════
   vehicle.js — procedural wireframe vehicle with measurements

   A compact SUV lofted from cross-sections, drawn as line work
   on a ground grid, with the kind of annotations a vehicle
   architecture team uses: overall dimensions, wheelbase,
   seat reference point (SgRP), and an XYZ triad.

   No external assets. Needs three.js (r128).
════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var stage  = document.getElementById('stage');
  var canvas = document.getElementById('vehicle');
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
  scene.fog  = new T.Fog(PAPER, 9, 17);
  var camera = new T.PerspectiveCamera(24, 1, 0.1, 60);

  /* ── helpers ───────────────────────────────────────── */
  function sp(c, n) { return (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / n); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(t) { return Math.max(0, Math.min(1, t)); }

  function lineMesh(segs, color, opacity) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(segs), 3));
    var m = new T.LineBasicMaterial({ color: color, transparent: true, opacity: opacity, fog: true });
    var l = new T.LineSegments(g, m);
    scene.add(l);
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

  /* ── body dimensions (metres) ──────────────────────── */
  var HL = 2.15;           // half length
  var HW = 0.91;           // half width
  var ROOF = 1.70;
  var WB = 1.35;           // half wheelbase
  var WR = 0.36;           // wheel radius

  function bodyBottom(x) { return 0.26 + 0.20 * Math.pow(Math.abs(x) / HL, 4); }
  function bodyTop(x) {
    if (x > 0) return 1.04 - 0.30 * Math.pow(clamp01((x - 1.1) / 1.05), 2);
    return 1.06 - 0.14 * Math.pow(clamp01((-x - 1.55) / 0.6), 2);
  }
  function bodyHalfWidth(x) {
    return HW * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / HL, 4)), 0.25);
  }
  function roofLine(x) {
    var belt = bodyTop(x);
    if (x > 0.5)  return lerp(belt, ROOF, clamp01((0.98 - x) / 0.48));
    if (x > -1.78) { var u = (x + 0.6) / 1.2; return ROOF - 0.035 * u * u; }
    return lerp(ROOF - 0.03, belt, clamp01((-1.78 - x) / 0.22));
  }

  /* ── lower body: rings + longitudinal lines ────────── */
  var body = [], bodyLong = [];
  var K = 48, NS = 26;
  var prev = null;
  for (var i = 0; i <= NS; i++) {
    var x  = -HL + (i / NS) * (2 * HL);
    var a  = bodyHalfWidth(x), yb = bodyBottom(x), yt = bodyTop(x);
    var b  = (yt - yb) / 2, yc = (yt + yb) / 2;
    var ring = [];
    for (var j = 0; j < K; j++) {
      var th = (j / K) * Math.PI * 2;
      ring.push([x, yc + b * sp(Math.sin(th), 4), a * sp(Math.cos(th), 4)]);
    }
    if (i > 0 && i < NS) poly(body, ring, true);
    if (prev) for (var k = 0; k < K; k += 4) seg(bodyLong, prev[k], ring[k]);
    prev = ring;
  }
  lineMesh(body, INK, 0.34);
  lineMesh(bodyLong, INK, 0.72);

  /* ── greenhouse: arcs from beltline over the roof ──── */
  var glass = [], glassLong = [];
  var K2 = 24;
  var prevG = null;
  for (var gx = 0.98; gx >= -2.0; gx -= 0.186) {
    var belt = bodyTop(gx), top = roofLine(gx), h = top - belt;
    var arc = [];
    for (var m = 0; m <= K2; m++) {
      var t = (m / K2) * Math.PI;
      arc.push([gx, belt + h * Math.pow(Math.sin(t), 0.66), 0.76 * sp(Math.cos(t), 3)]);
    }
    poly(glass, arc, false);
    if (prevG) for (var q = 0; q <= K2; q += 4) seg(glassLong, prevG[q], arc[q]);
    prevG = arc;
  }
  lineMesh(glass, INK, 0.42);
  lineMesh(glassLong, INK, 0.85);

  /* ── wheels ────────────────────────────────────────── */
  var wheels = [];
  [[WB, 0.80], [WB, -0.80], [-WB, 0.80], [-WB, -0.80]].forEach(function (w) {
    var cx = w[0], cz = w[1], out = cz > 0 ? 1 : -1;
    [0.11, -0.11].forEach(function (dz) {
      var c = [];
      for (var n = 0; n < 36; n++) {
        var t = (n / 36) * Math.PI * 2;
        c.push([cx + WR * Math.cos(t), WR + WR * Math.sin(t), cz + dz]);
      }
      poly(wheels, c, true);
    });
    var rim = [], rim2 = [];
    for (var n = 0; n < 30; n++) {
      var t = (n / 30) * Math.PI * 2;
      rim.push([cx + 0.22 * Math.cos(t), WR + 0.22 * Math.sin(t), cz + 0.11 * out]);
    }
    poly(wheels, rim, true);
    for (var s = 0; s < 5; s++) {
      var ta = (s / 5) * Math.PI * 2 + 0.3;
      seg(wheels,
        [cx + 0.05 * Math.cos(ta), WR + 0.05 * Math.sin(ta), cz + 0.11 * out],
        [cx + 0.22 * Math.cos(ta), WR + 0.22 * Math.sin(ta), cz + 0.11 * out]);
    }
    // tyre tread edge between faces
    for (var d = 0; d < 36; d += 6) {
      var td = (d / 36) * Math.PI * 2;
      seg(wheels,
        [cx + WR * Math.cos(td), WR + WR * Math.sin(td), cz + 0.11],
        [cx + WR * Math.cos(td), WR + WR * Math.sin(td), cz - 0.11]);
    }
  });
  lineMesh(wheels, INK, 0.7);

  /* ── interior: seat, steering wheel ────────────────── */
  var cabin = [];
  var DZ = 0.40;   // driver lateral position
  var seatProfile = [[0.28, 0.50], [-0.28, 0.50], [-0.44, 1.12], [-0.34, 1.14], [-0.20, 0.62], [0.28, 0.62]];
  [DZ - 0.24, DZ + 0.24].forEach(function (z) {
    poly(cabin, seatProfile.map(function (p) { return [p[0], p[1], z]; }), true);
  });
  seatProfile.forEach(function (p) {
    seg(cabin, [p[0], p[1], DZ - 0.24], [p[0], p[1], DZ + 0.24]);
  });
  var wheelC = [0.62, 1.0, DZ];
  var nrm = [-0.92, 0.38, 0], v = [0.38, 0.92, 0];
  var sw = [];
  for (var sn = 0; sn < 40; sn++) {
    var st = (sn / 40) * Math.PI * 2, r = 0.19;
    sw.push([
      wheelC[0] + r * Math.sin(st) * v[0],
      wheelC[1] + r * Math.sin(st) * v[1],
      wheelC[2] + r * Math.cos(st)
    ]);
  }
  poly(cabin, sw, true);
  seg(cabin, wheelC, [0.92, 0.80, DZ]);
  // dashboard line
  poly(cabin, [[0.95, 0.95, -0.7], [1.02, 1.02, -0.2], [1.02, 1.02, 0.7], [0.95, 0.95, 0.74]], false);
  lineMesh(cabin, INK, 0.55);

  /* ── ground grid ───────────────────────────────────── */
  var grid = [];
  for (var gxi = -3.5; gxi <= 3.5001; gxi += 0.5) seg(grid, [gxi, 0, -2.5], [gxi, 0, 2.5]);
  for (var gzi = -2.5; gzi <= 2.5001; gzi += 0.5) seg(grid, [-3.5, 0, gzi], [3.5, 0, gzi]);
  lineMesh(grid, INK, 0.16);

  /* ── measurements (redline) ────────────────────────── */
  var dim = [];
  function tick(p, dir, s) {
    seg(dim, [p[0] - dir[0] * s, p[1] - dir[1] * s, p[2] - dir[2] * s],
             [p[0] + dir[0] * s, p[1] + dir[1] * s, p[2] + dir[2] * s]);
  }
  // overall length
  var zL = 2.3;
  seg(dim, [-HL, 0, zL], [HL, 0, zL]);
  tick([-HL, 0, zL], [0, 0, 1], 0.12); tick([HL, 0, zL], [0, 0, 1], 0.12);
  dashed(dim, [-HL, 0, HW], [-HL, 0, zL + 0.12], 0.06);
  dashed(dim, [HL, 0, HW], [HL, 0, zL + 0.12], 0.06);
  // wheelbase
  var zW = 1.28;
  seg(dim, [-WB, 0, zW], [WB, 0, zW]);
  tick([-WB, 0, zW], [0, 0, 1], 0.1); tick([WB, 0, zW], [0, 0, 1], 0.1);
  dashed(dim, [-WB, 0, 0.92], [-WB, 0, zW + 0.1], 0.06);
  dashed(dim, [WB, 0, 0.92], [WB, 0, zW + 0.1], 0.06);
  // overall height
  var xH = -2.7;
  seg(dim, [xH, 0, 0], [xH, ROOF, 0]);
  tick([xH, 0, 0], [1, 0, 0], 0.12); tick([xH, ROOF, 0], [1, 0, 0], 0.12);
  dashed(dim, [-1.75, ROOF, 0], [xH + 0.12, ROOF, 0], 0.06);
  // overall width
  var xWd = 2.75;
  seg(dim, [xWd, 0, -HW], [xWd, 0, HW]);
  tick([xWd, 0, -HW], [1, 0, 0], 0.12); tick([xWd, 0, HW], [1, 0, 0], 0.12);
  dashed(dim, [HL * 0.97, 0, -HW], [xWd + 0.12, 0, -HW], 0.06);
  dashed(dim, [HL * 0.97, 0, HW], [xWd + 0.12, 0, HW], 0.06);
  // seat reference point
  var H = [-0.18, 0.60, DZ];
  var hp = [];
  for (var hn = 0; hn < 24; hn++) {
    var ht = (hn / 24) * Math.PI * 2;
    hp.push([H[0] + 0.08 * Math.cos(ht), H[1] + 0.08 * Math.sin(ht), H[2]]);
  }
  poly(dim, hp, true);
  seg(dim, [H[0] - 0.14, H[1], H[2]], [H[0] + 0.14, H[1], H[2]]);
  seg(dim, [H[0], H[1] - 0.14, H[2]], [H[0], H[1] + 0.14, H[2]]);
  lineMesh(dim, RED, 0.92);

  /* ── XYZ triad ─────────────────────────────────────── */
  var O = [3.1, 0, -1.7];
  [[[1, 0, 0], 0xc8281d], [[0, 1, 0], 0x2f8f56], [[0, 0, 1], 0x2b57c9]].forEach(function (ax) {
    lineMesh([O[0], O[1], O[2], O[0] + ax[0][0] * 0.8, O[1] + ax[0][1] * 0.8, O[2] + ax[0][2] * 0.8], ax[1], 0.95);
  });

  /* ── HTML labels projected from 3D ─────────────────── */
  var labels = [];
  function addLabel(text, pos, cls) {
    var el = document.createElement('span');
    el.className = 'vlabel' + (cls ? ' ' + cls : '');
    el.textContent = text;
    stage.appendChild(el);
    labels.push({ el: el, lead: cls === 'vlabel--lead', pos: new T.Vector3(pos[0], pos[1], pos[2]) });
  }
  addLabel('4,300 mm', [0, 0, zL + 0.02]);
  addLabel('2,700 mm', [0, 0, zW + 0.02]);
  addLabel('1,700 mm', [xH, ROOF * 0.5, 0]);
  addLabel('1,820 mm', [xWd, 0, 0]);
  addLabel('Seat reference point', [H[0], H[1] + 0.14, H[2]], 'vlabel--lead');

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

  var target = new T.Vector3(0, 0.72, 0.15);
  var pointer = 0;
  var tmp = new T.Vector3();

  function draw(now) {
    var aspect = W / Hh;
    var dist = 8.7 * Math.max(1, 1.95 / aspect);
    var az = 0.62 + (reduceMotion ? 0 : Math.sin(now * 0.00018) * 0.2) + pointer * 0.25;
    var el = 0.26;
    camera.position.set(
      target.x + dist * Math.cos(el) * Math.sin(az),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    scene.fog.near = dist - 3.2;
    scene.fog.far  = dist + 5.5;
    renderer.render(scene, camera);

    for (var i = 0; i < labels.length; i++) {
      tmp.copy(labels[i].pos).project(camera);
      var px = (tmp.x * 0.5 + 0.5) * W, py = (-tmp.y * 0.5 + 0.5) * Hh;
      labels[i].el.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) ' +
        (labels[i].lead ? 'translate(18px,-170%)' : 'translate(-50%,-50%)');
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
    running = true; raf = requestAnimationFrame(loop);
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
  stage.addEventListener('pointermove', function (e) {
    var r = stage.getBoundingClientRect();
    pointer = ((e.clientX - r.left) / r.width) * 2 - 1;
  });
  stage.addEventListener('pointerleave', function () { pointer = 0; });

  resize();
  start();
  stage.classList.add('is-ready');
}());
