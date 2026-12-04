/* ===================== 专题二 · 第 2 章：识别、计数与测距 ===================== */
function rnd(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
/* 巡线：画面里一条黑线 + 干扰块 */
function lineScene(P) {
  var ang = (P.ang || 0) * Math.PI / 180, off = P.off || 0, px = [];
  for (var y = 0; y < IH; y++) for (var x = 0; x < IW; x++) {
    var xc = 40 + off + Math.tan(ang) * (IH - 1 - y), on = Math.abs(x - xc) < 2.6 * Math.max(1, 1 / Math.cos(ang));
    if (P.noise && ((x > 58 && x < 70 && y > 6 && y < 14) || (x > 6 && x < 16 && y > 18 && y < 23))) on = true;
    px.push(on);
  }
  return px;
}
function fitLS(px, rows) { var n = 0, sy = 0, sx = 0, syy = 0, sxy = 0; for (var i = 0; i < px.length; i++) if (px[i]) { var x = i % IW, y = (i / IW) | 0; if (rows && (y < rows[0] || y > rows[1])) continue; var Y = IH - 1 - y; n++; sy += Y; sx += x; syy += Y * Y; sxy += x * Y; } var a = (n * sxy - sx * sy) / (n * syy - sy * sy), b = (sx - a * sy) / n; return { a: a, b: b }; }
function fitStrips(px) { var pts = [], ref = 40; for (var k = 5; k >= 0; k--) { var y0 = k * 10, y1 = y0 + 9, mask = function (i) { var y = (i / IW) | 0; return px[i] && y >= y0 && y <= y1; }; var cs = comps(null, mask, 3); if (cs.length) { var c = cs.sort(function (a, b) { return Math.abs(a.cx - ref) - Math.abs(b.cx - ref) || b.n - a.n; })[0]; ref = c.cx + (pts.length ? c.cx - pts[pts.length - 1][0] : 0); pts.push([c.cx, IH - 1 - c.cy]); } }
  var n = pts.length, sx = 0, sy = 0, syy = 0, sxy = 0; pts.forEach(function (p) { sx += p[0]; sy += p[1]; syy += p[1] * p[1]; sxy += p[0] * p[1]; }); var a = (n * sxy - sx * sy) / (n * syy - sy * sy), b = (sx - a * sy) / n; return { a: a, b: b, pts: pts }; }
function lineFit(P) { var px = lineScene(P); return P.strip ? fitStrips(px) : fitLS(px); }
function lineErr(P) { var f = lineFit(P); return Math.abs(Math.atan(f.a) * 180 / Math.PI - (P.ang || 0)); }
var CH_LINE = function (g, W, H, P) {
  var px = lineScene(P), f = lineFit(P), s = Math.min((W - 20) / IW, (H - 80) / IH), ox = (W - IW * s) / 2, oy = 10;
  for (var i = 0; i < px.length; i++) { var x = i % IW, y = (i / IW) | 0; g.fillStyle = px[i] ? '#202124' : '#e9e9e4'; g.fillRect(ox + x * s, oy + y * s, s + .6, s + .6); }
  if (P.strip) { g.strokeStyle = col('border'); for (var k = 1; k < 6; k++) { g.beginPath(); g.moveTo(ox, oy + k * 10 * s); g.lineTo(ox + IW * s, oy + k * 10 * s); g.stroke(); } (f.pts || []).forEach(function (p) { g.fillStyle = col('result'); g.beginPath(); g.arc(ox + (p[0] + .5) * s, oy + (IH - 1 - p[1] + .5) * s, 5, 0, 7); g.fill(); }); }
  g.strokeStyle = col('j'); g.lineWidth = 3; g.beginPath(); g.moveTo(ox + (f.b + .5) * s, oy + (IH - .5) * s); g.lineTo(ox + (f.a * (IH - 1) + f.b + .5) * s, oy + .5 * s); g.stroke();
  var ang = Math.atan(f.a) * 180 / Math.PI, offc = f.b - 40;
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('拟合结果（红线）：角度 ' + ang.toFixed(1) + '°，底部偏移 ' + offc.toFixed(1) + ' 像素', 12, oy + IH * s + 24);
  g.fillStyle = col('text-muted'); g.fillText('真实：角度 ' + (P.ang || 0) + '°，偏移 ' + (P.off || 0) + ' 像素。误差 ' + Math.abs(ang - (P.ang || 0)).toFixed(1) + '°', 12, oy + IH * s + 46);
};
/* 目标检测：一张 9×7 的地图，5 只动物 + 检测器吐出的候选框 */
var ANIMALS = [['象', 1.2, 1.3, 2.1, 1.3], ['虎', 4.2, 2.1, 1.1, 0.8], ['狼', 6.6, 4.6, 1.1, 0.8], ['猴', 2.3, 5.0, 1.0, 0.9], ['孔雀', 7.4, 1.0, 1.1, 1.0]];
var CANDS = (function () { var r = rnd(7), out = []; ANIMALS.forEach(function (a, k) { var base = [0.91, 0.84, 0.62, 0.55, 0.77][k]; for (var j = 0; j < 3; j++) out.push({ c: k, x: a[1] + (r() - .5) * .3, y: a[2] + (r() - .5) * .3, w: a[3] * (0.9 + r() * .25), h: a[4] * (0.9 + r() * .25), s: Math.max(0.2, base - j * (0.05 + r() * .1)), tp: 1 }); });
  out.push({ c: 1, x: 5.5, y: 5.6, w: 0.9, h: 0.7, s: 0.46, tp: 0 }); out.push({ c: 2, x: 0.6, y: 4.0, w: 1.0, h: 0.8, s: 0.33, tp: 0 }); out.push({ c: 3, x: 8.0, y: 3.2, w: 0.8, h: 0.8, s: 0.28, tp: 0 }); return out; })();
function iou(a, b) { var x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h), I = Math.max(0, x1 - x0) * Math.max(0, y1 - y0); return I / (a.w * a.h + b.w * b.h - I); }
function nms(conf, th) { var c = CANDS.filter(function (b) { return b.s >= conf; }).sort(function (a, b) { return b.s - a.s; }), keep = []; c.forEach(function (b) { if (!keep.some(function (k) { return k.c === b.c && iou(k, b) > th; })) keep.push(b); }); return keep; }
function detScore(P) { var k = nms(P.conf, P.nmsth), tp = 0, dup = 0, fp = 0, seen = {}; k.forEach(function (b) { if (!b.tp) fp++; else if (seen[b.c]) dup++; else { seen[b.c] = 1; tp++; } }); return { tp: tp, dup: dup, fp: fp, miss: 5 - tp, keep: k }; }
var CH_DET = function (g, W, H, P) {
  var sc = Math.min((W - 20) / 9, (H - 90) / 7), ox = (W - 9 * sc) / 2, oy = 10, d = detScore(P);
  g.fillStyle = ca('i', .12); g.fillRect(ox, oy, 9 * sc, 7 * sc); g.strokeStyle = col('border'); g.lineWidth = 1;
  for (var i = 0; i <= 9; i++) { g.beginPath(); g.moveTo(ox + i * sc, oy); g.lineTo(ox + i * sc, oy + 7 * sc); g.stroke(); } for (var j = 0; j <= 7; j++) { g.beginPath(); g.moveTo(ox, oy + j * sc); g.lineTo(ox + 9 * sc, oy + j * sc); g.stroke(); }
  ANIMALS.forEach(function (a) { g.fillStyle = col('text-muted'); g.globalAlpha = .35; roundRect(g, ox + a[1] * sc, oy + a[2] * sc, a[3] * sc, a[4] * sc, 8); g.fill(); g.globalAlpha = 1; g.fillStyle = col('text'); g.font = '600 ' + Math.max(12, sc * .32) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a[0], ox + (a[1] + a[3] / 2) * sc, oy + (a[2] + a[4] / 2) * sc); });
  (P.all ? CANDS.filter(function (b) { return b.s >= P.conf; }) : d.keep).forEach(function (b) { g.strokeStyle = b.tp ? col('k') : col('j'); g.lineWidth = 2; g.strokeRect(ox + b.x * sc, oy + b.y * sc, b.w * sc, b.h * sc); g.font = '12px system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom'; var t = ANIMALS[b.c][0] + ' ' + b.s.toFixed(2), tw = g.measureText(t).width + 6; g.fillStyle = b.tp ? col('k') : col('j'); g.fillRect(ox + b.x * sc, oy + b.y * sc - 16, tw, 16); g.fillStyle = col('surface'); g.fillText(t, ox + b.x * sc + 3, oy + b.y * sc - 2); });
  g.textBaseline = 'alphabetic'; g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('认对 ' + d.tp + ' 只，漏掉 ' + d.miss + ' 只，重复计数 ' + d.dup + ' 次，凭空多出 ' + d.fp + ' 只', 12, oy + 7 * sc + 26);
  g.fillStyle = col('text-muted'); g.fillText('灰色块是真实的动物图片；蓝框是检测器认对的，红框是认错的', 12, oy + 7 * sc + 48);
};
/* 多帧确认 */
function voteSim(N) { var r = rnd(11), raw = [], conf = [], run = 0, fa = 0, first = null; for (var f = 0; f < 90; f++) { var present = f >= 30 && f < 70, det = present ? r() > 0.25 : r() < 0.07; raw.push(det ? (present ? 1 : 2) : 0); run = det ? run + 1 : 0; var c = run >= N; conf.push(c ? (present ? 1 : 2) : 0); if (c && !present && (f === 0 || !conf[f - 1])) fa++; if (c && present && first === null) first = f; } return { raw: raw, conf: conf, fa: fa, delay: first === null ? null : (first - 30) / 30 }; }
var CH_VOTE = function (g, W, H, P) {
  var v = voteSim(P.N), x0 = 90, cw = (W - x0 - 14) / 90, rows = [['每帧检测', v.raw], ['确认结果', v.conf]];
  g.font = '14px system-ui,sans-serif'; g.textBaseline = 'middle';
  g.fillStyle = ca('i', .15); g.fillRect(x0 + 30 * cw, 30, 40 * cw, 150);
  g.fillStyle = col('text-muted'); g.textAlign = 'center'; g.fillText('目标真的在画面里（第 30~69 帧）', x0 + 50 * cw, 20);
  rows.forEach(function (rw, k) { var y = 60 + k * 70; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText(rw[0], 8, y + 15); rw[1].forEach(function (s, f) { g.fillStyle = s === 1 ? col('k') : s === 2 ? col('j') : col('surface-2'); g.fillRect(x0 + f * cw + .5, y, Math.max(1, cw - 1), 30); }); });
  g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('连续 ' + P.N + ' 帧都检测到才算“发现”：误报 ' + v.fa + ' 次，发现延迟 ' + (v.delay == null ? '没发现' : (v.delay * 1000).toFixed(0) + ' ms'), 8, 230);
  g.fillStyle = col('text-muted'); g.fillText('蓝：真目标；红：误检（光斑、反光、相似图案）。每秒 30 帧。', 8, 256);
};
/* 单目测距 */
function distErr(D, f, Wd) { var w = f * Wd / D, wq = Math.round(w), Dm = f * Wd / Math.max(1, wq); var e1 = Math.abs(f * Wd / (wq + 1) - Dm), e2 = Math.abs(f * Wd / Math.max(1, wq - 1) - Dm); return { w: w, wq: wq, Dm: Dm, step: (e1 + e2) / 2 }; }
var CH_DIST = function (g, W, H, P) {
  var f = P.f || 600, xs = [], ys = []; for (var D = 50; D <= 300; D += 2) { xs.push(D); ys.push(distErr(D, f, 21).step); }
  var cur = distErr(P.D, f, 21);
  plot(g, { x: 0, y: 0, w: W, h: H - 60 }, { x0: 50, x1: 300, y0: 0, y1: 10, yl: '差 1 个像素造成的距离误差 cm', xl: '真实距离 cm', series: [{ x: xs, y: ys.map(function (v) { return Math.min(10, v); }), c: col('k') }], hl: [{ y: 2, c: col('j') }], dots: [{ x: P.D, y: Math.min(10, cur.step), c: col('result'), r: 6 }] });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('A4 纸宽 21 cm 在画面里占 ' + cur.w.toFixed(1) + ' 像素（取整 ' + cur.wq + '），算出距离 ' + cur.Dm.toFixed(1) + ' cm', 12, H - 34);
  g.fillStyle = col('text-muted'); g.fillText('焦距 ' + f + ' 像素。红线：2025C 发挥部分要求的 2 cm', 12, H - 12);
};
var BUD = [['OpenMV 找色块（QVGA）', [['曝光', 8], ['读出', 10], ['find_blobs', 12], ['串口发送', 1]]], ['MaixCam / K230 跑 YOLO', [['曝光', 8], ['读出', 10], ['缩放 + 推理', 45], ['后处理 + NMS', 5], ['串口发送', 1]]], ['树莓派 + OpenCV（USB 摄像头）', [['曝光', 8], ['USB 传输', 25], ['OpenCV 处理', 30], ['串口发送', 1]]]];
var CH_BUD = function (g, W, H, P) {
  var b = BUD[P.plat || 0], tot = b[1].reduce(function (s, x) { return s + x[1]; }, 0), x0 = 14, bw = W - 28, y = 60, cs = ['v', 'w', 'k', 'dsp', 'i'];
  g.font = '600 16px system-ui,sans-serif'; g.fillStyle = col('text'); g.textAlign = 'left'; g.fillText(b[0] + '：从拍到到单片机收到，约 ' + tot + ' ms', x0, 30);
  var x = x0; b[1].forEach(function (s, k) { var w = s[1] / 110 * bw; g.fillStyle = col(cs[k % cs.length]); g.fillRect(x, y, w, 40); x += w; });
  g.font = '13px system-ui,sans-serif'; b[1].forEach(function (s, k) { var yy = 130 + k * 26; g.fillStyle = col(cs[k % cs.length]); g.fillRect(x0, yy - 10, 14, 14); g.fillStyle = col('text'); g.fillText(s[0] + '：约 ' + s[1] + ' ms', x0 + 22, yy + 2); });
  g.fillStyle = col('text-muted'); g.fillText('数值是量级估计，实际取决于分辨率、模型大小和代码写法。横轴满格 = 110 ms。', x0, H - 14);
};

