/* ===================== 第 4 章 · AprilTag：认出包裹的编号 ===================== */
/* 一个 tag 的 10×10 格子大图 */
var CH_TAGGRID = function (g, W, H, P) {
  var id = P.id | 0, n = 10, cs = Math.min((W - 40) / n, (H - 70) / n), ox = (W - cs * n) / 2, oy = 14;
  for (var gy = 0; gy < n; gy++) for (var gx = 0; gx < n; gx++) { var v = VIS.tagCell(id, gx, gy); g.fillStyle = v ? '#f2f2ee' : '#161618'; g.fillRect(ox + gx * cs, oy + gy * cs, cs, cs); }
  g.strokeStyle = col('border'); g.lineWidth = 1; g.strokeRect(ox, oy, cs * n, cs * n);
  if (P.lab) {
    g.strokeStyle = '#21a7e0'; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect(ox + cs, oy + cs, cs * 8, cs * 8); g.strokeStyle = '#f59e0b'; g.strokeRect(ox + 2 * cs, oy + 2 * cs, cs * 6, cs * 6); g.setLineDash([]);
    var BX = [1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4, 1, 1, 1, 1, 1, 2, 2, 2, 3], BY = [1, 1, 1, 1, 1, 2, 2, 2, 3, 1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4];
    if (cs > 26) for (var b = 0; b < 36; b++) { var x = ox + (BX[b] + 1) * cs + cs / 2, y = oy + (BY[b] + 1) * cs + cs / 2 + 5, v2 = VIS.tagCell(id, BX[b] + 1, BY[b] + 1); txt(g, String(b), x, y, { al: 'center', c: v2 ? '#b45309' : '#fbbf24', size: 13, b: 1 }); }
  }
  txt(g, 'tag36h11 · ID ' + id + '    编码 0x' + parseInt(VIS.CODES[id], 2).toString(16).toUpperCase(), 10, H - 32, { c: col('text') });
  txt(g, P.lab ? '外圈：白色静区   蓝框：黑色边框   橙框里：6×6 = 36 个数据位（数字是位序号，按螺旋排列）' : '整块 10×10 格：最外一圈白，一圈黑，中间 6×6 存数据', 10, H - 10, { c: col('text-muted') });
};
/* 汉明距离与纠错 */
function hamm(a, b) { var d = 0; for (var i = 0; i < 36; i++) if (a[i] !== b[i]) d++; return d; }
function rotBits(bits, r) { /* 把 36 位按 tag 旋转 r 次 90° 重新排（和 VIS 的 ROT 一致） */
  var BX = [1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4, 1, 1, 1, 1, 1, 2, 2, 2, 3], BY = [1, 1, 1, 1, 1, 2, 2, 2, 3, 1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4];
  var grid = {}; for (var i = 0; i < 36; i++) grid[BX[i] + ',' + BY[i]] = bits[i];
  var out = ''; for (var j = 0; j < 36; j++) { var x = BX[j], y = BY[j], k; for (k = 0; k < r; k++) { var nx = 7 - y, ny = x; x = nx; y = ny; } out += grid[x + ',' + y]; } return out;
}
function nearestOther(id) { var best = null; for (var j = 0; j < VIS.CODES.length; j++) for (var r = 0; r < 4; r++) { if (j === id && r === 0) continue; var d = hamm(VIS.CODES[id], rotBits(VIS.CODES[j], r)); if (!best || d < best.d) best = { id: j, r: r, d: d }; } return best; }
function hamState(P) {
  var id = P.id | 0, src = VIS.CODES[id], nb = nearestOther(id), tgt = rotBits(VIS.CODES[nb.id], nb.r), order = [];
  for (var i = 0; i < 36; i++) if (src[i] !== tgt[i]) order.push(i);
  for (var j = 0; j < 36; j++) if (order.indexOf(j) < 0) order.push(j);
  var bits = src.split(''), flipped = {}; for (var k = 0; k < P.flip; k++) { var p = order[k]; bits[p] = bits[p] === '1' ? '0' : '1'; flipped[p] = 1; } bits = bits.join('');
  var best = null; for (var c = 0; c < VIS.CODES.length; c++) for (var r = 0; r < 4; r++) { var d = hamm(bits, rotBits(VIS.CODES[c], r)); if (!best || d < best.d) best = { id: c, d: d, r: r }; }
  var res = best.d <= P.maxh ? (best.id === id ? 'ok' : 'wrong') : 'reject';
  return { id: id, bits: bits, flipped: flipped, best: best, nb: nb, res: res };
}
var CH_HAM = function (g, W, H, P) {
  var s = hamState(P), BX = [1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4, 1, 1, 1, 1, 1, 2, 2, 2, 3], BY = [1, 1, 1, 1, 1, 2, 2, 2, 3, 1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4];
  var cs = Math.min((W - 40) / 10, (H - 110) / 10), ox = (W - cs * 10) / 2, oy = 10;
  g.fillStyle = '#f2f2ee'; g.fillRect(ox, oy, cs * 10, cs * 10); g.fillStyle = '#161618'; g.fillRect(ox + cs, oy + cs, cs * 8, cs * 8);
  for (var i = 0; i < 36; i++) { var x = ox + (BX[i] + 1) * cs, y = oy + (BY[i] + 1) * cs; g.fillStyle = s.bits[i] === '1' ? '#f2f2ee' : '#161618'; g.fillRect(x, y, cs, cs); if (s.flipped[i]) { g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, cs - 4, cs - 4); } }
  var msg = s.res === 'ok' ? '✓ 读成 ID ' + s.best.id + '（错 ' + s.best.d + ' 位，在允许的 ' + P.maxh + ' 位以内，纠正回来了）' : s.res === 'reject' ? '— 拒绝：离最近的码（ID ' + s.best.id + '）也有 ' + s.best.d + ' 位，超过允许的 ' + P.maxh + ' 位' : '✗ 读错了！读成 ID ' + s.best.id + '（离它只有 ' + s.best.d + ' 位），其实是 ID ' + s.id;
  txt(g, '原本是 ID ' + s.id + '，红框是被污渍/反光/噪声翻转的位（' + P.flip + ' 个）', 10, H - 54, { c: col('text') });
  txt(g, msg, 10, H - 32, { c: s.res === 'ok' ? col('i') : s.res === 'wrong' ? col('j') : col('text') });
  txt(g, '码表里和 ID ' + s.id + ' 最像的是 ID ' + s.nb.id + (s.nb.r ? '（转 ' + s.nb.r * 90 + '° 后）' : '') + '，也差了 ' + s.nb.d + ' 位', 10, H - 10, { c: col('text-muted') });
};
/* 自适应阈值 vs 全局阈值 */
var SC4A = fieldScene({ pad: false, tags: [[3, -20, 3], [11, 20, -4, 15, 0.7]], light: { gain: 1.0, grad: 0.1, shadow: [-200, -200, 0, 200, 0.18], spot: [20, -4, 18, 1.2] } });
function adaptRes(P) { return memo('adp' + JSON.stringify(P), function () { var im = shot('adp', SC4A, cam({ h: 60 }), 160, 120, { noise: 3 }); var r = VIS.findTags(im, P.ad ? {} : { global: P.gt }); return { im: im, r: r }; }); }
var CH_ADAPT = function (g, W, H, P) {
  var s = adaptRes(P), bx = panels(W, H, 2, 40, 0.75);
  putImg(g, memo('adpC', function () { return imgCanvas(s.im); }), bx[0], '原图：左边在阴影里，右边有反光');
  var B = putImg(g, memo('adpT' + JSON.stringify(P), function () { return imgCanvas(s.im, function (i) { var v = s.r.th[i]; return v === 0 ? [0, 0, 0, 1] : v === 1 ? [255, 255, 255, 1] : [140, 120, 200, 1]; }); }), bx[1], P.ad ? '自适应阈值（紫色 = 对比度不够，不判断）' : '全局阈值：灰度 > ' + P.gt + ' 为白');
  drawDets(g, B, { tags: s.r.tags, lines: [], pad: null });
  txt(g, '识别出 ' + s.r.tags.length + ' 个：' + (s.r.tags.map(function (t) { return 'ID ' + t.id; }).join('、') || '无'), 10, H - 12, { c: s.r.tags.length === 2 ? col('i') : col('j') });
};
/* 找四边形 */
var SC4Q = fieldScene({ pad: false, tags: [[5, 14, 6, 15, 0.35]], boxes: [[-22, 12, 10, 10, 0.2, [22, 22, 24]]], lines: [[-35, -22, 32, -19, 1.8]], disks: [[-18, -8, 4.5, [22, 22, 24]], [-18, -8, 2.8, [214, 208, 192]]] });
function quadRes() { return memo('quadR', function () { var im = shot('quad', SC4Q, cam({ h: 65, yaw: 5 }), 160, 120, { noise: 3 }); return { im: im, r: VIS.findTags(im) }; }); }
var CH_QUAD = function (g, W, H, P) {
  var s = quadRes(), bx = panels(W, H, 1, 40, 0.75)[0], B = putImg(g, memo('quadC' + P.cand, function () { return imgCanvas(s.im, P.cand ? function (i) { return s.r.th[i] === 0 ? [255, 80, 60, .35] : null; } : null); }), bx, '自适应阈值后的黑色连通域（淡红）和拟合出的四边形');
  if (P.cand) s.r.cands.forEach(function (c) { polyline(g, c.q.map(function (p) { return [B.X(p[0]), B.Y(p[1])]; }), c.det ? '#36e07a' : '#f59e0b', 2, true); c.q.forEach(function (p) { g.fillStyle = c.det ? '#36e07a' : '#f59e0b'; g.beginPath(); g.arc(B.X(p[0]), B.Y(p[1]), 3.5, 0, 7); g.fill(); }); var cx = (c.q[0][0] + c.q[2][0]) / 2, cy = (c.q[0][1] + c.q[2][1]) / 2; tagLbl(g, c.det ? 'ID ' + c.det.id : c.fail + '（填充 ' + Math.round(c.fill * 100) + '%）', B.X(cx) - 30, B.Y(Math.max(c.q[0][1], c.q[1][1], c.q[2][1], c.q[3][1])) + 18, c.det ? 'rgba(10,110,50,.9)' : 'rgba(150,90,0,.9)'); });
  txt(g, P.cand ? '绿：解码成功；橙：被排除的候选和原因' : '打开“显示候选”看算法找到了哪些四边形', 10, H - 12, { c: col('text-muted') });
};
/* 倾斜 + 单应 */
var SC4H = fieldScene({ pad: false, tags: [[9, 0, 0, 15, 0]] });
function homRes(P) { return memo('hom' + JSON.stringify(P), function () { var C = cam({ h: P.d, pitch: P.pitch, roll: P.roll, yaw: P.yaw }), c0 = VIS.fromPix(C, 160, 120, 80, 60); C.x -= c0[0]; C.y -= c0[1]; var im = VIS.render(SC4H, C, 160, 120, { noise: 3, ss: 2 }); return { im: im, r: VIS.findTags(im) }; }); }
var CH_HOMOG = function (g, W, H, P) {
  var s = homRes(P), bx = panels(W, H, 1, 56, 0.75)[0], B = putImg(g, imgCanvas(s.im), bx, '相机倾斜着看一个 tag');
  var t = s.r.tags[0];
  if (t && P.grid) { for (var k = -1; k <= 9; k++) { var a = [], b = []; for (var u = -1; u <= 9; u += 0.5) { a.push(VIS.hmap(t.h, k, u)); b.push(VIS.hmap(t.h, u, k)); } polyline(g, a.map(function (p) { return [B.X(p[0]), B.Y(p[1])]; }), 'rgba(33,199,255,.8)', 1); polyline(g, b.map(function (p) { return [B.X(p[0]), B.Y(p[1])]; }), 'rgba(33,199,255,.8)', 1); } for (var gy = -1; gy < 9; gy++) for (var gx = -1; gx < 9; gx++) { var c = VIS.hmap(t.h, gx + .5, gy + .5); g.fillStyle = '#ff3b6b'; g.fillRect(B.X(c[0]) - 1.5, B.Y(c[1]) - 1.5, 3, 3); } }
  if (t) drawDets(g, B, { tags: [t], lines: [], pad: null });
  txt(g, t ? '✓ ID ' + t.id + '，黑框边长约 ' + f1(t.side) + ' 像素' : '✗ 读不出来', 10, H - 30, { c: t ? col('i') : col('j') });
  txt(g, '蓝色网格：单应矩阵把“标准的 10×10 格”映射到画面上；红点：采样位置（每格中心）', 10, H - 8, { c: col('text-muted') });
};
/* 解码过程 */
var CH_DECODE = function (g, W, H, P) {
  var s = homRes({ d: 60, pitch: 18, roll: -8, yaw: 30 + P.rot, grid: 1 }), t = s.r.tags[0], G = VIS.toGray(s.im);
  if (!t) { txt(g, '读不出来', 20, 40); return; }
  var wide = W > 700, cs = Math.min((wide ? W * 0.45 : W - 40) / 10, (wide ? H - 130 : H * 0.5) / 10), ox = 20, oy = 26;
  /* 用“没有旋转”的四角重新采样，演示 4 个方向 */
  var q = s.r.cands.filter(function (c) { return c.det; })[0].q, h = VIS.homog([[0, 0], [8, 0], [8, 8], [0, 8]], q), vals = [], blk = 0, wht = 0, nb = 0, nw = 0;
  for (var gy = -1; gy < 9; gy++) for (var gx = -1; gx < 9; gx++) { var p = VIS.hmap(h, gx + .5, gy + .5), x = p[0] - .5, y = p[1] - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; var at = function (a, b) { a = Math.max(0, Math.min(159, a)); b = Math.max(0, Math.min(119, b)); return G[b * 160 + a]; }; var v = at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy; vals.push(v); if (gx === -1 || gy === -1 || gx === 8 || gy === 8) { wht += v; nw++; } else if (gx === 0 || gy === 0 || gx === 7 || gy === 7) { blk += v; nb++; } }
  blk /= nb; wht /= nw; var mid = (blk + wht) / 2;
  for (var k = 0; k < 100; k++) { var cx = k % 10, cy = (k / 10) | 0, v2 = vals[k]; g.fillStyle = 'rgb(' + (v2 | 0) + ',' + (v2 | 0) + ',' + (v2 | 0) + ')'; g.fillRect(ox + cx * cs, oy + cy * cs, cs - 1, cs - 1); if (cs > 28 && cx > 1 && cy > 1 && cx < 8 && cy < 8) txt(g, v2 > mid ? '1' : '0', ox + cx * cs + cs / 2, oy + cy * cs + cs / 2 + 5, { al: 'center', c: v2 > mid ? '#0a6' : '#4ade80', b: 1 }); }
  txt(g, '按四个角采样出的 10×10 灰度（这时还不知道哪个角是“左上”）', ox, oy - 8, { c: col('text-muted') });
  var tx = wide ? W * 0.52 : 20, ty = wide ? 40 : oy + cs * 10 + 30;
  txt(g, '黑边平均 ' + f0(blk) + '，白边平均 ' + f0(wht) + ' → 阈值 ' + f0(mid), tx, ty, { c: col('text') });
  var BX = [1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4, 1, 1, 1, 1, 1, 2, 2, 2, 3], BY = [1, 1, 1, 1, 1, 2, 2, 2, 3, 1, 2, 3, 4, 5, 2, 3, 4, 3, 6, 6, 6, 6, 6, 5, 5, 5, 4, 6, 5, 4, 3, 2, 5, 4, 3, 4];
  var ROT = [function (x, y) { return [x, y]; }, function (x, y) { return [8 - y, x]; }, function (x, y) { return [8 - x, 8 - y]; }, function (x, y) { return [y, 8 - x]; }];
  for (var r = 0; r < 4; r++) {
    var bits = ''; for (var i = 0; i < 36; i++) { var c = ROT[r](BX[i] + .5, BY[i] + .5), xi = Math.floor(c[0]) + 1, yi = Math.floor(c[1]) + 1; bits += vals[yi * 10 + xi] > mid ? '1' : '0'; }
    var best = null; for (var id = 0; id < VIS.CODES.length; id++) { var d = hamm(bits, VIS.CODES[id]); if (!best || d < best.d) best = { id: id, d: d }; }
    var ok = best.d <= 2, y2 = ty + 30 + r * 46;
    txt(g, '按第 ' + (r + 1) + ' 个方向读（转 ' + r * 90 + '°）：', tx, y2, { c: col('text') });
    txt(g, bits.slice(0, 18) + ' ' + bits.slice(18), tx, y2 + 18, { c: ok ? col('i') : col('text-muted'), size: 12 });
    txt(g, '最像 ID ' + best.id + '，差 ' + best.d + ' 位' + (ok ? '  ✓ 就是它' : ''), tx + Math.min(320, W - tx - 160), y2, { c: ok ? col('i') : col('text-muted') });
  }
};
/* 尺寸、高度和分辨率 */
var SC4R = function (size) { return fieldScene({ pad: false, tags: [[14, 0, 0, size, 0.4]] }); };
function rangeRes(P) { return memo('rng' + JSON.stringify(P), function () { var w = +P.res, im = VIS.render(SC4R(P.size), cam({ h: P.h }), w, w * 3 / 4, { noise: 3, ss: 2 }); return { im: im, r: VIS.findTags(im) }; }); }
var CH_RANGE = function (g, W, H, P) {
  var s = rangeRes(P), w = +P.res, bx = panels(W, H, 1, 56, 0.75)[0], B = putImg(g, imgCanvas(s.im), bx, w + '×' + (w * 3 / 4) + '，离地 ' + P.h + ' cm，tag ' + P.size + ' cm（含白边）');
  drawDets(g, B, { tags: s.r.tags, lines: [], pad: null });
  var f = camF(w, 62), side = 0.8 * P.size * f / P.h;
  txt(g, '黑框理论边长 ' + f1(side) + ' 像素，每格 ' + f1(side / 8) + ' 像素', 10, H - 30, { c: col('text') });
  var t = s.r.tags[0];
  txt(g, t ? '✓ ID ' + t.id + '；用像素边长反推距离：' + f0(0.8 * P.size * f / t.side) + ' cm（真值 ' + P.h + '）' : '✗ 读不出来', 10, H - 8, { c: t ? col('i') : col('j') });
};
/* 多帧确认 */
function confirmRun(P) {
  return memo('cfm' + JSON.stringify(P), function () {
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, N = 1200, fps = 15, raw = [], conf = [], fp = 0, firstOk = null, cnt = {}, done = {};
    for (var i = 0; i < N; i++) {
      var t = i / fps, inView = t > 20 && t < 22 || t > 50 && t < 53, det = null;
      if (inView && rnd() < P.q) det = 7;
      if (rnd() < P.p / 100) det = Math.floor(rnd() * 30);
      raw.push(det);
      Object.keys(cnt).forEach(function (k) { if (+k !== det) cnt[k] = 0; });
      if (det != null) { cnt[det] = (cnt[det] || 0) + 1; if (cnt[det] >= P.n && !done[det + '_' + Math.floor(t / 10)]) { done[det + '_' + Math.floor(t / 10)] = 1; conf.push({ t: t, id: det }); if (det !== 7 || !inView) fp++; else if (firstOk == null && t > 20) firstOk = t - 20; } }
    }
    return { raw: raw, conf: conf, fp: fp, delay: firstOk, fps: fps, N: N };
  });
}
var CH_CONFIRM = function (g, W, H, P) {
  var r = confirmRun(P), x0 = 30, x1 = W - 20, y0 = 40, sx = (x1 - x0) / (r.N / r.fps);
  txt(g, '80 秒巡查：真包裹（ID 7）只在 20~22 s 和 50~53 s 出现在画面里', x0, 22, { c: col('text') });
  g.fillStyle = 'rgba(34,197,94,.15)'; [[20, 22], [50, 53]].forEach(function (a) { g.fillRect(x0 + a[0] * sx, y0, (a[1] - a[0]) * sx, 90); });
  r.raw.forEach(function (d, i) { if (d == null) return; g.fillStyle = d === 7 ? '#22c55e' : '#ef4444'; g.fillRect(x0 + i / r.fps * sx, y0 + 10, Math.max(1.5, sx / r.fps), 30); });
  txt(g, '每一帧的原始识别（绿：ID 7，红：误检出的其他编号）', x0, y0 + 58, { c: col('text-muted'), size: 12 });
  r.conf.forEach(function (c) { var ok = c.id === 7 && (c.t > 20 && c.t < 22.1 || c.t > 50 && c.t < 53.1); g.fillStyle = ok ? '#22c55e' : '#ef4444'; g.beginPath(); g.arc(x0 + c.t * sx, y0 + 82, 6, 0, 7); g.fill(); });
  txt(g, '确认上报（连续 ' + P.n + ' 帧同一个编号）', x0, y0 + 110, { c: col('text-muted'), size: 12 });
  var pp = P.p / 100, pfa = Math.pow(pp / 30, P.n - 1) * pp;
  txt(g, '误报上报 ' + r.fp + ' 次；真包裹出现后 ' + (r.delay == null ? '没确认上' : f2(r.delay) + ' s 确认'), x0, y0 + 150, { c: r.fp === 0 && r.delay != null && r.delay < 0.7 ? col('i') : col('j'), b: 1 });
  txt(g, '估算：某一帧开始连续 ' + P.n + ' 帧误检成同一个编号的概率 ≈ ' + pfa.toExponential(1), x0, y0 + 176, { c: col('text-muted') });
};
var C4_OMV = "# OpenMV：找 AprilTag，算它在场地的哪一格\nimport sensor, image, math\nfrom pyb import UART\nsensor.reset(); sensor.set_pixformat(sensor.GRAYSCALE); sensor.set_framesize(sensor.QVGA)   # AprilTag 用灰度就够\nsensor.skip_frames(time=2000); sensor.set_auto_gain(False); sensor.set_auto_exposure(False, exposure_us=4000)\nuart = UART(3, 115200)\nF = 160 / math.tan(math.radians(31))            # QVGA 焦距（像素）\nTAG = 12.0                                        # 黑框边长 cm（不含白边）\nseen = {}                                          # 编号 → 连续看到的帧数\n\nwhile True:\n    img = sensor.snapshot()\n    tags = img.find_apriltags(families=image.TAG36H11)   # 也可以传 fx, fy, cx, cy 让它算 3D 位姿\n    ids = set()\n    for t in tags:\n        if t.decision_margin() < 30: continue           # 解码把握太小的不要\n        ids.add(t.id())\n        img.draw_rectangle(t.rect()); img.draw_cross(t.cx(), t.cy())\n        side = (t.w() + t.h()) / 2                      # 粗略的黑框像素边长\n        z = TAG * F / side                              # 距离（cm），可和 TOF 互相校验\n        right = (t.cx() - 160) * z / F\n        fwd = -(t.cy() - 120) * z / F\n        seen[t.id()] = seen.get(t.id(), 0) + 1\n        if seen[t.id()] == 3:                           # 连续 3 帧才上报\n            uart.write('T,%d,%d,%d,%d\\n' % (t.id(), int(right * 10), int(fwd * 10), int(math.degrees(t.rotation()))))\n    for k in list(seen):\n        if k not in ids: seen[k] = 0";
var C4_MP = "# MaixCam：找 AprilTag\nfrom maix import camera, display, image, uart, app\nimport math\ncam = camera.Camera(320, 240); cam.exposure(4000)\ndisp = display.Display(); ser = uart.UART('/dev/ttyS0', 115200)\nF = 160 / math.tan(math.radians(31)); TAG = 12.0\nseen = {}\n\nwhile not app.need_exit():\n    img = cam.read()\n    tags = img.find_apriltags(families=image.ApriltagFamilies.TAG36H11)\n    ids = set()\n    for t in tags:\n        ids.add(t.id())\n        c = t.corners()                                  # 四个角，可以画出歪的框\n        for i in range(4):\n            img.draw_line(c[i][0], c[i][1], c[(i+1)%4][0], c[(i+1)%4][1], image.COLOR_GREEN, 2)\n        side = (t.w() + t.h()) / 2\n        z = TAG * F / side\n        seen[t.id()] = seen.get(t.id(), 0) + 1\n        if seen[t.id()] == 3:\n            ser.write_str('T,%d,%d,%d\\n' % (t.id(), int((t.cx() - 160) * z / F * 10), int(-(t.cy() - 120) * z / F * 10)))\n    for k in list(seen):\n        if k not in ids: seen[k] = 0\n    disp.show(img)";

