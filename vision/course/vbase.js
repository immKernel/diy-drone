/* ===================== 首页文字（飞行器视觉识别） ===================== */
var HOME_TXT = {
  brand: '飞行器视觉，看得见',
  eyebrow: '交互式教程 · 电赛飞行器题的视觉识别入门',
  title: '让飞机<br><em>看得见</em>',
  lede: '电赛飞行器题里，下视摄像头要做三件事：找到红色起降区对准降落，沿着黑线飞，认出 AprilTag 包裹的编号。这门课跟着一台挂了 MaixCam 的小四轴，从“画面是一张数表”讲起，每个算法都在浏览器里真跑一遍：阈值、连通域、最小二乘、霍夫变换、单应矩阵、汉明纠错。最后把它们接进电赛模拟赛题的 3D 仿真。',
  note: '不需要注册，进度自动保存在这台设备的浏览器里。右边的画面都是按小孔相机模型逐像素算出来的，识别结果是同一份代码真算的；AprilTag 用的是真实的 tag36h11 码表，打印出来就能用 OpenMV / MaixCam 识别。',
  cap: '下视相机画面：真识别出的 AprilTag（编号、四角）、红色起降区和场地黑线',
  road: '一条主线：从一张像素表，到飞机自己找包裹、沿线飞、对准降落',
  chs: '，从看懂一帧画面到接进飞行任务'
};
var HOME_FEATS = [
  ['01', '算法真跑', '右边的画面不是贴图：按高度、视场角、机体倾斜、光照逐像素渲染，再交给阈值、连通域、霍夫、AprilTag 解码去算。调一个滑块，算法重新跑一遍。'],
  ['02', '先猜，再看', '飞高一倍包裹小多少？机身歪 5° 降落偏多少？十字路口为什么把巡线拉偏？先凭直觉选，再让仿真告诉你。'],
  ['03', '飞机在环', '降落对准和巡线两章里，飞机每一帧都用这一帧的画面识别、算误差、改位置。识别好不好，直接看它飞得稳不稳。'],
  ['04', '代码能直接用', '每章都附 OpenMV 和 MaixPy（MaixCam）两套可以直接烧进去的代码，以及和 ESP32 飞控对接的串口协议。']
];
/* ===================== 通用写作组件 ===================== */
function DEF(t, x) { return '<div class="def"><div class="dt">' + t + '</div>' + x + '</div>'; }
function NOTE(x) { return '<div class="note">' + x + '</div>'; }
function ANA(t, x) { return '<div class="box analogy"><div class="bt">打个比方 · ' + t + '</div>' + x + '</div>'; }
function PIT(items) { return '<div class="box pitfall"><div class="bt">常见误区</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function CODE(file, code, note) { return '<div class="code"><div class="code-file">' + file + '</div><pre>' + esc(code) + '</pre>' + (note ? '<div class="code-note">' + note + '</div>' : '') + '</div>'; }
function DER(lines) { return '<ol class="derive">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol>'; }
function MORE(items) { return '<div class="box more"><div class="bt">拓展阅读</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function SUMM(items) { return '<ul class="summary">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>'; }
function EXAM(t, x) { return '<div class="box more"><div class="bt">赛题里的它 · ' + t + '</div>' + x + '</div>'; }
function TBL(head, rows) { return '<div class="scroll"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
function num(q, value, tol, unit, reveal, diag) { return { q: q, num: value, tol: tol, unit: unit || '', reveal: reveal, diag: diag }; }
function opt(q, opts, ans, reveal, why) { return { q: q, opts: opts, ans: ans, reveal: reveal, why: why }; }
function EX(sec, title, body, parts, ok, chart, extra) { var s = { sec: sec, title: title, body: body, stage: 'chart', chart: chart, task: { kind: 'ex', parts: parts }, ok: ok }; if (extra) for (var k in extra) s[k] = extra[k]; return s; }
function sl(s, l, min, max, step, v, f) { return { s: s, l: l, min: min, max: max, step: step, v: v, f: f || function (x) { return x; } }; }

var ACTS = [
  { t: '看懂一帧画面', q: '下视相机看到多大一块地？飞高、歪了、飞快了，画面会怎样？', ids: ['c1'] },
  { t: '找到起降区', q: '光照不均时，怎么稳稳地把红色起降区挑出来，并让飞机对准它？', ids: ['c2'] },
  { t: '沿线飞', q: '一条黑线，怎么变成“往左偏了几厘米、该转几度”？', ids: ['c3'] },
  { t: '认出包裹', q: '一个 3 厘米大的黑白方块，怎么在歪着、转着的时候读出它的编号？', ids: ['c4'] },
  { t: '接进飞行任务', q: '识别结果怎么送进飞控、怎么不误报、延迟怎么补？', ids: ['c5'] }
];
function actOf(id) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i].ids.indexOf(id) >= 0) return i; return -1; }
function ROAD(id) { var a = actOf(id); return '<div class="road" aria-label="课程主线">' + ACTS.map(function (x, i) { return '<span class="' + (i < a ? 'past' : i === a ? 'here' : '') + '"><b>' + (i + 1) + '</b>' + x.t + '</span>'; }).join('<i>→</i>') + '</div>'; }
function HOOK(prev, now) { return '<div class="box hook"><div class="bt">上一章留下的问题</div>' + prev + '<div class="bt" style="margin-top:10px">这一章要做的事</div>' + now + '</div>'; }
function NEXTQ(x) { return '<div class="box nextq"><div class="bt">留给下一章的问题</div>' + x + '</div>'; }
function summaryStep(chart, items, more, P) { return { sec: '小结', title: '本章小结', read: true, stage: 'chart', chart: chart, P: P || {}, body: SUMM(items) + MORE(more) }; }
var SIM_URL = 'https://claude.ai/artifact/F9kvaf3WEjJavTf5n3HPHP';