CHAPTERS.push({ id: 'v2', title: '认出它、数清它、测出它', tags: 'cv,prob', sum: '巡线的直线拟合、模板匹配和二维码、YOLO 目标检测（置信度、NMS、IoU）、训练自己的数据集、多帧确认与去重，以及单目测距和视觉延迟。', steps: [
  { sec: '开篇', title: '颜色阈值做不到的事', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: ROAD('v2') + HOOK('<p>上一章能找颜色、色块、矩形和激光点，也能把像素换成角度。但 2021F 要认出纸上的数字 1~8；2025H 要在地图上认出象、虎、狼、猴、孔雀，报告每种几只，<b>不能漏、不能重复</b>；2025C 只给一个摄像头，却要测出目标有多远，误差不超过 2 cm。</p>', '<p>先补上一个上一章没讲的老朋友：巡线时怎么从一堆黑像素里拟合出一条线。然后从最简单的识别方法（模板匹配、二维码）讲到深度学习目标检测（YOLO），弄清楚它输出的“框、类别、分数”怎么筛选；怎么准备自己的训练数据；怎么用多帧确认防误报、用格子去重；最后算一算单目测距的精度极限和整条视觉链路的延迟。</p>') +
      '<p>右边是 2025H 的简化版：9×7 的方格地图上有五只动物（灰色块），蓝框和红框是一个检测器在这一帧给出的结果。后面会用它来练“筛选检测框”。</p>' },
  { sec: '巡线', title: '巡线：把一堆像素拟合成一条线', stage: 'chart', chart: CH_LINE, P: { ang: 10, off: 0, noise: 0, strip: 0 },
    body: '<p>小车巡线、飞机沿线缆飞（2019B），都要从画面里得到线的<b>角度</b>和<b>偏移</b>：角度告诉你车头歪了多少，偏移告诉你车身偏了多少，分别交给转向的 PD。</p>' +
      '<p>最直接的办法：所有黑像素做一次<b>最小二乘直线拟合</b>（OpenMV 的 <code>get_regression</code>）。先拖动真实角度和偏移，看拟合准不准；再打开“干扰”（场地上的其他黑色标记、阴影）。</p>',
    ctrls: [{ s: 'ang', l: '线的真实角度', min: -40, max: 40, step: 1, v: 10, f: function (v) { return v + '°'; } }, { s: 'off', l: '线的真实偏移', min: -20, max: 20, step: 1, v: 0, f: function (v) { return v + ' 像素'; } }, { tog: 'noise', l: '加干扰', v: 0 }, { tog: 'strip', l: '分段取色块', v: 0 }],
    task: { kind: 'check', goal: '打开干扰后，再打开“分段取色块”，让角度误差小于 3°。', fn: function (S, P) { return P.noise && P.strip && lineErr(P) < 3; } },
    hints: ['先点“加干扰”，看红线被拉歪多少。', '再点“分段取色块”。'],
    ok: '<p>最小二乘对所有像素一视同仁，旁边一块干扰就能把线拉歪好几度。<b>分段</b>的做法是：把画面横着切成几条（ROI），每条里只取和下面一条接得上、面积够大的那个色块的中心（最底下一条取离画面中心最近的），再用这几个中心拟合直线。干扰块被当成“另一个色块”扔掉了。</p><p>这也是很多电赛巡线程序的写法：底部 ROI 权重大（离车近，决定现在怎么转），顶部 ROI 用来提前看弯道。</p>' },
  { sec: '识别方法', title: '模板匹配和二维码', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: '<h3>模板匹配：拿一张小图去比</h3><p>事先存好“1”“2”…“8”各一张小图（模板），在画面里每个位置算一下“像不像”（归一化互相关，NCC），最像的位置就是答案。OpenMV 的 <code>find_template</code> 就是它。</p><p>优点是简单、不用训练。缺点是<b>对大小和旋转很敏感</b>：模板是正的、50 像素高，画面里的数字斜了 20°、或者近了一倍，就认不出来。2021F 的数字纸贴在地上、车从不同角度看过去，很多队存了好几个尺度的模板，或者干脆换成训练模型。</p>' +
      '<h3>二维码、条形码、AprilTag：天生为机器设计</h3><p>这类码有固定的定位图案和纠错，<b>不怕旋转、不怕部分遮挡</b>，识别结果是确定的编号，几乎不会错。</p><ul><li>条形码、二维码：读出内容（2019B 拍条形码、2024D 货架二维码、2021G 杆塔上的环形条码）。</li><li>AprilTag：除了编号，还能算出码相对摄像头的<b>位置和角度</b>，是做“视觉定位、精准降落”的好工具（OpenMV <code>find_apriltags</code> 返回 x/y/z 平移和旋转）。</li></ul>' +
      PIT(['题目给了码，却去训练模型认它：能用码就用码，又快又稳。', '条形码太小：OpenMV 在 QVGA 下读条形码，码要占画面宽度的三分之一以上。2019B 要求距离 30 cm 以内识别异物，就是这个原因。']) +
      course('cv', '数字图像处理：模板匹配 · 计算机视觉：基准标记（fiducial marker）') },
  { sec: '识别方法', title: '先猜：数字识别该用哪个', stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: '<p>2021F：病房号是打印在纸上的数字 1~8（题目给了字模），贴在走廊地上，小车在药房“看一眼”记住目标病房，路上再认出每个路口的数字。小车会从不同距离、略有偏斜地看到它们。</p>',
    task: { kind: 'quiz', q: '最稳妥的方案是？', opts: ['颜色阈值：数字是黑的', '单个尺寸的模板匹配', '用题目给的字模，拍很多不同距离、角度、光照的照片，训练一个小的目标检测模型；或者至少存多尺度模板', '让裁判把数字放正'], ans: 2,
      why: ['所有数字都是黑的，颜色分不出是几。', '距离和角度一变就失效。', '', '题目说了不得提特殊要求。'] },
    ok: '<p>当年获奖队的主流是 K210 跑训练好的模型，或者 OpenMV 多尺度模板 + 多帧投票。今天用 MaixCam、K230 训练一个 YOLO 小模型，半天就能做完。下面就讲目标检测模型输出的是什么、怎么用。</p>' },
  { sec: '目标检测', title: '检测器输出什么', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.25, nmsth: 1, all: 1 },
    body: '<p>YOLO 这类目标检测模型，输入一张图，输出<b>一堆框</b>，每个框带三样东西：</p>' +
      DEF('框、类别、置信度', '<b>框</b>：x、y、宽、高，目标在画面里的位置。<br><b>类别</b>：它认为是什么（象、虎……）。<br><b>置信度</b>（score）：它有多确定，0~1。') +
      '<p>右边画的是<b>原始输出</b>（置信度 ≥ 0.25 的全部框）。你会看到两个问题：</p><ol><li><b>同一只动物有好几个框</b>：模型在相邻位置都“觉得像”，给出了几个几乎重叠的框。</li><li><b>有凭空多出来的框</b>（红色）：地图上的花纹、阴影被认成了动物，但置信度一般较低。</li></ol>' +
      '<p>所以拿到输出后还有两步后处理：<b>置信度阈值</b>（扔掉分数太低的）和<b>非极大值抑制 NMS</b>（同一类里重叠太多的框，只留分数最高的那个）。</p>' +
      DEF('IoU（交并比）', '两个框重叠部分的面积 ÷ 两个框合起来的面积。完全重合是 1，完全不挨着是 0。NMS 用它判断“是不是同一个目标”：IoU 大于阈值（常用 0.45）就当作重复。') +
      course('cv', '深度学习：单阶段目标检测（YOLO）· 非极大值抑制') },
  { sec: '目标检测', title: '动手：调置信度和 NMS', stage: 'chart', chart: CH_DET, P: { conf: 0.25, nmsth: 0.9 },
    body: '<p>两个滑块：置信度阈值（低于它的框扔掉）、NMS 的 IoU 阈值（同类框重叠超过它就只留一个）。目标：5 只动物都认对，不漏、不重复、不多。</p>',
    ctrls: [{ s: 'conf', l: '置信度阈值', min: 0.1, max: 0.95, step: 0.01, v: 0.25, f: function (v) { return v.toFixed(2); } }, { s: 'nmsth', l: 'NMS 的 IoU 阈值', min: 0.1, max: 1, step: 0.05, v: 0.9, f: function (v) { return v.toFixed(2); } }],
    task: { kind: 'check', goal: '认对 5 只，漏 0、重复 0、多出 0。', fn: function (S, P) { var d = detScore(P); return d.tp === 5 && d.dup === 0 && d.fp === 0; } },
    hints: ['先把 NMS 阈值降到 0.5 左右，重复框就没了。', '再调置信度：要高过误检里分数最高的那个（0.46），又不能高过狼、猴的分数（0.55 左右）。'],
    ok: '<p>置信度阈值是在“漏检”和“误检”之间找平衡：太高漏掉没把握的真目标，太低放进误检。真实比赛里这个窗口往往很窄，甚至不存在，所以还要靠下面两个办法：<b>更好的训练数据</b>（让真目标分数更高、误检分数更低）和<b>多帧确认</b>。</p>' },
  EX('例题', '例题：算 IoU', '<p>两个框：A 的左上角 (10, 10)、宽 40、高 30；B 的左上角 (30, 20)、宽 40、高 30。</p>',
    [num('重叠部分的面积是多少？', 400, 0.5, '像素²', '重叠区 x 从 30 到 50（宽 20），y 从 20 到 40（高 20），面积 400。'),
     num('两个框合起来的面积（并集）是多少？', 2000, 0.5, '像素²', '1200 + 1200 − 400 = 2000。'),
     num('IoU 是多少？（保留两位小数）', 0.2, 0.005, '', '400 ÷ 2000 = 0.20。'),
     opt('NMS 阈值取 0.45 时，A 和 B 如果是同一类，会怎样？', ['只保留分数高的那个', '两个都保留：IoU 0.2 < 0.45，被认为是两个不同的目标', '两个都删掉', '合并成一个大框'], 1, '只有 IoU 超过阈值才认为是重复。两只挨得很近的动物，IoU 往往就在 0.2~0.4。', ['IoU 不够大。', '', 'NMS 不会删掉最高分的框。', '标准 NMS 不合并。'])],
    '<p>NMS 阈值太低，会把两只挨着的动物当成一只删掉；太高，同一只会留下好几个框。0.4~0.5 是常用值。</p>', CH_DET, { P: { conf: 0.5, nmsth: 0.45 } }),
  { sec: '训练', title: '训练自己的模型：数据比模型重要', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: '<p>以 2025H 为例，题目附图给了五种动物的图片，测试时“由赛区统一印刷”。完整流程：</p>' +
      DER(['<b>采集</b>：把附图打印出来（尽量用和比赛相近的纸），贴在场地布上，<b>用你比赛时真正用的那个摄像头、装在飞机上的那个高度和角度</b>去拍。每类 150~300 张。', '<b>变化要够</b>：不同高度（1.1~1.3 m）、不同旋转（动物方向任意）、亮暗光照、部分出画面、两只挨在一起、背景的各种地貌。题目说了“需考虑地图色彩差异”。', '<b>加负样本</b>：只有背景、没有动物的图片，专门压低误检。', '<b>标注</b>：用 LabelImg、X-AnyLabeling 或 MaixHub 在线工具画框。', '<b>训练</b>：MaixCam 可以用 MaixHub 在线训练或本地 YOLOv5/v8 训练后转换；K230 用官方工具链转成 kmodel。输入尺寸选小一点（如 224 或 320），速度和精度的平衡更好。', '<b>验证</b>：留 20% 图片不参与训练，用它看准确率；再到场地实拍测试，记录误检和漏检。', '<b>迭代</b>：哪类错得多，就针对性补拍那一类。']) +
      PIT(['只用网上下载的原图训练：和摄像头实拍的颜色、清晰度、透视完全不同，现场必掉分。', '训练集和测试集是连拍的相邻帧：几乎一样的图片既在训练集又在测试集，准确率虚高。', '赛前不留时间：完整走一遍流程至少一两天。赛前就要练熟，比赛时只需要补拍几十张现场图片再训一次。']) +
      NOTE('4 天的比赛里，“现场补拍 + 重新训练”是很多视觉队的关键一步：比赛场地的光照、地图印刷颜色和你宿舍的不一样。把训练和部署做成一条脚本，比赛时一小时内能完成。') },
  { sec: '计数', title: '多帧确认：防住一闪而过的误报', stage: 'chart', chart: CH_VOTE, P: { N: 1 },
    body: '<p>即使模型很好，单帧也会偶尔认错：一块反光、一个阴影，某一帧的分数恰好过了阈值。如果一检测到就上报、就打激光，就会报出一只不存在的动物。</p><p>最常用的办法：<b>连续 N 帧都检测到，才算真的发现</b>。下图上排是每一帧的检测结果（蓝：真目标；红：误检），下排是确认后的结果。</p>',
    ctrls: [{ s: 'N', l: '连续几帧才确认 N', min: 1, max: 10, step: 1, v: 1, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '误报为 0，同时发现延迟不超过 200 ms。', fn: function (S, P) { var v = voteSim(P.N); return v.fa === 0 && v.delay !== null && v.delay <= 0.2; } },
    hints: ['N = 1 时误报很多；N 太大时发现得太晚（每帧 33 ms）。'],
    ok: '<p>N 越大越不容易误报，但发现越晚：每多一帧就多 33 ms。飞机巡航 0.4 m/s 时，200 ms 已经飞过 8 cm 了。还有一种更宽容的写法：<b>最近 M 帧里有 K 帧检测到</b>（比如 5 帧里 3 帧），能容忍真目标偶尔漏一帧。</p>' },
  { sec: '计数', title: '去重：同一只动物不能数两次', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: '<p>NMS 解决的是<b>同一帧里</b>的重复框。飞机飞过一只大象要好几秒，每一帧都会看到它；飞完一行掉头回来，又会看到一次。怎么保证只数一次？</p>' +
      '<h3>按世界坐标去重</h3><p>把每个检测框的中心从像素换算成地图上的位置（用上一章的小孔模型：偏差像素 × 高度 ÷ 焦距 = 地面上的偏差距离，再加上飞机自己的位置），然后落到 9×7 的方格里。<b>以“方格 + 类别”为键</b>，已经报过的就不再报。</p>' +
      CODE('count.py', 'reported = set()\nfor o in objs:                       # 已经过置信度、NMS、多帧确认\n    gx, gy = to_world(o.cx, o.cy, drone_x, drone_y, height)\n    cell = (int(gx // 50) + 1, int(gy // 50) + 1)   # 50 cm 一格，A1~A9, B1~B7\n    key = (cell, o.label)\n    if key not in reported:\n        reported.add(key)\n        send_to_ground(cell, o.label)', '2025H 要求发送“方格代码、动物名称、数量”。同一格里两只同类动物，要按框的数量计，所以 key 里还要加上“这一格这一类已经数了几只”。') +
      PIT(['动物跨在两个格子的边线上：飞机位置有误差，有时算进左格、有时算进右格，就会数成两只。办法是去重时允许相邻格之间“距离小于半格就当同一只”。', '飞机自己的位置不准：定位误差直接变成去重误差。这是下一段“定位”的内容。']) },
  { sec: '测距', title: '单目测距：已知大小，就能算距离', read: true, stage: 'chart', chart: CH_DIST, P: { D: 150, f: 600 },
    body: '<p>2025C：只能用一个摄像头，测出目标物（贴在 A4 纸上）到基准线的距离 D，100~200 cm，发挥部分误差要 ≤ 2 cm。</p>' +
      '<h3>原理还是小孔成像</h3><p>物体实际宽 W，在画面里占 w 个像素，焦距 f 像素：</p><div class="eq">w = f × W ÷ D　→　D = f × W ÷ w</div>' +
      '<p>A4 纸宽 21 cm 是已知的，量出它在画面里的像素宽度，就能算出距离。f 不用靠视场角估计，直接<b>实测标定</b>：把 A4 纸放在已知的 150 cm 处，量出 w，反算 f。</p>' +
      '<h3>精度从哪里丢</h3><p>w 只能精确到像素级。D 越远，w 越小，差 1 个像素对应的距离就越大：</p><div class="eq">ΔD ≈ D² ÷ (f × W) × Δw</div><p>距离翻倍，误差变成 4 倍。右图就是这条曲线。</p>' + course('cv,mea', '计算机视觉：针孔模型与单目测距 · 测控：误差传递') },
  { sec: '测距', title: '动手：2 cm 的精度够不够', stage: 'chart', chart: CH_DIST, P: { D: 150, f: 600 },
    body: '<p>拖动距离和焦距（焦距由摄像头分辨率和镜头决定：640 像素宽的画面、约 56° 视场，f ≈ 600）。</p>',
    ctrls: [{ s: 'D', l: '真实距离', min: 50, max: 300, step: 1, v: 150, f: function (v) { return v + ' cm'; } }, { s: 'f', l: '焦距（像素）', min: 200, max: 1600, step: 50, v: 600, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '找到一个焦距，让 200 cm 处差 1 个像素的误差也小于 2 cm。', fn: function (S, P) { return distErr(200, P.f, 21).step < 2; } },
    hints: ['f = 600 时 200 cm 处误差约 3 cm。要更大的 f：更高的分辨率或更长焦的镜头。', '1000 以上。'],
    ok: '<p>需要 f ≥ 1000 左右，也就是用 1280 甚至更高分辨率，或者换窄视场镜头。另外两个提精度的办法：<b>亚像素</b>（用边缘拟合的直线求交点，精度可以到 0.1~0.3 像素）和<b>用更大的尺寸</b>（量 A4 的长边 29.7 cm，或量对角线）。这些都是 2025C 报告里“理论分析”该写的内容。</p>' },
  { sec: '延迟', title: '视觉链路的时间账', read: true, stage: 'chart', chart: CH_BUD, P: { plat: 0 },
    body: '<p>第 2 章说过，云台“视觉 30 帧、延迟 40 ms”时，车一转弯光斑就甩出去。这个延迟是怎么来的？右边算了一笔账。</p>',
    ctrls: [{ sel: 'plat', l: '平台', v: 0, opts: [[0, 'OpenMV 找色块'], [1, 'MaixCam / K230 跑 YOLO'], [2, '树莓派 + OpenCV']] }],
    reads: function (S, P) { var b = BUD[P.plat || 0], t = b[1].reduce(function (s, x) { return s + x[1]; }, 0); return [['总延迟（量级）', t + ' ms', ''], ['最高帧率（量级）', Math.round(1000 / Math.max(...b[1].map(function (x) { return x[1]; }).concat([20]))) + ' fps', '']]; } },
  EX('练习', '本章练习', '<p>6 道小题，覆盖这一章。</p>',
    [opt('巡线时场地上有一块别的黑色标记，把拟合的线拉歪了。最好的办法是：', ['加大转向 K<sub>p</sub>', '分段 ROI，每段只取离中心最近的色块，再拟合', '提高曝光', '换红外循迹'], 1, '让干扰块变成“另一个色块”被丢掉。', ['只会转得更猛。', '', '和曝光无关。', '红外循迹也会被黑色标记干扰。']),
     opt('题目在杆塔上给了条形码，要求读出数字。应该：', ['训练 YOLO 识别每个数字', '直接用条形码识别函数', '颜色阈值', '模板匹配'], 1, '能用码就用码。', ['杀鸡用牛刀，还更不稳。', '', '读不出内容。', '条形码不适合模板匹配。']),
     opt('YOLO 输出里同一只老虎有 3 个几乎重叠的框，应该靠什么去掉多余的？', ['提高置信度阈值', 'NMS', '多帧确认', '换模型'], 1, 'NMS 专门处理同一帧同类重叠框。', ['分数都很高，阈值去不掉。', '', '多帧确认处理时间上的误报。', '不必。']),
     num('两个框各 100 像素²，重叠 50 像素²，IoU 是多少？（保留两位小数）', 0.33, 0.005, '', '50 ÷ (100 + 100 − 50) = 0.33。'),
     opt('训练数据最重要的一点是：', ['图片越多越好，网上下载就行', '用比赛时的摄像头、高度、光照去拍，覆盖各种变化，并加负样本', '只拍最清楚的', '每类 10 张够了'], 1, '训练数据要像测试时看到的样子。', ['网上图片和实拍差距大。', '', '会对模糊、斜的情况失效。', '太少。']),
     num('f = 800 像素，A4 宽 21 cm，在画面里占 112 像素。距离是多少 cm？', 150, 0.5, 'cm', '800 × 21 ÷ 112 = 150 cm。')],
    '<p>识别的完整流水线：<b>检测（模型/码/模板）→ 置信度 + NMS → 多帧确认 → 换到世界坐标 → 按格子去重 → 上报</b>。</p>', CH_DET, { P: { conf: 0.5, nmsth: 0.45 } }),
  summaryStep(CH_VOTE, ['巡线：分段 ROI 取色块中心再拟合直线，比对全部像素做最小二乘更抗干扰。', '题目给了码就用码（条形码、二维码、AprilTag）：快、准、还能给出位姿。模板匹配怕缩放和旋转。', '目标检测输出“框、类别、置信度”；后处理是置信度阈值 + NMS（IoU 阈值 0.4~0.5）。', '训练数据要用比赛的摄像头和条件去拍，覆盖各种变化、加负样本，赛前把训练部署流程练熟。', '多帧确认防误报，代价是延迟；按“方格 + 类别”在世界坐标里去重。', '单目测距 D = f·W/w，误差随距离平方增长；提精度靠更大的 f、亚像素和更大的参考尺寸。视觉延迟要算账。'],
    ['MaixPy 文档：YOLOv5/YOLOv8 目标检测与 MaixHub 在线训练。', 'CanMV K230 文档：AI Demo 与 nncase 模型转换。', '2021F、2025C、2025H 原题。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_DET, P: { conf: 0.5, nmsth: 0.45 },
    body: '<p>现在能认出目标、数清楚、测出距离了。</p>' + NEXTQ('<p>但这一章一直用到一个没解释的量：<b>飞机自己在地图的哪个位置</b>。去重要用它、上报方格要用它、按航线飞更离不开它。电赛场地在室内，没有 GPS。光流会漂、编码器会打滑，怎么知道自己走了多远？下一段：知道自己在哪。</p>') }
]) });
