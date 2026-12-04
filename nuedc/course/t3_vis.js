/* ===================== 专题二 · 视觉：通用仿真画面 ===================== */
/* 一块 80×60 像素的“摄像头画面”：白色屏幕 + 黑胶带 A4 框 + 红色贴纸 + 激光点。
   光照 lt（0.3~1.3）、曝光 ex（0.1~1.2）、框的旋转角 rot。反光物体亮度 = 颜色 × 光照 × 曝光；激光是自己发光，只乘曝光。 */
var IW = 80, IH = 60;
function srgb2lab(r, g, b) {
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  var R = lin(r), G = lin(g), B = lin(b);
  var X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  var fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
function sceneOf(o) {
  return memo('s' + JSON.stringify(o), function () {
    var lt = o.lt == null ? 1 : o.lt, ex = o.ex == null ? 1 : o.ex, rot = (o.rot || 0) * Math.PI / 180, px = [], truth = [], lab = [];
    var cxr = 40, cyr = 30, hw = 22, hh = 16, cs = Math.cos(rot), sn = Math.sin(rot);
    for (var y = 0; y < IH; y++) for (var x = 0; x < IW; x++) {
      var shade = lt * (0.75 + 0.35 * x / IW) * (o.shadow && x < 34 && y > 26 ? 0.45 : 1);
      var base = [228, 228, 222], kind = 0;
      var dx = x - cxr, dy = y - cyr, u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
      var inO = Math.abs(u) <= hw && Math.abs(v) <= hh, inI = Math.abs(u) <= hw - 2.2 && Math.abs(v) <= hh - 2.2;
      if (inO && !inI) { base = [38, 38, 42]; kind = 2; }
      if (Math.hypot(x - 57, y - 13) < 4.2) { base = [205, 38, 45]; kind = 1; }
      if (Math.hypot(x - 22, y - 44) < 3.4) { base = [195, 45, 50]; kind = 1; }
      var c = [base[0] * shade * ex, base[1] * shade * ex, base[2] * shade * ex];
      var dl = Math.hypot(x - (o.lx || 30), y - (o.ly || 22)), dg = Math.hypot(x - 46, y - 36);
      if (o.laser) { var k = Math.max(0, 1 - dl / 2.2) * 700 * ex; c[0] += k * 1.0; c[1] += k * 0.28; c[2] += k * 0.28; if (dl < 1.6) kind = 3; }
      if (o.green) { var k2 = Math.max(0, 1 - dg / 2.2) * 700 * ex; c[0] += k2 * 0.3; c[1] += k2 * 1.0; c[2] += k2 * 0.4; if (dg < 1.6) kind = 4; }
      var n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; n = (n < 0 ? n + 1 : n) - 0.5;
      c = c.map(function (v) { return Math.max(0, Math.min(255, v + n * 10)); });
      px.push(c); truth.push(kind); lab.push(srgb2lab(c[0], c[1], c[2]));
    }
    return { px: px, truth: truth, lab: lab };
  });
}
/* 画画面；mask(i) 为真的像素描边高亮 */
function drawImg(g, W, H, sc, mask, opts) {
  opts = opts || {};
  var s = Math.min((W - 20) / IW, (H - (opts.foot || 60)) / IH), ox = (W - IW * s) / 2, oy = 10;
  for (var i = 0; i < sc.px.length; i++) { var x = i % IW, y = (i / IW) | 0, c = sc.px[i]; g.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; g.fillRect(ox + x * s, oy + y * s, s + .6, s + .6); }
  if (mask) { g.fillStyle = 'rgba(0,200,255,0.78)'; for (var j = 0; j < sc.px.length; j++) if (mask(j)) { var xx = j % IW, yy = (j / IW) | 0; g.fillRect(ox + xx * s + s * .18, oy + yy * s + s * .18, s * .64, s * .64); } }
  if (opts.after) opts.after(g, ox, oy, s);
  return { ox: ox, oy: oy, s: s, bottom: oy + IH * s };
}
function maskScore(sc, mask, kind) { var tp = 0, fp = 0, fn = 0; for (var i = 0; i < sc.px.length; i++) { var m = mask(i), t = sc.truth[i] === kind; if (m && t) tp++; else if (m) fp++; else if (t) fn++; } return { iou: tp / Math.max(1, tp + fp + fn), tp: tp, fp: fp, fn: fn }; }
var LIGHTS = [[1.25, '很亮（窗边）'], [0.8, '正常'], [0.4, '很暗（阴天）']];
function rgbMask(sc, P) { return function (i) { var c = sc.px[i]; return c[0] >= P.rmin && c[1] <= P.gmax && c[2] <= P.gmax; }; }
function labMask(sc, P) { return function (i) { var l = sc.lab[i]; return l[1] >= P.amin && l[0] >= P.lmin; }; }
function worst(P, fnMask) { var w = 1; LIGHTS.forEach(function (L) { var sc = sceneOf({ lt: L[0] }); w = Math.min(w, maskScore(sc, fnMask(sc, P), 1).iou); }); return w; }
var CH_IMG3 = function (fnMask) {
  return function (g, W, H, P) {
    var cw = (W - 20) / 3, s1 = Math.min((cw - 8) / IW, (H * 0.62) / IH), s2 = Math.min((W * 0.6) / IW, (H - 40) / (3 * IH + 3 * 14) ), stack = s2 > s1 * 1.15, s = stack ? s2 : s1;
    g.font = '13px system-ui,sans-serif';
    LIGHTS.forEach(function (L, k) {
      var sc = sceneOf({ lt: L[0] }), m = fnMask ? fnMask(sc, P) : null;
      var ox = stack ? 10 : 10 + k * cw + (cw - IW * s) / 2, oy = stack ? 10 + k * (IH * s + 14) : 14;
      for (var i = 0; i < sc.px.length; i++) { var x = i % IW, y = (i / IW) | 0, c = sc.px[i]; g.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; g.fillRect(ox + x * s, oy + y * s, s + .6, s + .6); if (m && m(i)) { g.fillStyle = 'rgba(0,200,255,0.8)'; g.fillRect(ox + x * s + s * .15, oy + y * s + s * .15, s * .7, s * .7); } }
      var tx = stack ? ox + IW * s + 14 : ox + IW * s / 2, ty = stack ? oy + IH * s / 2 - 10 : oy + IH * s + 18;
      g.textAlign = stack ? 'left' : 'center'; g.fillStyle = col('text'); g.fillText(L[1], tx, ty);
      if (m) { var sco = maskScore(sc, m, 1); g.fillStyle = sco.iou > .8 ? col('i') : col('j'); g.fillText('重合度 ' + Math.round(sco.iou * 100) + '%', tx, ty + 20); g.fillStyle = col('text-muted'); g.fillText('误报 ' + sco.fp + ' 像素', tx, ty + 40); }
    });
    g.textAlign = 'left'; g.fillStyle = col('text-muted');
    g.fillText(fnMask ? '青色小方块：被阈值选中的像素。目标是两张红色贴纸。' : '同一张屏幕、同样两张红贴纸，在三种光照下拍到的画面', 10, H - 12);
  };
};

function comps(sc, mask, minA) {
  var seen = new Uint8Array(IW * IH), out = [];
  for (var i = 0; i < IW * IH; i++) {
    if (seen[i] || !mask(i)) continue;
    var q = [i], k = 0, n = 0, sx = 0, sy = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; seen[i] = 1;
    while (k < q.length) { var j = q[k++], x = j % IW, y = (j / IW) | 0; n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var nx = x + d[0], ny = y + d[1], nj = ny * IW + nx; if (nx >= 0 && nx < IW && ny >= 0 && ny < IH && !seen[nj] && mask(nj)) { seen[nj] = 1; q.push(nj); } }); }
    if (n >= (minA || 1)) out.push({ n: n, cx: sx / n, cy: sy / n, x0: x0, y0: y0, x1: x1, y1: y1 });
  }
  return out;
}
var CH_RGB3 = CH_IMG3(rgbMask), CH_LAB3 = CH_IMG3(labMask), CH_RAW3 = CH_IMG3(null);
var CH_PIX = function (g, W, H, P) {
  var sc = sceneOf({ lt: 0.8 }), r = drawImg(g, W, H, sc, null, { foot: 120 });
  var pick = [[57, 13, '红贴纸'], [18, 30, '黑胶带'], [8, 6, '白屏幕']];
  g.font = '13px system-ui,sans-serif'; g.textAlign = 'left';
  pick.forEach(function (p, k) { var c = sc.px[p[1] * IW + p[0]], x = r.ox + p[0] * r.s, y = r.oy + p[1] * r.s; g.strokeStyle = col('k'); g.lineWidth = 2; g.strokeRect(x - 1, y - 1, r.s + 2, r.s + 2);
    var ty = r.bottom + 22 + k * 22; g.fillStyle = 'rgb(' + c.map(function (v) { return v | 0; }).join(',') + ')'; g.fillRect(14, ty - 10, 14, 14); g.strokeStyle = col('border'); g.strokeRect(14, ty - 10, 14, 14);
    g.fillStyle = col('text'); g.fillText(p[2] + '：R = ' + (c[0] | 0) + '，G = ' + (c[1] | 0) + '，B = ' + (c[2] | 0), 36, ty + 2); });
};
var CH_LABSP = function (g, W, H, P) {
  var pts = []; LIGHTS.forEach(function (L) { var sc = sceneOf({ lt: L[0] }); for (var i = 0; i < sc.px.length; i += 3) pts.push([sc.lab[i][1], sc.lab[i][0], sc.truth[i]]); });
  plot(g, { x: 0, y: 0, w: W, h: H }, { x0: -20, x1: 90, y0: 0, y1: 100, yl: '亮度 L', xl: '红绿分量 a（右边越红，左边越绿）', vl: P.amin != null ? [{ x: P.amin, c: col('k'), dash: [] }] : [], hl: P.lmin != null ? [{ y: P.lmin, c: col('k'), dash: [] }] : [],
    after: function (g2, X, Y) { pts.forEach(function (p) { g2.fillStyle = p[2] === 1 ? col('j') : p[2] === 2 ? col('text') : ca('text-muted', .5); g2.fillRect(X(p[0]) - 1.5, Y(p[1]) - 1.5, 3, 3); }); } });
  legend(g, 60, H - 46, [['红贴纸', col('j')], ['黑胶带', col('text')], ['白屏幕', col('text-muted')]]);
};
function laserMasks(sc) { return { r: function (i) { var l = sc.lab[i]; return l[1] >= 25 && l[0] >= 40; }, gr: function (i) { var l = sc.lab[i]; return l[1] <= -25 && l[0] >= 40; } }; }
function laserScore(ex) { var sc = sceneOf({ lt: 0.8, ex: ex, laser: 1, green: 1 }), m = laserMasks(sc), r = 0, gg = 0, fp = 0; for (var i = 0; i < sc.px.length; i++) { if (m.r(i)) { if (sc.truth[i] === 3 || Math.hypot(i % IW - 30, ((i / IW) | 0) - 22) < 3) r++; else fp++; } if (m.gr(i)) { if (Math.hypot(i % IW - 46, ((i / IW) | 0) - 36) < 3) gg++; else fp++; } } return { r: r, g: gg, fp: fp }; }
var CH_EXPO = function (g, W, H, P) {
  var sc = sceneOf({ lt: 0.8, ex: P.ex, laser: 1, green: 1 }), m = laserMasks(sc), s = laserScore(P.ex);
  var r = drawImg(g, W, H, sc, null, { foot: 70, after: function (g2, ox, oy, sz) { for (var i = 0; i < sc.px.length; i++) { var x = i % IW, y = (i / IW) | 0; if (m.r(i)) { g2.strokeStyle = '#00d0ff'; g2.lineWidth = 2; g2.strokeRect(ox + x * sz, oy + y * sz, sz, sz); } if (m.gr(i)) { g2.strokeStyle = '#ff40ff'; g2.lineWidth = 2; g2.strokeRect(ox + x * sz, oy + y * sz, sz, sz); } } } });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('认出的红激光像素 ' + s.r + '（青框），绿激光像素 ' + s.g + '（紫框），认错的像素 ' + s.fp, 12, r.bottom + 24);
  g.fillStyle = col('text-muted'); g.fillText('判定规则：红 = a ≥ 25 且 L ≥ 40；绿 = a ≤ −25 且 L ≥ 40', 12, r.bottom + 46);
};
var CH_BLOB = function (g, W, H, P) {
  var sc = sceneOf({ lt: 0.8 }), noise = P.noise ? function (i) { var x = i % IW, y = (i / IW) | 0; return ((x * 7 + y * 13) % 29 === 0) && x > 3 && y > 3; } : function () { return false; };
  var base = labMask(sc, { amin: 15, lmin: 0 }), mask = function (i) { return base(i) || noise(i); }, cs = comps(sc, mask, P.amin2 || 1);
  var r = drawImg(g, W, H, sc, mask, { foot: 60, after: function (g2, ox, oy, s) { cs.forEach(function (c) { g2.strokeStyle = col('result'); g2.lineWidth = 2; g2.strokeRect(ox + c.x0 * s - 2, oy + c.y0 * s - 2, (c.x1 - c.x0 + 1) * s + 4, (c.y1 - c.y0 + 1) * s + 4); g2.fillStyle = col('result'); g2.beginPath(); g2.arc(ox + (c.cx + .5) * s, oy + (c.cy + .5) * s, 4, 0, 7); g2.fill(); }); } });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('找到 ' + cs.length + ' 个色块（橙框）。最大的一块：' + (cs.length ? Math.max.apply(null, cs.map(function (c) { return c.n; })) + ' 像素' : '无'), 12, r.bottom + 26);
};
function rectCorners(rot) { var a = rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (p) { var u = p[0] * 20.9, v = p[1] * 14.9; return [40 + u * cs - v * sn, 30 + u * sn + v * cs]; }); }
var CH_RECT = function (g, W, H, P) {
  var sc = sceneOf({ lt: 0.8, rot: P.rot || 0 }), C = rectCorners(P.rot || 0), n = P.np || 8;
  var r = drawImg(g, W, H, sc, null, { foot: 60, after: function (g2, ox, oy, s) {
    var X = function (p) { return ox + (p[0] + .5) * s; }, Y = function (p) { return oy + (p[1] + .5) * s; };
    g2.strokeStyle = col('i'); g2.lineWidth = 2; g2.beginPath(); C.forEach(function (p, k) { if (k) g2.lineTo(X(p), Y(p)); else g2.moveTo(X(p), Y(p)); }); g2.closePath(); g2.stroke();
    C.forEach(function (p, k) { g2.fillStyle = col('j'); g2.beginPath(); g2.arc(X(p), Y(p), 6, 0, 7); g2.fill(); g2.fillStyle = col('surface'); g2.font = '700 11px system-ui'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(k + 1, X(p), Y(p)); });
    g2.fillStyle = col('k'); for (var e = 0; e < 4; e++) { var a = C[e], b = C[(e + 1) % 4]; for (var k2 = 0; k2 < n; k2++) { var t = k2 / n, p2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; g2.beginPath(); g2.arc(X(p2), Y(p2), 3, 0, 7); g2.fill(); } }
  } });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = col('text');
  g.fillText('红点：找到的四个角（按顺时针编号）；绿线：胶带中线；蓝点：插出来的路径点，每条边 ' + n + ' 个', 12, r.bottom + 26);
};
var CH_PIN = function (g, W, H, P) {
  var fov = P.fov || 60, wpx = P.wpx || 320, f = wpx / 2 / Math.tan(fov / 2 * Math.PI / 180), cx = W * 0.18, cy = H * 0.45, Lp = Math.min(W * 0.55, 380), Lf = Math.min(110, W * .16);
  g.strokeStyle = col('border'); g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(cx - Lf, cy); g.lineTo(cx + Lp + 40, cy); g.stroke(); g.setLineDash([]);
  var half = Math.tan(fov / 2 * Math.PI / 180) * Lp;
  g.fillStyle = ca('k', .08); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Lp, cy - half); g.lineTo(cx + Lp, cy + half); g.fill();
  g.strokeStyle = col('k'); g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Lp, cy - half); g.moveTo(cx, cy); g.lineTo(cx + Lp, cy + half); g.stroke();
  var ih = Math.tan(fov / 2 * Math.PI / 180) * Lf; g.strokeStyle = col('text'); g.lineWidth = 4; g.beginPath(); g.moveTo(cx - Lf, cy - ih); g.lineTo(cx - Lf, cy + ih); g.stroke();
  g.fillStyle = col('text'); g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
  var ty = Math.max(-half * .9, Math.min(half * .9, -half * 0.5)); g.strokeStyle = col('j'); g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Lp, cy + ty); g.lineTo(cx - Lf, cy - ty * Lf / Lp); g.stroke();
  g.fillStyle = col('j'); g.beginPath(); g.arc(cx + Lp, cy + ty, 6, 0, 7); g.fill();
  g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); g.textAlign = 'center';
  g.fillText('图像传感器', cx - Lf, cy + ih + 18); g.fillText('镜头光心', cx, cy + 22); g.fillText('目标', cx + Lp, cy + ty - 12); g.fillText('视场角 ' + fov + '°', cx + Lp * .55, cy - half * .55 - 8);
  g.textAlign = 'left'; g.fillStyle = col('text'); g.font = '15px system-ui,sans-serif';
  g.fillText('画面宽 ' + wpx + ' 像素，视场角 ' + fov + '°', 12, H - 52);
  g.fillText('焦距（像素） f = ' + (wpx / 2) + ' ÷ tan(' + fov / 2 + '°) = ' + f.toFixed(0) + ' 像素', 12, H - 28);
};

