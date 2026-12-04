/* ===================== 首页文字（MSPM0 电赛小车） ===================== */
var HOME_TXT = {
  brand: 'MSPM0 小车，看得见',
  eyebrow: '交互式教程 · 电赛小车题的 MSPM0 入门',
  title: '让小车<br><em>跑得准</em>',
  lede: '2024 年起，电赛小车题规定用 TI 的 MSPM0 单片机做主控。这门课跟着一辆双电机差速小车，从点亮第一颗 LED 开始：PWM 让轮子转、编码器量出速度、速度环让两个轮子一样快、灰度传感器把车拉回黑线、陀螺仪在没有线的地方守住方向、串口接上摄像头。最后把它们拼起来，完整跑一遍 2024 年 H 题。',
  note: '不需要注册，进度自动保存在这台设备的浏览器里。右边的小车每 10 毫秒算一次控制，用的是带死区、带惯性、左右轮不一样快的电机模型和会量化的编码器，和真车上遇到的毛病一样。代码按 MSPM0 SDK 的 DriverLib 写，配合 SysConfig 生成的工程就能用。',
  cap: '8 路灰度巡线：方向环每 10 ms 根据黑线偏差给两个轮子分配速度，速度环再把两个轮子拉到设定值',
  road: '一条主线：从点亮一颗 LED，到跑完一整道小车赛题',
  chs: '，从点灯到跑完 2024H'
};
var HOME_FEATS = [
  ['01', '先猜，再看', '同样的占空比为什么车会画圈？编码器 1 毫秒读一次为什么更不准？D 项加大为什么巡线反而稳了？先凭直觉选，再让仿真跑给你看。'],
  ['02', '车真的在跑', '右边不是动画：电机有死区和惯性，左右轮天生差几个百分点，编码器按整数计数，陀螺仪有零偏。每个滑块都会改变这辆车的真实表现。'],
  ['03', '代码能直接用', '每章都附 MSPM0 DriverLib 写的 C 代码，以及要在 SysConfig 里怎么配。GPIO、PWM、编码器、定时中断、I²C、UART 都有。'],
  ['04', '真题收尾', '最后一章把整套系统接起来跑 2024 年 H 题的四个任务，附 6 周训练计划和赛前检查单。']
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
function SYSCFG(x) { return '<div class="box analogy"><div class="bt">SysConfig 里这样配</div>' + x + '</div>'; }
function TBL(head, rows) { return '<div class="scroll"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
function num(q, value, tol, unit, reveal, diag) { return { q: q, num: value, tol: tol, unit: unit || '', reveal: reveal, diag: diag }; }
function opt(q, opts, ans, reveal, why) { return { q: q, opts: opts, ans: ans, reveal: reveal, why: why }; }
function EX(sec, title, body, parts, ok, chart, extra) { var s = { sec: sec, title: title, body: body, stage: 'chart', chart: chart, task: { kind: 'ex', parts: parts }, ok: ok }; if (extra) for (var k in extra) s[k] = extra[k]; return s; }
function sl(s, l, min, max, step, v, f) { return { s: s, l: l, min: min, max: max, step: step, v: v, f: f || function (x) { return x; } }; }
function tg(t, l, v) { return { tog: t, l: l, v: v || 0 }; }

var ACTS = [
  { t: '点亮芯片', q: 'MSPM0 是什么，买哪块板，怎么建工程、点灯、开定时中断？', ids: ['m1'] },
  { t: '让轮子转', q: 'PWM 和 H 桥怎么让电机转、调速、换向？为什么同样的占空比车会跑偏？', ids: ['m2'] },
  { t: '量出速度', q: '编码器的 A、B 两相怎么变成方向和 cm/s？多久读一次最合适？', ids: ['m3'] },
  { t: '速度闭环', q: '怎么让每个轮子不管电压、负载都转得一样快，还能停在指定距离？', ids: ['m4'] },
  { t: '沿线走', q: '8 个灰度探头怎么变成一个偏差，方向环怎么和速度环串起来？', ids: ['m5'] },
  { t: '守住方向', q: '地上没有线的时候，怎么用陀螺仪走直线、转指定角度？', ids: ['m6'] },
  { t: '接上眼睛', q: '摄像头的识别结果怎么可靠地送进单片机？', ids: ['m7'] },
  { t: '跑完真题', q: '把全部模块串成状态机，完整跑一遍 2024 年 H 题。', ids: ['m8'] }
];
function actOf(id) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i].ids.indexOf(id) >= 0) return i; return -1; }
function ROAD(id) { var a = actOf(id); return '<div class="road" aria-label="课程主线">' + ACTS.map(function (x, i) { return '<span class="' + (i < a ? 'past' : i === a ? 'here' : '') + '"><b>' + (i + 1) + '</b>' + x.t + '</span>'; }).join('<i>→</i>') + '</div>'; }
function HOOK(prev, now) { return '<div class="box hook"><div class="bt">上一章留下的问题</div>' + prev + '<div class="bt" style="margin-top:10px">这一章要做的事</div>' + now + '</div>'; }
function NEXTQ(x) { return '<div class="box nextq"><div class="bt">留给下一章的问题</div>' + x + '</div>'; }
function summaryStep(chart, items, more, P, nq) { return { sec: '小结', title: '本章小结', read: true, stage: 'chart', chart: chart, P: P || {}, body: SUMM(items) + MORE(more) + (nq ? NEXTQ(nq) : '') }; }

