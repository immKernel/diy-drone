/* ===================== 第 3 章 · 巡线：沿黑线飞 ===================== */
var TW = 3; /* 胶带宽 3 cm */
/* 赛道：直行 → 右转弯 → 直行 → 左转弯 → 直行 */
var TRACK = (function () {
  var P = [[0, -60], [0, 120]], i;
  for (i = 1; i <= 12; i++) { var a = Math.PI - i / 12 * Math.PI / 2; P.push([60 + 60 * Math.cos(a), 120 + 60 * Math.sin(a)]); }
  P.push([200, 180]);
  for (i = 1; i <= 12; i++) { var b = -Math.PI / 2 + i / 12 * Math.PI / 2; P.push([200 + 60 * Math.cos(b), 240 + 60 * Math.sin(b)]); }
  P.push([260, 360]); return P;
})();
function trackRaster() { return memo('trackR', function () { var x0 = -80, y0 = -80, cell = 0.5, w = 820, h = 940, m = new Uint8Array(w * h), L = trackLines(TRACK); for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var X = x0 + (i + .5) * cell, Y = y0 + (j + .5) * cell; for (var k = 0; k < L.length; k++) { var a = L[k]; if (X < Math.min(a[0], a[2]) - 3 || X > Math.max(a[0], a[2]) + 3 || Y < Math.min(a[1], a[3]) - 3 || Y > Math.max(a[1], a[3]) + 3) continue; if (segDist2(X, Y, [a[0], a[1]], [a[2], a[3]]) < TW / 2) { m[j * w + i] = 1; break; } } } return { x0: x0, y0: y0, cell: cell, w: w, h: h, m: m }; }); }
function trackLines(P, w) { var L = []; for (var i = 0; i < P.length - 1; i++) L.push([P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], w || TW]); return L; }
function lineScene(o) { o = o || {}; var S = { floor: [214, 208, 192], lines: o.lines || [], light: o.light || {} }; return S; }
var LIGHT3 = [[{ gain: 0.95, grad: 0.12 }, '正常'], [{ gain: 0.75, grad: 0.15, shadow: [-200, -200, 4, 300, 0.4], spot: [-20, 15, 18, 0.5] }, '阴影 + 反光']];
/* 一个“机体系”的场景：飞机在原点、机头朝北，线经过 (off, 0)、与前方夹角 ang（右偏为正） */
function oneLine(off, ang, extra) { var a = rad(ang), dx = Math.sin(a), dy = Math.cos(a); var L = [[off - dx * 200, -dy * 200, off + dx * 200, dy * 200, TW]]; return L.concat(extra || []); }
var C3 = cam({ h: 80 });
function lineImg(key, lines, light, w, h, ss) { return memo('li' + key, function () { return VIS.render(lineScene({ lines: lines, light: light }), C3, w || 160, h || 120, { noise: 3, ss: ss || 2 }); }); }
function lineTruth(key, lines, w, h) { return memo('lt' + key, function () { var t = new Uint8Array(w * h), S = lineScene({ lines: lines }); for (var i = 0; i < t.length; i++) { var p = VIS.fromPix(C3, w, h, i % w + .5, ((i / w) | 0) + .5), c = VIS.ground(S, p[0], p[1]); t[i] = c[0] < 60 ? 1 : 0; } return t; }); }
/* 把回归结果换成“角度（右偏为正，度）+ 画面中心那一行的横向偏差（cm，线在右为正）” */
function lineMeas(r, W, H, h) {
  if (!r) return null; var dx = r.dx, dy = r.dy; if (dy > 0) { dx = -dx; dy = -dy; } /* 方向朝画面上方 */
  var ang = deg(Math.atan2(dx, -dy)), f = camF(W, 62);
  var t = (H / 2 - r.cy) / dy, xc = r.cx + dx * t; /* 线和画面中心那一行的交点 */
  return { ang: ang, off: (xc - W / 2) * h / f, xc: xc };
}
/* ---- 图 ---- */
var CH_LINEVIEW = function (g, W, H, P) {
  var L = oneLine(8, 18), im = lineImg('view', L, LIGHT3[0][0]), m = VIS.labMask(im, [0, 35, -128, 127, -128, 127]), r = VIS.regression(m, 160, 120), q = lineMeas(r, 160, 120, 80);
  var bx = panels(W, H, 1, 34, 0.75)[0], B = putImg(g, memo('lvC', function () { return imgCanvas(im); }), bx, '离地 80 cm，3 cm 宽的黑胶带');
  if (P.det) { var k = 90; g.strokeStyle = '#21c7ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(r.cx - r.dx * k), B.Y(r.cy - r.dy * k)); g.lineTo(B.X(r.cx + r.dx * k), B.Y(r.cy + r.dy * k)); g.stroke(); g.strokeStyle = '#ffd400'; g.beginPath(); g.moveTo(B.X(80), B.Y(60)); g.lineTo(B.X(q.xc), B.Y(60)); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(B.X(80), B.oy); g.lineTo(B.X(80), B.oy + B.h); g.stroke();
  txt(g, P.det ? '蓝线：拟合出的直线，偏右 ' + f1(q.ang) + '°；黄线：画面中心到线 ' + f1(q.off) + ' cm（真值 18°、8 cm）' : '白线：飞机的前进方向（画面中线）', 10, H - 12, { c: col('text-muted') });
};
function thrMask(im, P) { return VIS.labMask(im, [0, P.lmax, -128, 127, -128, 127]); }
var CH_THR = function (g, W, H, P) {
  var L = oneLine(-6, -12), bx = panels(W, H, 2, 30, 0.75), lo = [];
  for (var k = 0; k < 2; k++) {
    var im = lineImg('thr' + k, L, LIGHT3[k][0]), m = thrMask(im, P), tr = lineTruth('thr', L, 160, 120), s = iou(m, tr); lo.push(s.iou);
    var B = putImg(g, memo('thrC' + k + P.lmax, function () { return imgCanvas(im, function (i) { return m[i] ? [CY[0], CY[1], CY[2], .8] : null; }); }), { x: bx[k].x, y: bx[k].y, w: bx[k].w, h: bx[k].h - 20 }, LIGHT3[k][1]);
    txt(g, '重合度 ' + Math.round(s.iou * 100) + '%  误报 ' + s.fp, B.ox, B.oy + B.h + 18, { c: s.iou >= .8 ? col('i') : col('j') });
  }
  txt(g, '青色：L ≤ ' + P.lmax + ' 的像素', 10, H - 10, { c: col('text-muted') });
};
function thrWorst(P) { var L = oneLine(-6, -12), w = 1; for (var k = 0; k < 2; k++) w = Math.min(w, iou(thrMask(lineImg('thr' + k, L, LIGHT3[k][0]), P), lineTruth('thr', L, 160, 120)).iou); return w; }
/* ROI 加权质心 */
function roiRes(P) {
  var L = oneLine(P.off, P.ang), im = lineImg('roi' + P.off + '_' + P.ang, L, LIGHT3[0][0], 160, 120, 1), m = VIS.labMask(im, [0, 35, -128, 127, -128, 127]);
  var R = [[0, 0, 160, 40, P.w1], [0, 40, 160, 40, P.w2], [0, 80, 160, 40, P.w3]], cs = [], sw = 0, sx = 0;
  R.forEach(function (r) { var b = VIS.blobs(m.map(function (v, i) { var x = i % 160, y = (i / 160) | 0; return v && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3] ? 1 : 0; }), 160, 120, 10).list.sort(function (a, c) { return c.n - a.n; })[0]; cs.push(b || null); if (b) { sx += b.cx * r[4]; sw += r[4]; } });
  var xw = sw ? sx / sw : null, ang = cs[0] && cs[2] ? deg(Math.atan2(cs[0].cx - cs[2].cx, cs[2].cy - cs[0].cy)) : null;
  return { im: im, cs: cs, R: R, xw: xw, ang: ang, off: xw == null ? null : (xw - 80) * 80 / camF(160, 62) };
}
var CH_ROI = function (g, W, H, P) {
  var r = roiRes(P), bx = panels(W, H, 1, 76, 0.75)[0], B = putImg(g, imgCanvas(r.im), bx, '三个 ROI（感兴趣区域），从上到下权重 ' + P.w1 + ' / ' + P.w2 + ' / ' + P.w3);
  r.R.forEach(function (q, i) { g.strokeStyle = 'rgba(255,212,0,.9)'; g.lineWidth = 1.5; g.strokeRect(B.X(q[0]) + 2, B.Y(q[1]) + 2, q[2] * B.s - 4, q[3] * B.s - 4); var c = r.cs[i]; if (c) { g.fillStyle = '#ff3b6b'; g.beginPath(); g.arc(B.X(c.cx), B.Y(c.cy), 6, 0, 7); g.fill(); } });
  if (r.xw != null) { g.strokeStyle = '#21c7ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(r.xw), B.oy); g.lineTo(B.X(r.xw), B.oy + B.h); g.stroke(); }
  txt(g, '加权质心的横向偏差：' + (r.off == null ? '—' : f1(r.off) + ' cm') + '（真值：画面中心那一行 ' + f1(P.off) + ' cm）', 10, H - 52, { c: col('text') });
  txt(g, '上、下两个 ROI 质心连线的角度：' + (r.ang == null ? '—' : f1(r.ang) + '°') + '（真值 ' + P.ang + '°）', 10, H - 30, { c: col('text') });
  txt(g, '红点：每个 ROI 里最大色块的中心；蓝线：加权平均的位置', 10, H - 8, { c: col('text-muted') });
};
/* 最小二乘 */
var CH_LSQ = function (g, W, H, P) {
  var L = oneLine(4, P.ang), im = lineImg('lsq' + P.ang, L, LIGHT3[0][0], 80, 60, 2), m = VIS.labMask(im, [0, 35, -128, 127, -128, 127]);
  var bx = panels(W, H, 1, 56, 0.75)[0], B = putImg(g, memo('lsqC' + P.ang, function () { return imgCanvas(im, function (i) { return m[i] ? [0, 0, 0, .7] : [255, 255, 255, .55]; }); }), bx, '二值化后的黑色像素（80×60）');
  var ols = VIS.olsXY(m, 80, 60), tls = VIS.regression(m, 80, 60);
  /* y = kx + b 的拟合 */
  var n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (var i = 0; i < m.length; i++) if (m[i]) { var x = i % 80 + .5, y = ((i / 80) | 0) + .5; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
  var d = n * sxx - sx * sx, k2 = d ? (n * sxy - sx * sy) / d : 0, b2 = (sy - k2 * sx) / n;
  g.save(); g.beginPath(); g.rect(B.ox, B.oy, B.w, B.h); g.clip();
  if (P.yx) { g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(0), B.Y(b2)); g.lineTo(B.X(80), B.Y(k2 * 80 + b2)); g.stroke(); }
  if (ols) { g.strokeStyle = '#21c7ff'; g.lineWidth = 3; g.setLineDash([8, 5]); g.beginPath(); g.moveTo(B.X(ols.b + .5), B.Y(0)); g.lineTo(B.X(ols.k * 60 + ols.b + .5), B.Y(60)); g.stroke(); g.setLineDash([]); }
  g.restore();
  var angYX = deg(Math.atan(1 / (k2 || 1e-9))), angXY = ols ? deg(Math.atan(-ols.k)) : NaN;
  angYX = angYX > 0 ? 90 - angYX : -90 - angYX;
  txt(g, '蓝虚线：x = k·y + b，角度 ' + f1(-angXY) + '°' + (P.yx ? '    红线：y = k·x + b，角度 ' + f1(angYX) + '°' : ''), 10, H - 30, { c: col('text') });
  txt(g, '真实角度 ' + P.ang + '°（右偏为正）', 10, H - 8, { c: col('text-muted') });
};
/* 十字路口：离群点 */
function crossRes(P) {
  var L = oneLine(3, 10, [[-200, 25, 200, 25, TW]]), im = lineImg('cross', L, LIGHT3[0][0], 160, 120, 2), m = VIS.labMask(im, [0, 35, -128, 127, -128, 127]), m2 = new Uint8Array(m);
  if (P.half) for (var i = 0; i < 160 * 60; i++) m2[i] = 0;
  if (P.roww) for (var y = 0; y < 120; y++) { var c = 0; for (var x = 0; x < 160; x++) c += m2[y * 160 + x]; if (c > 14) for (var x2 = 0; x2 < 160; x2++) m2[y * 160 + x2] = 0; }
  var r = VIS.regression(m2, 160, 120), q = lineMeas(r, 160, 120, 80); return { im: im, m: m2, r: r, q: q };
}
var CH_CROSS = function (g, W, H, P) {
  var s = crossRes(P), bx = panels(W, H, 1, 56, 0.75)[0], B = putImg(g, memo('crC' + JSON.stringify(P), function () { return imgCanvas(s.im, function (i) { return s.m[i] ? [CY[0], CY[1], CY[2], .8] : null; }); }), bx, '十字路口：前方有一条横线');
  if (s.r) { var k = 120; g.save(); g.beginPath(); g.rect(B.ox, B.oy, B.w, B.h); g.clip(); g.strokeStyle = '#ff3b6b'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(s.r.cx - s.r.dx * k), B.Y(s.r.cy - s.r.dy * k)); g.lineTo(B.X(s.r.cx + s.r.dx * k), B.Y(s.r.cy + s.r.dy * k)); g.stroke(); g.restore(); }
  var e = s.q ? Math.abs(s.q.ang - 10) : 99;
  txt(g, s.q ? '拟合角度 ' + f1(s.q.ang) + '°（真值 10°），横向偏差 ' + f1(s.q.off) + ' cm（真值 3.0 cm）' : '没有点可拟合', 10, H - 30, { c: e < 3 ? col('i') : col('j') });
  txt(g, '青色：参与拟合的像素；红线：拟合结果', 10, H - 8, { c: col('text-muted') });
};
/* 霍夫 */
function houghRes(P) {
  return memo('hgh' + P.thr, function () {
    var L = oneLine(-10, 25, [[-200, 18, 200, 30, TW]]), im = lineImg('hough', L, LIGHT3[0][0], 120, 90, 2), m = VIS.labMask(im, [0, 35, -128, 127, -128, 127]);
    var hh = VIS.hough(m, 120, 90, { thr: P.thr, sup: 8 }); return { im: im, m: m, h: hh };
  });
}
var CH_HOUGH = function (g, W, H, P) {
  var s = houghRes(P), wide = W > 700, b1 = wide ? { x: 10, y: 10, w: W * 0.45, h: H - 60 } : { x: 10, y: 10, w: W - 20, h: H * 0.42 };
  var B = putImg(g, memo('hgC', function () { return imgCanvas(s.im, function (i) { return s.m[i] ? [CY[0], CY[1], CY[2], .6] : null; }); }), b1, '画面（120×90）和检测到的直线');
  g.save(); g.beginPath(); g.rect(B.ox, B.oy, B.w, B.h); g.clip();
  s.h.peaks.forEach(function (p, i) { var t = rad(p.t), c = Math.cos(t), sn = Math.sin(t), x0 = 60 + p.rho * c, y0 = 45 + p.rho * sn; g.strokeStyle = ['#ff3b6b', '#ffd400', '#36e07a', '#8b5cf6', '#f97316', '#ec4899', '#14b8a6', '#eab308'][i % 8]; g.lineWidth = 2.5; g.beginPath(); g.moveTo(B.X(x0 - sn * 200), B.Y(y0 + c * 200)); g.lineTo(B.X(x0 + sn * 200), B.Y(y0 - c * 200)); g.stroke(); });
  g.restore();
  /* 累加器 */
  var b2 = wide ? { x: W * 0.49, y: 10, w: W * 0.49, h: H - 60 } : { x: 10, y: H * 0.42 + 26, w: W - 20, h: H * 0.58 - 76 };
  var acc = s.h, mx = 1; for (var i = 0; i < acc.acc.length; i++) mx = Math.max(mx, acc.acc[i]);
  var cv = memo('hgA', function () { var c = document.createElement('canvas'); c.width = acc.nt; c.height = acc.nr; var x = c.getContext('2d'), d = x.createImageData(acc.nt, acc.nr); for (var t = 0; t < acc.nt; t++) for (var r = 0; r < acc.nr; r++) { var v = Math.pow(acc.acc[t * acc.nr + r] / mx, 0.6), o = (r * acc.nt + t) * 4; d.data[o] = 255 * Math.min(1, v * 1.6); d.data[o + 1] = 255 * Math.max(0, v * 1.4 - .3); d.data[o + 2] = 40 + 120 * v; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return c; });
  var s2 = Math.min(b2.w / acc.nt, (b2.h - 40) / acc.nr), ox = b2.x + (b2.w - acc.nt * s2) / 2, oy = b2.y + 20;
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(cv, ox, oy, acc.nt * s2, acc.nr * s2); g.restore();
  txt(g, '累加器：横轴 θ 0°~180°，纵轴 ρ', ox, oy - 6, { c: col('text-muted') });
  s.h.peaks.forEach(function (p, i) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(ox + (p.t + .5) * s2, oy + (p.rho + acc.R + .5) * s2, 7, 0, 7); g.stroke(); });
  txt(g, '投票数 ≥ ' + P.thr + ' 的峰：' + s.h.peaks.length + ' 条线' + (s.h.peaks.length ? '（最高 ' + s.h.peaks[0].v + ' 票）' : ''), 10, H - 12, { c: s.h.peaks.length === 2 ? col('i') : col('text') });
};
/* 巡线闭环 */
function distTrack(x, y) { var d = 1e9; for (var i = 0; i < TRACK.length - 1; i++) d = Math.min(d, segDist2(x, y, TRACK[i], TRACK[i + 1])); return d; }
function segDist2(px, py, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
function followRun(P) {
  return memo('fol' + JSON.stringify(P), function () {
    var S = { floor: [214, 208, 192], raster: trackRaster(), light: { gain: 0.95, grad: 0.1 } }, dt = 0.02, T = 24, x = 4, y = -40, psi = 0, vl = 0, r = 0, fps = 15, tCam = 0, q = [], cmd = { off: 0, ang: 0 }, lost = 0;
    var out = { t: [], e: [], x: [], y: [], psi: [], frames: [], ft: [], done: false, lostAt: null, emax: 0 };
    for (var i = 0; i <= T / dt; i++) {
      var t = i * dt;
      if (t >= tCam - 1e-9) {
        tCam += 1 / fps;
        var C = { x: x, y: y, h: 80, yaw: psi, hfov: 62 }, im = VIS.render(S, C, 64, 48, { ss: 1, noise: 3, seed: i }), m = VIS.grayMask(im, 0, 80);
        if (P.roi) for (var k = 0; k < 64 * 12; k++) m[k] = 0;
        var rg = VIS.regression(m, 64, 48), me = rg && rg.n > 15 ? lineMeas(rg, 64, 48, 80) : null;
        q.push({ t: t + 0.06, m: me });
        var u8 = new Uint8ClampedArray(im.rgb.length); for (var j = 0; j < u8.length; j++) u8[j] = im.rgb[j];
        out.frames.push({ w: 64, h: 48, rgb: u8, rg: rg }); out.ft.push(t);
      }
      while (q.length && q[0].t <= t + 1e-9) { var z = q.shift(); if (z.m) { cmd = z.m; lost = 0; } else lost += 1 / fps; }
      var vlc = Math.max(-40, Math.min(40, P.koff * cmd.off)), rc = Math.max(-120, Math.min(120, P.kyaw * cmd.ang));
      vl += (vlc - vl) / 0.2 * dt; r += (rc - r) / 0.15 * dt;
      psi += rad(r) * dt; /* 偏航：右偏为正（顺时针） */
      var fwd = lost > 0.3 ? 0 : P.v;
      x += (fwd * Math.sin(psi) + vl * Math.cos(psi)) * dt; y += (fwd * Math.cos(psi) - vl * Math.sin(psi)) * dt;
      var e = distTrack(x, y); out.emax = Math.max(out.emax, t > 1 ? e : 0);
      if (i % 5 === 0) { out.t.push(t); out.e.push(e); out.x.push(x); out.y.push(y); out.psi.push(psi); }
      if (e > 30 && out.lostAt == null) { out.lostAt = t; break; }
      if (y > 340 && x > 230) { out.done = t; break; }
    }
    return out;
  });
}
var _folKey = '', _folT0 = 0;
var CH_FOLLOW = function (g, W, H, P) {
  var r = followRun(P), key = JSON.stringify(P), now = performance.now() / 1000;
  if (key !== _folKey) { _folKey = key; _folT0 = now; }
  var tEnd = r.t[r.t.length - 1], sp = 2.5, tp = Math.min(tEnd, (now - _folT0) * sp); if ((now - _folT0) * sp > tEnd + 3) _folT0 = now;
  var fi = 0; while (fi < r.ft.length - 1 && r.ft[fi + 1] <= tp) fi++;
  var fr = r.frames[fi], wide = W > 700, b1 = wide ? { x: 10, y: 10, w: W * 0.36, h: H * 0.5 } : { x: 10, y: 10, w: W - 20, h: H * 0.3 };
  var B = putImg(g, imgCanvas(fr), b1, '这一帧（64×48），蓝线是拟合的直线');
  if (fr.rg) { var k = 60; g.save(); g.beginPath(); g.rect(B.ox, B.oy, B.w, B.h); g.clip(); g.strokeStyle = '#21c7ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(fr.rg.cx - fr.rg.dx * k), B.Y(fr.rg.cy - fr.rg.dy * k)); g.lineTo(B.X(fr.rg.cx + fr.rg.dx * k), B.Y(fr.rg.cy + fr.rg.dy * k)); g.stroke(); g.restore(); }
  /* 俯视赛道 */
  var b2 = wide ? { x: W * 0.4, y: 10, w: W * 0.58, h: H - 50 } : { x: 10, y: B.oy + B.h + 14, w: W - 20, h: H - (B.oy + B.h + 14) - 44 };
  var x0 = -60, x1 = 320, y0 = -60, y1 = 380, s = Math.min(b2.w / (x1 - x0), b2.h / (y1 - y0)), ox = b2.x + (b2.w - (x1 - x0) * s) / 2, oy = b2.y;
  var X = function (v) { return ox + (v - x0) * s; }, Y = function (v) { return oy + (y1 - v) * s; };
  g.fillStyle = 'rgb(214,208,192)'; g.fillRect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * s);
  polyline(g, TRACK.map(function (p) { return [X(p[0]), Y(p[1])]; }), '#1a1a1a', Math.max(2, TW * s));
  var n = 0; while (n < r.t.length - 1 && r.t[n + 1] <= tp) n++;
  polyline(g, r.x.slice(0, n + 1).map(function (v, k2) { return [X(v), Y(r.y[k2])]; }), '#f59e0b', 2);
  var px = X(r.x[n]), py = Y(r.y[n]), ps = r.psi[n], fw = 2 * 80 * Math.tan(rad(31)) / 2, fh = fw * 0.75;
  g.save(); g.translate(px, py); g.rotate(ps); g.strokeStyle = 'rgba(33,167,224,.9)'; g.lineWidth = 1.5; g.strokeRect(-fw * s, -fh * s, 2 * fw * s, 2 * fh * s); g.fillStyle = '#21a7e0'; g.beginPath(); g.moveTo(0, -10); g.lineTo(6, 6); g.lineTo(-6, 6); g.closePath(); g.fill(); g.restore();
  var st = tp >= tEnd - 1e-6 ? (r.done ? '✓ 跑完全程，用时 ' + f1(r.done) + ' s，最大偏离 ' + f1(r.emax) + ' cm' : r.lostAt != null ? '✗ ' + f1(r.lostAt) + ' s 时偏出赛道（线不在画面里了）' : '✗ 时间到了还没跑完') : '飞行中… ' + f1(tp) + ' s，偏离 ' + f1(r.e[n]) + ' cm';
  txt(g, st, 10, H - 14, { c: tp >= tEnd - 1e-6 ? (r.done && r.emax < 8 ? col('i') : col('j')) : col('text') });
};
var C3_OMV = "# OpenMV 巡线：线性回归 → 角度 + 横向偏差\nimport sensor, math\nfrom pyb import UART\nsensor.reset(); sensor.set_pixformat(sensor.GRAYSCALE); sensor.set_framesize(sensor.QQVGA)\nsensor.skip_frames(time=2000); sensor.set_auto_gain(False); sensor.set_auto_exposure(False, exposure_us=4000)\nuart = UART(3, 115200)\nBLACK = [(0, 60)]                      # 灰度阈值：0~60 是黑线（现场调）\nROI = (0, 20, 160, 100)               # 去掉最上面 20 行：远处的线和十字路口先不管\nF = 80 / math.tan(math.radians(31))\n\nwhile True:\n    img = sensor.snapshot()\n    line = img.get_regression(BLACK, roi=ROI, robust=True)   # robust=True：Theil-Sen 回归，抗离群点\n    if line and line.magnitude() > 8:\n        img.draw_line(line.line(), color=127)\n        # theta()：0~179°，0 = 竖直。换成“右偏为正”的角度\n        ang = line.theta() if line.theta() < 90 else line.theta() - 180\n        ang = -ang\n        # rho()：原点在左上角。用两端点求它和中间那一行的交点\n        x1, y1, x2, y2 = line.line()\n        xc = x1 + (x2 - x1) * (60 - y1) / (y2 - y1) if y2 != y1 else x1\n        h = 80                                     # 高度 cm（由飞控发来更好）\n        off = (xc - 80) * h / F\n        uart.write('L,%d,%d\\n' % (int(ang * 10), int(off * 10)))\n    else:\n        uart.write('L,N\\n')";
var C3_MP = "# MaixCam 巡线：同样的思路，自己做二值化 + 最小二乘\nfrom maix import camera, display, image, uart, app\nimport math\ncam = camera.Camera(160, 120); cam.exposure(4000)\ndisp = display.Display(); ser = uart.UART('/dev/ttyS0', 115200)\nBLACK = [[0, 35, -128, 127, -128, 127]]     # LAB：只卡 L\nF = 80 / math.tan(math.radians(31))\n\nwhile not app.need_exit():\n    img = cam.read()\n    lines = img.get_regression(BLACK, roi=[0, 20, 160, 100], area_threshold=60)\n    if lines:\n        l = lines[0]\n        img.draw_line(l.x1(), l.y1(), l.x2(), l.y2(), image.COLOR_GREEN, 2)\n        th = l.theta(); ang = -(th if th < 90 else th - 180)\n        dy = l.y2() - l.y1()\n        xc = l.x1() + (l.x2() - l.x1()) * (60 - l.y1()) / dy if dy else l.x1()\n        ser.write_str('L,%d,%d\\n' % (int(ang * 10), int((xc - 80) * 80 / F * 10)))\n    else:\n        ser.write_str('L,N\\n')\n    disp.show(img)";

CHAPTERS.push({ id: 'c3', title: '巡线：沿黑线飞', tags: 'cv,la,ctl', sum: '灰度阈值把线挑出来；ROI 加权质心和最小二乘回归各有什么毛病；十字路口为什么把回归拉歪；霍夫变换用投票找线；角度管偏航、横向偏差管横移，让飞机跑完一条带弯道的赛道。', steps: [
  { sec: '开篇', title: '一条线能告诉飞机什么', read: true, stage: 'chart', chart: CH_LINEVIEW, P: { det: 0 }, ctrls: [{ tog: 'det', l: '叠加拟合结果', v: 0 }],
    body: ROAD('c3') + HOOK('<p>上一章用色块找到了起降区：一个点，告诉飞机“目标在哪”。</p>', '<p>从一堆黑色像素里拟合出一条直线，得到两个量：线<b>歪了几度</b>、线<b>偏了几厘米</b>，再用它们让飞机沿着线飞，过弯道、过十字路口。</p>') +
      '<p>2019 年电赛 B 题“巡线机器人”要四旋翼沿地面的线飞行；更常见的是场地边缘的黑色标志线：电赛模拟赛题场地的上边、右边各有一条 1.8 cm 的黑线，飞机看到它就能把光流累积的漂移修掉。</p>' +
      '<p>一条线对飞机有两个意思：</p><ul><li><b>角度</b>：线相对机头歪了多少。歪了就该<b>转机头</b>（偏航）去对齐。</li><li><b>横向偏差</b>：飞机正下方离线有多远。偏了就该<b>横移</b>回去。</li></ul>' +
      '<p>右边是飞机在 80 cm 高看到的一段线（巡线一般飞低一些，线在画面里粗一点）。打开叠加，看看算法从这一帧里拟合出的直线和偏差。</p>' + NOTE('角度和偏差是两个独立的量：线可能正好从飞机正下方经过但歪了 20°，也可能和机头平行但偏了 10 cm。只用一个量控制，飞机一定会在弯道上出问题。') },
  { sec: '二值化', title: '动手：把线挑出来', stage: 'chart', chart: CH_THR, P: { lmax: 60 },
    ctrls: [sl('lmax', 'L<sub>max</sub>（亮度上限）', 5, 90, 1, 60)],
    body: '<p>黑线和地面的区别在亮度，不在颜色。所以只用一个通道就够了：灰度图的灰度，或者 LAB 的 L。规则是“L ≤ L<sub>max</sub> 就是线”。</p>' +
      '<p>右边两张图：一张光照正常；另一张左半边在阴影里，还有一块灯光的反光。阴影里的地面变暗了，可能比线还“像线”；反光处的线变亮了，可能认不出。</p><p>找一个 L<sub>max</sub>，让两张图都能认出线。</p>',
    task: { kind: 'check', goal: '两张图的重合度都 ≥ 80%。', fn: function (S, P) { return thrWorst(P) >= 0.8; } },
    hints: ['阴影最深处的地面 L 只有 25 左右，线在 10 上下。', '试试 L<sub>max</sub> = 12~20。'],
    ok: '<p>黑线和地面的亮度差很大，阈值的余地比颜色宽多了。但阴影再深一点、反光再强一点，固定阈值还是会失败。两个常用的补救：</p><ul><li><b>自适应阈值</b>：每个像素和它周围一小块的平均亮度比，暗得多才算线（第 4 章的 AprilTag 就是这么做的）。</li><li><b>锁住曝光</b>：自动曝光会因为画面里多了一块亮地板而整体压暗，阈值就漂了。</li></ul>' },
  { sec: '找线', title: '先猜：只算质心行不行', stage: 'chart', chart: CH_ROI, P: { off: 6, ang: 35, w1: 1, w2: 1, w3: 1 },
    body: '<p>最简单的巡线：把所有黑色像素的 x 坐标平均一下，得到“线在画面里的平均横向位置”，偏右就往右挪、偏左就往左挪。</p><p>右边是飞机正下方偏右 6 cm、线往右歪了 35° 的情况。</p>',
    task: { kind: 'quiz', q: '只用“平均横向位置”控制，进弯道时会发生什么？', opts: ['没问题，平均位置就是线的位置', '平均位置被前方的弯道拉向一侧：飞机会提前横移、切弯，而机头一直不转', '飞机会向反方向飞', '只是反应慢一点'], ans: 1,
      why: ['线是斜的，平均位置和“飞机正下方那一点”不是一回事。', '', '方向是对的，问题在量和时机。', '不只是慢，机头不转，弯道之后线会横着穿过画面。'] },
    ok: '<p>平均位置混合了“偏差”和“角度”两件事。线一斜，画面上半部分的线已经拐到一边去了，平均值被拉过去，飞机就开始横着挪，机头却一点不转，到了直角弯时线横着穿过画面，平均位置几乎没意义。</p><p>所以要从像素里分别求出<b>角度</b>和<b>偏差</b>。下一步看 OpenMV 例程里最经典的办法。</p>' },
  { sec: '找线', title: 'ROI 加权质心', stage: 'chart', chart: CH_ROI, P: { off: 6, ang: 35, w1: 0.3, w2: 0.5, w3: 1 },
    ctrls: [sl('ang', '线的角度（右偏为正）', -60, 60, 1, 35, function (v) { return v + '°'; }), sl('off', '线在飞机右边', -20, 20, 1, 6, function (v) { return v + ' cm'; }), sl('w1', '上 ROI 权重', 0, 1, 0.1, 0.3, function (v) { return v.toFixed(1); }), sl('w2', '中 ROI 权重', 0, 1, 0.1, 0.5, function (v) { return v.toFixed(1); }), sl('w3', '下 ROI 权重', 0, 1, 0.1, 1, function (v) { return v.toFixed(1); })],
    body: '<p>OpenMV 官方巡线例程的思路：把画面横着切成三条 ROI（Region of Interest，感兴趣区域），每条里找最大的黑色块、取中心。然后：</p><ul><li><b>横向位置</b> = 三个中心的 x 加权平均。离飞机近的（画面下方）权重大。</li><li><b>角度</b> = 上、下两个中心连线的斜率。</li></ul>' +
      '<p>拖动线的角度和偏移、改三个权重，看估计值和真值差多少。注意“真值”的横向偏差是<b>画面中心那一行</b>和线的交点，也就是飞机正下方。</p>',
    task: { kind: 'check', goal: '把线的角度拉到 ±45° 以上，调权重，让横向偏差的估计误差 < 2 cm。', fn: function (S, P) { var r = roiRes(P); return Math.abs(P.ang) >= 45 && r.off != null && Math.abs(r.off - P.off) < 2; } },
    hints: ['画面中心那一行在中间的 ROI 里。', '只给中间 ROI 权重（上、下设为 0）。'],
    ok: '<p>线越斜，上下两个 ROI 的中心离得越远，加权平均就越依赖“权重刚好配对”。只用中间那条最准，但只用一条又容易被噪点、断线影响。ROI 法简单、快、在 OpenMV 上跑得飞快，<b>适合线比较直、角度不大的场合</b>。要同时稳稳地得到角度和偏差，用所有像素一起拟合一条直线更好。</p>' },
  { sec: '拟合', title: '最小二乘：用所有像素拟合一条线', stage: 'chart', chart: CH_LSQ, P: { ang: 5, yx: 0 },
    ctrls: [sl('ang', '线的角度', -60, 60, 1, 5, function (v) { return v + '°'; }), { tog: 'yx', l: '改用 y = k·x + b 拟合', v: 0 }],
    body: '<p>有 n 个黑色像素 (x<sub>i</sub>, y<sub>i</sub>)，找一条直线让它们“离线最近”。巡线时线大致是竖着的（沿着飞行方向），所以设线为 <b>x = k·y + b</b>，让横向误差的平方和最小：</p>' +
      '<div class="eq">E(k, b) = Σ (x<sub>i</sub> − k·y<sub>i</sub> − b)²\n∂E/∂k = 0，∂E/∂b = 0  →\nk = (n·Σxy − Σx·Σy) / (n·Σy² − (Σy)²)\nb = (Σx − k·Σy) / n</div>' +
      '<p>只要扫一遍图，累加 n、Σx、Σy、Σy²、Σxy 五个数，就能直接算出 k、b，不用存下所有点。角度 = −atan(k)（图像 y 朝下，取负号让“右偏为正”）。</p>' +
      '<h3>为什么是 x = k·y + b，不是 y = k·x + b</h3><p>中学学的 y = kx + b 量的是<b>竖直方向</b>的误差。一条接近竖直的线，斜率 k 趋于无穷大，一点点横向的噪声就让 k 剧烈变化。打开开关试试：线越接近竖直，红线越离谱。</p>' +
      '<p>更通用的做法是<b>总体最小二乘</b>（量点到直线的<b>垂直</b>距离）：对所有点的协方差矩阵求特征向量，最大特征值对应的方向就是线的方向。它对任何角度都稳，第 2 章算色块长宽比用的是同一个矩阵。课程里的巡线仿真用的就是它。OpenMV 的 <code>get_regression()</code> 默认用普通最小二乘，<code>robust=True</code> 时改用 Theil-Sen（所有点对斜率的中位数），抗离群点更强但更慢。</p>' + course('la', '线性代数：最小二乘法、正规方程、协方差矩阵的特征分解（PCA）'),
    task: { kind: 'check', goal: '打开 y = k·x + b，看它在接近竖直的线上错得有多离谱。', fn: function (S, P, F) { return !!F.yx; } },
    ok: '<p>在近乎竖直的线上，y = kx + b 量的是竖直方向的距离，而竖线上的点在竖直方向上本来就散布在整条线上，拟合出来的线几乎是横的。<b>选对“哪个方向的误差”很重要</b>：巡线用 x = ky + b，或者干脆用总体最小二乘，就不用操心了。</p>' },
  { sec: '拟合', title: '十字路口把线拉歪了', stage: 'chart', chart: CH_CROSS, P: { half: 0, roww: 0 },
    ctrls: [{ tog: 'half', l: '只用画面下半部分', v: 0 }, { tog: 'roww', l: '去掉“太宽”的行', v: 0 }],
    body: '<p>最小二乘对每个点一视同仁。飞机前方出现一条横线（十字路口、场地边线、方格线），横线上的几百个像素会把拟合结果拉向横的方向，角度和偏差全乱了。这些不属于我们要的那条线的点，叫<b>离群点</b>。</p>' +
      '<p>右边红线是把所有黑色像素一起拟合的结果。两个简单的办法：</p><ul><li><b>只看画面下半部分</b>：离飞机近的线最要紧，远处的路口先不管。代价是看得不远，过弯反应慢。</li><li><b>去掉“太宽”的行</b>：正常一行里线只有几个像素宽，某一行黑像素突然有几十个，这一行多半是横线，整行扔掉。</li></ul><p>试试两个开关，让拟合角度回到 10° 附近。</p>',
    task: { kind: 'check', goal: '让拟合角度和真值（10°）相差不到 3°。', fn: function (S, P) { var s = crossRes(P); return s.q && Math.abs(s.q.ang - 10) < 3; } },
    ok: '<p>两种都能修好。更一般的抗离群点方法有：</p><ul><li><b>RANSAC</b>：随机挑两个点连一条线，数一数有多少点离它很近（“支持者”）；重复几十次，留支持者最多的那条，再只用支持者做一次最小二乘。</li><li><b>Theil-Sen</b>（OpenMV 的 <code>robust=True</code>）：斜率取所有点对斜率的中位数。</li><li><b>先分连通域</b>：十字路口处横线和竖线连在一起，分不开，所以这招对路口无效，但能排除画面里不相连的其他黑东西。</li></ul><p>而且，十字路口本身是有用的信息：<b>它是一个路标</b>。下一步用霍夫变换同时找出多条线，就能认出“这里有个路口”。</p>' },
  { sec: '霍夫', title: '霍夫变换：让每个点投票', stage: 'chart', chart: CH_HOUGH, P: { thr: 20 },
    ctrls: [sl('thr', '投票阈值', 5, 120, 1, 20)],
    body: '<p>最小二乘假定“只有一条线”。画面里有两条、三条线时，用<b>霍夫变换</b>。</p>' +
      '<h3>换一种方式描述直线</h3><p>任意一条直线都可以写成 <b>ρ = x·cosθ + y·sinθ</b>：θ 是直线法线的方向（0°~180°），ρ 是原点（这里取画面中心）到直线的距离。一条直线 ↔ (θ, ρ) 平面上的一个点。</p>' +
      '<h3>投票</h3><p>反过来，画面里的一个像素 (x, y) 可能属于无数条直线：对每个 θ 都能算出一个 ρ，在 (θ, ρ) 平面上画出一条正弦曲线。<b>每个黑色像素就在它那条曲线经过的格子里各投一票。</b>同一条直线上的像素，曲线都穿过同一个 (θ, ρ)，那一格的票数就特别高。</p>' +
      '<p>右边（窄屏在下面）就是投票结果，叫<b>累加器</b>：越亮票越多。白圈是找到的峰，左边画出了对应的线。投票阈值太低，一条粗线会冒出好几个峰；太高，短一点的线就漏了。</p>',
    task: { kind: 'check', goal: '调阈值，让检测结果正好是 2 条线。', fn: function (S, P) { return houghRes(P).h.peaks.length === 2; } },
    hints: ['先看最高的两个峰各有多少票（显示在下面），阈值放在第二高和第三高之间。'],
    ok: '<p>两条线都找到了，而且它们的 θ 差了将近 90°：<b>这就是一个十字路口</b>。霍夫变换的优点是能同时找多条线、对断线和噪点不敏感（缺几段照样有足够的票）；缺点是计算量大：每个点要对 180 个角度各算一次。OpenMV 的 <code>find_lines()</code> 就是霍夫变换，<code>find_line_segments()</code> 是另一种更快的线段检测（LSD）。</p>' + PIT(['把霍夫用在粗线上不做处理：3 cm 的胶带有好几个像素宽，会冒出一簇挨着的峰。要么先求边缘（Canny / Sobel），要么像这里一样做非极大值抑制，只留局部最高的峰。', 'θ 和 ρ 的格子分得太细：票数分散，峰不明显；分得太粗：角度不准。1°、1 像素是常用的起点。']) + course('cv', '计算机视觉：Hough 变换、RANSAC、边缘检测') },
  EX('例题', '例题：从一帧画面到两个控制量', '<p>160×120 画面（f ≈ 133），飞机离地 80 cm。get_regression 拟合出的线经过 (100, 20) 和 (92, 100) 两点。</p>',
    [num('这条线和画面中心那一行（y = 60）交在 x 等于多少？', 96, 0.1, '', '从 (100, 20) 到 (92, 100)，y 每增加 80，x 减少 8。y = 60 时 x = 100 − 8 × 40 / 80 = 96。'),
     num('横向偏差是多少厘米？（线在右边为正，保留一位小数）', 9.6, 0.2, 'cm', '(96 − 80) × 80 ÷ 133 ≈ 9.6 cm。'),
     num('线相对机头往哪边歪了几度？（右偏为正，保留一位小数）', 5.7, 0.2, '°', '往画面上方走 80 像素，x 增加 8：atan(8 / 80) ≈ 5.7°，往右偏。'),
     num('霍夫变换里，经过画面中心、和竖直方向夹角 0° 的竖线，ρ 是多少？', 0, 0.01, '', '直线过原点（画面中心），ρ = 0；它的法线是水平的，θ = 0°。'),
     opt('同样这条线，用 y = k·x + b 拟合，k 大约是：', ['−0.1', '−10', '0', '无穷大'], 1, '(100 − 20) / (92 − 100) = −10：斜率很大，一点噪声就变化很大。', ['那是 x = k·y + b 的 k。', '', '那是水平线。', '只有完全竖直时才是无穷大。'])],
    '<p>角度 5.7°、偏差 9.6 cm：飞机该往右挪，同时机头稍微往右转。下一步就让飞机这么飞。</p>', CH_LINEVIEW, { P: { det: 1 } }),
  { sec: '闭环', title: '动手：跑完一条带弯道的赛道', stage: 'chart', chart: CH_FOLLOW, anim: true, P: { v: 30, koff: 0.5, kyaw: 0.5, roi: 0 },
    ctrls: [sl('v', '前进速度', 10, 60, 1, 30, function (v) { return v + ' cm/s'; }), sl('koff', '横移增益 K<sub>y</sub>（cm/s 每 cm）', 0, 3, 0.05, 0.5, function (v) { return v.toFixed(2); }), sl('kyaw', '偏航增益 K<sub>ψ</sub>（°/s 每 °）', 0, 4, 0.05, 0.5, function (v) { return v.toFixed(2); }), { tog: 'roi', l: '去掉画面最上面 1/4', v: 0 }],
    body: '<p>赛道是 3 cm 黑胶带：直行 1.8 米，右转一个半径 60 cm 的弯，直行，再左转一个弯，再直行。飞机在 80 cm 高，每秒 15 帧，每一帧：</p><ol><li>渲染一帧 64×48 的下视画面（左上角），灰度 ≤ 80 二值化，总体最小二乘拟合直线；</li><li>算出角度 θ 和横向偏差 d，经过 60 ms 延迟送到飞控；</li><li>飞控：<b>横移速度 = K<sub>y</sub> · d</b>，<b>偏航角速度 = K<sub>ψ</sub> · θ</b>，同时以固定速度前进。线丢了就停下。</li></ol>' +
      '<p>现在的增益太小，到第一个弯就冲出去了。调增益（必要时降速），让飞机跑完全程、最大偏离不超过 8 cm。</p>',
    task: { kind: 'check', goal: '跑完全程，最大偏离 < 8 cm。', fn: function (S, P) { var r = followRun(P); return r.done && r.emax < 8; } },
    hints: ['偏航增益管弯道：弯道里线的角度一直在变，K<sub>ψ</sub> 太小机头跟不上。试试 K<sub>ψ</sub> = 1.5~2.5。', '横移增益管直道上的偏差：K<sub>y</sub> = 1 左右。速度 30 cm/s 就够了。'],
    ok: '<p>两个增益分工明确：<b>K<sub>ψ</sub> 让机头跟上线的方向，K<sub>y</sub> 把飞机拉回线的正上方</b>。弯道里线的方向一直在变，K<sub>ψ</sub> 不够大，飞机就被甩到弯道外侧；K<sub>ψ</sub> 太大加上延迟，直道上机头就会左右摆。</p><p>还可以试试：把速度拉到 50 cm/s 以上，同样的增益还行不行？打开“去掉最上面 1/4”，弯道表现变好还是变差？（远处的线让飞机“提前看到”弯道，有点像前馈；去掉了就只能等线跑到脚下。）</p>' },
  { sec: '路口', title: '拐角和路口怎么认', stage: 'chart', chart: CH_HOUGH, P: { thr: 40 },
    body: '<p>赛道上的十字路口、T 字路口、直角拐角，经常是“在这里转弯”或“这里是第 N 个点”的标志。几种常用的判断方法：</p>' +
      TBL(['方法', '怎么做', '适合'], [['行宽突变', '某几行黑像素数突然变成正常的好几倍', '最快，单片机上也能跑；只能知道“有横线”'], ['分区 ROI', '左、右、前三个 ROI 各看有没有线：左右都有 = 十字，只有左 = 左转口', 'OpenMV 例程常用，简单可靠'], ['霍夫找两条线', '两条线角度差接近 90°，交点就是路口中心', '能算出路口在哪，适合精确定位'], ['数路口', '每次“看到 → 看不到”计数一次', '配合任务流程：“第 3 个路口左转”']]) +
      '<p>注意<b>去抖</b>：路口进画面时只露出一点，判断会在“有”和“没有”之间跳几帧。要连续 3~5 帧都判断为路口才算数，离开时也一样。</p>',
    task: { kind: 'quiz', q: '飞机沿线飞，前方 ROI 和左 ROI 都有线、右 ROI 没有。这是：', opts: ['十字路口', 'T 字路口，可以直行或左转', '右转弯', '线断了'], ans: 1, why: ['十字路口右边也该有线。', '', '右边没线，不可能右转。', '前方还有线。'] },
    ok: '<p>分区 ROI 判断路口，和人看路口的方式一模一样：看看哪几个方向有路。</p>' },
  { sec: '代码', title: '可以直接用的代码', read: true, stage: 'chart', chart: CH_FOLLOW, anim: true, P: { v: 30, koff: 1, kyaw: 2, roi: 0 },
    body: '<p>两段程序都只做一件事：每帧拟合一条线，把“角度（0.1°）、横向偏差（mm）”发给飞控。控制律放在飞控里。</p>' + CODE('OpenMV · main.py', C3_OMV) + CODE('MaixCam · main.py', C3_MP, 'MaixPy 的 get_regression 返回一个列表；theta() 的定义和 OpenMV 一样：0° 竖直，顺时针增大。不同固件版本的细节以官方文档为准，上线前在串口里打印出来对一下方向。') +
      '<h3>飞控这边（伪代码）</h3>' + CODE('fc_line.cpp', '// 每次收到一帧 L,ang,off\nif (line_ok) {\n    yaw_rate_sp = K_YAW * ang;           // 机头跟上线的方向\n    vy_body_sp  = K_Y   * off;           // 横向把自己拉回线上\n    vx_body_sp  = V_FWD;                 // 前进\n    lost_t = 0;\n} else if ((lost_t += dt) > 0.3) {\n    vx_body_sp = vy_body_sp = 0;         // 丢线 0.3 s：原地悬停，别乱飞\n    yaw_rate_sp = 0;\n}', '速度设定值都要限幅。第一次试飞先把 V_FWD 设得很小（10 cm/s），确认方向全对了再加速。') },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [opt('巡线用 L（或灰度）通道二值化，而不是 a、b 通道，是因为：', ['黑线和地面的区别主要在亮度', '因为 L 计算最快', 'a、b 不能用来二值化', '没有区别'], 0, '黑白灰的 a、b 都接近 0，区别全在 L 上。', ['', 'L 并不更快。', '能，但没用。', '有区别。']),
     opt('最小二乘拟合巡线时，画面里出现一条横向的方格线，结果会：', ['不受影响', '角度被拉向横的方向', '只有偏差变了', '拟合失败返回空'], 1, '横线上的像素都是离群点，平方误差让它们的影响更大。', ['平方误差对远处的点很敏感。', '', '角度和偏差都会乱。', '照样能算出一条线，只是错的。']),
     num('霍夫变换中，像素 (30, 40)（以画面中心为原点）在 θ = 90° 时投给哪个 ρ？', 40, 0.01, '', 'ρ = 30·cos90° + 40·sin90° = 40。'),
     num('飞机在 60 cm 高，160×120（f ≈ 133）。线在画面中心那一行的 x = 60。横向偏差多少 cm？（线在右为正，保留一位小数）', -9.0, 0.2, 'cm', '(60 − 80) × 60 ÷ 133 ≈ −9.0 cm，线在左边。'),
     opt('弯道里飞机总是被甩到弯道外侧，应该先：', ['加大横移增益', '加大偏航增益或降速', '减小前进速度到 0', '换霍夫变换'], 1, '弯道里线的方向在变，机头跟不上就被甩出去。', ['横移能救一点，但根本问题是机头转得不够快。', '', '那就不巡线了。', '和检测方法关系不大。'])],
    '<p>这一章的流水线：<b>锁曝光 → L 通道二值化 → ROI / 去掉宽行 → 最小二乘（或霍夫）→ 角度和横向偏差 → 两个 P 控制</b>。</p>', CH_LSQ, { P: { ang: 20, yx: 0 } }),
  summaryStep(CH_HOUGH, ['巡线要两个量：角度（管偏航）和飞机正下方的横向偏差（管横移），缺一不可。', 'L 通道（或灰度）二值化；阴影和反光是主要敌人，锁曝光、必要时用自适应阈值。', 'ROI 加权质心：简单快速，线斜了就不准。', '最小二乘：巡线用 x = k·y + b（竖直的线），或者总体最小二乘（任何角度都稳）。', '离群点（路口、横线）会把拟合拉歪：只看下半部分、去掉太宽的行、RANSAC / Theil-Sen。', '霍夫变换：每个点给所有可能经过它的线投票，峰就是线，能同时找多条线、认出路口。'],
    ['OpenMV 例程：“Color Tracking → Line Following”、“Feature Detection → Linear Regression”。', 'Fischler & Bolles（1981）RANSAC 原始论文。', 'Duda & Hart（1972）“Use of the Hough Transformation to Detect Lines and Curves in Pictures”。'], { thr: 40 })
].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 1 },
    body: '<p>颜色、线，都能认、能跟了。</p>' + NEXTQ('<p>电赛模拟赛题要在场地里找“包裹”，并报告它的<b>编号</b>。颜色只能分几类，数字识别要神经网络。AprilTag 是专门为机器人设计的“二维码”：黑白方格编码一个编号，还自带纠错。可是在 1 米高，一个 15 cm 的 tag 只有三十来个像素，还是歪的、转着的，怎么读出它的 36 个格子？下一章：AprilTag。</p>') }
]) });