/* ===================== 缓存与画图工具 ===================== */
var _vc = {};
function memo(key, fn) { if (key in _vc) return _vc[key]; var ks = Object.keys(_vc); if (ks.length > 80) _vc = {}; var r = fn(); _vc[key] = r; return r; }
function f0(v) { return isFinite(v) ? Math.round(v) + '' : '—'; }
function f1(v) { return isFinite(v) ? v.toFixed(1) : '—'; }
function f2(v) { return isFinite(v) ? v.toFixed(2) : '—'; }
function deg(r) { return r * 180 / Math.PI; }
function rad(d) { return d * Math.PI / 180; }
/* 把 VIS 图像变成一张离屏 canvas；over(i) 返回 [r,g,b,a] 叠加色 */
function imgCanvas(img, over, mono) {
  var c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
  var x = c.getContext('2d'), d = x.createImageData(img.w, img.h), n = img.w * img.h;
  for (var i = 0; i < n; i++) {
    var r, gg, b;
    if (mono) { r = gg = b = mono[i] * 255; } else { r = img.rgb[i * 3]; gg = img.rgb[i * 3 + 1]; b = img.rgb[i * 3 + 2]; }
    var o = over ? over(i) : null;
    if (o) { var a = o[3]; r = r * (1 - a) + o[0] * a; gg = gg * (1 - a) + o[1] * a; b = b * (1 - a) + o[2] * a; }
    d.data[i * 4] = r; d.data[i * 4 + 1] = gg; d.data[i * 4 + 2] = b; d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c;
}
/* 在 box 里按比例画一张图，返回坐标换算 */
function putImg(g, cv, box, label) {
  var s = Math.min(box.w / cv.width, (box.h - (label ? 22 : 0)) / cv.height), w = cv.width * s, h = cv.height * s, ox = box.x + (box.w - w) / 2, oy = box.y + (label ? 20 : 0);
  g.save(); g.imageSmoothingEnabled = false; g.drawImage(cv, ox, oy, w, h); g.restore();
  g.strokeStyle = col('border'); g.lineWidth = 1; g.strokeRect(ox - .5, oy - .5, w + 1, h + 1);
  if (label) { g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(label, ox, oy - 6); }
  return { ox: ox, oy: oy, s: s, w: w, h: h, X: function (x) { return ox + x * s; }, Y: function (y) { return oy + y * s; } };
}
/* n 块面板：宽屏横排，窄屏竖排 */
function panels(W, H, n, foot, aspect) {
  aspect = aspect || 0.75; foot = foot == null ? 30 : foot;
  var pad = 10, hw = (W - pad * (n + 1)) / n, wide = Math.min(hw, (H - foot - 30) / aspect), tall = Math.min(W - 2 * pad, ((H - foot) / n - 26) / aspect);
  var out = [];
  if (wide >= tall * 0.8) { for (var i = 0; i < n; i++) out.push({ x: pad + i * (hw + pad), y: 10, w: hw, h: wide * aspect + 22 }); }
  else { var bw = tall; for (var j = 0; j < n; j++) out.push({ x: (W - bw) / 2, y: 6 + j * (bw * aspect + 26), w: bw, h: bw * aspect + 22 }); }
  return out;
}
function txt(g, s, x, y, o) { o = o || {}; g.font = (o.b ? '600 ' : '') + (o.size || 13) + 'px system-ui,sans-serif'; g.fillStyle = o.c || col('text'); g.textAlign = o.al || 'left'; g.textBaseline = o.bl || 'alphabetic'; g.fillText(s, x, y); }
function tagLbl(g, s, x, y, c) { g.font = '600 12px system-ui,sans-serif'; var w = g.measureText(s).width + 8; g.fillStyle = c || 'rgba(0,0,0,.72)'; g.fillRect(x, y - 15, w, 17); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x + 4, y - 2); }
function polyline(g, pts, c, w, close) { g.strokeStyle = c; g.lineWidth = w || 2; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); if (close) g.closePath(); g.stroke(); }
var CY = [0, 200, 255], MG = [255, 0, 200];

/* ===================== 场地与相机 ===================== */
/* 电赛模拟赛题的场地：50 cm 方格、红色起降区（40 cm 方块中间白圈）、1.8 cm 黑色标志线、AprilTag 包裹 15 cm（含白边） */
function fieldScene(o) {
  o = o || {};
  var S = { floor: [214, 208, 192], grid: { cell: 50, w: 1.2, col: [118, 122, 118] }, boxes: [], disks: [], lines: [], tags: [], light: o.light || {} };
  if (o.pad !== false) { S.boxes.push([0, 0, 40, 40, 0, [196, 52, 42]]); S.arcs = [[0, 0, 6, -Math.PI, Math.PI + 0.001, 1.5, [240, 238, 230]]]; }
  (o.tags || []).forEach(function (t) { S.tags.push({ id: t[0], x: t[1], y: t[2], size: t[3] || 15, rot: t[4] || 0 }); });
  (o.lines || []).forEach(function (l) { S.lines.push(l); });
  (o.boxes || []).forEach(function (b) { S.boxes.push(b); });
  (o.disks || []).forEach(function (d) { S.disks.push(d); });
  if (o.grid === false) S.grid = null;
  return S;
}
function cam(o) { return { x: o.x || 0, y: o.y || 0, h: o.h || 100, yaw: rad(o.yaw || 0), roll: rad(o.roll || 0), pitch: rad(o.pitch || 0), hfov: o.hfov || 62 }; }
function shot(key, S, C, W, H, o) { return memo('img' + key + JSON.stringify([C, W, H, o]), function () { return VIS.render(S, C, W, H, o); }); }