/* ===================== 小工具 ===================== */
var _mc = {};
function memo(key, fn) { if (key in _mc) return _mc[key]; var ks = Object.keys(_mc); if (ks.length > 60) _mc = {}; var r = fn(); _mc[key] = r; return r; }
function f0(v) { return isFinite(v) ? Math.round(v) + '' : '—'; }
function f1(v) { return isFinite(v) ? v.toFixed(1) : '—'; }
function f2(v) { return isFinite(v) ? v.toFixed(2) : '—'; }
function deg(r) { return r * 180 / Math.PI; }
function rad(d) { return d * Math.PI / 180; }
function sgn(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
function wrapPi(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function txt(g, s, x, y, o) { o = o || {}; g.font = (o.b ? '600 ' : '') + (o.size || 13) + 'px system-ui,sans-serif'; g.fillStyle = o.c || col('text'); g.textAlign = o.al || 'left'; g.textBaseline = o.bl || 'alphabetic'; g.fillText(s, x, y); }
function polyline(g, pts, c, w, close, dash) { g.strokeStyle = c; g.lineWidth = w || 2; g.setLineDash(dash || []); g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); if (close) g.closePath(); g.stroke(); g.setLineDash([]); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function box(g, x, y, w, h, fill, stroke, label, o) {
  o = o || {}; rrect(g, x, y, w, h, o.r || 8); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = o.lw || 1.5; g.stroke(); }
  if (label) { var ls = String(label).split('\n'); ls.forEach(function (l, i) { txt(g, l, x + w / 2, y + h / 2 + (i - (ls.length - 1) / 2) * 16, { al: 'center', bl: 'middle', c: o.tc || col('text'), size: o.size || 13, b: o.b }); }); }
}
function arrow(g, x1, y1, x2, y2, c, w) { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w || 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); var a = Math.atan2(y2 - y1, x2 - x1), s = 7 + (w || 2); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - s * Math.cos(a - .4), y2 - s * Math.sin(a - .4)); g.lineTo(x2 - s * Math.cos(a + .4), y2 - s * Math.sin(a + .4)); g.closePath(); g.fill(); }
function niceStep(span, n) { var raw = span / (n || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
function fmtTick(v, st) { var d = st >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(st))); return v.toFixed(d); }
/* 折线图：S = [{x:[], y:[], c, w, dash, lab}]，o = {x0,x1,y0,y1,xl,yl,title,hl:[[y,c,lab]],vl:[[x,c,lab]],step:true} */
function plot(g, b, S, o) {
  o = o || {};
  var L = b.x + 50, R = b.x + b.w - 10, T = b.y + (o.title ? 26 : 10), B = b.y + b.h - 30;
  var x0 = o.x0, x1 = o.x1, y0 = o.y0, y1 = o.y1;
  if (x0 == null || x1 == null || y0 == null || y1 == null) {
    var ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
    S.forEach(function (s) { s.x.forEach(function (v, i) { if (v < ax) ax = v; if (v > bx) bx = v; var y = s.y[i]; if (isFinite(y)) { if (y < ay) ay = y; if (y > by) by = y; } }); });
    if (x0 == null) x0 = ax; if (x1 == null) x1 = bx; if (y0 == null) y0 = ay - (by - ay) * .08; if (y1 == null) y1 = by + (by - ay) * .08;
    if (!(y1 > y0)) { y0 -= 1; y1 += 1; }
  }
  var X = function (v) { return L + (v - x0) / (x1 - x0) * (R - L); }, Y = function (v) { return B - (v - y0) / (y1 - y0) * (B - T); };
  if (o.title) txt(g, o.title, b.x + 4, b.y + 16, { b: 1, size: 13 });
  g.strokeStyle = col('border'); g.lineWidth = 1; g.strokeRect(L, T, R - L, B - T);
  var sx = niceStep(x1 - x0, Math.max(2, (R - L) / 80)), sy = niceStep(y1 - y0, Math.max(2, (B - T) / 45));
  g.font = '11px system-ui,sans-serif'; g.fillStyle = col('text-muted');
  for (var v = Math.ceil(x0 / sx) * sx; v <= x1 + 1e-9; v += sx) { var px = X(v); g.strokeStyle = col('border'); g.globalAlpha = .45; g.beginPath(); g.moveTo(px, T); g.lineTo(px, B); g.stroke(); g.globalAlpha = 1; txt(g, fmtTick(v, sx), px, B + 14, { al: 'center', size: 11, c: col('text-muted') }); }
  for (var w = Math.ceil(y0 / sy) * sy; w <= y1 + 1e-9; w += sy) { var py = Y(w); g.strokeStyle = col('border'); g.globalAlpha = .45; g.beginPath(); g.moveTo(L, py); g.lineTo(R, py); g.stroke(); g.globalAlpha = 1; txt(g, fmtTick(w, sy), L - 5, py + 4, { al: 'right', size: 11, c: col('text-muted') }); }
  if (o.xl) txt(g, o.xl, R, B + 27, { al: 'right', size: 11, c: col('text-muted') });
  if (o.yl) txt(g, o.yl, L + 4, T + 13, { size: 11, c: col('text-muted') });
  g.save(); g.beginPath(); g.rect(L, T, R - L, B - T); g.clip();
  (o.hl || []).forEach(function (h) { g.strokeStyle = h[1]; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(L, Y(h[0])); g.lineTo(R, Y(h[0])); g.stroke(); g.setLineDash([]); if (h[2]) txt(g, h[2], R - 4, Y(h[0]) - 4, { al: 'right', size: 11, c: h[1] }); });
  (o.vl || []).forEach(function (h) { g.strokeStyle = h[1]; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(h[0]), T); g.lineTo(X(h[0]), B); g.stroke(); g.setLineDash([]); if (h[2]) txt(g, h[2], X(h[0]) + 4, T + 14, { size: 11, c: h[1] }); });
  S.forEach(function (s) {
    g.strokeStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []); g.beginPath(); var st = false, n = Math.min(s.x.length, s.y.length), every = Math.max(1, Math.floor(n / 1500));
    for (var i = 0; i < n; i += (s.step ? 1 : every)) { var yy = s.y[i]; if (!isFinite(yy)) { st = false; continue; } var px2 = X(s.x[i]), py2 = Y(yy); if (!st) { g.moveTo(px2, py2); st = true; } else if (s.step) { g.lineTo(px2, Y(s.y[i - 1])); g.lineTo(px2, py2); } else g.lineTo(px2, py2); }
    g.stroke(); g.setLineDash([]);
    if (s.dots) { g.fillStyle = s.c; for (var k = 0; k < n; k++) { g.beginPath(); g.arc(X(s.x[k]), Y(s.y[k]), s.dots, 0, 7); g.fill(); } }
  });
  g.restore();
  var lx = R - 6; S.slice().reverse().forEach(function (s) { if (!s.lab) return; g.font = '12px system-ui,sans-serif'; var tw = g.measureText(s.lab).width; lx -= tw; txt(g, s.lab, lx, T + 15, { size: 12, c: s.c }); g.strokeStyle = s.c; g.lineWidth = 2.5; g.setLineDash(s.dash || []); g.beginPath(); g.moveTo(lx - 20, T + 11); g.lineTo(lx - 4, T + 11); g.stroke(); g.setLineDash([]); lx -= 32; });
  return { X: X, Y: Y, L: L, R: R, T: T, B: B };
}
/* 动画回放：同样的参数从头放到尾，放完停 2 秒再重放 */
var _play = {};
function playT(name, key, tEnd, sp) { var now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, p = _play[name]; if (!p || p.key !== key) { p = _play[name] = { key: key, t0: now }; } var tp = (now - p.t0) * (sp || 1); if (tp > tEnd + 2 * (sp || 1)) { p.t0 = now; tp = 0; } return Math.min(tp, tEnd); }
function idxAt(ts, t) { var lo = 0, hi = ts.length - 1; if (t >= ts[hi]) return hi; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; } return lo; }
function splitW(W, H, k) { var wide = W > 720; return wide ? { a: { x: 6, y: 6, w: W * k - 10, h: H - 40 }, b: { x: W * k + 4, y: 6, w: W * (1 - k) - 10, h: H - 40 }, wide: 1 } : { a: { x: 6, y: 6, w: W - 12, h: (H - 40) * 0.5 }, b: { x: 6, y: 10 + (H - 40) * 0.5, w: W - 12, h: (H - 40) * 0.5 - 4 }, wide: 0 }; }