CHAPTERS.push({ id: 'v1', title: '让它看见：颜色、色块和形状', tags: 'cv,mea', sum: '摄像头画面就是一张数字表。用颜色阈值找目标，为什么 RGB 一换光就失灵、LAB 稳得多；激光点为什么要压低曝光；从像素到色块、到矩形四角，再到云台要转的角度。', steps: [
  { sec: '开篇', title: '云台需要一双眼睛', read: true, stage: 'chart', chart: CH_PIX, P: {},
    body: ROAD('v1') + HOOK('<p>上一段结束时，云台已经能在车身转弯时稳住。但所有控制器都假设有人告诉它“靶心在哪、光斑在哪、偏了多少”。这个“有人”，就是摄像头加一段识别程序。</p>', '<p>从最基本的开始：一幅画面在单片机眼里是什么；怎么用颜色把目标挑出来，为什么换个光照就失灵、怎么让它不失灵；激光点为什么总被拍成白色；怎么从一堆像素里数出“一个目标”、算出它的中心；怎么找到 A4 黑框的四个角；最后，像素坐标怎么换成云台该转的角度。</p>') +
      '<h3>画面是一张表</h3><p>右边是一台摄像头拍到的屏幕（为了看清，只用了 80×60 个像素；电赛里常用 320×240）。每个小方块是一个<b>像素</b>，存着三个数：红（R）、绿（G）、蓝（B），每个 0~255。下面列了三个像素的值：白屏幕三个数都大，黑胶带三个数都小，红贴纸只有 R 大。</p>' +
      '<p>“识别”这件事，说白了就是：<b>写一条规则，判断每个像素是不是目标</b>，再把是目标的像素凑成一块，算出它在哪。</p>' +
      NOTE('这一章用 OpenMV 的函数名举例（<code>find_blobs</code>、<code>find_rects</code>），MaixCam 和 K230 上的函数几乎同名，思路完全一样。OpenMV 跑在单片机上，K230、MaixCam 跑在 Linux 上，但对你来说都是“写几行 MicroPython”。') },
  { sec: '颜色', title: '先猜：光照变了会怎样', stage: 'chart', chart: CH_RAW3, P: {},
    body: '<p>你在宿舍台灯下调好了“R ≥ 150 且 G ≤ 80 就是红色”。到了比赛场地，有一侧是窗户，下午阳光很强；另一侧在阴影里。右边是同一张屏幕在三种光照下的样子。</p>',
    task: { kind: 'quiz', q: '“R ≥ 150 且 G ≤ 80”在三种光照下会怎样？', opts: ['三种都能认出红贴纸', '暗的那张认不出来：红贴纸的 R 只有 80 左右', '亮的那张会把白屏幕也认成红的', '只有黑胶带会被误认'], ans: 1,
      why: ['看看最暗的那张，红贴纸已经是暗红色了。', '', '白屏幕的 G 很大，不满足 G ≤ 80。', '黑胶带 R 很小，不满足 R ≥ 150。'] },
    ok: '<p>光照减半，所有像素的 R、G、B 一起减半。<b>RGB 把“什么颜色”和“有多亮”混在一起了</b>，所以一个固定的 RGB 阈值只适合一种亮度。电赛题目每年都写“测试现场不排除外界及室内光照不均，参赛队不得对光照条件提出要求”，就是在考这个。</p>' },
  { sec: '颜色', title: '动手：RGB 阈值有多难调', stage: 'chart', chart: CH_RGB3, P: { rmin: 150, gmax: 80 },
    body: '<p>规则是“R ≥ R<sub>min</sub> 且 G、B ≤ G<sub>max</sub>”。试着找一组阈值，让三种光照下都能认出两张红贴纸（重合度都 ≥ 80%），而且不把黑胶带、白屏幕认进来。</p>',
    ctrls: [{ s: 'rmin', l: 'R<sub>min</sub>', min: 20, max: 220, step: 5, v: 150, f: function (v) { return v; } }, { s: 'gmax', l: 'G、B<sub>max</sub>', min: 20, max: 200, step: 5, v: 80, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '三种光照下重合度都 ≥ 80%。', fn: function (S, P) { return worst(P, rgbMask) >= 0.8; } },
    hints: ['R<sub>min</sub> 要低到暗处的红贴纸（R ≈ 80）也能过，但不能低到把黑胶带（R ≈ 40）放进来。', 'G<sub>max</sub> 也要低：暗处白屏幕的 G 大约 90。试试 R<sub>min</sub> = 60，G<sub>max</sub> = 60。'],
    ok: '<p>能找到，但我们在电脑上把所有组合都试了一遍：1517 组里只有 <b>4 组</b>能用，R<sub>min</sub> 只能在 55~65、G<sub>max</sub> 只能在 60~65。这条缝太窄了：换一张贴纸、镜头脏一点、电池电压影响了摄像头增益，就掉出去了。</p><p>问题的根源是：用 RGB 判断“红不红”，必须同时管“亮不亮”。能不能换一套坐标，把这两件事分开？</p>' },
  { sec: '颜色', title: 'LAB：把亮度和颜色分开', read: true, stage: 'chart', chart: CH_LABSP, P: {},
    body: '<p>LAB 颜色空间（CIELAB）用三个数描述一个颜色：</p>' +
      DEF('L、a、b', '<b>L</b>：亮度，0（黑）到 100（白）。<br><b>a</b>：红绿，正数偏红，负数偏绿，0 是灰。<br><b>b</b>：黄蓝，正数偏黄，负数偏蓝。') +
      '<p>它是从 RGB 用一组固定公式换算出来的（先去掉显示器的伽马，再变到人眼的 XYZ 空间，再取立方根）。OpenMV 的 <code>find_blobs</code> 直接用 LAB 阈值，格式是 <code>(L<sub>min</sub>, L<sub>max</sub>, a<sub>min</sub>, a<sub>max</sub>, b<sub>min</sub>, b<sub>max</sub>)</code>。</p>' +
      '<h3>看右边的图</h3><p>把三种光照下所有像素都画在“a–L”平面上：横轴是红绿分量 a，纵轴是亮度 L。光照变化让点<b>上下移动</b>（L 变），但红贴纸的点始终在<b>右边</b>（a 大），黑胶带和白屏幕始终在 a ≈ 0 附近。所以只要一条竖线“a ≥ 某个数”，就能在所有光照下把红色分出来。</p>' +
      ANA('颜色和亮度', '同一件红衣服，在阳光下和树荫下，你都知道它是红的。人眼对“颜色”和“亮度”是分开感知的。LAB 就是照着人眼的这个特点设计的。') +
      PIT(['在 OpenMV IDE 里“取阈值”时只在一种光照下取：一定要在比赛同款场地、亮暗两处各取一次，取两者的并集。', '把 a、b 的范围卡得很窄：只需要卡住“是红的”这一侧，另一侧放到最大。', '不关自动白平衡：自动白平衡会根据整个画面改颜色，画面里多一块白纸，红色就变了。代码开头要 <code>sensor.set_auto_whitebal(False)</code>。']) +
      course('cv', '数字图像处理：颜色空间（RGB、HSV、CIELAB）') },
  { sec: '颜色', title: '动手：用 LAB 阈值', stage: 'chart', chart: CH_LAB3, P: { amin: 40, lmin: 30 },
    body: '<p>规则是“a ≥ a<sub>min</sub> 且 L ≥ L<sub>min</sub>”。同样要三种光照下都 ≥ 80%。</p>',
    ctrls: [{ s: 'amin', l: 'a<sub>min</sub>', min: 0, max: 60, step: 1, v: 40, f: function (v) { return v; } }, { s: 'lmin', l: 'L<sub>min</sub>', min: 0, max: 60, step: 1, v: 30, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '三种光照下重合度都 ≥ 80%。', fn: function (S, P) { return worst(P, labMask) >= 0.8; } },
    hints: ['L<sub>min</sub> 卡得太高，暗处的红贴纸（L ≈ 17）就进不来。把它放到 10 以下。', 'a<sub>min</sub> 取 10~20。'],
    ok: '<p>a<sub>min</sub> 从 2 到 24、L<sub>min</sub> 从 0 到 12，都能用：能用的组合是 RGB 的 20 倍。<b>这就是电赛视觉程序几乎都用 LAB 的原因</b>：阈值留得宽，现场光照一变也不怕。</p><p>另一个常见选择是 HSV（色相、饱和度、亮度），思路一样，都是把“颜色”和“亮度”拆开。OpenCV 里常用 HSV。</p>' },
  { sec: '激光', title: '激光点为什么总是白的', stage: 'chart', chart: CH_EXPO, P: { ex: 1 },
    body: '<p>2023E 要找红、绿两个激光点，2025E 要找蓝紫激光点。激光是<b>自己发光</b>的，比白纸亮得多。摄像头默认的自动曝光是按整个画面调的，激光点中心远远超过 255，三个通道都被“削顶”成 255，拍出来就是一个白点，周围一圈才有点颜色。</p><p>拖动曝光，让红、绿两个激光点都被认出来，同时不认错别的东西。</p>',
    ctrls: [{ s: 'ex', l: '曝光（相对默认）', min: 0.1, max: 1.2, step: 0.05, v: 1, f: function (v) { return Math.round(v * 100) + ' %'; } }],
    task: { kind: 'check', goal: '红、绿激光都认出来（各 ≥ 3 像素），认错的像素为 0。', fn: function (S, P) { var s = laserScore(P.ex); return s.r >= 3 && s.g >= 3 && s.fp === 0; } },
    hints: ['把曝光往下拉，看激光点中心什么时候开始“变回”红色。', '30%~50% 之间。'],
    ok: '<p>曝光压到三到五成，背景变成深灰，红贴纸也暗下去了（亮度不够，不会被当成激光），只有两个激光点又亮又有颜色。<b>“压低曝光”是找激光点的第一步</b>，代码里是：</p>' + CODE('main.py', 'sensor.set_auto_exposure(False, exposure_us=3000)  # 固定一个短曝光\nsensor.set_auto_gain(False, gain_db=0)\nsensor.set_auto_whitebal(False)', '具体的微秒数要现场调：在比赛场地最亮、最暗两处各看一次。') + '<p>压得太狠（10% 以下）激光点本身也太暗了，L 达不到 40。要在中间找一个点。</p>' },
  { sec: '色块', title: '从像素到“一个目标”', stage: 'chart', chart: CH_BLOB, P: { noise: 0, amin2: 1 },
    body: '<p>阈值只告诉你“这个像素是不是红的”。要知道“有几个目标、各在哪”，还要把相邻的红像素连成一块。这叫<b>连通域分析</b>：从一个红像素出发，上下左右找相邻的红像素，一直找到没有为止，这一堆就是一个<b>色块</b>（blob）。</p>' +
      '<p>每个色块可以算出：像素数（面积）、外接矩形、<b>中心</b>（所有像素坐标的平均值）。<code>find_blobs</code> 返回的就是这些。</p><p>打开“噪点”，模拟镜头上的灰尘、场地上的小红点。然后用面积阈值把它们滤掉。</p>',
    ctrls: [{ tog: 'noise', l: '加噪点', v: 0 }, { s: 'amin2', l: '最小面积（像素）', min: 1, max: 30, step: 1, v: 1, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '打开噪点，再调最小面积，让画面里正好只剩 2 个色块。', fn: function (S, P) { if (!P.noise) return false; var sc = sceneOf({ lt: 0.8 }), base = labMask(sc, { amin: 15, lmin: 0 }), noise = function (i) { var x = i % IW, y = (i / IW) | 0; return ((x * 7 + y * 13) % 29 === 0) && x > 3 && y > 3; }; return comps(sc, function (i) { return base(i) || noise(i); }, P.amin2).length === 2; } },
    ok: '<p>面积阈值是最简单也最有效的去噪。OpenMV 里对应 <code>pixels_threshold</code> 和 <code>area_threshold</code> 两个参数；<code>merge=True</code> 会把挨得很近的几块合成一块（比如一个目标中间有反光，被切成了两半）。</p>' +
      CODE('main.py', 'RED = (0, 100, 15, 127, -128, 127)          # L 0~100，a ≥ 15，b 不限\nblobs = img.find_blobs([RED], pixels_threshold=20, area_threshold=20, merge=True)\nif blobs:\n    b = max(blobs, key=lambda b: b.pixels())  # 取最大的一块\n    cx, cy = b.cx(), b.cy()', '“取最大的一块”是最常用的选目标办法；也可以按离上一帧位置最近来选，跟踪更稳。') },
  EX('例题', '例题：算一个色块的中心', '<p>一个色块只有 5 个像素，坐标是 (10, 20)、(11, 20)、(12, 20)、(11, 21)、(11, 22)。画面宽 320、高 240，画面中心是 (160, 120)。</p>',
    [num('色块中心的 x 坐标是多少？', 11, 0.01, '', '(10+11+12+11+11) ÷ 5 = 11。'),
     num('色块中心的 y 坐标是多少？（保留一位小数）', 20.6, 0.05, '', '(20+20+20+21+22) ÷ 5 = 20.6。'),
     num('目标中心比画面中心偏左多少像素？', 149, 0.5, '像素', '160 − 11 = 149。这个“偏差”就是送给云台控制器的误差。'),
     opt('色块中心总是在两个像素之间跳来跳去（比如 x = 11 和 12），云台跟着抖。最简单的改法是：', ['加大 K<sub>p</sub>', '对中心坐标做几帧的滑动平均，或者在控制器里加死区', '换一个更贵的摄像头', '降低曝光'], 1, '像素坐标本身有量化误差，平均和死区都能压住抖动。', ['会更抖。', '', '分辨率高一点有帮助，但根本办法是滤波。', '和曝光无关。'])],
    '<p>中心坐标的抖动、延迟，都会传到云台上。上一段说的“视觉 30 帧、延迟 40 ms”，就是从这里来的。</p>', CH_BLOB, { P: { noise: 0, amin2: 1 } }),
  { sec: '形状', title: '找矩形：A4 黑框的四个角', stage: 'chart', chart: CH_RECT, P: { rot: 0, np: 8 },
    body: '<p>2023E 要让红光斑沿 A4 纸上的黑胶带走一圈，纸可以任意旋转；2025E 要找黑框中间的靶心。这些都要找<b>矩形</b>。</p>' +
      '<h3>找矩形的套路</h3><ol><li><b>找边缘</b>：亮度突变的地方（白纸到黑胶带）。</li><li><b>找直线</b>：用霍夫变换或轮廓拟合，把边缘点连成线段。</li><li><b>拼四边形</b>：四条线段两两相交、构成一个凸四边形，就是一个矩形候选。</li><li><b>筛选</b>：面积、长宽比（A4 是 1.414）、四个角是否接近 90°。</li></ol>' +
      '<p>OpenMV 的 <code>find_rects(threshold=…)</code> 一步做完，返回每个矩形的四个角 <code>corners()</code>。OpenCV 里是 <code>findContours</code> + <code>approxPolyDP</code>。</p>' +
      '<h3>从四个角到一条路径</h3><p>黑胶带有 1.8 cm 宽，会被找到内外两个矩形。取两者对应角点的平均，就是胶带中线的四个角；再在每条边上均匀插值出若干个点，红光斑依次走过这些点，就是 2023E 基本要求 (3)(4) 的做法。</p><p>拖动旋转角，看四个角和路径点怎么跟着变。</p>',
    ctrls: [{ s: 'rot', l: 'A4 纸旋转', min: -40, max: 40, step: 1, v: 0, f: function (v) { return v + '°'; } }, { s: 'np', l: '每条边插几个点', min: 2, max: 16, step: 1, v: 8, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '把纸转到 25° 以上，看看路径点是不是还贴着胶带。', fn: function (S, P) { return Math.abs(P.rot) >= 25; } },
    ok: '<p>只要四个角找对了，旋转多少度都无所谓。实战中真正的难点是：<b>四个角的顺序</b>（要统一成“从左上开始顺时针”，否则路径会乱跳）和<b>黑胶带反光</b>（局部发白导致边缘断开，矩形找不全：降低曝光、多帧取最好的一次、或者先做一次形态学闭运算）。</p>' + PIT(['每一帧都重新找矩形：A4 纸是不动的，开始时找一次（或多次取平均）就够了，然后锁定四个角。', '路径点插得太稀：光斑在两点之间走直线没问题，但转角处插值点太少会“切角”。']) },
  { sec: '换算', title: '像素坐标怎么变成角度', read: true, stage: 'chart', chart: CH_PIN, P: { fov: 60, wpx: 320 },
    body: '<p>摄像头告诉你“目标在 (11, 20)”，云台要的是“往左转几度、往上转几度”。这一步叫<b>标定</b>。</p>' +
      '<h3>小孔成像</h3><p>摄像头可以近似成一个小孔：目标、光心、像素在一条直线上（右图红线）。于是一个像素偏离画面中心 Δu，对应的角度是：</p><div class="eq">角度 = atan(Δu ÷ f)</div>' +
      '<p>f 是<b>以像素为单位的焦距</b>，由画面宽度和视场角决定：f = (画面宽 ÷ 2) ÷ tan(视场角 ÷ 2)。320 像素宽、60° 视场时 f ≈ 277 像素。</p>' +
      '<h3>两种实用的做法</h3><ol><li><b>摄像头装在云台上（随动）</b>：目标偏离画面中心多少像素，就转多少角度。这时甚至不用算 f：直接用“像素误差”做 PID 的输入，K<sub>p</sub> 的单位就是“度 / 像素”。2025E 车上云台多用这种。</li><li><b>摄像头固定、云台单独转</b>（2023E 很多队）：要建立“屏幕上一点 ↔ 云台角度”的对应。最实用的办法是<b>四点标定</b>：让激光依次打到屏幕四个角，记下每个角的云台角度和像素坐标，中间的点用双线性插值（或单应矩阵）换算。</li></ol>' +
      PIT(['忘了镜头畸变：广角镜头边缘会弯，四点标定在中间会有几毫米误差。精度要求高时用棋盘格做一次相机标定（OpenCV calibrateCamera）。', '摄像头和激光不同轴：随动方式下，激光点和画面中心不重合，要记录一个固定的像素偏置。']) +
      course('cv,la', '计算机视觉：针孔相机模型、相机标定 · 线性代数：单应矩阵') },
  EX('例题', '例题：从像素到云台角度', '<p>摄像头画面 320×240，水平视场角 70°，装在云台上随动。靶心出现在 x = 200 的位置。</p>',
    [num('焦距是多少像素？（取整数）', 229, 1, '像素', '160 ÷ tan(35°) = 160 ÷ 0.700 ≈ 229。'),
     num('靶心偏离画面中心多少像素？', 40, 0.5, '像素', '200 − 160 = 40。'),
     num('云台应该往右转多少度？（保留一位小数）', 9.9, 0.15, '°', 'atan(40 ÷ 229) ≈ 9.9°。'),
     opt('如果直接用“像素误差 × 0.25°”近似，40 像素对应 10°。这个近似：', ['完全错误，必须用 atan', '在画面中间够用：小角度时 atan(x) ≈ x；越靠边缘误差越大', '只在画面边缘准', '和视场角无关'], 1, '小角度近似。用 PID 闭环时，近似误差会被反馈消掉，所以实战里常直接用像素误差。', ['闭环里够用。', '', '反了。', 'K 本身就是由视场角决定的。'])],
    '<p>闭环追踪（随动）用像素误差就够；开环一次定位（2025E 基本要求 (2)“2 秒内击中”）最好用 atan 算准，一步到位，再用闭环修。</p>', CH_PIN, { P: { fov: 70, wpx: 320 } }),
  EX('练习', '本章练习', '<p>5 道小题，覆盖这一章。</p>',
    [opt('电赛视觉程序首选 LAB 而不是 RGB 来设颜色阈值，主要是因为：', ['LAB 计算更快', 'LAB 把亮度和颜色分开，光照变化时颜色分量更稳定', 'OpenMV 不支持 RGB', 'LAB 能识别形状'], 1, '光照变化主要改变 L，a、b 相对稳定。', ['LAB 反而要多一步换算。', '', '支持，只是不推荐。', '颜色空间和形状无关。']),
     opt('找激光点时画面里一片白、分不出红绿。应该先：', ['提高曝光', '关自动曝光，把曝光调低', '换 RGB 阈值', '加大面积阈值'], 1, '激光点过曝被削顶成白色，压低曝光才能恢复颜色。', ['更白。', '', '削顶后 RGB 也都是 255。', '与面积无关。']),
     opt('find_blobs 返回了很多零星的小色块，最简单的处理是：', ['设面积阈值，只保留大块', '换摄像头', '提高帧率', '把阈值放宽'], 0, '面积阈值去噪最直接。', ['', '不一定是硬件问题。', '无关。', '更多噪点。']),
     num('画面宽 160 像素、水平视场 60°，焦距约多少像素？（取整数）', 139, 1, '像素', '80 ÷ tan(30°) ≈ 139。'),
     opt('2023E 中 A4 纸可以任意旋转，红光斑要沿黑胶带走一圈。关键一步是：', ['每帧都重新识别并改路径', '一开始找到矩形四个角并排好顺序，再插值出路径点', '只找一个角', '让光斑随机走'], 1, '纸不动，四角找一次锁定即可；顺序统一才能按顺时针走。', ['没必要，还会因为偶尔识别失败而乱跳。', '', '一个角不够。', '那就不是沿胶带了。'])],
    '<p>这一章的流水线：<b>固定曝光和白平衡 → LAB 阈值 → 连通域 + 面积过滤 → 中心或四角 → 换算成角度</b>。</p>', CH_LAB3, { P: { amin: 15, lmin: 5 } }),
  summaryStep(CH_LABSP, ['画面是一张像素表，识别就是“给每个像素一条判断规则，再把结果凑成目标”。', 'RGB 把颜色和亮度混在一起，阈值只适合一种光照；LAB（或 HSV）把亮度拆出去，阈值可以留得很宽。', '找激光点先关自动曝光、压低曝光，否则中心被削顶成白色。', '连通域分析把相邻像素连成色块，得到面积、外接框、中心；用面积阈值去噪。', '找矩形：边缘 → 直线 → 四边形 → 筛选；四个角要统一顺序，插值出路径点。', '像素到角度：角度 = atan(Δu / f)，f = (宽/2) / tan(视场/2)；随动时直接用像素误差做 PID 输入。'],
    ['OpenMV 中文教程（book.openmv.cc）：颜色识别、矩形识别、曝光设置三节。', 'MaixPy 文档（wiki.sipeed.com/maixpy）：find_blobs、find_rects。', '2023 年 E 题原题，以及开源的 2023E 视觉代码（Gitee/GitHub 搜“运动目标控制与自动追踪”）。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_LAB3, P: { amin: 15, lmin: 5 },
    body: '<p>颜色、色块、矩形、激光点，都能找到了，而且能换算成云台角度。</p>' + NEXTQ('<p>但这一章的目标都有“一个明显的颜色或形状”。2021F 要认出纸上印的数字 1~8，2025H 要在地图上认出大象、老虎、狼、猴子、孔雀，还要数清有几只、别数重。这些靠颜色阈值做不到。另外，2025C 只给一个摄像头，却要测出目标有多远。下一章：识别与测距。</p>') }
]) });
