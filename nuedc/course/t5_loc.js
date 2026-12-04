/* ===================== 专题三：知道自己在哪 · 仿真 ===================== */
var LOC = { b: 0.15 };
/* 小车按里程计走 1 m 正方形（逆时针）。eR：右轮真实直径偏大 %；eb：真实轮距偏大 %；cR、cb：程序里的补偿 %。 */
function sqRun(P) {
  return memo('sq' + JSON.stringify(P), function () {
    var eR = (P.eR || 0) / 100, eb = (P.eb || 0) / 100, cR = (P.cR || 0) / 100, cb = (P.cb || 0) / 100, side = P.side || 1;
    var r = (1 + eR) / (1 + cR), bT = LOC.b * (1 + eb), bA = LOC.b * (1 + cb);
    var x = 0, y = 0, th = 0, px = [0], py = [0], n = 200, laps = P.cw ? -1 : 1;
    for (var k = 0; k < 4; k++) {
      for (var i = 0; i < n; i++) { var dL = side / n, dR = r * side / n, ds = (dL + dR) / 2, dth = (dR - dL) / bT; x += ds * Math.cos(th + dth / 2); y += ds * Math.sin(th + dth / 2); th += dth; px.push(x); py.push(y); }
      var a = Math.PI / 2 * bA / 2, m = 40; /* 程序以为：右轮 +a、左轮 −a，正好转 90° */
      for (var j = 0; j < m; j++) { var dRt = laps * r * a / m, dLt = -laps * a / m, ds2 = (dLt + dRt) / 2, dth2 = (dRt - dLt) / bT; x += ds2 * Math.cos(th); y += ds2 * Math.sin(th); th += dth2; }
      px.push(x); py.push(y);
    }
    return { px: px, py: py, err: Math.hypot(x, y) * 100, th: th };
  });
}
/* 陀螺仪航向：60 s 静止，真实零偏 0.6°/s，并随升温慢慢变。cal：开机静止标定 N 个样本（200 Hz） */
function gyroRun(P) {
  return memo('gy' + JSON.stringify(P), function () {
    var r = rnd(23), gauss = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); };
    var sig = 0.25, b0 = 0.6, drift = P.temp ? 0.02 : 0, N = P.cal ? Math.round(P.N) : 0, est = 0;
    for (var i = 0; i < N; i++) est += b0 + sig * gauss(); if (N) est /= N;
    var dt = 0.005, yaw = 0, t = [], y = [];
    for (var k = 0; k <= 12000; k++) { var tt = k * dt, bias = b0 + drift * tt / 60 * (P.temp ? 1 : 0); var w = bias + sig * gauss() - est; if (P.dz && Math.abs(w) < P.dz) w = 0; yaw += w * dt; if (k % 40 === 0) { t.push(tt); y.push(yaw); } }
    return { t: t, y: y, end: yaw, resid: b0 - est };
  });
}
/* 光流定位：飞机 0~10 s 从 0 飞到 2 m，10~20 s 悬停。有俯仰晃动。 */
function flowRun(P) {
  return memo('fl' + JSON.stringify(P), function () {
    var r = rnd(41), gauss = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); };
    var dt = 0.01, h = 1.3, xe = 0, t = [], xs = [], es = [], mx = 0;
    for (var k = 0; k <= 2000; k++) {
      var tt = k * dt, v = tt < 10 ? 0.2 * (1 - Math.cos(Math.PI * tt / 5)) / 2 * 2 : 0, x;
      x = tt < 10 ? 0.2 * tt - 0.2 * 5 / Math.PI * Math.sin(Math.PI * tt / 5) : 2;
      v = tt < 10 ? 0.2 - 0.2 * Math.cos(Math.PI * tt / 5) : 0;
      var thd = 0.07 * 2 * Math.PI * 1.2 * Math.cos(2 * Math.PI * 1.2 * tt) + 0.03 * 2 * Math.PI * 0.37 * Math.cos(2 * Math.PI * 0.37 * tt + 1);
      var flow = P.tex ? (v / h + thd + 0.02 * gauss()) : (r() < 0.15 ? (r() - 0.5) * 0.6 : 0);
      var he = P.tof ? h + 0.01 * gauss() : 1.0;
      var ve = (flow - (P.comp ? thd : 0)) * he; xe += ve * dt;
      if (k % 5 === 0) { t.push(tt); xs.push(x); es.push(xe); }
      mx = Math.max(mx, Math.abs(xe - x));
    }
    return { t: t, x: xs, e: es, max: mx * 100, end: Math.abs(xe - 2) * 100 };
  });
}
/* 标志线修正：里程误差随距离按 drift % 增长，每过一条标志线归零（剩 0.3 cm） */
function fixRun(P) {
  var D = 10, sp = P.sp, dr = P.dr / 100, xs = [], es = [], mx = 0, last = 0;
  for (var d = 0; d <= D + 1e-9; d += 0.02) { if (P.fix && Math.floor(d / sp + 1e-9) > Math.floor(last / sp + 1e-9)) {} var since = P.fix ? d - Math.floor(d / sp + 1e-9) * sp : d; var e = (P.fix && d >= sp ? 0.3 : 0) + since * dr * 100; xs.push(d); es.push(e); mx = Math.max(mx, e); last = d; }
  return { d: xs, e: es, max: mx };
}
/* 互补滤波：里程计（平滑但每米漂 2 cm）+ 绝对定位（不漂但 σ = 8 cm） */
function fuseRun(P) {
  return memo('fu' + JSON.stringify(P), function () {
    var r = rnd(57), gauss = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); };
    var dt = 0.05, x = 0, odo = 0, est = 0, a = P.a, t = [], X = [], O = [], A = [], E = [], se = 0, n = 0;
    for (var k = 0; k <= 400; k++) {
      var tt = k * dt, v = 0.3 * (1 + 0.5 * Math.sin(tt * 0.7)), dx = v * dt;
      x += dx; var dodo = dx * 1.04 + 0.002 * gauss() * 0; odo += dodo;
      var abs = x + 0.08 * gauss();
      est = a * (est + dodo) + (1 - a) * abs;
      if (k > 20) { se += (est - x) * (est - x); n++; }
      t.push(tt); X.push(x * 100); O.push(odo * 100); A.push(abs * 100); E.push(est * 100);
    }
    return { t: t, x: X, o: O, a: A, e: E, rms: Math.sqrt(se / n) * 100 };
  });
}
/* UWB：4 个基站测距 σ = 10 cm，最小二乘解位置 */
var UWB_LAY = [[[0, 0], [4, 0], [4, 3], [0, 3]], [[0, 0], [1.3, 0], [2.7, 0], [4, 0]], [[1.6, 0], [2.4, 0], [2, 0.5], [2, 0]]];
var UWB_PTS = [[2, 1.5], [0.6, 0.6], [3.4, 2.4], [3.4, 0.6], [0.6, 2.4]];
function uwbSolve(an, d, g) { var x = g[0], y = g[1]; for (var it = 0; it < 15; it++) { var a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0; for (var i = 0; i < an.length; i++) { var dx = x - an[i][0], dy = y - an[i][1], rr = Math.hypot(dx, dy) || 1e-6, jx = dx / rr, jy = dy / rr, res = d[i] - rr; a11 += jx * jx; a12 += jx * jy; a22 += jy * jy; b1 += jx * res; b2 += jy * res; } var det = a11 * a22 - a12 * a12 + 1e-9; x += (a22 * b1 - a12 * b2) / det; y += (a11 * b2 - a12 * b1) / det; } return [x, y]; }
function uwbRun(P) {
  return memo('uw' + JSON.stringify(P), function () {
    var r = rnd(71), gauss = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }, an = UWB_LAY[P.lay || 0], sig = 0.1;
    return UWB_PTS.map(function (p) { var cl = [], se = 0; for (var m = 0; m < 120; m++) { var d = an.map(function (a) { return Math.hypot(p[0] - a[0], p[1] - a[1]) + sig * gauss(); }); var e = uwbSolve(an, d, [p[0] + 0.05, p[1] + 0.05]); if (P.lay === 1 && e[1] < 0) e[1] = -e[1]; cl.push(e); se += (e[0] - p[0]) * (e[0] - p[0]) + (e[1] - p[1]) * (e[1] - p[1]); } return { p: p, cl: cl, rms: Math.sqrt(se / 120) * 100 }; });
  });
}
function gaussOf(r) { return function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }; }
/* ---------- 图 ---------- */
var CH_SQ = function (g, W, H, P) {
  var ccw = sqRun(P), cw = P.cw ? sqRun(Object.assign({}, P, { cw: 1 })) : null;
  var x0 = -0.45, x1 = 1.55, y0 = P.cw ? -1.5 : -0.45, y1 = 1.5, top = 10, bh = H - 70, s = Math.min((W - 20) / (x1 - x0), bh / (y1 - y0)), ox = (W - (x1 - x0) * s) / 2;
  var X = function (v) { return ox + (v - x0) * s; }, Y = function (v) { return top + (y1 - v) * s; };
  g.strokeStyle = col('border'); g.lineWidth = 1; g.globalAlpha = .5;
  for (var v = Math.ceil(x0 * 2) / 2; v <= x1; v += 0.5) { g.beginPath(); g.moveTo(X(v), Y(y0)); g.lineTo(X(v), Y(y1)); g.stroke(); }
  for (var u = Math.ceil(y0 * 2) / 2; u <= y1; u += 0.5) { g.beginPath(); g.moveTo(X(x0), Y(u)); g.lineTo(X(x1), Y(u)); g.stroke(); }
  g.globalAlpha = 1; g.setLineDash([6, 5]); g.strokeStyle = col('text-muted'); g.lineWidth = 1.5;
  g.strokeRect(X(0), Y(1), s, s); if (P.cw) g.strokeRect(X(0), Y(0), s, s); g.setLineDash([]);
  function path(r, c) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); r.px.forEach(function (x, i) { var yy = r.py[i]; if (i) g.lineTo(X(x), Y(yy)); else g.moveTo(X(x), Y(yy)); }); g.stroke(); var n = r.px.length - 1; g.fillStyle = c; g.beginPath(); g.arc(X(r.px[n]), Y(r.py[n]), 5, 0, 7); g.fill(); }
  path(ccw, col('k')); if (cw) path(cw, col('j'));
  g.fillStyle = col('text'); g.beginPath(); g.arc(X(0), Y(0), 4, 0, 7); g.fill();
  g.font = '13px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = col('text-muted'); g.fillText('起点', X(0) + 6, Y(0) - 6);
  g.font = '14px system-ui,sans-serif'; g.fillStyle = col('k'); g.fillText('逆时针一圈，回到起点差 ' + ccw.err.toFixed(1) + ' cm', 12, top + bh + 28);
  if (cw) { g.fillStyle = col('j'); g.fillText('顺时针一圈，回到起点差 ' + cw.err.toFixed(1) + ' cm', 12, top + bh + 50); }
  else { g.fillStyle = col('text-muted'); g.fillText('虚线：程序以为自己走的 1 m 正方形。网格 0.5 m', 12, top + bh + 50); }
};
/* 差速小车：两个轮子各走 dL、dR，车走成一段圆弧 */
var CH_DIFF = function (g, W, H, P) {
  var b = LOC.b, dL = (P.dL || 0) / 100, dR = (P.dR || 0) / 100, ds = (dL + dR) / 2, dth = (dR - dL) / b;
  var sc = Math.min(W / 0.9, (H - 80) / 0.75), cx = W / 2, cy = H - 90 - 0.1 * sc;
  var X = function (x) { return cx + x * sc; }, Y = function (y) { return cy - y * sc; };
  function car(x, y, th, a) {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-th); g.globalAlpha = a;
    g.fillStyle = ca('k', .18); g.strokeStyle = col('k'); g.lineWidth = 2; roundRect(g, -0.06 * sc, -0.09 * sc, 0.12 * sc, 0.18 * sc, 6); g.fill(); g.stroke();
    g.fillStyle = col('text'); g.fillRect(-0.085 * sc, -0.035 * sc, 0.02 * sc, 0.07 * sc); g.fillRect(0.065 * sc, -0.035 * sc, 0.02 * sc, 0.07 * sc);
    g.beginPath(); g.moveTo(0, -0.12 * sc); g.lineTo(-0.025 * sc, -0.08 * sc); g.lineTo(0.025 * sc, -0.08 * sc); g.closePath(); g.fill();
    g.restore();
  }
  /* 车头朝上（+y），θ 从上方逆时针为正 */
  var n = 40, pts = [[0, 0]], th = 0, x = 0, y = 0;
  for (var i = 0; i < n; i++) { var a = th + dth / n / 2; x += ds / n * -Math.sin(a); y += ds / n * Math.cos(a); th += dth / n; pts.push([x, y]); }
  ['L', 'R'].forEach(function (side) { var off = side === 'L' ? -b / 2 : b / 2, t2 = 0, xx = off, yy = 0, d = side === 'L' ? dL : dR; g.strokeStyle = side === 'L' ? col('i') : col('j'); g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(xx), Y(yy)); for (var i = 0; i < n; i++) { var a = t2 + dth / n / 2; xx += d / n * -Math.sin(a); yy += d / n * Math.cos(a); t2 += dth / n; g.lineTo(X(xx), Y(yy)); } g.stroke(); g.setLineDash([]); });
  g.strokeStyle = col('text'); g.lineWidth = 2.5; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); }); g.stroke();
  car(0, 0, 0, .45); car(x, y, th, 1);
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('车中心走了 Δs = ' + (ds * 100).toFixed(1) + ' cm，车头转了 Δθ = ' + (dth * 180 / Math.PI).toFixed(1) + '°', 12, H - 46);
  g.fillStyle = col('text-muted'); g.fillText('绿虚线：左轮　红虚线：右轮　黑线：车中心。轮距 b = 15 cm', 12, H - 22);
};
var CH_GYRO = function (g, W, H, P) {
  var r = gyroRun(P), m = Math.max(5, Math.abs(r.end) * 1.25);
  plot(g, { x: 0, y: 0, w: W, h: H - 40 }, { x0: 0, x1: 60, y0: -m, y1: m, xl: '时间 (s)', yl: '算出来的航向 (°)，车其实一动没动', hl: [{ y: 1.5, c: col('k') }, { y: -1.5, c: col('k') }], series: [{ x: r.t, y: r.y, c: col('j'), w: 2.5 }] });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('60 s 后航向误差 ' + r.end.toFixed(2) + '°' + (P.cal ? '（标定用了 ' + (P.N / 200).toFixed(2) + ' s）' : '（没有标定零偏）'), 12, H - 12);
};
var CH_FLOW = function (g, W, H, P) {
  var r = flowRun(P), mx = Math.max(250, Math.max.apply(null, r.e.map(function (v) { return v * 100; })) + 20), mn = Math.min(-20, Math.min.apply(null, r.e.map(function (v) { return v * 100; })) - 10), err = r.e.map(function (v, i) { return (v - r.x[i]) * 100; }), em = Math.max(10, Math.max.apply(null, err.map(Math.abs)) * 1.15);
  twoPlots(g, W, H, { x0: 0, x1: 20, y0: mn, y1: mx, yl: '位置 (cm)', series: [{ x: r.t, y: r.x.map(function (v) { return v * 100; }), c: col('text-muted'), w: 3 }, { x: r.t, y: r.e.map(function (v) { return v * 100; }), c: col('k'), w: 2 }], after: function (g2) { legend(g2, 60, 40, [['真实位置', col('text-muted')], ['光流算出来的', col('k')]]); } },
    { x0: 0, x1: 20, y0: -em, y1: em, xl: '时间 (s)', yl: '误差 (cm)，最大 ' + r.max.toFixed(1), hl: [{ y: 5, c: col('k') }, { y: -5, c: col('k') }], series: [{ x: r.t, y: err, c: col('j'), w: 2 }] }, 0.58);
};
var CH_FIX = function (g, W, H, P) {
  P = Object.assign({ fix: 1, sp: 1.25, dr: 2 }, P);
  var r = fixRun(P);
  plot(g, { x: 0, y: 0, w: W, h: H - 40 }, { x0: 0, x1: 10, y0: 0, y1: Math.max(8, r.max * 1.2), xl: '走过的路程 (m)', yl: '位置误差 (cm)', hl: [{ y: 3, c: col('k') }], vl: P.fix ? (function () { var a = []; for (var d = P.sp; d < 10; d += P.sp) a.push({ x: d, c: ca('i', .9), dash: [2, 3] }); return a; })() : [], series: [{ x: r.d, y: r.e, c: col('j'), w: 2.5 }] });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('最大误差 ' + r.max.toFixed(1) + ' cm' + (P.fix ? '。绿色竖线：经过一条标志线，位置被校正' : '。没有校正，误差一直涨'), 12, H - 12);
};
var CH_FUSE = function (g, W, H, P) {
  var r = fuseRun(P), eo = r.o.map(function (v, i) { return v - r.x[i]; }), ea = r.a.map(function (v, i) { return v - r.x[i]; }), ee = r.e.map(function (v, i) { return v - r.x[i]; });
  plot(g, { x: 0, y: 0, w: W, h: H - 40 }, { x0: 0, x1: 20, y0: -25, y1: 30, xl: '时间 (s)', yl: '各自的位置误差 (cm)', hl: [{ y: 0, c: col('text-muted'), dash: [] }], series: [{ x: r.t, y: ea, c: col('i'), w: 1, a: .8 }, { x: r.t, y: eo, c: col('j'), w: 2 }, { x: r.t, y: ee, c: col('k'), w: 2.5 }], after: function (g2) { legend(g2, 60, 40, [['绝对定位（UWB/视觉）', col('i')], ['里程计', col('j')], ['融合后', col('k')]]); } });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('融合后均方根误差 ' + r.rms.toFixed(2) + ' cm（只用绝对定位约 8 cm）', 12, H - 12);
};
var CH_UWB = function (g, W, H, P) {
  var res = uwbRun(P), an = UWB_LAY[P.lay || 0], fx = 4, fy = 3, s = Math.min((W - 40) / fx, (H - 70) / fy), ox = (W - fx * s) / 2, oy = 14;
  var X = function (x) { return ox + x * s; }, Y = function (y) { return oy + (fy - y) * s; };
  g.fillStyle = ca('i', .1); g.fillRect(X(0), Y(fy), fx * s, fy * s); g.strokeStyle = col('border'); g.strokeRect(X(0), Y(fy), fx * s, fy * s);
  res.forEach(function (q) { g.fillStyle = ca('k', .35); q.cl.forEach(function (e) { g.fillRect(X(e[0]) - 1.5, Y(e[1]) - 1.5, 3, 3); }); g.fillStyle = col('text'); g.beginPath(); g.arc(X(q.p[0]), Y(q.p[1]), 3, 0, 7); g.fill(); g.font = '12px system-ui'; g.textAlign = 'left'; g.fillText(q.rms.toFixed(0) + ' cm', X(q.p[0]) + 8, Y(q.p[1]) - 8); });
  an.forEach(function (a) { var x = X(a[0]), y = Y(a[1]); g.fillStyle = col('j'); g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x - 8, y + 6); g.lineTo(x + 8, y + 6); g.closePath(); g.fill(); });
  var worstR = Math.max.apply(null, res.map(function (q) { return q.rms; }));
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('4 m × 3 m 场地，红三角是基站，每个基站测距误差 ±10 cm。最差的点误差 ' + worstR.toFixed(0) + ' cm', 12, H - 30);
  g.fillStyle = col('text-muted'); g.fillText('蓝点：同一个位置测 120 次，每次算出来的结果', 12, H - 8);
};