/* ===================== 小车模型 ===================== */
/* JGB37-520 类减速电机：11 线霍尔 × 1:30 减速 × 4 倍频 = 1320 计数/圈；65 mm 轮子周长 20.42 cm；轮距 15 cm。
   电机（带上车重）：一阶惯性 τ = 150 ms，占空比死区 7%，满占空比（12 V）空载约 130 cm/s。右轮默认比左轮“弱”6%。 */
var CAR = { b: 15, cpr: 1320, circ: 20.42, vmax: 130, tau: 0.15, dz: 0.07, sd: 7, sn: 8, sp: 1.5, tape: 1.8, len: 20, wid: 17 };
CAR.cpc = CAR.circ / CAR.cpr; /* 每个计数多少 cm：0.01547 */
function motorSS(u, gain, dz) { var a = Math.abs(u); if (a <= dz) return 0; return sgn(u) * CAR.vmax * gain * (Math.min(1, a) - dz) / (1 - dz); }
/* 赛道：图元 {t:'L',x1,y1,x2,y2} / {t:'A',cx,cy,r,a0,a1}（a0→a1，逆时针为正） */
function segDist(px, py, s) {
  if (s.t === 'L') { var dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy, u = l2 ? ((px - s.x1) * dx + (py - s.y1) * dy) / l2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; var qx = s.x1 + u * dx - px, qy = s.y1 + u * dy - py; return Math.sqrt(qx * qx + qy * qy); }
  var a = Math.atan2(py - s.cy, px - s.cx), lo = Math.min(s.a0, s.a1), hi = Math.max(s.a0, s.a1), mid = (lo + hi) / 2, dd = a - mid;
  dd -= 2 * Math.PI * Math.round(dd / (2 * Math.PI));
  if (Math.abs(dd) <= (hi - lo) / 2) return Math.abs(Math.hypot(px - s.cx, py - s.cy) - s.r);
  var e0x = s.cx + s.r * Math.cos(s.a0), e0y = s.cy + s.r * Math.sin(s.a0), e1x = s.cx + s.r * Math.cos(s.a1), e1y = s.cy + s.r * Math.sin(s.a1);
  return Math.min(Math.hypot(px - e0x, py - e0y), Math.hypot(px - e1x, py - e1y));
}
function trackDist(T, px, py) { var m = 1e9; for (var i = 0; i < T.length; i++) { var s = T[i]; if (s.t === 'A') { if (Math.abs(Math.hypot(px - s.cx, py - s.cy) - s.r) >= m) continue; } else if (px < Math.min(s.x1, s.x2) - m || px > Math.max(s.x1, s.x2) + m || py < Math.min(s.y1, s.y2) - m || py > Math.max(s.y1, s.y2) + m) continue; var d = segDist(px, py, s); if (d < m) m = d; } return m; }
function trackPts(T) { var P = []; T.forEach(function (s) { if (s.t === 'L') P.push([[s.x1, s.y1], [s.x2, s.y2]]); else { var n = Math.max(8, Math.ceil(Math.abs(s.a1 - s.a0) * s.r / 3)), q = []; for (var i = 0; i <= n; i++) { var a = s.a0 + (s.a1 - s.a0) * i / n; q.push([s.cx + s.r * Math.cos(a), s.cy + s.r * Math.sin(a)]); } P.push(q); } }); return P; }
function trackLen(T) { return T.reduce(function (a, s) { return a + (s.t === 'L' ? Math.hypot(s.x2 - s.x1, s.y2 - s.y1) : Math.abs(s.a1 - s.a0) * s.r); }, 0); }
/* 圆角矩形赛道（逆时针），可加一段 S 弯 */
function loopTrack(w, h, r) { var T = [], x0 = 0, y0 = 0; T.push({ t: 'L', x1: r, y1: 0, x2: w - r, y2: 0 }); T.push({ t: 'A', cx: w - r, cy: r, r: r, a0: -Math.PI / 2, a1: 0 }); T.push({ t: 'L', x1: w, y1: r, x2: w, y2: h - r }); T.push({ t: 'A', cx: w - r, cy: h - r, r: r, a0: 0, a1: Math.PI / 2 }); T.push({ t: 'L', x1: w - r, y1: h, x2: r, y2: h }); T.push({ t: 'A', cx: r, cy: h - r, r: r, a0: Math.PI / 2, a1: Math.PI }); T.push({ t: 'L', x1: 0, y1: h - r, x2: 0, y2: r }); T.push({ t: 'A', cx: r, cy: r, r: r, a0: Math.PI, a1: 1.5 * Math.PI }); return T; }
/* 练习赛道：240×150 的圆角矩形（逆时针跑），下边有一个 40 cm 高的“鼓包”弯 */
var TRK = [
  { t: 'L', x1: 30, y1: 0, x2: 90, y2: 0 },
  { t: 'A', cx: 90, cy: 20, r: 20, a0: -Math.PI / 2, a1: 0 },
  { t: 'A', cx: 130, cy: 20, r: 20, a0: Math.PI, a1: 0 },
  { t: 'A', cx: 170, cy: 20, r: 20, a0: Math.PI, a1: Math.PI * 1.5 },
  { t: 'L', x1: 170, y1: 0, x2: 210, y2: 0 },
  { t: 'A', cx: 210, cy: 30, r: 30, a0: -Math.PI / 2, a1: 0 },
  { t: 'L', x1: 240, y1: 30, x2: 240, y2: 120 },
  { t: 'A', cx: 210, cy: 120, r: 30, a0: 0, a1: Math.PI / 2 },
  { t: 'L', x1: 210, y1: 150, x2: 30, y2: 150 },
  { t: 'A', cx: 30, cy: 120, r: 30, a0: Math.PI / 2, a1: Math.PI },
  { t: 'L', x1: 0, y1: 120, x2: 0, y2: 30 },
  { t: 'A', cx: 30, cy: 30, r: 30, a0: Math.PI, a1: Math.PI * 1.5 }
];
var TRK_LEN = trackLen(TRK);
/* 2024H 场地：A(0,80) B(100,80) C(100,0) D(0,0)；BC、DA 是半径 40 的半圆黑线，AB、CD 地上没有线 */
var H24 = { A: [0, 80], B: [100, 80], C: [100, 0], D: [0, 0], R: 40 };
var H24T = [{ t: 'A', cx: 100, cy: 40, r: 40, a0: -Math.PI / 2, a1: Math.PI / 2 }, { t: 'A', cx: 0, cy: 40, r: 40, a0: Math.PI / 2, a1: Math.PI * 1.5 }];