CHAPTERS.push({ id: 'c4', title: 'AprilTag：认出包裹的编号', tags: 'cv,la,com', sum: 'tag36h11 长什么样、36 位怎么排；汉明距离为什么能纠错又能防误认；检测四步走：自适应阈值、找四边形、单应矩阵、采样读码；多大的 tag 能在多高认出来；多帧确认把误报压到几乎为零。', steps: [
  { sec: '开篇', title: '给机器人看的二维码', read: true, stage: 'chart', chart: CH_TAGGRID, P: { id: 3, lab: 0 }, ctrls: [sl('id', '编号', 0, 29, 1, 3)],
    body: ROAD('c4') + HOOK('<p>上两章靠颜色和亮度找目标：起降区是红的，线是黑的。可它们只能告诉你“有没有、在哪”，不能告诉你“是第几号”。</p>', '<p>搞懂 AprilTag 怎么编码一个编号、怎么在画面里被找到并读出来，以及在飞机上怎么用得又稳又不误报。</p>') +
      '<p>电赛模拟赛题要在场地里找几个“包裹”，报告每个包裹的编号和所在方格。包裹上贴的是 <b>AprilTag</b>：密歇根大学 APRIL 实验室为机器人设计的视觉标记，长得像简化的二维码。</p>' +
      '<h3>为什么不用二维码？</h3><ul><li>二维码一格很小、格子多（最小的 21×21），要拍得很清楚才能读；tag36h11 只有 6×6 = 36 个数据格，一格大，<b>远、小、糊一点也能读</b>。</li><li>AprilTag 的四个角很好找，读出编号的同时就得到了<b>精确的四个角点</b>，能算出相机相对它的位置和朝向。</li><li>它的编码专门挑过：任意两个编号之间至少差 11 位，<b>读错几位也能纠正，而且几乎不会把随便一个黑方块误认成 tag</b>。</li></ul>' +
      '<p>右边是 tag36h11 家族的一个 tag。拖动编号看看不同的 tag。“36h11”的意思是 36 个数据位、最小汉明距离 11。这个家族一共 587 个编号，课程里用前 30 个。</p>' +
      NOTE('课程里所有 tag 都是按 AprilRobotics 官方 tag36h11 码表画的，打印出来就能被 OpenMV、MaixCam、K230 识别。打印时要带上白边，白边至少一格宽。') },
  { sec: '结构', title: '一个 tag 的 10×10 格子', stage: 'chart', chart: CH_TAGGRID, P: { id: 3, lab: 1 }, ctrls: [sl('id', '编号', 0, 29, 1, 3), { tog: 'lab', l: '标出结构和位序号', v: 1 }],
    body: '<p>从外到里：</p><ol><li><b>白色静区</b>（一格宽）：让黑框和背景分得开。贴在黑色或花哨的背景上时，没有它就找不到边框。</li><li><b>黑色边框</b>（一格宽）：8×8 的黑方框。检测时先找的就是它。</li><li><b>6×6 数据区</b>：36 个格子，白 = 1，黑 = 0，按固定顺序读成一个 36 位的数。</li></ol>' +
      '<p>tag36h11 的 36 位不是一行一行排的，而是从外圈往里<b>螺旋</b>排（图上的数字是位序号，第 0 位是最高位）。这个顺序只要编码和解码约定一致就行，官方新版库用的是这种螺旋顺序。</p>' +
      '<p>注意 tag 本身<b>没有“哪边朝上”的标记</b>。读码时要把 4 个方向都试一遍，哪个方向能在码表里查到，就说明 tag 是那样摆的。所以码表里的编码还要满足：任何一个编码转 90°、180°、270° 后，都不能和别的编码（以及它自己）太像。</p>',
    task: { kind: 'quiz', q: 'tag36h11 一共能表示 587 个编号，可 36 位能表示 2<sup>36</sup> ≈ 687 亿个数。为什么只用了 587 个？', opts: ['因为打印机分辨率不够', '要让任意两个编号（包括转过的）至少差 11 位，满足这个条件的编码只有这么多', '587 是随便定的', '因为 OpenMV 内存只够存 587 个'], ans: 1,
      why: ['和打印无关。', '', '有严格的数学来历。', '码表只占几 KB。'] },
    ok: '<p>编码之间差得越多，纠错能力越强、误认越难，但能挑出来的编码就越少。这是一个取舍：tag16h5 只有 16 位、30 个编号，格子更大能看得更远，但误认率高；tag36h11 是电赛和机器人里最常用的折中。</p>' },
  { sec: '纠错', title: '汉明距离：读错几位也不怕', stage: 'chart', chart: CH_HAM, P: { id: 3, flip: 0, maxh: 2 },
    ctrls: [sl('id', '编号', 0, 29, 1, 3), sl('flip', '翻转的位数', 0, 14, 1, 0), sl('maxh', '允许纠正的位数', 0, 5, 1, 2)],
    body: DEF('汉明距离', '两个同样长度的二进制串，对应位置上不同的位数。例如 1011 和 1001 的汉明距离是 1。') +
      '<p>读码时，算读出的 36 位和码表里每个编码（四个方向）的汉明距离，找最近的那个。如果最近的距离不超过“允许纠正的位数”，就认为是它；否则拒绝。</p>' +
      '<p>码表里任意两个编码至少差 11 位。如果你读错了 k 位：</p><ul><li>离原编码 k 位，离别的编码至少 11 − k 位。只要 k ≤ 5，原编码一定是最近的：<b>最多能纠正 5 位</b>。</li><li>但“允许纠正 5 位”意味着一个随便什么图案，只要离某个编码 ≤ 5 位就会被认成 tag。允许的越多，<b>把乱七八糟的东西误认成 tag 的机会就越大</b>。</li></ul>' +
      '<p>拖动“翻转的位数”，模拟污渍、反光、噪声把一些格子读反了（翻转的顺序故意朝着最像的那个编码去，这是最坏情况）。再调“允许纠正的位数”。</p>',
    task: { kind: 'check', goal: '把“允许纠正”拉到 5，增加翻转位数，找到它被读成另一个编号的情况。', fn: function (S, P) { return hamState(P).res === 'wrong'; } },
    hints: ['最像的编码差了 d 位（显示在最下面），翻转超过 d − 5 位就会更像它。'],
    ok: '<p>允许纠正得越多，就越可能被“纠正”成错的编号。apriltag 官方库添加码族时默认最多纠正 2 位（<code>apriltag_detector_add_family_bits</code> 的最后一个参数），OpenMV 还会给出 <code>decision_margin()</code>（解码把握）让你自己筛。实际经验：<b>纠 0~2 位，再配合多帧确认</b>，误报几乎为零。</p>' + course('com', '通信原理 / 信息论：分组码、汉明距离、纠错与检错能力 t = ⌊(d−1)/2⌋') },
  { sec: '检测', title: '先猜：歪着看还能读吗', stage: 'chart', chart: CH_HOMOG, P: { d: 60, pitch: 25, roll: 10, yaw: 35, grid: 0 },
    body: '<p>飞机在巡查时机身是斜的，tag 也是随便转着放的。右边这一帧：相机抬头 25°、右滚 10°，tag 在画面里是一个歪歪扭扭的四边形，近大远小。</p>',
    task: { kind: 'quiz', q: '要读出它的 36 个格子，最关键的一步是：', opts: ['先把整张图旋转到正的', '找到四个角，用一个“单应矩阵”把标准的方格映射到这个四边形上，在每格中心取样', '只要黑框够大，按水平竖直的网格去取样就行', '歪着就读不了，要等飞机放平'], ans: 1,
      why: ['旋转只能处理“转”，处理不了“近大远小”。', '', '格子是斜的、大小不一，规则网格会采到别的格子上。', '读得了。'] },
    ok: '<p>平面上的一个正方形，从任意角度拍过去，在画面里都是一个四边形；正方形里的每一点和四边形里的点，正好由一个 3×3 的<b>单应矩阵</b>（homography）一一对应。四个角定了，这个矩阵就定了。下面四步走一遍整个检测过程。</p>' },
  { sec: '检测', title: '第一步：自适应阈值', stage: 'chart', chart: CH_ADAPT, P: { ad: 0, gt: 100 },
    ctrls: [{ tog: 'ad', l: '改用自适应阈值', v: 0 }, sl('gt', '全局阈值', 20, 220, 1, 100)],
    body: '<p>先要把画面分成黑和白，找到 tag 的黑边框。场地光照不均：左边那个 tag 在阴影里，它的“白”比右边 tag 的“黑”还暗。<b>一个全局阈值</b>（灰度大于某值为白）怎么调都顾此失彼：试试看。</p>' +
      '<h3>自适应阈值</h3><p>apriltag 库的做法：把画面切成 4×4 像素的小块，算每块的最小值和最大值；再在周围 3×3 块里取最小的最小值、最大的最大值，<b>用它们的中点作为这一小块的阈值</b>。于是每个地方都用“本地的黑白中点”去判断，阴影和反光都不怕。</p>' +
      '<p>如果一块周围最大最小只差一点（比如一大片纯色地面），说明这里没有边缘，干脆标为“不确定”（紫色），后面不参与找边框。这一步同时去掉了大量没用的像素。</p>',
    task: { kind: 'check', goal: '让两个 tag 都被识别出来。', fn: function (S, P) { return adaptRes(P).r.tags.length === 2; } },
    hints: ['全局阈值顾不上两边：直接打开自适应阈值。'],
    ok: '<p>自适应阈值让检测几乎不受光照影响。第 3 章的巡线也可以用同样的办法对付阴影：OpenMV 没有直接的函数，但可以先 <code>img.mean(2)</code> 做一次均值滤波得到“本地平均”，再和原图相减。</p>' },
  { sec: '检测', title: '第二步：找四边形', stage: 'chart', chart: CH_QUAD, P: { cand: 0 }, ctrls: [{ tog: 'cand', l: '显示候选', v: 0 }],
    body: '<p>阈值之后，把黑色像素按连通域分组（第 2 章的方法）。tag 的黑边框是一圈连在一起的黑像素，连同挨着它的黑色数据格，构成一个连通域。对每个连通域：</p>' +
      DER(['取它的<b>边界像素</b>，求<b>凸包</b>（把它们都包住的最小凸多边形，就像用橡皮筋套住一把钉子）。', '在凸包上找<b>相距最远的两点</b>作为一条对角线，再在对角线两侧各找离它最远的点：这就是四边形的四个角。', '<b>筛选</b>：四边形要够大；连通域的像素数要占四边形面积的 30%~90%（一圈边框 + 部分数据格）。实心的黑块太满、细线和圆环太稀，都排除。']) +
      '<p>右边画面里除了一个 tag，还有一个实心黑方块、一条黑线、一个黑圆环。打开“显示候选”看算法怎么处理它们：实心块太满、细线太稀，在这一步就被排除；圆环的“填充率”和 tag 差不多，混过了这一关，要到解码时才露馅。</p>' +
      NOTE('官方 apriltag 库找四边形更精细：沿着黑白交界的边缘点拟合四条直线、求交点得角点（精度到亚像素），还会处理一个 tag 的边框被遮住一角的情况。课程里用的凸包法简单，思路相同。'),
    task: { kind: 'quiz', q: '实心黑方块为什么被排除？', opts: ['它不是正方形', '它的像素数几乎占满了四边形面积，不像“一圈边框”', '它太小了', '它的颜色不对'], ans: 1, why: ['它就是正方形。', '', '它比 tag 小一点，但够大。', '都是黑色。'] },
    ok: '<p>这一步只是粗筛，留下的候选可能还有误认（比如一个画着黑框的普通图案），最后靠解码时的汉明距离把关。</p>' },
  { sec: '检测', title: '第三步：单应矩阵', stage: 'chart', chart: CH_HOMOG, P: { d: 60, pitch: 0, roll: 0, yaw: 20, grid: 1 },
    ctrls: [sl('pitch', '俯仰（抬头为正）', -35, 35, 1, 0, function (v) { return v + '°'; }), sl('roll', '横滚', -35, 35, 1, 0, function (v) { return v + '°'; }), sl('yaw', '偏航', -180, 180, 1, 20, function (v) { return v + '°'; }), sl('d', '离 tag 的高度', 35, 120, 1, 60, function (v) { return v + ' cm'; }), { tog: 'grid', l: '显示采样网格', v: 1 }],
    body: '<p>四个角有了，怎么知道每个格子的中心在画面里的哪？</p>' +
      '<p>把 tag 的黑框内部看成一个标准坐标系：左上角 (0, 0)、右下角 (8, 8)，每格边长 1。平面上的点 (X, Y) 拍到画面里的像素 (u, v)，满足：</p>' +
      '<div class="eq">⎡u·w⎤   ⎡h₁ h₂ h₃⎤ ⎡X⎤\n⎢v·w⎥ = ⎢h₄ h₅ h₆⎥ ⎢Y⎥      u = (h₁X + h₂Y + h₃) / (h₇X + h₈Y + 1)\n⎣ w ⎦   ⎣h₇ h₈ 1 ⎦ ⎣1⎦      v = (h₄X + h₅Y + h₆) / (h₇X + h₈Y + 1)</div>' +
      '<p>这就是<b>单应矩阵</b> H，8 个未知数。每对角点 (X, Y) ↔ (u, v) 给出两个方程（把分母乘过去就是线性的），4 个角正好 8 个方程，解一个 8×8 的线性方程组就得到 H。分母里的 h₇、h₈ 表达的就是“近大远小”。</p>' +
      '<p>然后对每格中心 (i + 0.5, j + 0.5) 用 H 算出它在画面里的位置，取那里的灰度（用相邻四个像素插值）。右边的红点就是采样位置。转动、倾斜相机，网格始终贴着 tag。</p>' + course('la', '线性代数：射影变换、齐次坐标、用 DLT 求解单应矩阵'),
    task: { kind: 'check', goal: '把俯仰或横滚倾斜到 30° 以上，tag 依然被读出来。', fn: function (S, P) { return (Math.abs(P.pitch) >= 30 || Math.abs(P.roll) >= 30) && homRes(P).r.tags.length > 0; } },
    ok: '<p>只要四个角找得准，倾斜多少度都能读，限制因素是“远端的格子被压扁到不到 2 个像素”。四旋翼飞行中倾角一般在 15° 以内，完全没问题。</p><p>单应矩阵还有一个用处：已知相机焦距时，可以从 H 分解出相机相对 tag 的<b>旋转和平移</b>（位姿）。OpenMV 的 <code>tag.x_translation()</code>、<code>z_translation()</code>、<code>z_rotation()</code> 就是这么来的（要传入正确的 fx、fy、cx、cy）。</p>' },
  { sec: '检测', title: '第四步：采样、读码、试四个方向', stage: 'chart', chart: CH_DECODE, P: { rot: 0 }, ctrls: [sl('rot', '把 tag 再转一下', 0, 270, 90, 0, function (v) { return v + '°'; })],
    body: '<p>用 H 在 10×10 个格子中心采样（包括外圈白边，用来定阈值）：</p><ol><li><b>定阈值</b>：黑边框那一圈的平均灰度是“黑”，最外圈白边的平均是“白”，取中点。这又是一次“本地”的阈值，不受全局光照影响。黑白差太小（对比度不够）就放弃。</li><li><b>读 36 位</b>：按位序号的顺序读出 0/1。</li><li><b>试 4 个方向</b>：四个角是从凸包上找的，不知道哪个才是 tag 的左上角。把采样结果当作转了 0°、90°、180°、270° 各读一遍，和码表比汉明距离。</li><li>距离最小、且不超过允许值的那个方向和编号就是答案。<b>方向也顺便知道了</b>：tag 的“左上角”在哪，它就转了多少度。</li></ol>' +
      '<p>右边是这个过程的真实数据。拖动滑块让 tag 再转 90°，看看是哪个方向读对了。</p>',
    task: { kind: 'check', goal: '把 tag 转到 180°，看哪个方向读出了 ID 9。', fn: function (S, P) { return P.rot == 180; } },
    ok: '<p>四个方向里只有一个能在码表里找到（其他三个都差了十几位），这正是“任何编码转一下都不能像别的编码”这条规则的用处。</p><p>到这里，一个完整的 AprilTag 检测器就讲完了：<b>自适应阈值 → 连通域 → 凸包拟合四边形 → 单应矩阵 → 采样定阈值 → 读 36 位 × 4 个方向 → 查码表</b>。这门课里的检测器就是这么写的，在浏览器里 160×120 一帧只要几毫秒。</p>' },
  { sec: '距离', title: '多大的 tag，能在多高认出来', stage: 'chart', chart: CH_RANGE, P: { h: 150, size: 15, res: 160 },
    ctrls: [sl('h', '离地高度', 40, 250, 1, 150, function (v) { return v + ' cm'; }), sl('size', 'tag 尺寸（含白边）', 5, 40, 0.5, 15, function (v) { return v + ' cm'; }), { sel: 'res', l: '分辨率', v: 160, opts: [[160, '160×120'], [320, '320×240']] }],
    body: '<p>第 1 章算过：黑框在画面里要有 20~25 像素（每格 2.5~3 像素）。黑框是 tag 总尺寸的 0.8（10 格里的 8 格）：</p>' +
      '<div class="eq">黑框像素边长 = 0.8 × 尺寸 × f ÷ 高度\n最大高度 ≈ 0.8 × 尺寸 × f ÷ 24</div>' +
      '<p>反过来，读出 tag 之后，<b>用它的像素边长可以算出距离</b>：高度 = 0.8 × 尺寸 × f ÷ 像素边长。这是单目测距最简单的形式，可以和 TOF 互相校验。</p>' +
      '<p>假设题目规定飞行高度 150 cm、相机只能用 160×120（比如为了帧率）。tag 至少要打印多大？</p>',
    task: { kind: 'check', goal: '在 160×120、150 cm 高度下，找到能认出来的 tag 尺寸（≤ 30 cm）。', fn: function (S, P) { return +P.res === 160 && P.h >= 150 && P.size <= 30 && rangeRes(P).r.tags.length > 0; } },
    hints: ['0.8 × 尺寸 × 133 ÷ 150 ≥ 20 左右。', '尺寸 28~30 cm 试试。'],
    ok: '<p>大约要 28 cm 以上。如果 tag 尺寸是题目给定的，那就反过来定高度和分辨率。经验规则：<b>先按“黑框 ≥ 24 像素”算出高度上限，再留 20% 余量</b>，因为飞机会晃、会倾斜，tag 会落到画面边缘（边缘畸变更大）。</p>' },
  EX('例题', '例题：报告包裹在哪一格', '<p>场地 400×300 cm，划成 50 cm 的方格，横向 A1~A8、纵向 B1~B6，方格代码写成“A3B2”（第 3 列、第 2 行）。飞机估计自己在 (215, 88) cm（场地坐标，x 向东、y 向北），离地 100 cm，机头朝北（偏航 0）。MaixCam 320×240，f ≈ 266 像素。画面里读出 ID 4，中心在像素 (212, 70)。</p>',
    [num('tag 在飞机右边多少 cm？（保留一位小数）', 19.5, 0.3, 'cm', '(212 − 160) × 100 ÷ 266 ≈ 19.5 cm。'),
     num('tag 在飞机前方多少 cm？（保留一位小数）', 18.8, 0.3, 'cm', '(120 − 70) × 100 ÷ 266 ≈ 18.8 cm。'),
     num('tag 的场地 x 坐标是多少？（取整数）', 235, 1, 'cm', '机头朝北时“右”就是东：215 + 19.5 ≈ 234.5，约 235。'),
     opt('它在哪一格？', ['A4B2', 'A5B3', 'A5B2', 'A4B3'], 1, 'x = 234.5 → 第 ⌊234.5 / 50⌋ + 1 = 5 列；y = 88 + 18.8 = 106.8 → 第 ⌊106.8 / 50⌋ + 1 = 3 行：A5B3。', ['列号：234.5 ÷ 50 = 4.69，向下取整是 4，再加 1 是第 5 列。', '', '行号：y = 88 + 18.8 = 106.8，106.8 ÷ 50 = 2.1，是第 3 行。', '列号算错了：234.5 ÷ 50 向下取整是 4，再加 1。'])],
    '<p>tag 的 y = 106.8 cm，离 100 cm 的分界线只有 6.8 cm。光流的位置误差有个十厘米，就可能报错格子。<b>离格子边界很近时，多看几帧取平均，或者飞到 tag 正上方再报</b>；任务机里也可以在报告前把飞机移到 tag 上方再看一次。</p>', CH_RANGE, { P: { h: 100, size: 15, res: 320 } }),
  { sec: '确认', title: '多帧确认：让误报几乎为零', stage: 'chart', chart: CH_CONFIRM, P: { p: 3, q: 0.85, n: 1 },
    ctrls: [sl('p', '每帧误检概率', 0, 10, 0.5, 3, function (v) { return v + ' %'; }), sl('q', '目标在画面里时，每帧检出概率', 0.3, 1, 0.05, 0.85, function (v) { return Math.round(v * 100) + ' %'; }), sl('n', '连续几帧才确认', 1, 8, 1, 1)],
    body: '<p>识别再准也会偶尔出错：一块污渍加一点噪声，某一帧被读成了一个不存在的包裹；或者真包裹的某一帧读成了别的编号。如果每帧结果都直接上报，80 秒巡查下来，地面站会收到一堆假包裹。</p>' +
      '<p>最简单有效的办法：<b>同一个编号要连续 N 帧都看到，才算“发现”</b>。</p>' +
      '<div class="eq">单帧误检成某个编号的概率 p/30（30 个编号）\n连续 N 帧都误检成同一个编号 ≈ p × (p/30)^(N−1)</div>' +
      '<p>p = 3%、N = 3 时，每帧开始一段“连续误检”的概率只有约 3×10<sup>−8</sup>，几乎不可能。代价是延迟：要等 N 帧（15 fps 时 3 帧 = 0.2 s），而且真目标中间漏检一帧就要重新数。</p>' +
      '<p>右边是一次 80 秒巡查的模拟：每个竖条是一帧的识别结果，下面的圆点是“确认上报”。调 N，让误报为 0、真包裹出现后 0.7 s 内确认。</p>',
    task: { kind: 'check', goal: '误报 0 次，真包裹出现后 0.7 s 内确认。', fn: function (S, P) { var r = confirmRun(P); return r.fp === 0 && r.delay != null && r.delay < 0.7; } },
    hints: ['N 从 1 开始往上加。N 太大时，检出率 85% 的真包裹也很难连续那么多帧不漏。'],
    ok: '<p>N = 2~3 就把误报压没了，延迟只多了一两帧。电赛模拟赛题 3D 仿真里的任务机用的就是“3 帧确认 + 编号去重”。还可以更进一步：</p><ul><li><b>位置一致</b>：连续 N 帧不仅编号相同，算出的场地位置也要相差不到几厘米。</li><li><b>去重</b>：同一个编号已经上报过，后面再看到就只更新位置（取平均），不再重复上报。</li><li><b>允许漏一帧</b>：用“最近 5 帧里有 3 帧”代替“连续 3 帧”，对真目标更友好。</li></ul>' + course('prob', '概率论：独立事件、二项分布、虚警率与检测率的权衡') },
  { sec: '代码', title: '可以直接用的代码', read: true, stage: 'chart', chart: CH_HOMOG, P: { d: 100, pitch: 8, roll: -5, yaw: 40, grid: 0 },
    body: '<p>OpenMV 和 MaixPy 都内置了官方 apriltag 库，一行 <code>find_apriltags</code> 完成上面全部四步。下面的代码加上了这一章讲的实用细节：灰度 + 固定曝光、用 tag 的像素大小反推距离、连续 3 帧确认才上报。</p>' +
      CODE('OpenMV · main.py', C4_OMV, 'OpenMV H7 上 QVGA 找 AprilTag 帧率不高；可以先用 QQVGA 粗找，找到后用 roi 参数只在 tag 附近的小区域用 QVGA 精找。') +
      CODE('MaixCam · main.py', C4_MP, '函数名和返回值以你用的 MaixPy 版本文档为准（不同版本的 families 参数写法略有不同）。上线前先在 MaixVision 里打印出 t.id()、t.cx() 确认。') +
      PIT(['tag 打印没留白边，或者贴在黑色包裹上：找不到边框。', '用了错的家族：比赛给的是 tag36h11，代码里默认可能是 TAG16H5，要显式指定 families。', '高度用 tag 像素大小估算时忘了 tag 是斜的：倾斜时 w、h 会变，用四个角算边长的平均更准，或者直接用 TOF。', '在 tag 正上方很低的地方悬停：tag 占满甚至超出画面，四个角不全，反而读不出来。']) },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('tag36h11 最小汉明距离 11，理论上最多能纠正几位错误？', 5, 0.01, '位', '⌊(11 − 1) / 2⌋ = 5。'),
     opt('允许纠正的位数从 2 调到 5，会怎样？', ['只有好处', '读得更“宽容”，但把别的图案误认成 tag 的概率大大增加', '帧率翻倍', '只能识别更少的编号'], 1, '纠错能力和误认率是一对矛盾。', ['不是。', '', '无关。', '编号数量不变。']),
     num('单应矩阵有几个未知数？', 8, 0.01, '个', '3×3 矩阵 9 个数，整体缩放不影响结果，固定 h₉ = 1，剩 8 个。'),
     num('320×240（f ≈ 266）、20 cm 的 tag（含白边），要求黑框 ≥ 24 像素，最高能飞多少 cm？（取整数）', 177, 2, 'cm', '0.8 × 20 × 266 ÷ 24 ≈ 177 cm。'),
     opt('每帧误检率 2%，要求连续 3 帧同一编号才确认。误报比单帧上报少了大约多少倍？', ['3 倍', '约 2000 倍', '约 200 万倍', '不变'], 2, '(p/30)² = (0.02/30)² ≈ 4.4×10⁻⁷，倒数约 200 万。', ['不是线性的。', '算一下 (0.02/30)²。', '', '少很多。'])],
    '<p>这一章的流水线：<b>灰度、固定曝光 → find_apriltags（自适应阈值、四边形、单应、解码）→ 像素大小估距、换算到场地 → 连续 N 帧确认 + 编号去重 → 上报</b>。</p>', CH_TAGGRID, { P: { id: 7, lab: 1 } }),
  summaryStep(CH_TAGGRID, ['tag36h11：10×10 格（白静区 + 黑边框 + 6×6 数据），36 位、587 个编号，任意两个编号（含旋转）至少差 11 位。', '汉明距离：最多能纠正 ⌊(d−1)/2⌋ 位；允许纠正得越多，越容易误认。实际纠 0~2 位。', '检测四步：自适应阈值（本地黑白中点）→ 连通域 + 凸包拟合四边形 → 4 个角求单应矩阵 → 每格中心采样、试 4 个方向、查码表。', '单应矩阵 8 个未知数，4 对角点解出；能处理任意倾斜和近大远小，还能分解出相机位姿。', '黑框至少 20~25 像素：最大高度 ≈ 0.8 × 尺寸 × f ÷ 24；反过来用像素边长能测距离。', '连续 N 帧同一编号才确认：误报按 (p/30)^(N−1) 下降，代价是 N 帧延迟。'],
    ['Olson, “AprilTag: A robust and flexible visual fiducial system”（ICRA 2011）；Wang & Olson, “AprilTag 2”（IROS 2016）。', 'AprilRobotics/apriltag（GitHub）：官方 C 库和各家族码表，tag 图片在 apriltag-imgs 仓库。', 'Hartley & Zisserman《Multiple View Geometry》第 4 章：单应矩阵的 DLT 求解。'], { id: 7, lab: 1 })
].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_HOMOG, P: { d: 100, pitch: 8, roll: -5, yaw: 40, grid: 1 },
    body: '<p>颜色、线、AprilTag，三样都能认了。</p>' + NEXTQ('<p>识别只是开始。它们怎么通过串口送进飞控？倾斜补偿到底怎么写？视觉丢了、晚了、错了，任务流程怎么办？最后，把这一切放进电赛模拟赛题的 3D 仿真里，看看飞机能不能靠“真看见”完成任务。下一章：接进飞行任务。</p>') }
]) });
