/* ===================== 第 2 章 · 色块：找到红色起降区 ===================== */
var LIGHT2 = [[{ gain: 1.3, grad: 0.15, gx: 0 }, '窗边（很亮）'], [{ gain: 0.85, grad: 0.1, gx: 0 }, '正常'], [{ gain: 0.45, grad: 0.1, gx: 0, shadow: [-200, -200, 0, 200, 0.55] }, '阴天 + 半边阴影']];
function sc2(L) { return fieldScene({ light: L, boxes: [[-45, 32, 60, 4, 0.15, [190, 50, 45]]], disks: [[48, -20, 6, [200, 45, 50]], [30, 25, 0.8, [200, 50, 45]], [-20, -28, 0.7, [200, 50, 45]], [-50, -10, 0.9, [200, 50, 45]], [12, 34, 0.8, [200, 50, 45]]] }); }
var C2 = cam({ x: 5, y: 2, h: 100, yaw: 10 });
function img2(k) {
  return memo('img2_' + k, function () {
    var S = sc2(LIGHT2[k][0]), im = VIS.render(S, C2, 160, 120, { noise: 3 }), tr = new Uint8Array(160 * 120);
    for (var i = 0; i < tr.length; i++) { var p = VIS.fromPix(C2, 160, 120, i % 160 + .5, ((i / 160) | 0) + .5), c = VIS.ground(S, p[0], p[1]); tr[i] = c[0] > 150 && c[1] < 80 ? 1 : 0; }
    im.truth = tr; return im;
  });
}
function iou(m, t) { var a = 0, b = 0, fp = 0; for (var i = 0; i < m.length; i++) { if (m[i] && t[i]) a++; if (m[i] || t[i]) b++; if (m[i] && !t[i]) fp++; } return { iou: a / Math.max(1, b), fp: fp }; }
function rgbM(im, P) { var m = new Uint8Array(im.w * im.h); for (var i = 0; i < m.length; i++) m[i] = im.rgb[i * 3] >= P.rmin && im.rgb[i * 3 + 1] <= P.gmax && im.rgb[i * 3 + 2] <= P.gmax ? 1 : 0; return m; }
function labM(im, P) { return VIS.labMask(im, [P.lmin, 100, P.amin, 127, -128, 127]); }
function worst2(P, fn) { var w = 1; for (var k = 0; k < 3; k++) w = Math.min(w, iou(fn(img2(k), P), img2(k).truth).iou); return w; }
function CH_3L(fn) {
  return function (g, W, H, P) {
    var bx = panels(W, H, 3, 30, 0.75);
    for (var k = 0; k < 3; k++) {
      var im = img2(k), m = fn ? fn(im, P) : null, key = 'c3l' + (fn ? fn.name : '') + k + JSON.stringify(P);
      var cv = memo(key, function () { return imgCanvas(im, m ? function (i) { return m[i] ? [CY[0], CY[1], CY[2], .75] : null; } : null); });
      var B = putImg(g, cv, { x: bx[k].x, y: bx[k].y, w: bx[k].w, h: bx[k].h - (fn ? 40 : 0) }, LIGHT2[k][1]);
      if (m) { var s = iou(m, im.truth); txt(g, '重合度 ' + Math.round(s.iou * 100) + '%   误报 ' + s.fp + ' 像素', B.ox, B.oy + B.h + 18, { c: s.iou >= .8 ? col('i') : col('j') }); }
    }
    txt(g, fn ? '青色：被阈值选中的像素。目标是场地上所有红色的东西（起降区、红胶带、红球、碎屑）。' : '同一块场地、同一个起降区，三种光照下拍到的画面', 10, H - 12, { c: col('text-muted') });
  };
}
var CH_RAW3 = CH_3L(null), CH_RGB3 = CH_3L(rgbM), CH_LAB3 = CH_3L(labM);
/* a–L 散点 */
var CH_LABSP = function (g, W, H) {
  var pts = memo('labsp', function () { var o = []; for (var k = 0; k < 3; k++) { var im = img2(k), L = VIS.toLab(im); for (var i = 0; i < im.truth.length; i += 3) o.push([L[i * 3 + 1], L[i * 3], im.truth[i], k, im.rgb[i * 3], im.rgb[i * 3 + 1], im.rgb[i * 3 + 2]]); } return o; });
  plot(g, { x: 0, y: 0, w: W, h: H - 30 }, { x0: -20, x1: 70, y0: 0, y1: 100, xl: 'a（红绿分量，正 = 偏红）', yl: 'L（亮度）', vl: [{ x: 10, c: '#21a7e0', dash: [6, 4] }], after: function (gg, X, Y) {
    pts.forEach(function (p) { gg.fillStyle = 'rgb(' + (p[4] | 0) + ',' + (p[5] | 0) + ',' + (p[6] | 0) + ')'; gg.globalAlpha = p[2] ? .9 : .35; gg.fillRect(X(p[0]) - 1.5, Y(p[1]) - 1.5, 3, 3); }); gg.globalAlpha = 1;
    txt(gg, 'a ≥ 10：这条竖线右边就是红的', X(11), Y(95), { c: '#21a7e0' });
  } });
  txt(g, '每个点是一个像素（三种光照放在一起），点的颜色就是像素本来的颜色', 10, H - 10, { c: col('text-muted') });
};
/* 形态学 */
function morphRes(P) {
  return memo('mor' + JSON.stringify(P), function () { var im = img2(1), m = labM(im, { amin: 10, lmin: 0 }); if (P.op) m = VIS.open(m, 160, 120); if (P.cl) m = VIS.close(m, 160, 120); var b = VIS.blobs(m, 160, 120, 1); return { m: m, b: b }; });
}
function padBlob(list) { var best = null; list.forEach(function (b) { if (Math.abs(b.cx - 80) < 30 && Math.abs(b.cy - 60) < 30 && (!best || b.n > best.n)) best = b; }); return best; }
function holes(m, b, labels) { /* 外接框里不属于这一块、又被它包住的像素数 */ var n = 0; for (var y = b.y; y < b.y + b.h; y++) { var row = []; for (var x = b.x; x < b.x + b.w; x++) row.push(labels[y * 160 + x] === b.id); var f = row.indexOf(true), l = row.lastIndexOf(true); for (var k = f; k <= l; k++) if (!row[k]) n++; } return n; }
var CH_MORPH = function (g, W, H, P) {
  var r = morphRes(P), bx = panels(W, H, 2, 50, 0.75), im = img2(1);
  putImg(g, memo('morImg', function () { return imgCanvas(im); }), bx[0], '原图（正常光照）');
  var pal = [[255, 80, 80], [80, 200, 255], [255, 200, 40], [140, 255, 120], [220, 120, 255], [255, 140, 200], [120, 255, 230]];
  var B = putImg(g, memo('morM' + JSON.stringify(P), function () { return imgCanvas(im, function (i) { var id = r.b.labels[i]; if (!id) return [0, 0, 0, .85]; var c = pal[(id - 1) % pal.length]; return [c[0], c[1], c[2], 1]; }); }), bx[1], '二值图，每个连通域一种颜色');
  var pb = padBlob(r.b.list), ho = pb ? holes(r.m, pb, r.b.labels) : 0;
  txt(g, '连通域 ' + r.b.list.length + ' 个' + (pb ? '   起降区内部的洞 ' + ho + ' 像素' : ''), 10, H - 32, { c: r.b.list.length === 2 && ho === 0 ? col('i') : col('text') });
  txt(g, (P.op ? '开运算 ✓  ' : '') + (P.cl ? '闭运算 ✓  ' : '') + '阈值：a ≥ 10', 10, H - 12, { c: col('text-muted') });
};
/* 连通域动画用的小图 */
var MINI = ['..........##..', '.###......##..', '.####.........', '..##.....#....', '.........##...', '...#......#...', '....#.........', '....#....####.', '.........#..#.', '.........####.'];
var CH_FLOOD = function (g, W, H, P) {
  var w = MINI[0].length, h = MINI.length, m = new Uint8Array(w * h); MINI.forEach(function (r, y) { for (var x = 0; x < w; x++) m[y * w + x] = r[x] === '#' ? 1 : 0; });
  var conn4 = P.conn === 4, lab = new Int32Array(w * h), order = [], id = 0;
  for (var s = 0; s < m.length; s++) { if (!m[s] || lab[s]) continue; id++; var q = [s]; lab[s] = id; while (q.length) { var p = q.shift(), x = p % w, y = (p / w) | 0; order.push([p, id]); for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; if (conn4 && dx && dy) continue; var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; var k = yy * w + xx; if (m[k] && !lab[k]) { lab[k] = id; q.push(k); } } } }
  var nShow = Math.round(P.k / 100 * order.length), shown = {}, curId = 0; for (var i = 0; i < nShow; i++) { shown[order[i][0]] = order[i][1]; curId = order[i][1]; }
  var cs = Math.min((W - 20) / w, (H - 70) / h), ox = (W - cs * w) / 2, oy = 10, pal = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#84cc16'];
  for (var y2 = 0; y2 < h; y2++) for (var x2 = 0; x2 < w; x2++) {
    var k2 = y2 * w + x2; g.fillStyle = m[k2] ? (shown[k2] ? pal[(shown[k2] - 1) % pal.length] : col('text-muted')) : col('bg'); g.fillRect(ox + x2 * cs + 1, oy + y2 * cs + 1, cs - 2, cs - 2);
    if (shown[k2] && cs > 22) txt(g, String(shown[k2]), ox + x2 * cs + cs / 2, oy + y2 * cs + cs / 2 + 5, { c: '#fff', al: 'center', b: 1 });
  }
  if (nShow > 0 && nShow < order.length) { var pc = order[nShow - 1][0]; g.strokeStyle = col('text'); g.lineWidth = 3; g.strokeRect(ox + (pc % w) * cs, oy + ((pc / w) | 0) * cs, cs, cs); }
  txt(g, (conn4 ? '4 邻域（只看上下左右）' : '8 邻域（斜着挨着也算）') + '：一共 ' + id + ' 个连通域；已经标到第 ' + curId + ' 个', 10, H - 30, { c: col('text') });
  txt(g, '灰色：还没被标记的目标像素；数字：属于第几个连通域', 10, H - 10, { c: col('text-muted') });
};
/* 形状特征筛选 */
function featBlobs() { return memo('feat', function () { var im = img2(1), m = VIS.close(VIS.open(labM(im, { amin: 10, lmin: 0 }), 160, 120), 160, 120); return VIS.blobs(m, 160, 120, 1).list; }); }
function featPass(b, P) { return b.n >= P.amin2 && b.elong <= P.emax; }
var CH_FEAT = function (g, W, H, P) {
  var im = img2(1), L = featBlobs(), wide = W > 700, bx = wide ? { x: 10, y: 10, w: W * 0.55, h: H - 20 } : { x: 10, y: 10, w: W - 20, h: H * 0.5 };
  var B = putImg(g, memo('featImg', function () { return imgCanvas(im); }), bx, '正常光照，阈值 + 开 + 闭之后的连通域');
  L.forEach(function (b, i) { var ok = featPass(b, P); g.strokeStyle = ok ? '#22c55e' : 'rgba(239,68,68,.9)'; g.lineWidth = ok ? 3 : 1.5; g.setLineDash(ok ? [] : [4, 3]); g.strokeRect(B.X(b.x), B.Y(b.y), b.w * B.s, b.h * B.s); g.setLineDash([]); tagLbl(g, '#' + (i + 1), B.X(b.x), B.Y(b.y) - 1, ok ? 'rgba(20,120,60,.9)' : 'rgba(150,40,40,.85)'); });
  var tx = wide ? W * 0.58 : 10, ty = wide ? 30 : H * 0.5 + 36;
  txt(g, '编号   像素数   长宽比   外接框填充率', tx, ty, { b: 1 });
  L.forEach(function (b, i) { var ok = featPass(b, P); txt(g, '#' + (i + 1) + '        ' + b.n + '         ' + f1(b.elong) + '          ' + f2(b.density) + (ok ? '   ✓ 保留' : ''), tx, ty + 22 * (i + 1), { c: ok ? col('i') : col('text-muted') }); });
  var keep = L.filter(function (b) { return featPass(b, P); });
  txt(g, '保留 ' + keep.length + ' 个', tx, ty + 22 * (L.length + 1) + 8, { b: 1, c: keep.length === 1 && keep[0].n > 500 ? col('i') : col('j') });
};
/* 像素 → 厘米 */
var CH_P2CM = function (g, W, H, P) {
  var C = cam({ x: -P.dx, y: -P.dy, h: P.h, yaw: P.yaw }), S = fieldScene({}), im = shot('p2cm', S, C, 160, 120, { noise: 2, ss: 1 });
  var b = memo('p2cmB' + JSON.stringify(P), function () { return VIS.findBlobs(im, [0, 100, 20, 127, 0, 127], { pix: 20, close: true }).list.sort(function (a, c) { return c.n - a.n; })[0]; });
  var bx = panels(W, H, 1, 76, 0.75)[0], B = putImg(g, memo('p2cmC' + JSON.stringify(P), function () { return imgCanvas(im); }), bx, '下视画面 160×120');
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(B.X(80), B.oy); g.lineTo(B.X(80), B.oy + B.h); g.moveTo(B.ox, B.Y(60)); g.lineTo(B.ox + B.w, B.Y(60)); g.stroke();
  if (!b) { txt(g, '画面里没有起降区', 10, H - 40, { c: col('j') }); return; }
  g.strokeStyle = '#ffd400'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(80), B.Y(60)); g.lineTo(B.X(b.cx), B.Y(b.cy)); g.stroke();
  var f = camF(160, 62), du = b.cx - 80, dv = b.cy - 60, right = du * P.h / f, fwd = -dv * P.h / f, ya = rad(P.yaw), east = right * Math.cos(ya) + fwd * Math.sin(ya), north = -right * Math.sin(ya) + fwd * Math.cos(ya);
  txt(g, '像素偏差 Δu = ' + f1(du) + '，Δv = ' + f1(dv) + '   →  机体系：右 ' + f1(right) + ' cm，前 ' + f1(fwd) + ' cm', 10, H - 52, { c: col('text') });
  txt(g, '转到场地坐标（偏航 ' + P.yaw + '°）：起降区在飞机东 ' + f1(east) + ' cm，北 ' + f1(north) + ' cm', 10, H - 30, { c: col('text') });
  txt(g, '真值：东 ' + f1(P.dx) + ' cm，北 ' + f1(P.dy) + ' cm', 10, H - 8, { c: Math.hypot(east - P.dx, north - P.dy) < 2 ? col('i') : col('j') });
};
/* 降落对准：视觉在环 */
function landRun(P) {
  return memo('land' + JSON.stringify(P), function () {
    var dt = 0.01, T = 6, x = -32, y = 24, vx = 0, vy = 0, ax = 0, ay = 0, S = fieldScene({ light: { gain: 0.9, grad: 0.1 } }), q = [], e = [0, 0], tCam = 0, out = { t: [], err: [], x: [], y: [], frames: [], ft: [], est: [] };
    for (var i = 0; i <= T / dt; i++) {
      var t = i * dt, roll = Math.atan(ax / 980), pitch = -Math.atan(ay / 980);
      if (t >= tCam - 1e-9) {
        tCam += 1 / P.fps;
        var C = { x: x, y: y, h: 100, yaw: 0, roll: roll, pitch: pitch, hfov: 62 }, im = VIS.render(S, C, 80, 60, { ss: 1, noise: 3, seed: i }), bl = VIS.findBlobs(im, [0, 100, 15, 127, 0, 127], { pix: 8, close: true }).list.sort(function (a, b) { return b.n - a.n; })[0];
        var meas = null; if (bl) { var c0 = P.comp ? { x: 0, y: 0, h: 100, roll: roll, pitch: pitch, hfov: 62 } : { x: 0, y: 0, h: 100, hfov: 62 }, p = VIS.fromPix(c0, 80, 60, bl.cx, bl.cy); meas = p; }
        q.push({ t: t + P.lat / 1000, m: meas });
        var u8 = new Uint8ClampedArray(im.rgb.length); for (var k = 0; k < u8.length; k++) u8[k] = im.rgb[k];
        out.frames.push({ w: 80, h: 60, rgb: u8, bl: bl }); out.ft.push(t);
      }
      while (q.length && q[0].t <= t + 1e-9) { var z = q.shift(); if (z.m) e = z.m; }
      var vsx = Math.max(-60, Math.min(60, P.kp * e[0])), vsy = Math.max(-60, Math.min(60, P.kp * e[1]));
      var nvx = vx + (vsx - vx) / 0.25 * dt, nvy = vy + (vsy - vy) / 0.25 * dt; ax = (nvx - vx) / dt; ay = (nvy - vy) / dt; vx = nvx; vy = nvy;
      x += vx * dt; y += vy * dt;
      if (i % 2 === 0) { out.t.push(t); out.err.push(Math.hypot(x, y)); out.x.push(x); out.y.push(y); out.est.push(Math.hypot(e[0], e[1])); }
    }
    var ts = null; for (var j = out.t.length - 1; j >= 0; j--) if (out.err[j] > 5) { ts = out.t[Math.min(out.t.length - 1, j + 1)]; break; }
    out.ts = ts === null ? 0 : ts; out.final = out.err[out.err.length - 1]; var mx = 0; out.err.forEach(function (v, k) { if (out.t[k] > 4) mx = Math.max(mx, v); }); out.tail = mx;
    return out;
  });
}
var _landKey = '', _landT0 = 0;
var CH_LAND = function (g, W, H, P) {
  var r = landRun(P), key = JSON.stringify(P), now = performance.now() / 1000;
  if (key !== _landKey) { _landKey = key; _landT0 = now; }
  var tp = Math.min(6, (now - _landT0) * 1.0); if (now - _landT0 > 7.5) _landT0 = now;
  var fi = 0; while (fi < r.ft.length - 1 && r.ft[fi + 1] <= tp) fi++;
  var fr = r.frames[fi], wide = W > 700, b1 = wide ? { x: 10, y: 10, w: W * 0.42, h: H * 0.55 } : { x: 10, y: 10, w: W * 0.5 - 15, h: H * 0.36 };
  var B = putImg(g, imgCanvas(fr), b1, '这一帧的画面（80×60）');
  if (fr.bl) { g.strokeStyle = '#ffd400'; g.lineWidth = 2; g.strokeRect(B.X(fr.bl.x), B.Y(fr.bl.y), fr.bl.w * B.s, fr.bl.h * B.s); }
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(B.X(40), B.oy); g.lineTo(B.X(40), B.oy + B.h); g.moveTo(B.ox, B.Y(30)); g.lineTo(B.ox + B.w, B.Y(30)); g.stroke();
  /* 俯视轨迹 */
  var b2 = wide ? { x: W * 0.46, y: 10, w: W * 0.52, h: H * 0.55 } : { x: W * 0.5 + 5, y: 10, w: W * 0.5 - 15, h: H * 0.36 }, s2 = Math.min(b2.w, b2.h) / 90, cx = b2.x + b2.w / 2, cy = b2.y + b2.h / 2;
  g.fillStyle = '#c4342a'; g.fillRect(cx - 20 * s2, cy - 20 * s2, 40 * s2, 40 * s2); g.strokeStyle = '#eee'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 6 * s2, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(33,199,255,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 5 * s2, 0, 7); g.stroke();
  var n = 0; while (n < r.t.length - 1 && r.t[n + 1] <= tp) n++;
  polyline(g, r.x.slice(0, n + 1).map(function (v, k) { return [cx + v * s2, cy - r.y[k] * s2]; }), '#f59e0b', 2);
  g.fillStyle = col('text'); g.beginPath(); g.arc(cx + r.x[n] * s2, cy - r.y[n] * s2, 5, 0, 7); g.fill();
  txt(g, '俯视：飞机轨迹（青圈 = 5 cm）', b2.x, b2.y + 14, { c: col('text-muted') });
  var b3 = { x: 0, y: b1.y + Math.max(b1.h, B.h + 24) + 10, w: W, h: H - (b1.y + Math.max(b1.h, B.h + 24) + 10) - 26 };
  if (b3.h > 90) plot(g, b3, { x0: 0, x1: 6, y0: 0, y1: 50, xl: '时间 s', yl: '离起降区中心 cm', hl: [{ y: 5, c: '#21a7e0' }], vl: [{ x: tp, c: col('text-muted'), dash: [2, 3] }], series: [{ x: r.t.slice(0, n + 1), y: r.err.slice(0, n + 1), c: '#f59e0b' }, { x: r.t.slice(0, n + 1), y: r.est.slice(0, n + 1), c: '#8b5cf6', w: 1.5, dash: [4, 3] }] });
  txt(g, '橙：真实偏差  紫虚线：视觉测到的偏差   ' + (tp >= 6 ? (r.ts < 3.5 && r.tail < 4 ? '✓ ' + f1(r.ts) + ' s 进入 5 cm 并稳住' : '✗ ' + (r.tail >= 4 ? '最后 2 秒还在晃（最大 ' + f1(r.tail) + ' cm）' : '进入 5 cm 用了 ' + f1(r.ts) + ' s')) : ''), 10, H - 8, { c: tp >= 6 && r.ts < 3.5 && r.tail < 4 ? col('i') : col('text') });
};
var C2_OMV = "# OpenMV：找红色起降区，把偏差（cm）发给飞控\nimport sensor, time, math\nfrom pyb import UART\n\nsensor.reset(); sensor.set_pixformat(sensor.RGB565); sensor.set_framesize(sensor.QQVGA)  # 160×120\nsensor.skip_frames(time=2000)\nsensor.set_auto_gain(False); sensor.set_auto_whitebal(False)\nsensor.set_auto_exposure(False, exposure_us=5000)\nuart = UART(3, 115200)\n\nRED = (0, 100, 12, 127, 0, 127)          # L 不限，a ≥ 12，b ≥ 0（红偏黄，排除紫）\nF = 80 / math.tan(math.radians(31))       # 焦距（像素），按自己的镜头标定\n\nwhile True:\n    img = sensor.snapshot()\n    blobs = img.find_blobs([RED], pixels_threshold=60, area_threshold=60, merge=True, margin=3)\n    pad = None\n    for b in blobs:\n        if b.elongation() > 0.6: continue      # 细长的是胶带\n        if pad is None or b.pixels() > pad.pixels(): pad = b\n    if pad:\n        img.draw_rectangle(pad.rect()); img.draw_cross(pad.cx(), pad.cy())\n        du, dv = pad.cx() - 80, pad.cy() - 60\n        h = 100                                # 高度（cm），实际用飞控发过来的 TOF 读数\n        right, fwd = du * h / F, -dv * h / F\n        uart.write('P,%d,%d\\n' % (int(right * 10), int(fwd * 10)))   # 单位 mm\n    else:\n        uart.write('P,N\\n')";
var C2_MP = "# MaixCam / MaixPy：同样的事\nfrom maix import camera, display, image, uart, app\nimport math\n\ncam = camera.Camera(160, 120); cam.exposure(5000); cam.awb_mode(camera.AwbMode.Manual)\ndisp = display.Display()\nser = uart.UART('/dev/ttyS0', 115200)\nRED = [[0, 100, 12, 127, 0, 127]]\nF = 80 / math.tan(math.radians(31))\n\nwhile not app.need_exit():\n    img = cam.read()\n    blobs = img.find_blobs(RED, pixels_threshold=60, area_threshold=60, merge=True)\n    blobs = [b for b in blobs if b.w() < 2.5 * b.h() and b.h() < 2.5 * b.w()]   # 去掉细长的\n    if blobs:\n        pad = max(blobs, key=lambda b: b.pixels())\n        img.draw_rect(pad.x(), pad.y(), pad.w(), pad.h(), image.COLOR_YELLOW)\n        du, dv = pad.cx() - 80, pad.cy() - 60\n        h = 100\n        ser.write_str('P,%d,%d\\n' % (int(du * h / F * 10), int(-dv * h / F * 10)))\n    else:\n        ser.write_str('P,N\\n')\n    disp.show(img)";