/* 灰度探头：第 i 个在车头前 sd、横向 (i-3.5)·sp（右为正）。返回 [0..1] 的“黑度” */
function sensePos(st, i) { var c = Math.cos(st.th), s = Math.sin(st.th), lat = (i - (CAR.sn - 1) / 2) * CAR.sp; return [st.x + CAR.sd * c + lat * s, st.y + CAR.sd * s - lat * c]; }
function senseAll(st, T, spot) { var out = [], rs = spot || 0.45; for (var i = 0; i < CAR.sn; i++) { var p = sensePos(st, i), d = T ? trackDist(T, p[0], p[1]) : 1e9, k = (CAR.tape / 2 + rs - d) / (2 * rs); out.push(k < 0 ? 0 : k > 1 ? 1 : k); } return out; }
/* 由 8 个探头算横向偏差（cm，线在右为正）；没看到线返回 null */
function lineErr(bk, analog) {
  var sw = 0, sx = 0, n = 0;
  for (var i = 0; i < bk.length; i++) { var w = analog ? bk[i] : (bk[i] > 0.5 ? 1 : 0); if (w > 0.02) { sw += w; sx += w * (i - (bk.length - 1) / 2) * CAR.sp; n++; } }
  return sw > 0.3 ? sx / sw : null;
}