/* ---------- 章节 ---------- */
CHAPTERS.push({ id: 'l1', title: '知道自己在哪：里程计、陀螺仪、光流与修正', tags: 'nav,mea', sum: '没有 GPS 的室内怎么定位：编码器里程计和它的两种系统误差，陀螺仪零偏标定，飞机用光流加 TOF 测速度，用标志线、互补滤波和 UWB/雷达把漂移拉回来。', steps: [
  { sec: '开篇', title: '它以为自己回到了起点', read: true, stage: 'chart', chart: CH_SQ, P: { eR: 0.8, eb: 4, cR: 0, cb: 0 },
    body: ROAD('l1') + HOOK('<p>上一章最后说，去重、上报方格、按航线飞，都要知道<b>飞机自己在地图的哪个位置</b>。小车也一样：2021F 送药车要知道走到了第几个路口；2024H 的小车有几段直道<b>没有引导线</b>，只能靠自己保持方向、算走了多远。</p><p>电赛在室内，没有 GPS，也不让在场外装东西。</p>', '<p>从最便宜、最常用的办法讲起：<b>数轮子转了多少圈</b>（里程计），看它的误差从哪来、怎么标定；再加上<b>陀螺仪</b>管方向；飞机没有轮子，就用<b>光流 + 测距</b>算速度。这三样都会越走越漂，最后讲怎么用<b>标志线、融合滤波、UWB 和激光雷达</b>把漂移拉回来。</p>') +
      '<p>右边是一辆小车，程序让它按编码器走一个 1 m 的正方形（逆时针），然后停下。它回到起点只差不到 1 cm，看起来很准。</p><p>这一章的第一个任务，就是揭穿这个“很准”。</p>' + course('nav', '导航与定位：航位推算（dead reckoning）') },
  { sec: '里程计', title: '两个轮子各走多少，车就怎么动', stage: 'chart', chart: CH_DIFF, P: { dL: 20, dR: 24 },
    body: '<p>两轮差速小车（左右各一个驱动轮，前后有万向轮）只有两个量能测：左轮走了多远 d<sub>L</sub>、右轮走了多远 d<sub>R</sub>。编码器数到 N 个脉冲，轮子走过的距离是：</p><div class="eq">d = N ÷ 每圈脉冲数 × π × 轮径</div>' +
      '<p>两个轮子走得一样，车就直走；不一样，车就沿一段圆弧拐弯。车中心走的距离和车头转的角度：</p><div class="eq">Δs = (d<sub>L</sub> + d<sub>R</sub>) ÷ 2　　Δθ = (d<sub>R</sub> − d<sub>L</sub>) ÷ b</div><p>b 是两个轮子中心的距离（轮距）。Δθ 的单位是弧度。</p>' +
      DEF('里程计（odometry）', '每个控制周期（比如 10 ms）读一次两个编码器的增量，用上面两个式子算出 Δs、Δθ，再累加到车的位置上：<br>x += Δs·cos θ，y += Δs·sin θ，θ += Δθ。<br>这种“从起点开始，一步步累加自己的运动”的定位叫<b>航位推算</b>。') +
      '<p>拖动两个滑块，看车怎么动。</p>',
    ctrls: [{ s: 'dL', l: '左轮走了 d_L', min: -30, max: 30, step: 0.5, v: 20, f: function (v) { return v + ' cm'; } }, { s: 'dR', l: '右轮走了 d_R', min: -30, max: 30, step: 0.5, v: 24, f: function (v) { return v + ' cm'; } }],
    task: { kind: 'check', goal: '让小车原地左转 90°：车中心不动（|Δs| < 1 cm），车头转 87°~93°。', fn: function (S, P) { var ds = (P.dL + P.dR) / 2, th = (P.dR - P.dL) / 15 * 180 / Math.PI; return Math.abs(ds) < 1 && th > 87 && th < 93; } },
    hints: ['原地转：两个轮子走一样多、方向相反。', 'Δθ = π/2 时，d_R − d_L = π/2 × 15 ≈ 23.6 cm，所以各走 11.8 cm。'],
    ok: '<p>左轮倒退 11.8 cm、右轮前进 11.8 cm，正好转 90°。程序里的“原地转 90°”就是这么写的：两个轮子反向各走 π·b/4。</p><p>注意这里用到了 b。如果你量的 b 和车的真实轮距不一样，转出来的角度就不是 90°。下一页先看另一个参数：轮径。</p>' + CODE('odom.c', 'void odom_update(int32_t nL, int32_t nR)   /* 本周期两个编码器的增量 */\n{\n    float dL = nL * (PI * D_L / PPR);     /* D_L、D_R 分开存，后面要单独标定 */\n    float dR = nR * (PI * D_R / PPR);\n    float ds = 0.5f * (dL + dR);\n    float dth = (dR - dL) / B;\n    x += ds * cosf(th + 0.5f * dth);        /* 用这一段的中间角度，误差更小 */\n    y += ds * sinf(th + 0.5f * dth);\n    th += dth;\n}', '每 10 ms 调用一次。nL、nR 用定时器编码器模式读出后清零（或者记住上一次的值做差）。') },
  { sec: '里程计', title: '先猜：轮子差 1%，2 米偏多少', stage: 'chart', chart: CH_DIFF, P: { dL: 20, dR: 20.2 },
    body: '<p>两个轮子标称都是 65 mm。但轮胎是橡胶的，装上车被压扁一点，两边受力不同，真实的有效直径会差一点点。假设右轮比左轮大 1%（0.65 mm，用卡尺都不一定量得出来）。</p><p>程序按编码器让两个轮子转一样多的圈数，以为自己在走直线，走了 2 m。轮距 15 cm。</p>',
    task: { kind: 'quiz', q: '车走到 2 m 时，横向偏离直线大约多少？', opts: ['2 mm，可以忽略', '2 cm', '十几厘米', '1 m 以上'], ans: 2,
      why: ['2 mm 是右轮多走的长度的十分之一。', '2 cm 是右轮比左轮多走的长度，不是横向偏差。', '', '没有那么夸张，但也不小。'] },
    ok: '<p>算一下：</p>' + DER(['右轮比左轮多走 2 m × 1% = 2 cm。', '车头一共转了 Δθ = 2 cm ÷ 15 cm ≈ 0.133 弧度 ≈ 7.6°。', '车是一点点转过去的，平均歪了一半的角度，横向偏差 ≈ 2 m × 0.133 ÷ 2 ≈ 13 cm。']) + '<p>差 0.65 mm，走 2 m 偏 13 cm。<b>轮距放大了轮径误差</b>：轮距越窄，同样的差别转出的角度越大。这就是只靠编码器算方向不靠谱的第一个原因。</p>' },
  EX('里程计', '例题：从脉冲数到位置', '<p>编码器每圈 1560 个脉冲（减速后），轮径 65 mm，轮距 15 cm。某 1 秒内，左轮计到 7680 个脉冲，右轮计到 7800 个。</p>',
    [num('左轮走了多少 cm？（保留一位小数）', 100.5, 0.15, 'cm', '7680 ÷ 1560 × π × 6.5 = 4.923 × 20.42 ≈ 100.5 cm。'),
     num('右轮走了多少 cm？（保留一位小数）', 102.1, 0.15, 'cm', '7800 ÷ 1560 = 5 圈，5 × 20.42 ≈ 102.1 cm。'),
     num('车中心走了多少 cm？', 101.3, 0.15, 'cm', '(100.5 + 102.1) ÷ 2 ≈ 101.3 cm。'),
     num('车头转了多少度？（保留整数）', 6, 0.6, '°', '(102.1 − 100.5) ÷ 15 ≈ 0.105 弧度 ≈ 6°，向左（右轮走得多）。'),
     opt('这 1 秒里车的平均速度和转弯方向是：', ['约 1 m/s，向左转', '约 1 m/s，向右转', '约 0.1 m/s，向左转', '约 1 m/s，直行'], 0, '101 cm/s，右轮快所以向左转。', ['', '右轮快车就往左偏。', '单位算错了。', '差了 6°，不算直行。'])],
    '<p>数值看起来都很“整齐”，但这 6° 如果是轮径误差造成的，而不是你想转，那每走 1 m 就歪 6°。</p>', CH_DIFF, { P: { dL: 100.5 / 5, dR: 102.1 / 5 } }),
  { sec: '标定', title: '动手：双向正方形，揪出藏起来的误差', stage: 'chart', chart: CH_SQ, P: { eR: 0.8, eb: 4, cR: 0, cb: 0, cw: 0 },
    body: '<p>里程计有两种<b>系统误差</b>（每次都一样、会累积的误差）：</p><ul><li><b>两个轮子直径不一样</b>：直走会慢慢拐弯（上一页）。</li><li><b>轮距 b 量得不准</b>：轮胎和地面接触的是一小块面，不是一条线，真实的有效轮距往往比你拿尺子量的轮子中心距大几个百分点。结果是每次“原地转 90°”都转得不够或者过头。</li></ul>' +
      '<p>右边这辆车，右轮真实直径比左轮大 0.8%，真实轮距比程序里写的大 4%。逆时针走正方形，误差只有 0.9 cm。</p><p>先打开“也顺时针跑一圈”。再调两个<b>补偿参数</b>（程序里右轮直径、轮距各放大百分之几），让两个方向都准。</p>',
    ctrls: [{ tog: 'cw', l: '也顺时针跑一圈', v: 0 }, { s: 'cR', l: '程序里右轮直径 +', min: 0, max: 2, step: 0.1, v: 0, f: function (v) { return v.toFixed(1) + ' %'; } }, { s: 'cb', l: '程序里轮距 +', min: 0, max: 8, step: 0.5, v: 0, f: function (v) { return v.toFixed(1) + ' %'; } }],
    reads: function (S, P) { var a = sqRun(P), b = sqRun(Object.assign({}, P, { cw: 1 })); return [['逆时针误差', a.err.toFixed(1) + ' cm', a.err < 3 ? 'ok' : 'bad'], ['顺时针误差', b.err.toFixed(1) + ' cm', b.err < 3 ? 'ok' : 'bad']]; },
    task: { kind: 'check', goal: '顺时针、逆时针都回到起点 3 cm 以内。', fn: function (S, P) { return P.cw && sqRun(P).err < 3 && sqRun(Object.assign({}, P, { cw: 1 })).err < 3; } },
    hints: ['先打开顺时针：一个方向 0.9 cm，另一个方向 30 cm。两个误差在逆时针时恰好互相抵消了。', '只调一个参数，总是一个方向好、另一个方向坏。两个一起调。', '右轮 +0.8%，轮距 +4%。'],
    ok: '<p>只跑一个方向，两种误差可能<b>正好互相抵消</b>：轮径差让车每条边往左偏一点，轮距偏小让每个弯转得不够，一个往里一个往外。换个方向，它们就叠加起来了。</p><p>这就是移动机器人里经典的 <b>UMBmark 标定法</b>：顺、逆时针各跑几圈正方形，记下终点偏差，用两组数据<b>分别</b>解出轮径比和轮距。实际做的时候：</p>' + DER(['先标轮距：让车原地转 10 圈（程序算的），看实际转了多少圈，按比例改 b。', '再标轮径比：直走 3 m，量横向偏了多少，用上一页的公式反推，改其中一个轮子的直径。', '最后标绝对尺度：直走 3 m，看程序算的距离和卷尺差多少，两个轮径一起按比例改。', '跑双向正方形验证。']) + NOTE('标定是在你的地面、你的车重下做的。比赛场地的地面（喷绘布、KT 板）和宿舍地板摩擦不一样，到了赛场最好花 10 分钟重新标一次。') },
  { sec: '陀螺仪', title: '方向交给陀螺仪', read: true, stage: 'chart', chart: CH_GYRO, P: { cal: 0, N: 200, temp: 1 },
    body: '<p>就算标定好了，编码器算方向还有一个绕不过去的问题：<b>打滑</b>。急加速、急转弯、压到线缆，轮子空转一下，编码器照样计数，算出来的角度就错了，而且错了就一直错。</p>' +
      '<p>所以常见的做法是：<b>距离用编码器，方向用陀螺仪</b>。陀螺仪测的是车身转动的角速度 ω（°/s），跟轮子打不打滑没关系。积分一下就是航向：</p><div class="eq">θ += ω × Δt</div>' +
      '<h3>麻烦在于零偏</h3><p>MPU6050、ICM42688 这类 MEMS 陀螺仪，车一动不动时读数也不是 0，而是一个小的常数，比如 0.6°/s，叫<b>零偏</b>（bias）。积分一分钟，就是 36°。右边就是一个没处理零偏的陀螺仪，车放在桌上不动，算出来的航向一直在转。</p>' +
      DEF('零偏（bias）与零偏稳定性', '零偏：静止时陀螺仪的输出。每次上电都不一样，还会随温度慢慢变。<br>零偏稳定性：零偏在一段时间里变化的程度。消费级 MEMS 陀螺大约每小时几度到几十度。') +
      PIT(['用磁力计（电子罗盘）定方向：室内有钢筋、桌腿，车上有电机和电池电流，磁场乱得很。电赛场地基本不能用。', '拿加速度计算航向：加速度计只能算俯仰和横滚（靠重力方向），绕竖直轴的航向它完全感觉不到。']) +
      EXAM('2024H 自动行驶小车', '<p>场地上两段半圆弧有黑线，中间的直道和对角线<b>没有引导线</b>。小车要从弧线末端出发，靠陀螺仪锁住航向直行到对面再接上弧线。航向差 3°，走 1 m 就偏 5 cm，可能就接不上线。这是陀螺仪航向保持的标准考法。</p>') +
      course('mea,nav', '传感器与测控：MEMS 陀螺仪的零偏与随机游走') },
  { sec: '陀螺仪', title: '动手：开机标定零偏', stage: 'chart', chart: CH_GYRO, P: { cal: 0, N: 10, temp: 1 },
    body: '<p>最简单有效的办法：<b>开机后静止一会儿，把这段时间陀螺仪读数的平均值当作零偏</b>，之后每次读数都减掉它。</p><p>平均多少个样本（采样率 200 Hz）？太少，平均值本身被噪声带偏；太多，开机要等很久。另外，芯片上电后会慢慢升温，零偏也会跟着变一点，标定改不了这部分。</p>',
    ctrls: [{ tog: 'cal', l: '开机标定零偏', v: 0 }, { s: 'N', l: '标定样本数 N', min: 10, max: 1000, step: 10, v: 10, f: function (v) { return v + '（' + (v / 200).toFixed(2) + ' s）'; } }, { tog: 'temp', l: '考虑升温引起的零偏变化', v: 1 }],
    task: { kind: 'check', goal: '在考虑升温的情况下，静止 60 s 后航向误差小于 1.5°。', fn: function (S, P) { return P.cal && P.temp && Math.abs(gyroRun(P).end) < 1.5; } },
    hints: ['先打开“开机标定零偏”。', 'N = 10 时平均值还带着不少噪声，残余零偏约 0.09°/s，60 s 就是 5°。', 'N 取 100（0.5 s）以上。'],
    ok: '<p>平均 N 个样本，噪声造成的估计误差按 1/√N 缩小：N 从 10 到 1000，误差缩小 10 倍。0.5~2 秒的静止标定足够了。剩下 0.6° 左右是升温造成的，标定管不了。</p>' + DER(['开机先别动车，等 1~2 s 做零偏标定（OLED 上显示“标定中”，比赛时别手抖）。', '<b>车停着的时候</b>（编码器两轮都是 0）顺便更新零偏：用一个很慢的低通滤波，把静止时的读数慢慢并进零偏。这样升温造成的漂移也能跟住。', '想更好，就换零偏稳定性更好的芯片（如 ICM42688、BMI088），或者买带内部融合的模块（如 JY61P、HWT101），直接输出航向角。', '还有一种误差叫<b>标度因数误差</b>：真转 360° 读出来 357°。把车原地转 10 圈，用实际圈数校正。']) + CODE('gyro.c', 'float gz_bias = 0;\nvoid gyro_calib(void)            /* 开机静止时调用 */\n{\n    float s = 0;\n    for (int i = 0; i < 400; i++) { s += imu_read_gz(); delay_ms(5); }\n    gz_bias = s / 400;\n}\nvoid yaw_update(float dt)        /* 每个控制周期 */\n{\n    float gz = imu_read_gz() - gz_bias;\n    if (car_is_still()) gz_bias += 0.001f * gz;   /* 静止时慢慢追踪零偏 */\n    yaw += gz * dt;\n}', '400 个样本、2 秒。car_is_still() 用两个编码器都为 0 来判断。') },
  { sec: '陀螺仪', title: '先猜：掉头之后信谁', stage: 'chart', chart: CH_GYRO, P: { cal: 1, N: 400, temp: 1 },
    body: '<p>2021F 送药车：送完药原地掉头 180° 往回开。程序记录了两个角度：</p><ul><li>编码器算出的转角：180°（程序就是按这个停的）</li><li>陀螺仪（标定过零偏）积分的转角：172°</li></ul><p>车停下来，车头看起来确实没有对正走廊。</p>',
    task: { kind: 'quiz', q: '该信哪个？下一步怎么做？', opts: ['信编码器：它直接测轮子，没有零偏', '信陀螺仪：原地转的时候轮子会打滑和侧滑，编码器多算了；应该用陀螺仪的角度来决定什么时候停', '两个取平均，176°', '都不信，只能靠摄像头'], ans: 1,
      why: ['原地转弯是打滑最厉害的动作，编码器数的是轮子转了多少，不是车转了多少。', '', '平均没有道理：一个有明显的系统误差，一个基本准确。', '摄像头可以辅助，但陀螺仪本来就能做好这件事。'] },
    ok: '<p>原地转时两个轮子在地上“搓”，轮胎侧滑很明显，编码器测的角度系统性偏大，而且随地面变化。所以<b>转弯一定要用陀螺仪角度闭环</b>：目标航向 = 当前航向 + 180°，用 PD 控制两个轮子的差速，误差小于 1° 才算转完。</p><p>那 8° 的差别用标定过的陀螺仪测，能准到 1° 以内。别忘了：陀螺仪自己也要做上一页说的标度因数标定。</p>' },
  { sec: '光流', title: '飞机没有轮子：光流加测距', read: true, stage: 'chart', chart: CH_FLOW, P: { comp: 1, tof: 1, tex: 1 },
    body: '<p>小车数轮子，飞机数什么？电赛四旋翼最常用的是<b>光流模块</b>：一个朝下看的小摄像头，每秒几百帧，算出地面纹理在画面里移动得有多快。</p>' +
      DEF('光流（optical flow）', '画面里的图案在相邻两帧之间移动了多少。光流模块输出的是<b>角速度</b>（rad/s 或者“像素/帧”）：地面相对摄像头，每秒扫过了多大的角度。') +
      '<p>为什么输出是角度？同样的速度，飞得越高，地面在画面里移动得越慢。所以要换成速度，必须乘以高度：</p><div class="eq">v = ω<sub>光流</sub> × h</div>' +
      '<p>h 由朝下的 <b>TOF 激光测距</b>（如 VL53L1X）给出。还有一件事：飞机<b>自己一低头</b>，地面在画面里也会动，光流模块分不清这是平移还是转动。所以要减掉陀螺仪测到的转动角速度：</p><div class="eq">v = (ω<sub>光流</sub> − ω<sub>陀螺</sub>) × h</div>' +
      '<p>右图是全部做对时的效果：飞机 10 s 飞 2 m 再悬停，算出的位置误差在 1 cm 左右。下一页把这几样东西一个个拿掉看看。</p>' +
      NOTE('你的 ESP32 无人机要加定点，最小改动是：下面装一块 PMW3901 光流 + VL53L1X 测距（有现成的二合一小板），SPI/I²C 接 ESP32。商用的 LC302、UP-FLOW 模块内部做好了转动补偿，串口直接输出速度。') +
      course('nav,mea', '导航与定位：视觉里程计 · 传感器与测控：激光测距（TOF）') },
  { sec: '光流', title: '动手：拿掉一样，看漂多少', stage: 'chart', chart: CH_FLOW, P: { comp: 0, tof: 0, tex: 1 },
    body: '<p>三个开关：</p><ul><li><b>转动补偿</b>：减掉陀螺仪角速度。飞机在定点时会不停小幅度前后晃（±4° 左右）。</li><li><b>用 TOF 测高度</b>：不用的话，程序里写死“高度 1 m”，但飞机实际飞在 1.3 m。</li><li><b>地面有纹理</b>：关掉就是一块纯白、反光的地面。</li></ul>',
    ctrls: [{ tog: 'comp', l: '转动补偿', v: 0 }, { tog: 'tof', l: '用 TOF 测高度', v: 0 }, { tog: 'tex', l: '地面有纹理', v: 1 }],
    reads: function (S, P) { var r = flowRun(P); return [['最大误差', r.max.toFixed(1) + ' cm', r.max < 5 ? 'ok' : 'bad'], ['悬停时误差', r.end.toFixed(1) + ' cm', '']]; },
    task: { kind: 'check', goal: '整个 20 s 里，算出的位置和真实位置相差不超过 5 cm。', fn: function (S, P) { return flowRun(P).max < 5; } },
    hints: ['先打开 TOF：高度写死 1 m 而实际 1.3 m，速度少算 23%，2 m 就少了 46 cm。', '再打开转动补偿：前后晃会让位置估计也跟着晃十几厘米。', '地面纹理不能关。'],
    ok: '<p>三样缺一不可：</p><ul><li>高度错，速度按比例错，飞得越远差得越多。</li><li>不补偿转动，飞机一晃，位置估计就跟着晃。把这个估计送进位置环，位置环又去纠正一个并不存在的偏移，飞机就越晃越厉害。</li><li>纹理没了，光流模块就“瞎”了。它通常会输出一个<b>质量值</b>（quality/confidence），质量低于阈值就别用它的数据，改为保持姿态水平、只定高。</li></ul>' + PIT(['白色 KT 板、反光的瓷砖、纯色喷绘布，光流都会失效。2019B 等题的场地底色较浅：提前在类似的地面上试飞。', '光流在低于 0.3 m 或者高于 2~3 m 时质量会下降（看模块手册）。', 'TOF 测的是斜距：飞机倾斜 θ 时，真实高度 = 读数 × cos θ。倾斜 10° 差 1.5%。']) },
  EX('光流', '例题：换算速度', '<p>飞机飞在 1.2 m 高。光流模块输出 0.25 rad/s（向前），同一时刻陀螺仪测到俯仰角速度 0.05 rad/s（低头，方向和光流一致）。</p>',
    [num('飞机向前的真实速度是多少 m/s？', 0.24, 0.005, 'm/s', '(0.25 − 0.05) × 1.2 = 0.24 m/s。'),
     num('如果忘了减陀螺仪，会算成多少 m/s？', 0.3, 0.005, 'm/s', '0.25 × 1.2 = 0.30 m/s，多了 25%。'),
     num('如果减了陀螺仪，但高度写死成 1.0 m，会算成多少 m/s？', 0.2, 0.005, 'm/s', '0.2 × 1.0 = 0.20 m/s，少了 17%。'),
     num('飞机此刻倾斜 10°，TOF 读数是 1.22 m。真实高度是多少 m？（保留两位小数）', 1.2, 0.006, 'm', '1.22 × cos 10° ≈ 1.20 m。')],
    '<p>光流输出的是角速度，必须先减掉自转，再乘以高度，才是速度；速度积分才是位置。每一步的误差都会传到最后。</p>', CH_FLOW, { P: { comp: 1, tof: 1, tex: 1 } }),
  { sec: '修正', title: '漂移拉回来：标志线和已知位置', stage: 'chart', chart: CH_FIX, P: { fix: 0, sp: 3, dr: 2 },
    body: '<p>不管是里程计还是光流，本质都是<b>把速度一点点加起来</b>，误差只会越积越多。标定得再好，每走 1 m 也会差 1~2 cm。走 10 m 就是十几厘米。</p>' +
      '<p>办法是在路上找一些<b>位置已知的东西</b>，每经过一个，就把自己的位置“对齐”一次：</p><ul><li>小车：路口的横线、场地边上的标志线、黑白格子的边（灰度传感器扫过时会跳变）。</li><li>飞机：下视摄像头看到的方格交点、AprilTag、题目给的色块或者“标志线”。2021G 植保飞行器的场地上，上侧和右侧就各有一条 0.5 cm 宽的黑色标志线。</li></ul>' +
      '<p>右边：里程计每米漂 2 cm。打开“经过标志线时校正”，调整标志线间距。</p>',
    ctrls: [{ tog: 'fix', l: '经过标志线时校正', v: 0 }, { s: 'sp', l: '标志线间距', min: 0.5, max: 4, step: 0.25, v: 3, f: function (v) { return v.toFixed(2) + ' m'; } }, { s: 'dr', l: '里程计每米漂', min: 0.5, max: 4, step: 0.5, v: 2, f: function (v) { return v.toFixed(1) + ' cm'; } }],
    task: { kind: 'check', goal: '每米漂 2 cm（或更差）时，全程误差不超过 3 cm。', fn: function (S, P) { return P.fix && P.dr >= 2 && fixRun(P).max <= 3; } },
    hints: ['先打开校正。', '误差最大时是刚好要到下一条线之前：间距 × 2 cm/m + 0.3 cm ≤ 3 cm。', '间距 1.25 m 以内。'],
    ok: '<p>误差最大值 ≈ 间距 × 漂移率 + 校正本身的误差。所以要么让里程计更准（标定），要么让参照物更密。</p><p>写程序时注意：校正只改<b>已知的那个方向</b>。横线只告诉你“现在 x = 1.5 m”，不知道 y；方格交点能同时给 x 和 y。另外，校正要防误判：线宽、灰度跳变持续的时间、和预估位置的距离都要对得上（预估在 1.5 m 附近 ±20 cm 内看到线，才认为是这条线），否则一个阴影就能把位置拉到错误的地方。</p>' + course('nav', '导航与定位：地图匹配与位置重置') },
  { sec: '修正', title: '融合：一个平滑但会漂，一个不漂但很抖', stage: 'chart', chart: CH_FUSE, P: { a: 0 },
    body: '<p>如果有一种定位<b>随时</b>都能给出绝对位置（比如 UWB、摄像头看 AprilTag、激光雷达），但每次读数都抖 ±8 cm，该怎么用？</p><ul><li>只用它：位置一直跳，送进位置环，飞机跟着抖。</li><li>只用里程计：很平滑，但慢慢漂走（右图红线，每米漂 4 cm）。</li></ul>' +
      DEF('互补滤波', '每个周期：<br>估计 = α × (上次估计 + 里程计这一步走的) + (1 − α) × 绝对定位读数<br>α 接近 1 时主要相信里程计（平滑），1 − α 那一小部分一点点把它往绝对位置拉（不漂）。') +
      '<p>这和飞控里用陀螺仪 + 加速度计算姿态的互补滤波是同一个思路：<b>短期信变化量，长期信绝对量</b>。拖动 α，让融合结果的误差最小。</p>',
    ctrls: [{ s: 'a', l: 'α（信里程计的程度）', min: 0, max: 0.999, step: 0.001, v: 0, f: function (v) { return v.toFixed(3); } }],
    task: { kind: 'check', goal: '融合后均方根误差小于 2.5 cm（只用绝对定位是 8 cm）。', fn: function (S, P) { return fuseRun(P).rms < 2.5; } },
    hints: ['α = 0 就是只用绝对定位；α 接近 1 就是只用里程计。最佳值在中间偏 1 的地方。', '试试 0.9~0.96。'],
    ok: '<p>α ≈ 0.95 时误差最小，约 2 cm，比两种方法单独用都好得多。α 再大，里程计的漂移就压不住了；再小，绝对定位的抖动就滤不掉。</p><p><b>卡尔曼滤波</b>可以理解为“自动算出最佳 α”的互补滤波：它根据两种传感器各自的噪声大小，每一步算出该信谁多少，还能顺便估计速度。比赛里用一维的、手写十几行的卡尔曼就够了，不必上复杂的库。</p>' + course('nav,prob', '导航与定位：多传感器融合 · 概率论：卡尔曼滤波') },
  { sec: '绝对定位', title: 'UWB 和激光雷达：直接测出自己在哪', stage: 'chart', chart: CH_UWB, P: { lay: 2 },
    body: '<h3>UWB：量到几个基站的距离</h3><p>在场地周围放几个 UWB 基站，车或飞机上放一个标签，标签能测出到每个基站的距离（误差约 ±10 cm）。知道到三个以上已知点的距离，就能解出自己的位置（三边定位，用最小二乘解）。</p>' +
      '<p>精度不只取决于测距误差，还取决于<b>基站摆在哪</b>。右边换几种摆法看看。</p>',
    ctrls: [{ sel: 'lay', l: '基站摆法', v: 2, opts: [[0, '四个角'], [1, '一条边上排成一排'], [2, '挤在一条边的中间']] }],
    task: { kind: 'check', goal: '找到一种摆法，让 5 个测试点的误差都小于 12 cm。', fn: function (S, P) { return uwbRun(P).every(function (q) { return q.rms < 12; }); } },
    hints: ['基站挤在一起，各个方向的距离几乎一样变化，算不准。', '把基站分散到场地四周。'],
    ok: '<p>基站<b>围住</b>场地时，从任何位置看过去，几个基站的方向都差得很开，测距误差不会被放大。基站挤在一起或排成一条线时，某个方向上几个距离几乎同时变，误差被放大好几倍。这个放大倍数叫 <b>GDOP</b>（几何精度因子），GPS 也一样。排成一排还有一个问题：分不清自己在线的这边还是那边。</p>' +
      '<h3>激光雷达：扫一圈，和墙比</h3><p>2D 激光雷达（如 RPLIDAR、思岚、乐动的十几米款）一圈测几百个点的距离。场地有围栏或墙时，用 SLAM 建图定位（树莓派或 RK3566 上跑 Cartographer），精度 2~5 cm、不漂。2023G 等飞行器题有队伍用它，代价是重量、价格和一台机载电脑。</p>' +
      PIT(['<b>先看规则</b>：2021F 写明“外界不得有附加装置”；不少题要求“不得在场地内外设置任何辅助标志”。UWB 基站属于场外装置，多数题目不允许。激光雷达、光流、编码器装在车上，没有这个问题。', '激光雷达在空旷的场地（四周没有墙、没有围栏）里没东西可扫，就定不了位。']) + course('nav,la', '导航与定位：三边定位与 GDOP · 线性代数：最小二乘') },
  { sec: '选型', title: '电赛里怎么选', read: true, stage: 'chart', chart: CH_FUSE, P: { a: 0.95 },
    body: '<table><tr><th>方案</th><th>谁用</th><th>精度</th><th>会漂吗</th><th>成本和代价</th></tr>' +
      '<tr><td>编码器里程计</td><td>小车</td><td>标定后每米 1~2 cm</td><td>会，打滑更糟</td><td>几乎免费，电机自带</td></tr>' +
      '<tr><td>陀螺仪航向</td><td>小车、飞机</td><td>标定后每分钟 1° 左右</td><td>会，慢</td><td>几块到几十块</td></tr>' +
      '<tr><td>光流 + TOF</td><td>飞机</td><td>好纹理下每米 2~5 cm</td><td>会</td><td>一两百块，怕白地面</td></tr>' +
      '<tr><td>标志线、方格、AprilTag</td><td>都可以</td><td>经过时 1 cm 级</td><td>不漂，但只在经过时有</td><td>要题目场地上本来就有</td></tr>' +
      '<tr><td>2D 激光雷达 SLAM</td><td>飞机、大车</td><td>2~5 cm</td><td>不漂</td><td>几百到上千元，需要机载电脑，要有墙</td></tr>' +
      '<tr><td>UWB</td><td>都可以</td><td>10 cm 左右</td><td>不漂</td><td>要在场外放基站，多数题不允许</td></tr></table>' +
      '<h3>推荐组合</h3><ul><li><b>小车</b>：编码器管距离 + 陀螺仪管方向，经过路口线、标志线时校正。这是 2021F、2024H、2025 年各小车题的标准配置。</li><li><b>飞机</b>：光流 + TOF 定点定高，下视摄像头看到方格、色块、AprilTag 时校正。预算够、场地有围栏，再考虑激光雷达。</li></ul>' +
      NOTE('定位精度要和题目的精度要求一起看。2025H 的方格是 50 cm：位置误差 10 cm 去重和上报都没问题；2021G 要求在 0.5 m × 0.5 m 的小方块里做动作，误差也要在 10 cm 内；激光打靶类的题（2023E、2025E）精度要求是厘米级，但那是云台的事，不是定位的事。') },
  EX('练习', '本章练习', '<p>6 道小题，覆盖这一章。做错的会进错题本。</p>',
    [opt('小车逆时针走正方形回到起点只差 1 cm，说明：', ['里程计已经标定好了', '不一定：两种系统误差可能在这个方向上互相抵消，要再顺时针跑一圈验证', '轮径一定是准的', '轮距一定是准的'], 1, 'UMBmark：双向各跑一次。', ['单向结果会骗人。', '', '轮径误差可能被轮距误差抵消。', '同上。']),
     num('轮距 16 cm，原地转 90° 时每个轮子要走多少 cm？（保留一位小数）', 12.6, 0.15, 'cm', 'π/2 × 16 ÷ 2 ≈ 12.6 cm。'),
     num('陀螺仪零偏 0.5°/s 没有扣掉，静止 30 s 后航向误差多少度？', 15, 0.1, '°', '0.5 × 30 = 15°。'),
     opt('小车原地掉头，转角应该用什么来闭环？', ['编码器', '陀螺仪', '加速度计', '磁力计'], 1, '原地转时轮子侧滑，编码器不准。', ['会打滑。', '', '加速度计感觉不到航向。', '室内磁场太乱。']),
     num('光流输出 0.3 rad/s，飞机没有转动，高度 0.8 m，速度是多少 m/s？', 0.24, 0.005, 'm/s', '0.3 × 0.8 = 0.24 m/s。'),
     opt('里程计每米漂 1.5 cm，要求误差始终小于 3 cm，路上标志线至少多密？', ['每 4 m 一条', '每 2 m 一条左右（1.5 × 2 = 3）', '每 10 m 一条', '不需要'], 1, '误差 ≈ 间距 × 漂移率，再留一点余量更稳。', ['4 m 会漂到 6 cm。', '', '15 cm。', '误差会一直累积。'])],
    '<p>定位的完整思路：<b>相对量（编码器、陀螺、光流）负责平滑和实时，绝对量（标志、方格、雷达）负责把漂移拉回来</b>。</p>', CH_SQ, { P: { eR: 0.8, eb: 4, cR: 0.8, cb: 4, cw: 1 } }),
  summaryStep(CH_FIX, ['差速小车：Δs = (d<sub>L</sub> + d<sub>R</sub>)/2，Δθ = (d<sub>R</sub> − d<sub>L</sub>)/b，累加得到位置。轮距越窄，轮径误差造成的转角越大。', '里程计两种系统误差（轮径差、轮距）可能在单方向上互相抵消，要顺、逆时针各跑一次正方形来标定（UMBmark）。', '距离用编码器，方向用陀螺仪。陀螺仪开机静止标定零偏（0.5~2 s），静止时继续追踪零偏，再标一次标度因数。', '光流输出的是角速度：v = (ω<sub>光流</sub> − ω<sub>陀螺</sub>) × h。高度要用 TOF 实测并做倾斜修正；白地面会失效，要看质量值。', '所有相对定位都会漂：用标志线、方格、AprilTag 在经过时校正；有随时可用的绝对定位，就用互补滤波（或卡尔曼）融合。', 'UWB 基站要围住场地（GDOP），但多数题不允许场外装置；激光雷达不漂，但贵、重、需要墙。先看规则再选。'],
    ['J. Borenstein, L. Feng, “UMBmark: A Benchmark Test for Measuring Odometry Errors in Mobile Robots”, 1995。', 'PX4 文档：Optical Flow（光流与测距传感器的安装和参数）。', '2021F、2021G、2024H 原题。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_FUSE, P: { a: 0.95 },
    body: '<p>现在车和飞机都知道自己在哪了。</p>' + NEXTQ('<p>可这一章算出的位置、上一章认出的目标，分别在不同的芯片上：视觉在 OpenMV 或 MaixCam 上，位置在主控上，任务进度要显示在地面站上，2021F 和 2023G 还要两辆车、车和飞机之间互相通知。数据从一块板子传到另一块，怎么保证<b>不丢、不错、不乱序</b>？下一段：把话说清楚。</p>') }
]) });