CHAPTERS.push({ id: 'c2', title: '色块：找到红色起降区', tags: 'cv,ctl', sum: '光照一变 RGB 阈值就失灵，LAB 为什么稳；形态学开闭去噪补洞；连通域怎么数；用面积和长宽比挑出起降区；像素偏差换成厘米，送进位置环让飞机对准降落。', steps: [
  { sec: '开篇', title: '降落为什么要看', read: true, stage: 'chart', chart: CH_RAW3, P: {},
    body: ROAD('c2') + HOOK('<p>上一章知道了：1 米高、160×120 的画面里，每像素约 0.75 cm；机身歪了要补偿；飞得快要缩短曝光。</p>', '<p>用颜色把红色起降区挑出来，算出它在画面里的位置，换成“飞机偏了几厘米”，再交给位置控制器让飞机对准它降落。</p>') +
      '<p>光流定位跑一整圈下来，飞机以为回到了起点，其实可能偏了 10~20 cm（光流每一帧的误差会累积，地面纹理差的地方更严重）。电赛的降落要求往往是“偏差 ≤ 10 cm”甚至更严。所以返航的最后一段，要让相机直接看起降区：<b>看到它，算出偏多少，飞过去，再降</b>。</p>' +
      '<p>右边是同一块场地在三种光照下的样子：窗边很亮、正常、阴天还有半边阴影。场地上除了起降区，还有一条红胶带、一个红球和几粒红纸屑，它们也是红的，都要排除掉。</p>' +
      EXAM('起降区长什么样', '各年题目不一样：有的是一个有颜色的圆，有的是带十字或“H”的方块，有的就是一块颜色不同的地垫。这里用的是电赛模拟赛题 3D 仿真里那块：40 cm 红色方块，中间一个白圈。方法对所有“有颜色的一块”都适用。') },
  { sec: '颜色', title: '先猜：RGB 阈值在三种光照下', stage: 'chart', chart: CH_RAW3, P: {},
    body: '<p>你在实验室正常光照下调好了“R ≥ 150 且 G、B ≤ 80 就是红色”，在中间那张图上效果很好。</p>',
    task: { kind: 'quiz', q: '同样的阈值拿到另外两张图上，会怎样？', opts: ['三张都没问题', '窗边那张没问题，阴天那张认不全：暗处红色的 R 只有 100 左右甚至更低', '阴天那张没问题，窗边那张认不出', '三张都会把白圈认成红色'], ans: 1,
      why: ['看看右边那张，阴影里的红色已经是暗红了。', '', '反了：亮的时候 R 只会更大。不过亮的时候 G 也会变大，可能超过 80，这是另一个坑。', '白圈 R、G、B 都很大，不满足 G ≤ 80。'] },
    ok: '<p>光照变暗一半，像素的 R、G、B 一起减半。<b>RGB 把“什么颜色”和“有多亮”搅在一起</b>，一个固定的 RGB 阈值只适合一种亮度。亮的时候也有坑：红色的 G 也会跟着变大，超过上限。下一步亲手试试。</p>' },
  { sec: '颜色', title: '动手：RGB 阈值有多难调', stage: 'chart', chart: CH_RGB3, P: { rmin: 150, gmax: 80 },
    ctrls: [sl('rmin', 'R<sub>min</sub>', 20, 250, 5, 150), sl('gmax', 'G、B<sub>max</sub>', 20, 250, 5, 80)],
    body: '<p>规则是“R ≥ R<sub>min</sub> 且 G ≤ G<sub>max</sub> 且 B ≤ G<sub>max</sub>”。重合度是“选中的像素”和“真正红色的像素”的交集除以并集（IoU），100% 是完美。</p><p>试着找一组阈值，让三张图里最差的那张也尽量高。</p>',
    task: { kind: 'check', goal: '让三张图里最差的重合度 ≥ 40%。', fn: function (S, P) { return worst2(P, rgbM) >= 0.4; } },
    hints: ['R<sub>min</sub> 要低到阴影里的红色也能进来。', '试试 R<sub>min</sub> = 70，G<sub>max</sub> = 70。'],
    ok: '<p>我们在电脑上把 2401 组阈值都试了一遍：<b>最好的一组，最差那张也只有 48%</b>。窗边那张怎么调都不行：太亮时红色的 G 涨到 70~80，和阴影里地面的 R 差不多。</p><p>RGB 的问题是“红不红”和“亮不亮”绑在一起。换一个能把两者分开的颜色空间。</p>' },
  { sec: '颜色', title: 'LAB：把亮度和颜色拆开', read: true, stage: 'chart', chart: CH_LABSP, P: {},
    body: '<p>CIELAB 颜色空间用三个数描述颜色：</p>' + DEF('L、a、b', '<b>L</b>：亮度，0（黑）到 100（白）。<br><b>a</b>：红绿轴，正数偏红，负数偏绿，0 是灰。<br><b>b</b>：黄蓝轴，正数偏黄，负数偏蓝。') +
      '<p>它是从 RGB 用一组固定公式换算的：先去掉伽马（把 0~255 换回和光强成正比的数），再换到模仿人眼的 XYZ 空间，再取立方根、做差。</p>' +
      DER(['线性化：c = (RGB/255)，c ≤ 0.04 时 c/12.92，否则 ((c+0.055)/1.055)<sup>2.4</sup>', 'XYZ = M · [R G B]（M 是固定的 3×3 矩阵）', 'L = 116·f(Y) − 16，a = 500·(f(X) − f(Y))，b = 200·(f(Y) − f(Z))，f(t) ≈ t<sup>1/3</sup>']) +
      '<p>关键在第 3 步：a、b 都是<b>两个通道的差</b>。光照整体变暗时，X、Y 一起变小，差值也变小，但符号不变：红色永远在 a &gt; 0 那一边，白色、灰色、黑色永远在 a ≈ 0 附近。</p>' +
      '<p>右边把三种光照下的所有像素画在 a–L 平面上。光照变化让点<b>上下移动</b>（L 变），红色的点始终在右边。一条竖线“a ≥ 10”就能把它们和地面分开。</p>' +
      ANA('颜色和亮度', '同一件红衣服，在阳光下和树荫下，你都知道它是红的。人眼对颜色和亮度是分开感知的，LAB 就是照着这个特点设计的。') +
      '<p>OpenMV 和 MaixPy 的 <code>find_blobs</code> 都用 LAB 阈值，格式是 <code>(L<sub>min</sub>, L<sub>max</sub>, a<sub>min</sub>, a<sub>max</sub>, b<sub>min</sub>, b<sub>max</sub>)</code>。OpenMV IDE 的“工具 → 机器视觉 → 阈值编辑器”可以拖滑块实时看二值图。</p>' + course('cv', '数字图像处理：颜色空间（RGB、HSV、CIELAB）') },
  { sec: '颜色', title: '动手：LAB 阈值', stage: 'chart', chart: CH_LAB3, P: { amin: 40, lmin: 30 },
    ctrls: [sl('amin', 'a<sub>min</sub>', 0, 60, 1, 40), sl('lmin', 'L<sub>min</sub>', 0, 60, 1, 30)],
    body: '<p>规则是“a ≥ a<sub>min</sub> 且 L ≥ L<sub>min</sub>”（a<sub>max</sub>、L<sub>max</sub> 放到最大，b 不限）。现在的值是在正常光照下“卡得很紧”的一组。</p>',
    task: { kind: 'check', goal: '三张图的重合度都 ≥ 80%。', fn: function (S, P) { return worst2(P, labM) >= 0.8; } },
    hints: ['阴影里的红色 L 只有十几，L<sub>min</sub> 要放到 6 以下。', 'a<sub>min</sub> 取 5~16。'],
    ok: '<p>a<sub>min</sub> 从 4 到 16、L<sub>min</sub> 从 0 到 6，都能用：<b>能用的是一片区域，而不是 RGB 里一个都没有</b>。这就是电赛视觉程序几乎都用 LAB 的原因。</p>' +
      PIT(['只在一种光照下取阈值：要在比赛场地最亮、最暗两处各取一次，取并集。', '把 a、b 卡得很窄：只卡住“是红的”这一边（a<sub>min</sub>），另一边放到 127。', '没关自动白平衡：画面里多一块白纸，白平衡就把所有颜色都改了。']) +
      '<p>另一个常见选择是 HSV（色相、饱和度、明度），OpenCV 里用得多，思路一样：把颜色和亮度拆开。</p>' },
  { sec: '二值图', title: '去噪点、补空洞：形态学', stage: 'chart', chart: CH_MORPH, P: { op: 0, cl: 0 },
    ctrls: [{ tog: 'op', l: '开运算（先腐蚀再膨胀）', v: 0 }, { tog: 'cl', l: '闭运算（先膨胀再腐蚀）', v: 0 }],
    body: '<p>阈值之后得到一张<b>二值图</b>：每个像素要么是目标（1），要么不是（0）。右边的二值图有两个毛病：一是几粒红纸屑变成了零星的小点；二是起降区中间的白圈让它变成了一个“带洞的环”。</p>' +
      '<h3>腐蚀和膨胀</h3><p><b>腐蚀</b>：一个像素只有当它周围 3×3 都是 1 时才保留为 1，相当于把每个目标“削掉一圈”。<b>膨胀</b>正好相反：周围有一个 1 就变成 1，相当于“长胖一圈”。</p>' +
      DEF('开运算 = 先腐蚀，再膨胀', '比 3×3 还细的东西（小噪点、细线）腐蚀时整个没了，膨胀也长不回来；大目标削掉一圈又长回来，基本不变。用来<b>去掉小噪点</b>。') +
      DEF('闭运算 = 先膨胀，再腐蚀', '小洞、窄缝膨胀时被填上，腐蚀时不会再出现；外轮廓长胖一圈又削回来。用来<b>补小洞、连断开的边</b>。') +
      '<p>试着打开两个开关，让二值图里只剩两个连通域（起降区和那条红胶带，红球太小了也会被去掉吗？看看），并且起降区没有洞。</p>',
    task: { kind: 'check', goal: '让连通域只剩起降区和红胶带这类大块（≤ 3 个），而且起降区内部没有洞。', fn: function (S, P) { var r = morphRes(P), pb = padBlob(r.b.list); return r.b.list.length <= 3 && pb && holes(r.m, pb, r.b.labels) === 0; } },
    ok: '<p>开运算去掉了纸屑，闭运算填上了白圈（红球比 3×3 大，留下了，下一步用形状把它排除）。OpenMV 里：<code>img.binary([RED])</code> 之后 <code>img.open(1)</code>、<code>img.close(1)</code>；但更常用的是直接靠 <code>find_blobs</code> 的面积阈值去噪、<code>merge=True</code> 合并被切开的块，不用真的做形态学。</p><p>为什么洞要紧？带洞的环算出来的<b>中心</b>没问题（对称），但<b>像素数</b>少了一截；如果白圈被阴影切掉一半，算出的中心就偏了。另外很多形状判断（比如填充率）会被洞搞乱。</p>' },
  { sec: '连通域', title: '怎么数出“几块”', stage: 'chart', chart: CH_FLOOD, P: { k: 0, conn: 8 },
    ctrls: [sl('k', '标记进度', 0, 100, 1, 0, function (v) { return v + '%'; }), { sel: 'conn', l: '邻域', v: 8, opts: [[8, '8 邻域'], [4, '4 邻域']] }],
    body: '<p>二值图只告诉你每个像素是不是目标。要知道“有几个目标、各在哪”，就要把相邻的目标像素归成一组，这叫<b>连通域标记</b>。</p>' +
      '<h3>最直白的做法：泛洪填充（广度优先搜索）</h3><ol><li>从左上角开始逐行扫，遇到一个还没标记的目标像素，就给它一个新编号。</li><li>把它放进一个队列。每次从队列里拿出一个像素，看它的邻居：是目标、又还没编号的，标上同样的编号，放进队列。</li><li>队列空了，这一块就标完了。继续扫描找下一块。</li></ol>' +
      '<p>拖动“标记进度”看它一步步标的过程。“邻居”有两种定义：<b>4 邻域</b>只算上下左右，<b>8 邻域</b>斜着挨着也算。</p>' +
      '<p>OpenMV 的 <code>find_blobs</code> 内部用的是更省内存的“扫描线 + 并查集”两遍算法，但结果一样。标完之后顺手就能算出每块的像素数、外接框、中心。</p>',
    task: { kind: 'quiz', q: '把邻域切到 4 邻域，这张小图一共有几个连通域？', opts: ['6 个', '7 个', '8 个', '9 个'], ans: 2,
      why: ['这是 8 邻域的数。切到 4 邻域再数。', '切到 4 邻域，把进度拉到 100% 数数。', '', '多了一个。'] },
    ok: '<p>8 邻域是 6 个，4 邻域是 8 个：左下那条斜线、右边那个斜拐角，在 4 邻域下断开了。对色块识别来说，<b>8 邻域更符合直觉</b>（斜着挨着的像素一般属于同一个东西），OpenMV 默认就是 8 邻域。</p>' },
  { sec: '筛选', title: '一个色块的“身份证”', stage: 'chart', chart: CH_FEAT, P: { amin2: 1, emax: 30 },
    ctrls: [sl('amin2', '最小像素数', 1, 1500, 1, 1), sl('emax', '最大长宽比', 1, 30, 0.1, 30, function (v) { return v.toFixed(1); })],
    body: '<p>每个连通域都能算出一组数，用来判断“它是不是我要的那个”：</p>' +
      TBL(['特征', '怎么算', '有什么用'], [['像素数（面积）', '数一数有多少个像素', '去掉太小的噪点、太大的干扰'], ['中心', '所有像素坐标的平均：c<sub>x</sub> = Σx / n', '目标的位置'], ['外接框', '最小、最大的 x 和 y', '画框、粗略的宽高'], ['长宽比', '由二阶矩算出的长轴 ÷ 短轴', '分辨方块、圆和细长条；<b>不随旋转变化</b>'], ['外接框填充率', '像素数 ÷ 外接框面积', '圆 ≈ 0.785，正放的方块 ≈ 1；<b>但方块转 45° 就只剩 0.5</b>']]) +
      '<h3>长宽比怎么算</h3><p>把色块看成一块平板，算它绕中心的<b>二阶矩</b>（转动惯量）：μ<sub>xx</sub> = Σ(x−c<sub>x</sub>)²/n，μ<sub>yy</sub>，μ<sub>xy</sub> 同理。这三个数组成 2×2 矩阵，它的两个特征值 λ<sub>1</sub> ≥ λ<sub>2</sub> 就是沿长轴、短轴的“分散程度”。长宽比 = √(λ<sub>1</sub>/λ<sub>2</sub>)，长轴方向 θ = ½·atan2(2μ<sub>xy</sub>, μ<sub>xx</sub> − μ<sub>yy</sub>)。正方形和圆都是 1，长条远大于 1。OpenMV 的 <code>blob.elongation()</code>、<code>blob.rotation()</code> 就是这么来的。</p>' +
      '<p>右边是正常光照下、阈值 + 开 + 闭之后剩下的色块。调两个阈值，只留下起降区。</p>',
    task: { kind: 'check', goal: '只保留起降区一个色块。', fn: function (S, P) { var k = featBlobs().filter(function (b) { return featPass(b, P); }); return k.length === 1 && k[0].n > 500; } },
    hints: ['红胶带的长宽比远大于 1，把最大长宽比拉到 2 以下。', '红球只有一百多个像素，起降区有一千多。'],
    ok: '<p>两条规则就够了：<b>面积在合理范围内，长宽比接近 1</b>。面积的“合理范围”可以由高度算出来：40 cm 的方块在 h 高度下大约占 (40·f/h)² 个像素，飞机高度变了阈值也跟着变。</p>' + PIT(['用外接框填充率区分圆和方：飞机一转偏航，方块在画面里就斜了，填充率从 1 掉到 0.5。要么用不随旋转变的特征（长宽比、像素数 ÷ 凸包面积），要么用 <code>find_rects</code> / <code>find_circles</code>。', '只取“最大的那块”：起降区刚进画面一半时，可能还没有旁边的红胶带大。加上形状条件更稳。']) },
  EX('例题', '例题：从色块到偏差', '<p>160×120 画面、水平视场 62°（f ≈ 133 像素），飞机在 100 cm 高。find_blobs 找到起降区，中心在 (104, 42)，像素数 1650。</p>',
    [num('色块中心相对画面中心，向右偏多少像素？', 24, 0.1, '像素', '104 − 80 = 24。'),
     num('向右偏多少厘米？（保留一位小数）', 18.0, 0.3, 'cm', '24 × 100 ÷ 133 ≈ 18.0 cm。'),
     num('向前（画面上方）偏多少厘米？（保留一位小数）', 13.5, 0.3, 'cm', '画面中心 y = 60，色块 y = 42，往上 18 像素 = 向前 18 × 100 ÷ 133 ≈ 13.5 cm。注意图像 y 轴朝下。'),
     num('40 cm 的方块（中间白圈约 1.4 cm 宽的环）理论上大约多少像素？（取整到百位）', 2800, 150, '像素', '边长 40 × 133 ÷ 100 ≈ 53 像素，53² ≈ 2830。白圈去掉几十个像素。'),
     opt('实际只有 1650 个像素，最可能的原因是：', ['飞机比 100 cm 高（约 130 cm）', '起降区一部分在画面外', '两个都有可能，要看外接框是不是贴着画面边缘', '阈值太宽'], 2, '像素数少，要么离得远，要么没拍全。外接框贴着画面边缘就是没拍全，这时中心是偏的，要先飞过去再算。', ['有可能，但不是唯一的解释。', '有可能，但不是唯一的解释。', '', '阈值太宽会更多，不会更少。'])],
    '<p>外接框贴着画面边缘时，“中心”只是可见部分的中心，会偏向画面里面。处理办法：<b>先朝那个方向飞，等它整个进了画面再精确对准</b>。</p>', CH_FEAT, { P: { amin2: 400, emax: 2 } }),
  { sec: '换算', title: '像素偏差 → 厘米 → 飞控', stage: 'chart', chart: CH_P2CM, P: { dx: 20, dy: -12, yaw: 0, h: 100 },
    ctrls: [sl('dx', '起降区在飞机东边', -40, 40, 1, 20, function (v) { return v + ' cm'; }), sl('dy', '起降区在飞机北边', -30, 30, 1, -12, function (v) { return v + ' cm'; }), sl('yaw', '机头朝向（偏航）', -90, 90, 1, 0, function (v) { return v + '°'; }), sl('h', '高度', 60, 160, 1, 100, function (v) { return v + ' cm'; })],
    body: '<p>飞控要的不是像素，是“我偏离目标几厘米、往哪边”。分三步：</p>' +
      DER(['<b>像素 → 机体系</b>：Δu = c<sub>x</sub> − W/2，Δv = c<sub>y</sub> − H/2。右 = Δu · h / f，前 = −Δv · h / f（图像 y 朝下，画面上方是机头）。h 用 TOF 测到的高度。', '<b>姿态补偿</b>：机身倾斜时先按第 1 章的方法修正（第 5 章写全）。', '<b>机体系 → 场地系</b>：机头朝向偏航 ψ 时，东 = 右·cosψ + 前·sinψ，北 = −右·sinψ + 前·cosψ。']) +
      '<p>如果飞控的位置环本身就在机体系里（很多小四轴是这样），第 3 步可以省掉，直接给“向右、向前”的速度。电赛模拟赛题 3D 仿真里的 E1 Mini 位置环在场地系里，所以要转。</p>' +
      '<p>拖动滑块，把起降区放在不同位置、让机头转个角度，看算出来的和真值是不是一致。</p>',
    task: { kind: 'check', goal: '把偏航转到 45° 以上，确认算出的东、北和真值相差不到 2 cm。', fn: function (S, P) { return Math.abs(P.yaw) >= 45; } },
    ok: '<p>机头一转，同一个“画面右边 20 像素”就代表场地上完全不同的方向。<b>漏掉偏航旋转</b>是对准时“飞机绕着目标转圈、越飞越远”的常见原因。</p>' },
  { sec: '闭环', title: '动手：让飞机对准降落', stage: 'chart', chart: CH_LAND, anim: true, P: { kp: 4, lat: 100, fps: 30, comp: 0 },
    ctrls: [sl('kp', '位置环 K<sub>p</sub>（cm/s 每 cm）', 0.3, 6, 0.1, 4, function (v) { return v.toFixed(1) + ' /s'; }), sl('lat', '视觉延迟', 0, 200, 10, 100, function (v) { return v + ' ms'; }), sl('fps', '帧率', 5, 30, 1, 30, function (v) { return v + ' fps'; }), { tog: 'comp', l: '姿态补偿', v: 0 }],
    body: '<p>现在把整条链路接起来。飞机从起降区左上方 40 cm 处开始，在 1 米高度悬停。每一帧：</p><ol><li>按飞机此刻的位置和姿态渲染一帧 80×60 的画面（左上角就是这一帧）；</li><li>阈值 + 连通域找到起降区，算出偏差（可选姿态补偿）；</li><li>偏差经过“视觉延迟”之后才到飞控；</li><li>飞控用 <b>速度指令 = K<sub>p</sub> × 偏差</b> 去追，速度跟上要 0.25 s；飞机加速时机身会倾斜，镜头跟着歪。</li></ol>' +
      '<p>现在的参数下，飞机冲过头、来回晃。调参数，让它 3.5 s 内进入 5 cm 并稳住。</p>',
    task: { kind: 'check', goal: '3.5 s 内进入离中心 5 cm 以内，最后 2 秒最大偏差 < 4 cm。', fn: function (S, P) { var r = landRun(P); return r.ts < 3.5 && r.tail < 4; } },
    hints: ['两条路：把 K<sub>p</sub> 降到 1.5 左右；或者打开姿态补偿。', '飞机加速时机身歪 10° 以上，镜头跟着歪，不补偿就会测出十几厘米的假偏差，让它刹车刹不住。'],
    ok: '<p>我们把几组参数都跑了一遍（3.5 s 内进 5 cm、最后 2 s 不超过 4 cm 算过）：</p>' + TBL(['K<sub>p</sub>', '延迟 0 ms', '延迟 100 ms', '延迟 200 ms'], [['1.5，不补偿', '✓', '✓', '✓（偏慢）'], ['2.5，不补偿', '✓（勉强）', '✗ 晃', '✗ 晃'], ['2.5，补偿', '✓', '✓', '✓'], ['4，补偿', '✓', '✓', '✗ 晃']]) +
      '<ul><li><b>姿态补偿在动起来时才要紧</b>：悬停时机身是平的，补不补都一样；可飞机一加速、一刹车，机身歪 10° 以上，不补偿的测量值就跳十几厘米，而且总是在“刹车”的时候骗它“还没到”，于是冲过头。</li><li><b>延迟决定了 K<sub>p</sub> 的上限</b>：同样补偿，延迟 100 ms 时 K<sub>p</sub> = 4 没问题，200 ms 就开始晃。</li><li>帧率降到 10 帧以下，相当于又多了几十毫秒延迟。</li></ul><p>实际比赛的做法：<b>先粗对准（K<sub>p</sub> 小、限速），偏差小于某个值再开始下降，下降过程中继续对准</b>；离地 20~30 cm 以下镜头看到的范围太小、起降区可能占满整个画面，就锁定最后一次的结果直接落。</p>' },
  { sec: '代码', title: '可以直接用的代码', read: true, stage: 'chart', chart: CH_LAND, anim: true, P: { kp: 2, lat: 100, fps: 30, comp: 1 },
    body: '<p>下面两段程序做的是同一件事：找红色起降区，排除细长的干扰，把“向右、向前偏多少毫米”通过串口发给飞控。协议用最简单的文本行，调试时用串口助手就能直接看；第 5 章会换成带校验的二进制帧。</p>' +
      CODE('OpenMV · main.py', C2_OMV) + CODE('MaixCam · main.py', C2_MP, '高度 h 最好由飞控通过串口发给相机（飞控有 TOF），或者相机只发像素偏差、由飞控自己乘 h/f。后一种更好：换算放在知道高度和姿态的地方。') +
      '<h3>飞控这边</h3><p>收到偏差后，不要直接拿去当位置误差无脑追。几条实用的规矩：</p><ul><li>连续 N 帧（比如 3 帧）都看到才认为“找到了”，丢了 0.5 s 以上才认为“丢了”。</li><li>速度指令限幅（比如 30 cm/s），避免一帧误检把飞机拽走。</li><li>偏差 &lt; 8 cm 再开始下降，下降速度慢一点（20 cm/s 左右）。</li></ul>' },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [opt('LAB 阈值里，最能对抗光照变化的是：', ['把 L 的范围卡紧', '只卡 a（或 b）的一边，L 放宽', '把 a、b 都卡得很窄', '用 RGB 再加一层'], 1, '光照主要改变 L；颜色由 a、b 的符号决定，卡一边就够了。', ['L 正是随光照变化最大的分量。', '', '卡窄了换个光照就掉出去。', '没有帮助。']),
     opt('二值图里起降区被一道阴影边切开成两半，最合适的处理是：', ['开运算', '闭运算或 find_blobs 的 merge', '提高 a<sub>min</sub>', '只取最大的一块'], 1, '闭运算能连上窄缝；merge=True 把挨得很近的块合并。', ['开运算会让缝更宽。', '', '会让认出来的更少。', '只取一半，中心就偏了。']),
     num('一个色块的二阶矩 μ<sub>xx</sub> = 100、μ<sub>yy</sub> = 25、μ<sub>xy</sub> = 0，长宽比是多少？', 2, 0.01, '', '√(100/25) = 2。'),
     num('飞机在 80 cm 高，160×120 画面（f ≈ 133），起降区中心在 (60, 75)。它在飞机左边多少 cm？（保留一位小数）', 12.0, 0.3, 'cm', '(80 − 60) × 80 ÷ 133 ≈ 12.0 cm。'),
     opt('降落对准时，延迟从 50 ms 变成 150 ms，K<sub>p</sub> 应该：', ['加大，弥补延迟', '减小，否则容易振荡', '不变', '变成负的'], 1, '纯延迟吃掉相位裕度，增益要降。', ['会更晃。', '', '多半会振荡。', '那就是往反方向飞。'])],
    '<p>这一章的流水线：<b>锁曝光和白平衡 → LAB 阈值 → 去噪、连通域 → 面积和形状筛选 → 像素 × h/f → 姿态补偿、转场地系 → 带限幅的 P 控制</b>。</p>', CH_LAB3, { P: { amin: 10, lmin: 0 } }),
  summaryStep(CH_LAND, ['RGB 把颜色和亮度混在一起，光照一变阈值就失灵；LAB 的 a、b 是通道之差，光照变暗只让点上下移，用 a ≥ 某值就能稳稳挑出红色。', '开运算（先腐蚀后膨胀）去小噪点，闭运算（先膨胀后腐蚀）补小洞、连窄缝。', '连通域标记：泛洪填充或两遍扫描；8 邻域更符合直觉。', '用面积和长宽比（二阶矩特征值之比，不随旋转变）筛出目标；外接框填充率会随旋转变。', '像素偏差 × h/f 得厘米，再按偏航转到场地系；动起来时要做姿态补偿。', '视觉延迟决定了位置环 K<sub>p</sub> 的上限：延迟越大，增益越要小。'],
    ['OpenMV 中文教程：颜色阈值、find_blobs、blob 对象的各个方法。', 'Gonzalez《数字图像处理》第 9 章：形态学图像处理。', '图像矩（Image moments）：Hu 不变矩，用来做与旋转、缩放无关的形状识别。'], { kp: 2, lat: 100, fps: 30, comp: 1 })
].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_MORPH, P: { op: 1, cl: 1 },
    body: '<p>起降区找到了，飞机也能对准它降落了。</p>' + NEXTQ('<p>色块的“位置”只是一个点。可是巡线要的是一条线的<b>方向</b>和<b>横向偏移</b>：线往左歪了 10°，飞机就该往左转 10°；线在画面右边 5 cm，飞机就该往右挪 5 cm。一堆黑色像素，怎么变成“一条线”？遇到十字路口怎么办？下一章：巡线。</p>') }
]) });