/* 通用小车仿真。o:
   T 总时长；ctl 控制周期（s）；gL/gR 左右电机增益；vbat 电压比例；track；start {x,y,th}；
   spd {kp,ki,kd,aw,on}：速度环（增量式 PI，输出占空比）；brain(st, io) 每个控制周期调一次，返回 {vl,vr}（速度设定）或 {ul,ur}（占空比）
   gyro {bias, noise, cal}；enc 是否量化；stall [t0,t1] 卡住右轮 */
function carRun(o, brain) {
  var dt = 0.001, ctl = o.ctl || 0.01, N = Math.round((o.T || 10) / dt), nc = Math.round(ctl / dt);
  var gL = o.gL == null ? 1 : o.gL, gR = o.gR == null ? 0.94 : o.gR, vb = o.vbat || 1, dz = o.dz == null ? CAR.dz : o.dz;
  var st = { x: (o.start || {}).x || 0, y: (o.start || {}).y || 0, th: (o.start || {}).th || 0, vL: 0, vR: 0, pL: 0, pR: 0, cL: 0, cR: 0, yaw: (o.start || {}).th || 0, t: 0, d: 0 };
  var io = { uL: 0, uR: 0, mL: 0, mR: 0, iL: 0, iR: 0, eL1: 0, eR1: 0, mem: {} }, H = { t: [], x: [], y: [], th: [], vL: [], vR: [], mL: [], mR: [], uL: [], uR: [], sL: [], sR: [], yaw: [], e: [], d: [], ev: [] };
  var rg = rng(o.seed || 7), spd = o.spd, lastCL = 0, lastCR = 0, gb = o.gyro ? o.gyro.bias || 0 : 0, gn = o.gyro ? o.gyro.noise || 0 : 0;
  for (var k = 0; k <= N; k++) {
    if (k % nc === 0) {
      /* 编码器读数 */
      var cL = o.noq ? st.pL / CAR.cpc : Math.floor(st.pL / CAR.cpc), cR = o.noq ? st.pR / CAR.cpc : Math.floor(st.pR / CAR.cpc);
      io.mL = (cL - lastCL) * CAR.cpc / ctl; io.mR = (cR - lastCR) * CAR.cpc / ctl; lastCL = cL; lastCR = cR; io.cntL = cL; io.cntR = cR;
      io.bk = o.track ? senseAll(st, o.track, o.spot) : null; io.t = st.t; io.yaw = st.yaw; io.d = st.d;
      var cmd = brain ? brain(st, io) : { ul: 0, ur: 0 };
      if (cmd.ul != null) { io.uL = cmd.ul; io.uR = cmd.ur; io.sL = NaN; io.sR = NaN; }
      else {
        io.sL = cmd.vl; io.sR = cmd.vr;
        var pid = function (sp, m, side) {
          var e = sp - m, e1 = io['e' + side + '1'], e2 = io['e' + side + '2'] || 0, u = io['u' + side];
          if (spd.inc !== false) { u += spd.kp * (e - e1) + spd.ki * ctl * e + (spd.kd || 0) * (e - 2 * e1 + e2) / ctl; u = Math.max(-1, Math.min(1, u)); }
          else { var I = io['i' + side] + spd.ki * ctl * e, uu = spd.kp * e + I + (spd.kd || 0) * (e - e1) / ctl; if (spd.aw && Math.abs(uu) > 1 && uu * e > 0) { I = io['i' + side]; uu = spd.kp * e + I; } io['i' + side] = I; u = Math.max(-1, Math.min(1, uu)); }
          io['e' + side + '2'] = e1; io['e' + side + '1'] = e; io['u' + side] = u;
        };
        pid(cmd.vl / 100, io.mL / 100, 'L'); pid(cmd.vr / 100, io.mR / 100, 'R');
      }
      if (cmd.ev) H.ev.push([st.t, cmd.ev, st.x, st.y, st.x + CAR.sd * Math.cos(st.th), st.y + CAR.sd * Math.sin(st.th)]);
      if (io.yawSet != null) { st.yaw = io.yawSet; io.yawSet = null; }
      H.t.push(st.t); H.x.push(st.x); H.y.push(st.y); H.th.push(st.th); H.vL.push(st.vL); H.vR.push(st.vR); H.mL.push(io.mL); H.mR.push(io.mR); H.uL.push(io.uL); H.uR.push(io.uR); H.sL.push(io.sL); H.sR.push(io.sR); H.yaw.push(st.yaw); H.e.push(io.e == null ? NaN : io.e); H.d.push(st.d);
      if (cmd.stop) break;
    }
    /* 电机（1 ms 积分） */
    var tl = motorSS(io.uL * vb, gL, dz), tr = motorSS(io.uR * vb, gR, dz);
    var lr = o.load ? o.load(st.t) : 0;
    st.vL += (tl - st.vL - lr) * dt / CAR.tau; st.vR += (tr - st.vR - lr) * dt / CAR.tau;
    if (o.stall && st.t >= o.stall[0] && st.t < o.stall[1]) st.vR = 0;
    if (tl === 0 && Math.abs(st.vL) < 1.5) st.vL = 0; if (tr === 0 && Math.abs(st.vR) < 1.5) st.vR = 0;
    var wr = o.wr == null ? 1.012 : o.wr, gvR = st.vR * wr, v = (st.vL + gvR) / 2, w = (gvR - st.vL) / CAR.b;
    st.x += v * Math.cos(st.th) * dt; st.y += v * Math.sin(st.th) * dt; st.th += w * dt; st.pL += st.vL * dt; st.pR += st.vR * dt; st.d += v * dt; st.t += dt;
    st.yaw += (w + rad(gb) + (gn ? rad(gn) * gaussOf(rg) : 0)) * dt;
  }
  return H;
}

/* ===================== 画小车和场地 ===================== */
function fieldView(b, x0, x1, y0, y1) { var s = Math.min(b.w / (x1 - x0), b.h / (y1 - y0)), ox = b.x + (b.w - (x1 - x0) * s) / 2, oy = b.y + (b.h - (y1 - y0) * s) / 2; return { s: s, X: function (v) { return ox + (v - x0) * s; }, Y: function (v) { return oy + (y1 - v) * s; }, ox: ox, oy: oy, w: (x1 - x0) * s, h: (y1 - y0) * s }; }
function drawFloor(g, V, c) { g.fillStyle = c || '#eceae4'; g.fillRect(V.ox, V.oy, V.w, V.h); g.strokeStyle = col('border'); g.lineWidth = 1; g.strokeRect(V.ox, V.oy, V.w, V.h); }
function drawTrack(g, V, T, c, wid) { trackPts(T).forEach(function (q) { polyline(g, q.map(function (p) { return [V.X(p[0]), V.Y(p[1])]; }), c || '#141414', Math.max(1.5, (wid || CAR.tape) * V.s)); }); }
function drawCar(g, V, x, y, th, o) {
  o = o || {}; var s = V.s, L = CAR.len, Wd = CAR.wid;
  g.save(); g.translate(V.X(x), V.Y(y)); g.rotate(-th);
  /* 车体：后轴在原点，向前 L-5，向后 5 */
  g.fillStyle = 'rgba(20,20,20,.85)'; g.fillRect(-3.5 * s, -(CAR.b / 2 + 1.6) * s, 7 * s, 2.4 * s); g.fillRect(-3.5 * s, (CAR.b / 2 - 0.8) * s, 7 * s, 2.4 * s);
  rrect(g, -5 * s, -Wd / 2 * s + 1.2 * s, (L) * s, (Wd - 2.4) * s, 3 * s); g.fillStyle = o.body || 'rgba(37,99,235,.88)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo((L - 8) * s, 0); g.lineTo((L - 12) * s, -2.5 * s); g.lineTo((L - 12) * s, 2.5 * s); g.closePath(); g.fill();
  if (o.bk !== false) {
    var bk = o.bk || null; for (var i = 0; i < CAR.sn; i++) { var lat = (i - (CAR.sn - 1) / 2) * CAR.sp; g.fillStyle = bk && bk[i] > 0.5 ? '#ef4444' : '#22c55e'; g.beginPath(); g.arc(CAR.sd * s, lat * s, Math.max(1.6, 0.55 * s), 0, 7); g.fill(); }
  }
  g.restore();
}
function evMarks(g, V, ev) { (ev || []).forEach(function (e) { if (e[1] !== 'beep') return; g.strokeStyle = '#f59e0b'; g.lineWidth = 2; g.beginPath(); g.arc(V.X(e[2]), V.Y(e[3]), 7, 0, 7); g.stroke(); }); }

/* ===================== 首页动画 ===================== */
function heroRun() { return memo('hero', function () { return lineRun({ kp: 14, kd: 0.8, v: 55, spdOn: 1 }, 26); }); }
function heroDraw(g, W, H, hero, dt) {
  hero.t += dt; var r = heroRun(), tEnd = r.t[r.t.length - 1]; if (hero.t > tEnd) hero.t = 0;
  var n = idxAt(r.t, hero.t);
  g.fillStyle = col('surface'); g.fillRect(0, 0, W, H);
  var V = fieldView({ x: 8, y: 8, w: W - 16, h: H - 16 }, -25, 265, -25, 175);
  drawFloor(g, V); drawTrack(g, V, TRK);
  var a = Math.max(0, n - 300); polyline(g, r.x.slice(a, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[a + i])]; }), 'rgba(245,158,11,.8)', 2);
  drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: senseAll({ x: r.x[n], y: r.y[n], th: r.th[n] }, TRK) });
}
/* 巡线大脑（第 5、8 章共用） */
function lineBrain(P, o) {
  o = o || {}; var e1 = 0, lostT = 0, last = 0;
  return function (st, io) {
    var e = lineErr(io.bk, P.analog);
    if (e == null) { lostT += 0.01; e = last > 0 ? 4 * CAR.sp : last < 0 ? -4 * CAR.sp : 0; } else { lostT = 0; last = e; }
    io.e = e; io.lost = lostT;
    var de = (e - e1) / 0.01; e1 = e; io.df = (io.df || 0) + (de - (io.df || 0)) * (P.draw ? 1 : 0.25); de = io.df;
    var diff = P.kp * e + (P.kd || 0) * de, v = P.v * (P.slow ? Math.max(0.45, 1 - P.slow * Math.abs(e) / 5) : 1);
    if (!P.spdOn) { var k = 1 / CAR.vmax; return { ul: (v + diff) * k + (v + diff > 0 ? CAR.dz : 0), ur: (v - diff) * k + (v - diff > 0 ? CAR.dz : 0), stop: lostT > 0.6 }; }
    return { vl: v + diff, vr: v - diff, stop: lostT > 0.6 };
  };
}
var SPD_OK = { kp: 0.9, ki: 9, inc: true };
function lineRun(P, T) {
  return carRun({ T: T || 14, track: TRK, start: { x: 40, y: 0, th: 0 }, gR: P.gR == null ? 0.94 : P.gR, vbat: P.vbat || 1, spd: SPD_OK, spot: P.spot }, lineBrain(P));
}
/* 跑一圈的成绩：最大偏离（探头中心到线）、是否丢线、单圈时间 */
function lineScore(r) {
  var emax = 0, lap = null, n = r.t.length;
  for (var i = 0; i < n; i++) { var c = Math.cos(r.th[i]), s = Math.sin(r.th[i]), px = r.x[i] + CAR.sd * c, py = r.y[i] + CAR.sd * s, d = trackDist(TRK, px, py); if (d > emax) emax = d; if (lap == null && r.d[i] >= TRK_LEN) lap = r.t[i]; }
  var q = 0, m = 0; for (var j = 0; j < n; j++) { if (r.y[j] > 135 && r.x[j] > 60 && r.x[j] < 180) { var c2 = Math.cos(r.th[j]), s2 = Math.sin(r.th[j]), d2 = trackDist(TRK, r.x[j] + CAR.sd * c2, r.y[j] + CAR.sd * s2); q += d2 * d2; m++; } }
  return { emax: emax, lap: lap, end: r.t[n - 1], rms: m ? Math.sqrt(q / m) : NaN, ok: lap != null };
}

/* ===================== 2024H：A→B→C→D 的任务机 ===================== */
var H24SEG = {
  1: [['S', 'A', 'B']],
  2: [['S', 'A', 'B'], ['F', 'B', 'C'], ['S', 'C', 'D'], ['F', 'D', 'A']],
  3: [['S', 'A', 'C'], ['F', 'C', 'B'], ['S', 'B', 'D'], ['F', 'D', 'A']]
};
H24SEG[4] = H24SEG[3].concat(H24SEG[3], H24SEG[3], H24SEG[3]);
function h24Brain(P, task) {
  var segs = H24SEG[task], si = 0, s0 = 0, e1 = 0, white = 0, last = 0, df = 0;
  return function (st, io) {
    if (si >= segs.length) return { vl: 0, vr: 0, stop: io.t > (P.tEnd || 0) + 0.6 };
    var sg = segs[si], dist = io.d - s0, ev = null, bk = io.bk, any = bk.some(function (v) { return v > 0.5; });
    var A = H24[sg[1]], B = H24[sg[2]], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (sg[0] === 'S') {
      var tgt = Math.atan2(B[1] - A[1], B[0] - A[0]), err = deg(wrapPi(io.yaw - tgt));
      io.e = err;
      if (dist > 0.8 * L && any) { ev = 'beep'; si++; s0 = io.d; white = 0; e1 = 0; P.tEnd = io.t; if (task === 1) si = segs.length; return { vl: 0, vr: 0, ev: ev }; }
      if (dist > L + 30) { si = segs.length; P.tEnd = io.t; return { vl: 0, vr: 0, ev: 'miss' }; }
      if (P.mode === -1) return { ul: (P.v / CAR.vmax) + CAR.dz, ur: (P.v / CAR.vmax) + CAR.dz };
      var diff = P.mode === 0 ? 0 : P.kh * err + (P.khd || 0) * deg((io.mR - io.mL) / CAR.b);
      diff = Math.max(-P.v * 0.9, Math.min(P.v * 0.9, diff));
      return { vl: P.v + diff, vr: P.v - diff, ev: ev };
    }
    /* 沿弧线巡线 */
    var e = lineErr(bk, P.analog);
    if (e == null) { white++; e = last > 0 ? 3 * CAR.sp : last < 0 ? -3 * CAR.sp : 0; } else { white = 0; last = e; }
    io.e = e;
    var de = (e - e1) / 0.01; e1 = e; df += (de - df) * 0.25;
    if (white >= 3 && dist > 0.75 * Math.PI * H24.R) {
      ev = 'beep'; si++; s0 = io.d; P.tEnd = io.t; last = 0;
    }
    if (white > 40) { si = segs.length; P.tEnd = io.t; return { vl: 0, vr: 0, ev: 'lost' }; }
    var vv = P.vf || P.v, d2 = P.kp * e + P.kd * df;
    return { vl: vv + d2, vr: vv - d2, ev: ev };
  };
}
function h24Run(P, task) {
  var p = {}; for (var k in P) p[k] = P[k]; p.tEnd = 0;
  var gb = P.gbias == null ? 0.8 : P.gbias, res = P.cal ? gb * 0.02 + 0.01 : gb;
  var r = carRun({ T: task === 4 ? 90 : task === 1 ? 6 : 30, track: H24T, start: { x: 0, y: 80, th: 0 }, gR: P.gR == null ? 0.94 : P.gR, spd: SPD_OK, gyro: { bias: res, noise: 0.15 }, seed: 11 }, h24Brain(p, task));
  return r;
}
