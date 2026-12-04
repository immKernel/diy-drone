(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var app = document.getElementById('app');
var probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
function col(v) { probe.style.color = 'var(--' + v + ')'; return getComputedStyle(probe).color; }
function ca(v, a) { var c = col(v); return c.indexOf('rgb(') === 0 ? c.replace('rgb(', 'rgba(').replace(')', ',' + a + ')') : c; }
function fmt(v, d) { return isFinite(v) ? v.toFixed(d) : '—'; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var TAGN = { ctl: '自动控制原理', dsp: '数字信号处理', ana: '模拟电子技术', dig: '数字电路 / 单片机', mea: '传感器与测控', phy: '大学物理', la: '线性代数', prob: '概率论' };
function tag(t) { return '<span class="tag ' + t + '">' + TAGN[t] + '</span>'; }
function course(t, text) { return '<div class="course">' + t.split(',').map(tag).join('') + '<span>' + text + '</span></div>'; }

/* ---------- 进度（存在浏览器里） ---------- */
var KEY = 'flight-viz-progress';
var store = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
store.done = store.done || {}; store.wrong = store.wrong || [];
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } }
function isDone(ch, i) { return (store.done[ch] || []).indexOf(i) >= 0; }
function markDone(ch, i) { var a = store.done[ch] = store.done[ch] || []; if (a.indexOf(i) < 0) { a.push(i); save(); } }

/* ---------- 通用画图 ---------- */
function nice(a, b, n) { var span = b - a, st = Math.pow(10, Math.floor(Math.log10(span / n))), e = span / n / st; var step = st * (e < 1.5 ? 1 : e < 3 ? 2 : e < 7 ? 5 : 10); var t = []; for (var v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) t.push(+v.toFixed(10)); return t; }
function plot(g, box, o) {
  var mute = col('text-muted'), rule = col('border');
  var m = { l: box.x + 50, r: box.x + box.w - 12, t: box.y + 10, b: box.y + box.h - (o.xl ? 34 : 22) };
  var pw = m.r - m.l, ph = m.b - m.t;
  var lx = function (v) { return o.logx ? Math.log10(v) : v; };
  var X = function (v) { return m.l + (lx(v) - lx(o.x0)) / (lx(o.x1) - lx(o.x0)) * pw; }, Y = function (v) { return m.t + (o.y1 - v) / (o.y1 - o.y0) * ph; };
  g.save(); g.font = '13px system-ui,sans-serif'; g.lineWidth = 1;
  if (o.shade) { g.fillStyle = o.shade.c; g.fillRect(X(o.shade.x0), m.t, X(o.shade.x1) - X(o.shade.x0), ph); }
  (o.bands || []).forEach(function (b) { g.fillStyle = b.c; g.fillRect(X(b.x0), m.t, X(b.x1) - X(b.x0), ph); });
  g.strokeStyle = rule; g.fillStyle = mute; g.textAlign = 'right'; g.textBaseline = 'middle';
  nice(o.y0, o.y1, ph < 140 ? 3 : 5).forEach(function (v) { var y = Y(v); g.globalAlpha = .7; g.beginPath(); g.moveTo(m.l, y); g.lineTo(m.r, y); g.stroke(); g.globalAlpha = 1; g.fillText(o.yf ? o.yf(v) : String(v), m.l - 6, y); });
  var xt;
  if (o.logx) { xt = []; for (var e = Math.floor(Math.log10(o.x0)); e <= Math.ceil(Math.log10(o.x1)); e++) (pw < 420 ? [1] : [1, 2, 5]).forEach(function (k) { var v = k * Math.pow(10, e); if (v >= o.x0 * .999 && v <= o.x1 * 1.001) xt.push(v); }); }
  else xt = nice(o.x0, o.x1, pw < 420 ? 4 : 7);
  g.textAlign = 'center'; g.textBaseline = 'top';
  xt.forEach(function (v) { var x = X(v); g.globalAlpha = .4; g.beginPath(); g.moveTo(x, m.t); g.lineTo(x, m.b); g.stroke(); g.globalAlpha = 1; g.fillText(o.xf ? o.xf(v) : String(v), x, m.b + 4); });
  if (o.xl) { g.textAlign = 'right'; g.fillText(o.xl, m.r, m.b + 19); }
  g.save(); g.beginPath(); g.rect(m.l, m.t, pw, ph); g.clip();
  (o.hl || []).forEach(function (h) { g.strokeStyle = h.c; g.setLineDash(h.dash || [4, 4]); g.beginPath(); g.moveTo(m.l, Y(h.y)); g.lineTo(m.r, Y(h.y)); g.stroke(); g.setLineDash([]); });
  (o.vl || []).forEach(function (h) { g.strokeStyle = h.c; g.setLineDash(h.dash || [4, 4]); g.beginPath(); g.moveTo(X(h.x), m.t); g.lineTo(X(h.x), m.b); g.stroke(); g.setLineDash([]); });
  (o.series || []).forEach(function (s) {
    g.strokeStyle = s.c; g.lineWidth = s.w || 2; g.globalAlpha = s.a == null ? 1 : s.a; g.setLineDash(s.dash || []); g.beginPath(); var pen = false;
    for (var i = 0; i < s.x.length; i++) { var yv = s.y[i]; if (!isFinite(yv)) { pen = false; continue; } var x = X(s.x[i]), y = Math.max(-1e4, Math.min(1e4, Y(yv))); if (pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; }
    g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  });
  (o.dots || []).forEach(function (d) { g.fillStyle = d.c; g.beginPath(); g.arc(X(d.x), Y(d.y), d.r || 3, 0, 7); g.fill(); });
  g.restore();
  if (o.yl) { g.textAlign = 'left'; g.textBaseline = 'top'; var tw = g.measureText(o.yl).width; g.fillStyle = col('surface'); g.globalAlpha = .85; g.fillRect(m.l + 2, m.t + 1, tw + 8, 18); g.globalAlpha = 1; g.fillStyle = mute; g.fillText(o.yl, m.l + 6, m.t + 3); }
  if (o.after) o.after(g, X, Y, m);
  g.restore();
}
function legend(g, x, y, items) {
  g.save(); g.font = '13px system-ui,sans-serif'; g.textBaseline = 'middle';
  items.forEach(function (it) { g.fillStyle = it[1]; g.fillRect(x, y - 2, 16, 4); g.fillStyle = col('text-muted'); g.fillText(it[0], x + 22, y); x += 30 + g.measureText(it[0]).width; });
  g.restore();
}

/* ---------- 画飞机 ---------- */
function drawDrone(g, W, H, S, opt) {
  opt = opt || {};
  var sceneH = opt.scope === false ? H : Math.round(H * 0.64);
  var sky = g.createLinearGradient(0, 0, 0, sceneH); sky.addColorStop(0, col('sky')); sky.addColorStop(1, col('surface'));
  g.fillStyle = sky; g.fillRect(0, 0, W, sceneH);
  var L = Math.min(W * 0.2, 140, sceneH * 0.42), cx = W / 2, cy;
  var c = S.c, ink = col('text'), mute = col('text-muted');
  var groundY = sceneH - 26, mpx = (groundY - 70) / 2.4;
  if (c.alt) {
    cy = groundY - 22 - S.z * mpx;
    g.fillStyle = col('ground'); g.fillRect(0, groundY, W, sceneH - groundY);
    var ty = groundY - 22 - 1 * mpx; g.strokeStyle = col('i'); g.setLineDash([8, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(16, ty); g.lineTo(W - 16, ty); g.stroke(); g.setLineDash([]);
    g.font = '600 14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('sky'); g.fillRect(14, ty - 26, g.measureText('目标高度 1 m').width + 10, 20); g.fillStyle = col('i'); g.fillText('目标高度 1 m', 18, ty - 11);
  } else {
    cy = sceneH * 0.52;
    g.strokeStyle = ca('text-muted', .35); g.setLineDash([3, 6]); g.lineWidth = 1; g.beginPath(); g.moveTo(16, cy); g.lineTo(W - 16, cy); g.stroke(); g.setLineDash([]);
  }
  // 风
  var wind = (S.gust || 0) + (S.turb || 0) * 3;
  if (Math.abs(wind) > 0.006) {
    g.strokeStyle = ca('w', Math.min(.8, Math.abs(wind) * 25)); g.lineWidth = 2;
    for (var k = 0; k < 6; k++) {
      var yy = cy - L * 0.9 + k * L * 0.36, ph = (S.t * 300 + k * 53) % (W * 0.5), x0 = wind > 0 ? ph : W - ph;
      var dir = wind > 0 ? 1 : -1; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + dir * 46, yy); g.lineTo(x0 + dir * 38, yy - 5); g.stroke();
    }
  }
  // 飞控以为的姿态
  if (c.ghost) {
    g.save(); g.translate(cx, cy); g.rotate(S.est); g.strokeStyle = col('dsp'); g.setLineDash([6, 5]); g.lineWidth = 2;
    g.strokeRect(-L, -5, 2 * L, 10); g.restore(); g.setLineDash([]);
    g.fillStyle = col('dsp'); g.font = '13px system-ui,sans-serif'; g.textAlign = 'center';
    g.fillText('虚线：飞控以为的姿态', cx, cy + L * 0.62 + 30);
  }
  g.save(); g.translate(cx, cy); g.rotate(S.crashed ? S.th + S.crashT * 3 * Math.sign(S.th || 1) : S.th);
  // 推力箭头
  var base = c.alt ? S.col : 0.5, amp = c.arrowAmp || 1;
  [[-1, base + S.m * amp], [1, base - S.m * amp]].forEach(function (p) {
    var len = 14 + Math.max(0, p[1]) * L * 1.1, x = p[0] * L;
    if (S.crashed) return;
    g.strokeStyle = col('result'); g.fillStyle = col('result'); g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, -16); g.lineTo(x, -16 - len); g.stroke();
    g.beginPath(); g.moveTo(x - 7, -10 - len); g.lineTo(x, -22 - len); g.lineTo(x + 7, -10 - len); g.fill();
  });
  // 机臂和电机
  g.fillStyle = ink; g.fillRect(-L, -4, 2 * L, 8);
  [-1, 1].forEach(function (sd) {
    var x = sd * L; g.fillStyle = mute; g.fillRect(x - 8, -14, 16, 14);
    var spin = S.crashed ? 0 : (S.t * 40 + sd) % 1;
    g.fillStyle = ca('text-muted', .25); g.beginPath(); g.ellipse(x, -16, L * 0.34, 4, 0, 0, 7); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3; var w = L * 0.34 * Math.cos(spin * Math.PI * 2);
    g.beginPath(); g.moveTo(x - w, -16); g.lineTo(x + w, -16); g.stroke();
  });
  // 机身（飞控板）和电池
  var bw = L * 0.62; g.fillStyle = col('w'); roundRect(g, -bw / 2, -13, bw, 22, 6); g.fill();
  g.fillStyle = col('surface'); g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bw > 60) g.fillText('ESP32', 0, -2);
  g.fillStyle = (S.t * 2) % 1 < .5 ? col('i') : col('surface-2'); g.beginPath(); g.arc(bw / 2 - 8, -6, 3, 0, 7); g.fill();
  var off = (S.P.off != null ? S.P.off : c.off) || 0, bx = off / 0.015 * L * 0.32;
  g.fillStyle = col('v'); roundRect(g, -L * 0.22 + bx, 10, L * 0.44, 14, 4); g.fill();
  g.fillStyle = '#3a2e00'; if (L > 80) g.fillText('电池', bx, 17.5);
  g.restore();
  // 读数
  g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = ink; g.font = '600 15px system-ui,sans-serif';
  var lines = c.alt ? ['高度 ' + S.z.toFixed(2) + ' m', '油门 ' + Math.round((S.P.thr || 0) * 100) + '%'] : ['倾角 ' + (S.th * D2).toFixed(1) + '°'];
  lines.forEach(function (t, i) { g.fillText(t, 14, 12 + i * 22); });
  if (S.crashed) {
    g.fillStyle = ca('j', .9); g.font = '700 26px "Noto Serif SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('炸机了！马上重来', cx, sceneH * 0.2);
  }
  if (opt.scope !== false) drawScope(g, 0, sceneH, W, H - sceneH, S);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawScope(g, x, y, W, H, S) {
  g.fillStyle = col('surface'); g.fillRect(x, y, W, H);
  g.strokeStyle = col('border'); g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke();
  var h = S.hist, now = S.t, span = 6, c = S.c;
  var xs = [], a = [], b = [], e = [];
  for (var i = 0; i < h.length; i++) { if (h[i][0] < now - span) continue; xs.push(h[i][0] - now); if (c.alt) a.push(h[i][4]); else { a.push(h[i][1] * D2); b.push(h[i][3] * D2); e.push(h[i][2] * D2); } }
  var series = c.alt ? [{ x: xs, y: a, c: col('k'), w: 2.5 }] :
    [{ x: xs, y: b, c: col('text'), w: 1.5, dash: [6, 4] }].concat(c.ghost ? [{ x: xs, y: e, c: col('dsp'), w: 1.5, a: .8 }] : []).concat([{ x: xs, y: a, c: col('k'), w: 2.5 }]);
  var lim = c.scopeLim || 40;
  plot(g, { x: x, y: y + 22, w: W, h: H - 22 }, { x0: -span, x1: 0, y0: c.alt ? 0 : -lim, y1: c.alt ? 2.5 : lim, yl: c.alt ? '高度 / m' : '倾角 / °', xf: function (v) { return v === 0 ? '现在' : v <= -6 ? '' : v + ' s'; }, series: series, hl: c.alt ? [{ y: 1, c: col('i') }] : [] });
  legend(g, 60, y + 13, c.alt ? [['高度', col('k')]] : [['实际倾角', col('k')], ['目标', col('text')]].concat(c.ghost ? [['飞控的估计', col('dsp')]] : []));
}

/* ---------- 图表 ---------- */
var CH_ALIAS = function (g, W, H, P) {
  var f = P.af, fs = P.fs, k = Math.round(f / fs), fa = f - k * fs, T = 0.03, cx = [], cy = [], ax = [], ay = [];
  for (var i = 0; i <= 2400; i++) { var t = i / 2400 * T; cx.push(t * 1000); cy.push(Math.sin(2 * Math.PI * f * t)); ax.push(t * 1000); ay.push(Math.sin(2 * Math.PI * fa * t)); }
  var dots = []; for (var n = 0; n / fs <= T; n++) { var tt = n / fs; dots.push({ x: tt * 1000, y: Math.sin(2 * Math.PI * f * tt), c: col('text'), r: fs > 2000 ? 2 : 4.5 }); }
  plot(g, { x: 0, y: 34, w: W, h: H - 40 }, { x0: 0, x1: 30, y0: -1.3, y1: 1.3, xl: '时间 / ms', yl: '陀螺仪读数（归一化）', series: [{ x: cx, y: cy, c: col('text-muted'), w: 1, a: .55 }, { x: ax, y: ay, c: col('j'), w: 2.5, dash: [7, 4] }], dots: dots });
  legend(g, 60, 18, [['真实振动', col('text-muted')], ['采样点', col('text')], ['采样后看起来的样子', col('j')]]);
};
function aliasOf(P) { var k = Math.round(P.af / P.fs); return Math.abs(P.af - k * P.fs); }
function notchCoef(f0, fs, Q) { var w0 = 2 * Math.PI * f0 / fs, al = Math.sin(w0) / (2 * Q), a0 = 1 + al; return { b: [1 / a0, -2 * Math.cos(w0) / a0, 1 / a0], a: [1, -2 * Math.cos(w0) / a0, (1 - al) / a0] }; }
function Hf(fr, fs, fc, nc) {
  var Wn = 2 * Math.PI * fr / fs, a = (1 / fs) / ((1 / fs) + 1 / (2 * Math.PI * fc)), zr = Math.cos(Wn), zi = -Math.sin(Wn);
  var dd = Math.pow(1 - (1 - a) * zr, 2) + Math.pow((1 - a) * zi, 2), re = a / dd * (1 - (1 - a) * zr), im = a / dd * ((1 - a) * zi);
  if (nc) { var z2r = Math.cos(2 * Wn), z2i = -Math.sin(2 * Wn); var nr = nc.b[0] + nc.b[1] * zr + nc.b[2] * z2r, ni = nc.b[1] * zi + nc.b[2] * z2i, dr = 1 + nc.a[1] * zr + nc.a[2] * z2r, di = nc.a[1] * zi + nc.a[2] * z2i; var n2 = dr * dr + di * di, hr = (nr * dr + ni * di) / n2, hi = (ni * dr - nr * di) / n2; var r2 = re * hr - im * hi, i2 = re * hi + im * hr; re = r2; im = i2; }
  return { mag: Math.hypot(re, im), ph: Math.atan2(im, re) * D2 };
}
var CH_LPF = function (g, W, H, P) {
  var fs = 500, nc = P.notch ? notchCoef(P.fv, fs, 2) : null, a = (1 / fs) / ((1 / fs) + 1 / (2 * Math.PI * P.fc)), r = rng(11);
  var t = [], raw = [], tru = [], y = [], s = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (var n = 0; n < 300; n++) {
    var tt = n / fs, tv = 120 * Math.sin(2 * Math.PI * 3 * tt), xv = tv + 70 * Math.sin(2 * Math.PI * P.fv * tt + .3) + gaussOf(r) * 12, v = xv;
    if (nc) { var o = nc.b[0] * v + nc.b[1] * x1 + nc.b[2] * x2 - nc.a[1] * y1 - nc.a[2] * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; v = o; }
    s += a * (v - s); t.push(tt * 1000); raw.push(xv); tru.push(tv); y.push(s);
  }
  var h1 = Math.round(H * 0.58);
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: 600, y0: -260, y1: 260, xl: '时间 / ms', yl: '角速度 °/s', series: [{ x: t, y: raw, c: col('border'), w: 1.2 }, { x: t, y: tru, c: col('text'), w: 1.5, dash: [6, 4] }, { x: t, y: y, c: col('dsp'), w: 2.5 }] });
  legend(g, 60, 15, [['原始数据', col('border')], ['真实转速', col('text')], ['滤波后', col('dsp')]]);
  var fr = [], mg = []; for (var i = 0; i <= 300; i++) { var f = Math.pow(10, i / 300 * Math.log10(249)); fr.push(f); mg.push(20 * Math.log10(Hf(f, fs, P.fc, nc).mag)); }
  plot(g, { x: 0, y: h1 + 6, w: W, h: H - h1 - 6 }, { x0: 1, x1: 249, y0: -40, y1: 5, logx: true, xl: '频率 / Hz', yl: '滤波器 |H| / dB', series: [{ x: fr, y: mg, c: col('dsp'), w: 2.5 }], vl: [{ x: P.fv, c: col('text-muted') }] });
};
var CH_BODE = function (g, W, H, P) {
  var r = rateMargins(P), h1 = Math.round(H / 2), hot = col('j'), m = col('text-muted');
  plot(g, { x: 0, y: 6, w: W, h: h1 - 6 }, { x0: 1, x1: 4000, y0: -40, y1: 60, logx: true, yl: '幅值 / dB', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: [{ x: r.ws, y: r.mg, c: col('k'), w: 2.5 }], hl: [{ y: 0, c: m }], vl: isNaN(r.wc) ? [] : [{ x: r.wc, c: hot }] });
  plot(g, { x: 0, y: h1, w: W, h: H - h1 }, { x0: 1, x1: 4000, y0: -270, y1: -60, logx: true, xl: '角频率 ω / (rad/s)', yl: '相位 / °', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: [{ x: r.ws, y: r.ph, c: col('k'), w: 2.5 }], hl: [{ y: -180, c: m }], vl: isNaN(r.wc) ? [] : [{ x: r.wc, c: hot }],
    after: function (g2, X, Y) { if (isNaN(r.wc)) return; var x = X(r.wc); g2.strokeStyle = hot; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(x, Y(-180)); g2.lineTo(x, Y(-180 + r.pm)); g2.stroke(); g2.fillStyle = hot; g2.font = '600 14px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('相位裕度 ' + r.pm.toFixed(0) + '°', x + 8, Y(-180 + r.pm / 2)); } });
};
function locusInfo(P) {
  var tf = 1 / (2 * Math.PI * P.lf), cur = cubicRoots(TAU * tf, TAU + tf, 1, B * P.lk), kcrit = (TAU + tf) / (TAU * tf * B);
  var dom = cur.slice().sort(function (a, b) { return b[0] - a[0]; })[0], cx = cur.filter(function (r) { return Math.abs(r[1]) > 1e-3; }).sort(function (a, b) { return b[0] - a[0]; })[0] || dom;
  var wn = Math.hypot(cx[0], cx[1]), z = -cx[0] / wn;
  return { cur: cur, kcrit: kcrit, stable: cur.every(function (r) { return r[0] < 0; }), z: z, fosc: Math.abs(cx[1]) / 2 / Math.PI, wf: 1 / tf };
}
var CH_LOCUS = function (g, W, H, P) {
  var I = locusInfo(P), wf = I.wf, pts = [];
  for (var i = 0; i <= 400; i++) { var k = Math.pow(10, -4 + i / 400 * 4.5); cubicRoots(TAU / (2 * Math.PI * P.lf), TAU + 1 / (2 * Math.PI * P.lf), 1, B * k).forEach(function (r) { pts.push(r); }); }
  var x0 = -wf * 1.15, x1 = Math.max(wf * .35, 150), pw = W - 62, ph = H - 54, yr = (x1 - x0) * ph / pw / 2, mute = col('text-muted'), hot = col('j');
  plot(g, { x: 0, y: 10, w: W, h: H - 10 }, { x0: x0, x1: x1, y0: -yr, y1: yr, xl: '实部 σ', yl: '虚部 jω', xf: function (v) { return Math.round(v); }, yf: function (v) { return Math.round(v); }, shade: { x0: 0, x1: x1, c: ca('j', .08) },
    vl: [{ x: 0, c: col('text'), dash: [] }], hl: [{ y: 0, c: mute, dash: [] }],
    dots: pts.map(function (p) { return { x: p[0], y: p[1], c: mute, r: 1.3 }; }).concat(I.cur.map(function (p) { return { x: p[0], y: p[1], c: hot, r: 7 }; })),
    after: function (g2, X, Y, m) { g2.strokeStyle = col('text'); g2.lineWidth = 2; [0, -1 / TAU, -wf].forEach(function (p) { var x = X(p), y = Y(0); g2.beginPath(); g2.moveTo(x - 6, y - 6); g2.lineTo(x + 6, y + 6); g2.moveTo(x + 6, y - 6); g2.lineTo(x - 6, y + 6); g2.stroke(); }); g2.fillStyle = hot; g2.font = '600 14px system-ui,sans-serif'; g2.textAlign = 'right'; g2.fillText('右边：不稳定', m.r - 6, m.t + 22); } });
};
var CH_MOS = function (g, W, H, P) {
  var r = mosSim(P.duty, P.pf, P.nodiode), h1 = Math.round(H / 2), bands = [], x1 = 3 * r.Tp * 1e6;
  for (var p = 0; p < 3; p++) bands.push({ x0: p * r.Tp * 1e6, x1: (p + P.duty) * r.Tp * 1e6, c: ca('text-muted', .12) });
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: x1, y0: -1, y1: P.nodiode ? 38 : 6, yl: '漏极电压 / V', bands: bands, series: [{ x: r.t, y: r.vd, c: col('ana'), w: 2 }] });
  plot(g, { x: 0, y: h1, w: W, h: H - h1 }, { x0: 0, x1: x1, y0: 0, y1: 2.2, xl: '时间 / µs', yl: '电机电流 / A', bands: bands, series: [{ x: r.t, y: r.ia, c: col('k'), w: 2.5 }] });
  legend(g, 60, 15, [['灰底 = MOS 导通（PWM 高电平）', col('text-muted')]]);
  return r;
};
var CH_POWER = function (g, W, H, P) {
  var r = powerCalc(P.voc, P.ri, P.im), rows = [['开路电压', P.voc, 'text-muted'], ['内阻压降 I·R', r.drop, 'j'], ['电池端电压', r.vb, 'ana'], ['LDO 输出（给 ESP32）', r.v33, r.v33 < 3.25 ? 'j' : 'dig'], ['分压后进 ADC', r.vb / 2, 'mea']];
  var x0 = Math.min(190, W * .38), bw = W - x0 - 80, rh = Math.min(78, (H - 100) / rows.length);
  g.font = '15px system-ui,sans-serif'; g.textBaseline = 'middle';
  rows.forEach(function (row, i) {
    var y = 40 + i * rh; g.fillStyle = col('text'); g.textAlign = 'left'; g.fillText(row[0], 14, y + rh / 2 - 4);
    g.fillStyle = col('surface-2'); g.fillRect(x0, y + 6, bw, rh - 20);
    g.fillStyle = col(row[2]); g.fillRect(x0, y + 6, Math.max(0, Math.min(1, row[1] / 4.4)) * bw, rh - 20);
    g.fillStyle = col('text'); g.textAlign = 'right'; g.font = '600 15px system-ui,sans-serif'; g.fillText(row[1].toFixed(2) + ' V', W - 12, y + rh / 2 - 4); g.font = '15px system-ui,sans-serif';
  });
  var y33 = x0 + 3.3 / 4.4 * bw; g.strokeStyle = col('dig'); g.setLineDash([5, 4]); g.beginPath(); g.moveTo(y33, 30); g.lineTo(y33, 40 + rows.length * rh); g.stroke(); g.setLineDash([]);
  g.fillStyle = col('dig'); g.textAlign = 'center'; g.font = '13px system-ui,sans-serif'; g.fillText('3.3 V', y33, 22);
  var yb = 40 + rows.length * rh + 24;
  g.textAlign = 'left'; g.fillStyle = col('text-muted'); g.font = '14px system-ui,sans-serif';
  if (yb < H - 10) g.fillText('电池 = 理想电压源 + 内阻（戴维南等效）。电流越大、内阻越大，端电压掉得越多。', 14, yb);
  return r;
};
var LOOPST = [['读 IMU', 'dig'], ['滤波', 'dsp'], ['姿态融合', 'dsp'], ['角度环', 'ctl'], ['角速度环', 'ctl'], ['混控', 'ctl'], ['PWM', 'dig'], ['MOS 管', 'ana'], ['电机', 'ctl'], ['陀螺仪', 'mea']];
function loopBudget(P) { var clk = P.ic, spi = clk >= 1e6; return [['读 IMU', spi ? 120 / clk * 1e3 + .02 : 162 / clk * 1e3 + .04, 'dig'], ['滤波 + 姿态融合', .035, 'dsp'], ['PID + 混控', .01, 'ctl'], ['写 PWM', .005, 'dig'], ['无线遥测（摊到每圈）', .02, 'mea']]; }
var CH_LOOP = function (g, W, H, P) {
  var cx = W / 2, cyR = H * 0.34, R = Math.min(W * 0.36, H * 0.26), n = LOOPST.length;
  g.strokeStyle = col('border'); g.lineWidth = 3; g.beginPath(); g.arc(cx, cyR, R, 0, 7); g.stroke();
  var ang = (performance.now() / 2000) * Math.PI * 2;
  g.fillStyle = col('j'); g.beginPath(); g.arc(cx + R * Math.cos(ang - Math.PI / 2), cyR + R * Math.sin(ang - Math.PI / 2), 7, 0, 7); g.fill();
  g.font = '600 13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  LOOPST.forEach(function (s, i) {
    var a = i / n * Math.PI * 2 - Math.PI / 2, x = cx + R * Math.cos(a), y = cyR + R * Math.sin(a), tw = g.measureText(s[0]).width + 16;
    g.fillStyle = col(s[1]); roundRect(g, x - tw / 2, y - 13, tw, 26, 13); g.fill(); g.fillStyle = col('surface'); g.fillText(s[0], x, y);
  });
  g.fillStyle = col('text'); g.font = '700 20px "Noto Serif SC",serif'; g.fillText('每圈 2 ms', cx, cyR - 8);
  g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); g.fillText('1 秒转 500 圈（演示放慢了 1000 倍）', cx, cyR + 16);
  var rows = loopBudget(P), used = rows.reduce(function (s, r) { return s + r[1]; }, 0); rows.push(['空闲等待', Math.max(0, 2 - used), 'border']);
  var y0 = cyR + R + 34, rh = Math.min(30, (H - y0 - 8) / rows.length), x0 = Math.min(170, W * .36), bw = W - x0 - 80;
  g.textBaseline = 'middle'; g.font = '14px system-ui,sans-serif';
  rows.forEach(function (r, i) {
    var y = y0 + i * rh; g.fillStyle = col('text'); g.textAlign = 'left'; g.fillText(r[0], 14, y + rh / 2);
    g.fillStyle = col('surface-2'); g.fillRect(x0, y + 4, bw, rh - 8); g.fillStyle = col(r[2]); g.fillRect(x0, y + 4, r[1] / 2 * bw, rh - 8);
    g.fillStyle = col('text'); g.textAlign = 'right'; g.fillText(r[1] >= .1 ? r[1].toFixed(2) + ' ms' : Math.round(r[1] * 1000) + ' µs', W - 12, y + rh / 2);
  });
};
var SM = { states: ['上锁', '解锁', '失控保护', '炸机'], pos: [[.25, .3], [.75, .3], [.75, .75], [.25, .75]] };
var CH_SM = function (g, W, H, P, F) {
  var cur = F.sm || 0, cs = ['text-muted', 'i', 'warn', 'j'];
  var edges = [[0, 1, '开关拨开 + 油门最低 + 放平'], [1, 0, '开关拨回'], [1, 2, '300 ms 没信号'], [2, 1, '信号恢复'], [2, 0, '3 秒降落后停机'], [1, 3, '倾角 > 70°'], [3, 0, '开关拨回']];
  g.font = '13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  edges.forEach(function (e, k) {
    var a = SM.pos[e[0]], b = SM.pos[e[1]], ax = a[0] * W, ay = a[1] * H, bx = b[0] * W, by = b[1] * H, dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = -dy / l * 14, ny = dx / l * 14;
    var sx = ax + dx * .22 + nx, sy = ay + dy * .22 + ny, ex = ax + dx * .78 + nx, ey = ay + dy * .78 + ny;
    g.strokeStyle = col('text-muted'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    var an = Math.atan2(dy, dx); g.fillStyle = col('text-muted'); g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - 9 * Math.cos(an - .4), ey - 9 * Math.sin(an - .4)); g.lineTo(ex - 9 * Math.cos(an + .4), ey - 9 * Math.sin(an + .4)); g.fill();
    if (W > 520) {
      var diag = Math.abs(dx) > 1 && Math.abs(dy) > 1, tt = diag ? .3 : .5, mx = sx + (ex - sx) * tt, my = sy + (ey - sy) * tt, tw = g.measureText(e[2]).width + 8, side = Math.abs(nx) > Math.abs(ny);
      if (side) { var lx = nx < 0 ? mx - tw - 4 : mx + 4; g.fillStyle = col('surface'); g.fillRect(lx, my - 10, tw, 20); g.fillStyle = col('text-muted'); g.textAlign = 'left'; g.fillText(e[2], lx + 4, my); g.textAlign = 'center'; }
      else { my += ny * 1.3; g.fillStyle = col('surface'); g.fillRect(mx - tw / 2, my - 10, tw, 20); g.fillStyle = col('text-muted'); g.fillText(e[2], mx, my); }
    }
  });
  SM.states.forEach(function (s, i) {
    var x = SM.pos[i][0] * W, y = SM.pos[i][1] * H, on = i === cur, r = Math.min(54, W * .11);
    g.fillStyle = on ? col(cs[i]) : col('surface'); g.strokeStyle = col(cs[i]); g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = on ? col('surface') : col('text'); g.font = '700 16px "Noto Serif SC",serif'; g.fillText(s, x, y);
    if ((F.vis || {})[i]) { g.fillStyle = col('i'); g.font = '600 13px system-ui,sans-serif'; g.fillText('✓ 到过', x, y + r + 14); }
  });
};

/* ---------- 课程内容 ---------- */
function hoverThr(V) { return 0.4415 / (0.863 * (V / 4.2) * (V / 4.2)); }
var R = function (l, v, cls) { return [l, v, cls || '']; };
var CHAPTERS = [
{ id: 'c1', title: '让它飘起来', tags: 'phy,ctl', sum: '推力、重力和电池电压。先手动把飞机停在空中，找到“悬停油门”。', steps: [
  { sec: '直觉', title: '推油门，让它停在虚线上', stage: 'drone', sim: { alt: true },
    body: '<p>这是你要做的那台小四轴：45 克，四个空心杯电机。我们先只管一件事：<b>上下</b>。</p><p>右边的油门滑块决定四个电机一起用多大力。推力比重力大，它就往上走；比重力小，就往下掉。</p><p>试试看：把飞机停在绿色虚线（1 米）附近。</p>',
    ctrls: [{ s: 'thr', l: '油门', min: 0, max: 1, step: .01, v: 0, f: function (v) { return Math.round(v * 100) + '%'; } }], P: { vbat: 4.2 },
    reads: function (S, P) { var T = 0.863 * S.col; return [R('高度', S.z.toFixed(2) + ' m'), R('推力 ÷ 重力', (T / 0.4415).toFixed(2), Math.abs(T / 0.4415 - 1) < .03 ? 'good' : ''), R('上升速度', S.vz.toFixed(2) + ' m/s')]; },
    task: { kind: 'check', goal: '让飞机停在 1 米虚线附近，保持 1.5 秒', fn: function (S, P, F, hold) { return hold('hv', Math.abs(S.z - 1) < .15 && Math.abs(S.vz) < .25) > 1.5; } },
    hints: ['先推到 60% 左右，让它升起来。', '快到虚线时拉回到 50% 出头，它会慢慢停住。'],
    ok: '<p>你找到的那个油门（大约 50%）叫<b>悬停油门</b>：推力刚好等于重力。高一点就上升，低一点就下降。</p>' },
  { sec: '直觉', title: '先猜：为什么是 50%？', stage: 'drone', sim: { alt: true, z0: 1 }, P: { thr: .51, vbat: 4.2 },
    body: '<p>四个电机满油门一共能推 88 克力，飞机重 45 克。</p>',
    task: { kind: 'quiz', q: '悬停大约需要多少油门？', opts: ['25%', '约 51%', '88%', '100%'], ans: 1, why: { 0: '25% 只有 22 克推力，托不住 45 克的飞机。', 2: '88% 的推力是 77 克，比重量大很多，它会一直往上冲。', 3: '满油门 88 克，远大于 45 克，会一直往上冲。' } },
    ok: '<p>45 ÷ 88 ≈ 51%。这里的油门和推力成正比，是因为固件里写了一行 <code>duty = sqrt(m)</code>：推力和占空比的平方成正比，开个根号刚好抵消。这是“把非线性掰成线性”，第 4 步会再说。</p>' },
  { sec: '直觉', title: '电池快没电了', stage: 'drone', sim: { alt: true, z0: 1 },
    body: '<p>锂电池从满电 4.2 V 一路降到 3.5 V 左右。电压低了，同样的油门，电机转得慢，推力变小。</p><p>先把电压拖低，看飞机怎么样；再调油门，让它重新悬停。</p>',
    ctrls: [{ s: 'vbat', l: '电池电压', min: 3.3, max: 4.2, step: .01, v: 4.2, f: function (v) { return v.toFixed(2) + ' V'; } }, { s: 'thr', l: '油门', min: 0, max: 1, step: .01, v: .51, f: function (v) { return Math.round(v * 100) + '%'; } }],
    reads: function (S, P) { return [R('推力打几折', Math.round(Math.pow(P.vbat / 4.2, 2) * 100) + '%'), R('需要的悬停油门', Math.round(hoverThr(P.vbat) * 100) + '%'), R('高度', S.z.toFixed(2) + ' m')]; },
    task: { kind: 'check', goal: '电压拖到 3.6 V 以下，再让它重新停在虚线附近 1.5 秒', fn: function (S, P, F, hold) { return hold('hv', P.vbat <= 3.6 && Math.abs(S.z - 1) < .2 && Math.abs(S.vz) < .25) > 1.5; } },
    hints: ['电压 3.6 V 时，推力只剩满电的 73%。', '油门要加到 70% 左右。'],
    ok: '<p>推力和电压的<b>平方</b>成正比。3.6 V 时只剩 73%，所以悬停油门要从 51% 涨到 69%。真飞的时候，后半段你会觉得“飞机越来越沉”，就是这个原因。第 5 章的积分项会自动帮你补上这部分。</p>' },
  { sec: '定义与公式', title: '把飞机写成方程', stage: 'drone', sim: { alt: true, z0: 1 }, P: { thr: .505, vbat: 4.2 }, read: true,
    body: '<p>刚才你在脑子里做的事，写成式子就是牛顿第二定律：</p><div class="eq">m · a = 推力 − 重力 − 空气阻力\n推力 = 0.863 N（88 克力）× (电压 / 4.2)² × 油门</div><p>还有一个细节：电机不是一按就到转速的。空心杯电机从一个转速变到另一个，大约要 30 毫秒。这在控制课里叫<b>一阶惯性环节</b>：</p><div class="eq">电机(s) = 1 / (0.03·s + 1)</div><div class="def"><div class="dt">数学模型</div>把真实的东西写成输入和输出之间的关系。有了模型，才能分析、仿真，后面每一章都在这个模型上加东西。</div>' +
      course('phy,ctl', '大学物理：牛顿定律 · 自动控制原理 第 2 章 控制系统的数学模型（以胡寿松版为例）') }
] },
{ id: 'c2', title: '它为什么站不稳', tags: 'ctl', sum: '左右推力差一点点就会翻。你来亲手当一次飞控，体会“反馈”是什么。', steps: [
  { sec: '直觉', title: '左右推力差一点点', stage: 'drone', sim: { mode: 'open', onReset: function () { setP('u', 0); } },
    body: '<p>现在只看<b>左右歪</b>（横滚）。滑块让左边电机多推一点、右边少推一点。</p><p>把滑块往任意一边拖一点点，看看会发生什么。</p>',
    ctrls: [{ s: 'u', l: '左右推力差', min: -0.02, max: 0.02, step: .001, v: 0, f: function (v) { return (v * 100).toFixed(1) + '%'; } }],
    task: { kind: 'check', goal: '让飞机翻一次', fn: function (S) { return S.flags.crashed; } },
    hints: ['拖到 0.5% 就够了，等一两秒。'],
    ok: '<p>只差 1%，它也会越转越快直到翻掉。推力差产生<b>力矩</b>，力矩让<b>转速</b>越来越大，转速又让<b>角度</b>越来越大。两层“越来越大”，这叫两个<b>积分环节</b>串在一起。</p>' },
  { sec: '直觉', title: '先猜', stage: 'drone', sim: { mode: 'open', onReset: function () { setP('u', 0); } },
    body: '<p>如果推力差一直保持 0.5%，不管它。</p>',
    task: { kind: 'quiz', q: '飞机最后会怎么样？', opts: ['歪到一个角度就停住', '越转越快，直到翻掉', '晃几下自己回到水平'], ans: 1, why: { 0: '这是“弹簧”的直觉。飞机上没有弹簧把它拉回来，力矩一直在，转速就一直涨。', 2: '没有任何东西会把它拉回水平。这正是飞控存在的意义。' } },
    ok: '<p>四轴天生是<b>不稳定</b>的：放着不管，任何一点点不平衡都会越变越大。所以它必须有一个东西，一直盯着角度、一直修正。</p>' },
  { sec: '动手', title: '你来当飞控', stage: 'drone', manual: true, sim: { mode: 'manual', manK: .003 }, P: { turb: .0008 },
    body: '<p>空中有一点乱流，会把飞机往两边推。按住下面的 <b>← →</b>（或键盘方向键），给左右推力差，让它别翻。</p>',
    ctrls: [{ tog: 'slow', l: '慢动作 0.5×', v: 0 }],
    reads: function (S, F, hold) { return [R('倾角', (S.th * D2).toFixed(1) + '°', Math.abs(S.th * D2) > 20 ? 'bad' : ''), R('坚持了', (TIMERS.mh || 0).toFixed(1) + ' s')]; },
    task: { kind: 'check', goal: '保持在 ±20° 以内 6 秒', fn: function (S, P, F, hold) { return hold('mh', Math.abs(S.th * D2) < 20 && !S.crashed) > 6; } },
    hints: ['看它往哪边“转”，就提前按反方向，别等歪大了才按。', '按一下就松，不要一直按住。', '打开慢动作会容易很多。'],
    ok: '<p>你刚才做的就是<b>反馈控制</b>：看到误差，决定用多大的力，再看结果。你的反应时间大约 0.2 秒，真飞控是 0.002 秒，快 100 倍，而且永远不会累。</p>' },
  { sec: '定义与公式', title: '开环和闭环', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0008 },
    body: '<p>画面里这台飞机已经装上了飞控（后面三章会一点点把它搭出来），乱流还在，但它稳稳的。</p><div class="eq">目标角度 ─→(+)─→ 控制器 ─→ 电机 ─→ 飞机 ─┬─→ 实际角度\n           ↑(−)                            │\n           └──────── 陀螺仪 ←──────────────┘</div><div class="def"><div class="dt">闭环（反馈）控制</div>把输出测回来，和目标比较，用“差了多少”去决定下一步怎么做。不测回来、只按预设去做的，叫开环。</div><p>前面你试过开环：推力差一给，飞机就翻了。闭环靠的是那条往回走的线。</p>' + course('ctl', '自动控制原理 第 1 章 自动控制的一般概念：开环、闭环、负反馈') }
] },
{ id: 'c3', title: '比例控制 P', tags: 'ctl', sum: '“歪多少，就用多大力往回推”。听起来完美，结果它停不下来。', steps: [
  { sec: '直觉', title: '让电脑替你按按钮', stage: 'drone', sim: { mode: 'pid' }, P: { turb: .0002 },
    body: '<p>最简单的规则：<b>歪多少，就往回推多少</b>。</p><div class="eq">推力差 u = Kp × (目标角度 − 实际角度)</div><p>Kp 越大，同样歪一度，往回推得越用力。点画布右上角的“推一下”，看看它怎么回来。</p>',
    ctrls: [{ s: 'kp', l: 'Kp 比例', min: 0, max: .3, step: .005, v: .05, f: function (v) { return v.toFixed(3); } }],
    task: { kind: 'check', goal: 'Kp 不为 0 时推一下，观察 2 秒', fn: function (S, P) { return P.kp > 0 && S.flags.pushed && S.t - S.flags.pushT > 2; } },
    ok: '<p>它确实往回走了，可是冲过了头，又往回走，又冲过头……一直在摆。而且仔细看示波器，摆得<b>越来越大</b>。</p>' },
  { sec: '直觉', title: '先猜', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .05 },
    body: '<p>摆个不停，是不是因为往回推得不够用力？</p>',
    task: { kind: 'quiz', q: '把 Kp 调大，会怎样？', opts: ['摆动停下来', '摆得更快，还是停不下来', '摆得更慢'], ans: 1, why: { 0: '直觉上“更用力就更快到位”，但到位那一刻它还带着转速，照样冲过头。', 2: 'Kp 越大，往回拉得越狠，摆得只会更快。' } },
    ok: '<p>下一步亲手验证一下。</p>' },
  { sec: '动手', title: '把 Kp 拉大试试', stage: 'drone', sim: { mode: 'pid' },
    body: '<p>把 Kp 拉到 0.2 以上，再推一下。</p>',
    ctrls: [{ s: 'kp', l: 'Kp 比例', min: 0, max: .3, step: .005, v: .05, f: function (v) { return v.toFixed(3); } }],
    reads: function (S, P) { return [R('摆动频率（理论）', (Math.sqrt(B * P.kp) / 2 / Math.PI).toFixed(1) + ' Hz')]; },
    task: { kind: 'check', goal: 'Kp ≥ 0.2 时推一下，观察 1.5 秒', fn: function (S, P) { return P.kp >= .2 && S.flags.pushed && S.t - S.flags.pushT > 1.5; } },
    ok: '<p>摆得更快了，而且很快就翻。只有 P 的时候，飞机就像挂在一根弹簧上：Kp 是弹簧的硬度，硬度越大振得越快，但弹簧本身没有“刹车”。电机那 30 毫秒的迟钝，又让每一摆都多推一点，于是越摆越大。</p>' },
  { sec: '定义与公式', title: '为什么只用 P 不行', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .1, turb: .0002 },
    body: '<p>不考虑电机惯性时，P 控制下的飞机满足：</p><div class="eq">θ\'\' = −B·Kp·θ        （B ≈ 1070，由推力、力臂、转动惯量算出）\n特征方程 s² + B·Kp = 0  →  s = ± j·√(B·Kp)</div><p>两个根都在虚轴上，这是<b>无阻尼二阶系统</b>（阻尼比 ζ = 0），解就是一直不衰减的正弦振荡，频率 ω<sub>n</sub> = √(B·Kp)。</p><p>再算上电机的一阶惯性，特征方程变成 0.03s³ + s² + B·Kp = 0，少了 s 的一次项。用劳斯判据一看就知道：<b>不管 Kp 取多少都不稳定</b>。</p><div class="note">缺的那个 s 的一次项，就是“和转速成正比的力”，也就是刹车。下一章把它加上。</div>' + course('ctl', '自动控制原理 第 3 章 时域分析：二阶系统、劳斯稳定判据') }
] },
{ id: 'c4', title: '微分 D：踩刹车', tags: 'ctl', sum: '转得越快，越要往反方向用力。加上 D，飞机终于能稳稳停住。', steps: [
  { sec: '直觉', title: '加一个刹车', stage: 'drone', sim: { mode: 'pid' }, P: { turb: .0002 },
    body: '<p>新规则：除了“歪多少推多少”，还要看它<b>转得多快</b>，转得越快越往反方向推。这就是 D 项：</p><div class="eq">u = Kp × 角度误差 − Kd × 转速</div><p>调 Kd，让<b>阻尼比 ζ</b> 落在 0.6 到 1.0 之间，再推一下。</p>',
    ctrls: [{ s: 'kp', l: 'Kp 比例', min: .02, max: .3, step: .005, v: .12, f: function (v) { return v.toFixed(3); } }, { s: 'kd', l: 'Kd 微分', min: 0, max: .05, step: .001, v: 0, f: function (v) { return v.toFixed(3); } }],
    reads: function (S, P) { var wn = Math.sqrt(B * P.kp), z = B * P.kd / (2 * wn), os = z < 1 && z > 0 ? Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) * 100 : (z >= 1 ? 0 : 100); return [R('阻尼比 ζ', z.toFixed(2), z >= .6 && z <= 1 ? 'good' : 'bad'), R('预计超调', os.toFixed(0) + '%'), R('自然频率', (wn / 2 / Math.PI).toFixed(1) + ' Hz')]; },
    task: { kind: 'check', goal: 'ζ 在 0.6~1.0 之间，推一下，1 秒后基本回正', fn: function (S, P) { var z = B * P.kd / (2 * Math.sqrt(B * P.kp)); return z >= .6 && z <= 1 && P.kp >= .05 && S.flags.pushed && S.t - S.flags.pushT > 1 && S.maxAbs(.4) < 2; } },
    hints: ['Kp = 0.12 时，Kd 大约要 0.013 到 0.021。', '调好以后再点一次“推一下”。'],
    ok: '<p>推一下，它冲回来、轻轻带过一点点，就停住了。ζ 越大刹车越重：0.7 左右是“快又不怎么冲过头”的经典选择。项目固件里的参数换算过来，ζ ≈ 0.94。</p>' },
  { sec: '直觉', title: '先猜：D 用的是什么信号', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0005 },
    body: '<p>D 是“角度变化得有多快”。飞控里并没有写求导的代码。</p>',
    task: { kind: 'quiz', q: '那它从哪儿知道“转得多快”？', opts: ['把角度相邻两次相减', '陀螺仪直接测的就是转速', '看电池电压'], ans: 1, why: { 0: '这样做可以，但噪声会被放大很多。飞机上有更好的办法。', 2: '电池电压和转动快慢没有关系。' } },
    ok: '<p>陀螺仪测的就是角速度，正好是角度的导数。所以飞控的 D 项几乎是“免费的”：直接拿陀螺仪读数乘 Kd。项目固件 <code>pid.h</code> 里写着“微分作用在测量值上”，也是这个意思。</p>' },
  { sec: '动手', title: '刹车太灵也不好', stage: 'drone', sim: { mode: 'pid', arrowAmp: 6 }, P: { kp: .12, noise: 12 },
    body: '<p>真实的陀螺仪有噪声。D 项会把噪声一起乘进去，直接送到电机上。</p><p>把 Kd 拉到 0.04 以上，看推力箭头（放大了 6 倍）和“电机抖动”。</p>',
    ctrls: [{ s: 'kd', l: 'Kd 微分', min: 0, max: .06, step: .001, v: .02, f: function (v) { return v.toFixed(3); } }],
    reads: function (S) { var j = S.jitter(); return [R('电机抖动', j.toFixed(1) + '%', j > 3 ? 'bad' : '')]; },
    task: { kind: 'check', goal: 'Kd ≥ 0.04，观察 2 秒', fn: function (S, P, F, hold) { return hold('kd', P.kd >= .04) > 2; } },
    ok: '<p>飞机姿态还是稳的，但电机一直在高频抖。真机上 D 太大，电机会发烫、发出刺耳的声音。所以 D 前面要加低通滤波（固件里是 30 Hz），这是第 9 章的话题。</p>' },
  { sec: '定义与公式', title: '阻尼比和超调', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0003 },
    body: '<p>加上 D 以后（先不管电机惯性）：</p><div class="eq">s² + B·Kd·s + B·Kp = 0\nω_n = √(B·Kp)        ζ = B·Kd / (2·ω_n)</div><div class="scroll"><table><tr><th>ζ</th><th>阶跃超调</th><th>感觉</th></tr><tr><td>0.2</td><td>53%</td><td>晃好几下</td></tr><tr><td>0.5</td><td>16%</td><td>冲过头一点</td></tr><tr><td>0.7</td><td>4.6%</td><td>快又干净</td></tr><tr><td>1.0</td><td>0</td><td>不冲过头，稍慢</td></tr></table></div><p>D 项给系统加了一个“超前”的相位，让它提前刹车。课本第 6 章的<b>超前校正</b>、PD 控制，说的就是这件事。</p>' + course('ctl', '自动控制原理 第 3 章 二阶系统的动态性能 · 第 6 章 串联超前校正') }
] },
{ id: 'c5', title: '积分 I：电池装歪了', tags: 'ctl', sum: '重心不正时，P 和 D 再怎么调都差一点。I 项把“一直差的那一点”攒起来补上。', steps: [
  { sec: '直觉', title: '电池往右挪了一点', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, off: .015 },
    body: '<p>黄色的电池绑歪了，重心偏到右边，相当于一直有一个往右压的力矩。</p><p>看飞机最后停在几度。</p>',
    reads: function (S) { return [R('最后停在', (S.th * D2).toFixed(1) + '°', 'bad')]; },
    task: { kind: 'check', goal: '观察 3 秒', fn: function (S) { return S.t > 3; } },
    ok: '<p>它没翻，但一直歪着 7° 左右。要往回推，就得“有误差”才行：P 项正是靠这 7° 的误差，才产生了刚好抵消重心偏移的推力差。</p>' },
  { sec: '直觉', title: '先猜', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, off: .015 },
    body: '<p>现在歪 7°。</p>',
    task: { kind: 'quiz', q: '把 Kp 加倍，歪的角度会变成？', opts: ['不变', '大约一半', '变成 0', '加倍'], ans: 1, why: { 0: 'Kp 大了，同样的误差能产生更大的推力差，所以需要的误差变小。', 2: '只要还需要推力差，P 项就需要误差。误差为 0 时 P 项输出也是 0。', 3: '方向反了：Kp 越大，需要的误差越小。' } },
    ok: '<p>误差 = 干扰 ÷ Kp。Kp 再大，误差也只是变小，永远到不了 0。这就是课本里的<b>稳态误差</b>。</p>' },
  { sec: '动手', title: '加上 I', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, off: .015 },
    body: '<p>I 项的规则：只要还有误差，就把它<b>一直累加</b>起来，变成推力差。误差不消失，它就一直涨。</p><div class="eq">u = Kp·误差 + Ki·∫误差 dt − Kd·转速</div>',
    ctrls: [{ s: 'ki', l: 'Ki 积分', min: 0, max: .6, step: .01, v: 0, f: function (v) { return v.toFixed(2); } }],
    reads: function (S) { return [R('倾角', (S.th * D2).toFixed(2) + '°', Math.abs(S.th * D2) < 1 ? 'good' : 'bad'), R('积分攒了', (S.integ * 100).toFixed(2) + '%')]; },
    task: { kind: 'check', goal: '让倾角回到 ±1° 以内，保持 1.5 秒', fn: function (S, P, F, hold) { return hold('ki', P.ki > 0 && Math.abs(S.th * D2) < 1) > 1.5; } },
    hints: ['Ki 拖到 0.1 左右，等两三秒。'],
    ok: '<p>“积分攒了”那个数，最后正好等于重心偏移需要的推力差（1.5%）。这时误差是 0，P 项输出 0，全靠 I 项在扛。项目固件默认 Ki = 0.15。</p>' },
  { sec: '定义与公式', title: '积分会“攒过头”', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, ki: .15, off: .015 },
    body: '<div class="def"><div class="dt">稳态误差</div>系统稳定下来以后，输出和目标之间剩下的差。P 控制对恒定干扰有稳态误差；加入积分环节后可以消掉。</div><p>积分有个坑：飞机放在地上还没起飞时，它歪着，误差一直在，I 项会一直攒。一起飞，攒了很久的那一大坨一下子全推出去，飞机直接往一边翻。</p><p>所以固件里有两句保护：</p><div class="eq">integ = clamp(integ, -0.1, 0.1);              // 积分限幅\nif (油门 &lt; 5%) resetPids();                    // 地面上不积分</div><p>课本里叫<b>积分饱和</b>（windup）和抗饱和。</p>' + course('ctl', '自动控制原理 第 3 章 稳态误差 · 第 8 章 非线性（饱和）') },
  { sec: '小测', title: '本章小测', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, ki: .15, off: .015 },
    body: '<p>回忆一下 P、I、D 各管什么。</p>',
    task: { kind: 'quiz', q: '飞机悬停时总是慢慢往一边偏，最该加大哪一项？', opts: ['P', 'I', 'D'], ans: 1, why: { 0: 'P 加大能减小偏差，但消不掉，而且太大会晃。', 2: 'D 管的是转得快不快，对“一直慢慢偏”没有帮助。' } },
    ok: '<p>P 管现在，I 管过去，D 管将来。这句口诀你在 <code>pid.h</code> 开头的注释里也能看到。</p>' }
] },
{ id: 'c6', title: '两层环：飞控真正的写法', tags: 'ctl', sum: '你调出来的 PID，换个写法就是固件里的“角度环 + 角速度环”。内环必须比外环快。', steps: [
  { sec: '定义与公式', title: '你的 PID 就是固件的串级', read: true, stage: 'drone', sim: { mode: 'cascade' }, P: { ka: 6, kr: .02, turb: .0005 },
    body: '<p>固件里没有一个 “角度 PID”，而是两层：</p><div class="eq">外环：目标转速 = 6 × (目标角度 − 角度)\n内环：u = 0.02 × (目标转速 − 陀螺仪转速) + I</div><p>把外环代进内环：</p><div class="eq">u = 0.02×6 × 角度误差 − 0.02 × 转速 + I\n  = 0.12 × 角度误差 − 0.02 × 转速 + I</div><p>就是你在第 4、5 章调出来的 Kp = 0.12、Kd = 0.02！两种写法在数学上几乎一样，但分两层有个好处：内环直接盯着转速，扰动一来，角度还没变它就先压下去了。</p>' + course('ctl', '串级控制（自控“复合控制”或过程控制课）') },
  { sec: '动手', title: '内环太慢会怎样', stage: 'drone', sim: { mode: 'cascade' },
    body: '<p>串级有一条铁律：<b>内环要比外环快 3 到 5 倍</b>。把外环调快、内环调慢，让带宽比小于 2，再推一下。</p>',
    ctrls: [{ s: 'ka', l: '外环（角度）Kp', min: 1, max: 30, step: .5, v: 6, f: function (v) { return v.toFixed(1); } }, { s: 'kr', l: '内环（角速度）Kp', min: .004, max: .05, step: .001, v: .02, f: function (v) { return v.toFixed(3); } }],
    reads: function (S, P) { var r = B * P.kr / P.ka; return [R('内环 ÷ 外环 带宽（B·Kr / Ka）', r.toFixed(1) + ' 倍', r < 3 ? 'bad' : 'good')]; },
    task: { kind: 'check', goal: '带宽比 < 2 时推一下，观察 1 秒', fn: function (S, P) { return B * P.kr / P.ka < 2 && S.flags.pushed && S.t - S.flags.pushT > 1; } },
    hints: ['外环拉到 20，内环拉到 0.010。'],
    ok: '<p>两层抢着干活，外环刚下命令，内环还没跟上，外环又改主意了，结果就是晃。调回 6 和 0.02 试试，立刻就稳了。</p>' },
  { sec: '小测', title: '调参顺序', stage: 'drone', sim: { mode: 'cascade' }, P: { ka: 6, kr: .02 },
    body: '<p><code>config.h</code> 的注释写着：“先调角速度环（RATE），再调角度环（ANGLE）”。</p>',
    task: { kind: 'quiz', q: '为什么要先调内环？', opts: ['内环参数少', '外环看到的“飞机”其实是内环 + 飞机，内环不好，外环怎么调都不对', '只是习惯'], ans: 1, why: { 0: '参数多少不是原因。', 2: '有很硬的理由。' } },
    ok: '<p>对外环来说，内环和飞机合起来才是它的被控对象。先把内环调成一个“听话的转速跟随器”，外环才有好对象可以控制。</p>' }
] },
{ id: 'c7', title: '陀螺仪：它怎么知道自己歪了', tags: 'mea', sum: 'MEMS 陀螺仪、量程、零偏和校准。零偏会让飞机“以为自己是平的”，实际越飞越歪。', steps: [
  { sec: '定义与公式', title: '芯片里的振动小块', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0004 },
    body: '<p>MPU6050 里有一块很小的硅质量块，一直在振动。芯片一转，<b>科里奥利力</b>把它往侧面推一点，电容随之变化，芯片内部的电荷放大器和 16 位 ADC 把它变成数字。</p><div class="scroll"><table><tr><th>量程</th><th>灵敏度</th><th>一格</th></tr><tr><td>±250°/s</td><td>131 LSB/(°/s)</td><td>0.008°/s</td></tr><tr><td>±500°/s</td><td>65.5</td><td>0.015°/s</td></tr><tr><td>±1000°/s</td><td>32.8</td><td>0.031°/s</td></tr><tr><td><b>±2000°/s（固件）</b></td><td><b>16.4</b></td><td><b>0.061°/s</b></td></tr></table></div><p>16 位只有 65536 个刻度：量程大，每一格就粗；量程小，转快了就顶满。</p>' + course('mea', '传感器与检测技术：MEMS 惯性传感器、量程与分辨率') },
  { sec: '小测', title: '量程选哪个', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02 },
    body: '<p>项目的特技模式，摇杆打满是每秒翻 300°。</p>',
    task: { kind: 'quiz', q: '陀螺仪量程选 ±250°/s 行不行？', opts: ['行，更精细', '不行，300°/s 超量程，读数会顶在 250 不动'], ans: 1, why: { 0: '精细是精细，但翻滚时读数顶满，飞控以为只转了 250°/s，会严重算错角度。' } },
    ok: '<p>所以固件选了 ±2000°/s。0.061°/s 的分辨率对小四轴已经够了。</p>' },
  { sec: '动手', title: '它以为自己是平的', stage: 'drone', sim: { mode: 'pid', est: 'gyro', ghost: true, onReset: function (S) { if (FLAGS.cal) S.bres = .05; } }, P: { kp: .12, kd: .02 },
    body: '<p>现在飞控只靠陀螺仪积分算角度。陀螺仪有<b>零偏</b>：明明没转，读数也不是 0。</p><p>看红色虚线（飞控以为的姿态）和真实飞机。等它歪过 10°，再点“上电校准”。</p>',
    ctrls: [{ s: 'bias', l: '陀螺仪零偏', min: 0, max: 6, step: .1, v: 3, f: function (v) { return v.toFixed(1) + ' °/s'; } },
      { btn: '上电校准（放平别动）', act: function (S, P, F) { S.reset(); S.bres = .05; F.cal = true; toast('采了 500 个点求平均，零偏只剩约 0.05°/s'); } },
      { btn: '校准时碰了一下', act: function (S, P, F) { toast('方差太大，固件判定有人在动飞机：校准失败，请放平重来'); } }],
    reads: function (S) { return [R('真实倾角', (S.th * D2).toFixed(1) + '°', Math.abs(S.th * D2) > 5 ? 'bad' : ''), R('飞控以为', (S.est * D2).toFixed(1) + '°')]; },
    tick: function (S, P, F) { if (Math.abs(S.th * D2) > 10) F.drift = true; },
    task: { kind: 'check', goal: '先看它歪过 10°，再校准，稳住 2 秒', fn: function (S, P, F, hold) { return F.drift && F.cal && hold('c', Math.abs(S.th * D2) < 3) > 2; } },
    ok: '<p>零偏是<b>系统误差</b>：每次都往同一边偏，积分以后越积越大。上电时飞机放平，采一段数据求平均，就能把它测出来减掉。固件 <code>calibrateGyro()</code> 还会算方差：方差太大说明有人碰了飞机，拒绝这次校准。</p>' },
  { sec: '小测', title: '平均多少个点', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02 },
    body: '<p>每个读数有随机噪声。取 N 个点平均，随机误差会变小。</p>',
    task: { kind: 'quiz', q: '500 个点平均后，想让剩下的误差再小一半，要取多少个点？', opts: ['1000', '2000', '250'], ans: 1, why: { 0: '误差和 √N 成反比，不是和 N 成反比。N 翻倍，误差只变成 1/√2。', 2: '点越少误差越大。' } },
    ok: '<p>随机误差 ∝ 1/√N，这是概率论里“样本均值的方差 = σ²/N”。你在概率课学的东西，在这里直接决定上电要等多久。</p>' + course('mea', '测控：系统误差与随机误差 · 概率论：样本均值的方差') }
] },
{ id: 'c8', title: '加速度计与互补滤波', tags: 'dsp,mea', sum: '陀螺仪会漂，加速度计很吵。各取所长，就是互补滤波，也是卡尔曼滤波的直觉。', steps: [
  { sec: '直觉', title: '只信加速度计', stage: 'drone', sim: { mode: 'pid', est: 'acc', ghost: true, wave: 15 }, P: { kp: .12, kd: .02, accNoise: 6 },
    body: '<p>加速度计知道重力朝哪，所以能直接算出角度，<b>不会漂</b>。但电机振动、飞机加减速都会混进去，读数非常吵。</p><p>这里摇杆在自动左右摆，飞控只用加速度计。看红色虚线。</p>',
    reads: function (S) { return [R('估计误差（RMS）', S.rmsErr(3).toFixed(1) + '°', 'bad')]; },
    task: { kind: 'check', goal: '观察 3 秒', fn: function (S) { return S.t > 3; } },
    ok: '<p>飞控以为的姿态一直在乱跳，飞机被它带着一起抖。陀螺仪正好相反：短时间很准、很平滑，长时间会漂。</p>' },
  { sec: '动手', title: '两个一起用', stage: 'drone', sim: { mode: 'pid', est: 'fuse', ghost: true, wave: 15 }, P: { kp: .12, kd: .02, accNoise: 6, bias: 2 },
    body: '<p>固件的姿态算法（Mahony）核心就一句：</p><div class="eq">角度 += 陀螺仪 × dt + k × (加速度计角度 − 角度) × dt</div><p>主要靠陀螺仪积分，再用加速度计<b>一点点</b>往回拉。k 决定拉得多用力。调 k，让估计误差小于 2.2°。</p>',
    ctrls: [{ s: 'k', l: '融合系数 k', min: -2, max: 1.5, step: .01, v: -1.3, log: true, f: function (v) { return v < 1 ? v.toFixed(2) : v.toFixed(1); } }],
    reads: function (S) { var e = S.rmsErr(3); return [R('估计误差（RMS）', e.toFixed(1) + '°', e < 2.2 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: '估计误差 < 2.2°，保持 2 秒', fn: function (S, P, F, hold) { return hold('f', S.rmsErr(3) < 2.2 && S.t > 3) > 2; } },
    hints: ['k 太小：几乎只信陀螺仪，会慢慢漂走。', 'k 太大：几乎只信加速度计，会很吵。', '试试 1 到 3 之间。'],
    ok: '<p>中间有一个最好的 k。项目固件默认 k = 0.4（时间常数 2.5 秒），因为真机的加速度计比这里还吵。</p>' },
  { sec: '定义与公式', title: '为什么叫“互补”', read: true, stage: 'drone', sim: { mode: 'pid', est: 'fuse', ghost: true, wave: 15 }, P: { kp: .12, kd: .02, accNoise: 6, bias: 2, k: 1.5 },
    body: '<p>把上面那句写成传递函数：</p><div class="eq">角度 = [s/(s+k)] · (陀螺仪积分) + [k/(s+k)] · (加速度计角度)\n         └ 高通 ┘                      └ 低通 ┘\n高通 + 低通 = 1</div><p>陀螺仪的问题在低频（漂），所以给它高通；加速度计的问题在高频（吵），所以给它低通。两个滤波器加起来正好等于 1，所以叫<b>互补滤波</b>。</p><div class="def"><div class="dt">卡尔曼滤波的直觉</div>如果知道两个传感器噪声的方差，就能算出每一刻最好的 k，并且随时间更新。你概率论里学的正态分布、方差、条件期望，就是卡尔曼滤波的原料。</div>' + course('dsp,mea', 'DSP：高通与低通滤波器 · 测控：多传感器融合 · 概率论：方差与最优估计') }
] },
{ id: 'c9', title: '振动、采样与滤波', tags: 'dsp', sum: '电机振动几百 Hz，采样慢了会“伪装”成低频晃动；滤得太狠，飞机又会变迟钝。', steps: [
  { sec: '直觉', title: '振动会伪装', stage: 'chart', chart: CH_ALIAS,
    body: '<p>电机每分钟几万转，机架在几百 Hz 振动。陀螺仪每隔一段时间才采一次样（黑点）。</p><p>拖动振动频率，看红色虚线：这是只看黑点时，你会以为的信号。</p>',
    ctrls: [{ s: 'af', l: '电机振动频率', min: 20, max: 1500, step: 5, v: 120, f: function (v) { return v + ' Hz'; } }, { sel: 'fs', l: '采样率', v: 1000, opts: [[500, '500 Hz（主循环）'], [1000, '1 kHz（MPU 输出）'], [8000, '8 kHz（MPU 内部）']] }],
    reads: function (S, P) { var a = aliasOf(P), al = a < P.af - .5; return [R('奈奎斯特频率', P.fs / 2 + ' Hz'), R('看起来的频率', a + ' Hz', al ? 'bad' : ''), R('结论', al ? '混叠了' : '没问题', al ? 'bad' : 'good')]; },
    task: { kind: 'check', goal: '找一个 300 Hz 以上的振动，让它采样后看起来低于 40 Hz', fn: function (S, P) { return P.af > 300 && aliasOf(P) < 40; } },
    hints: ['采样率 1 kHz 时，试试 980 Hz 附近。'],
    ok: '<p>几百 Hz 的振动，采样后变成了几十 Hz 的“晃动”。飞控分不出真假，会拼命去纠正一个不存在的晃动。这就是<b>混叠</b>：频率高于采样率一半（奈奎斯特频率）的信号，会折叠到低频。</p>' },
  { sec: '小测', title: '算一算', stage: 'chart', chart: CH_ALIAS, P: { af: 620, fs: 1000 },
    body: '<p>MPU6050 按 1 kHz 输出，电机振动 620 Hz。</p>',
    task: { kind: 'quiz', q: '采样后看起来是多少 Hz？', opts: ['620 Hz', '380 Hz', '1620 Hz', '0 Hz'], ans: 1, why: { 0: '620 Hz 超过了奈奎斯特频率 500 Hz，不可能原样保留。', 2: '混叠只会折到 0 ~ 500 Hz 之间。', 3: '只有振动频率正好是采样率的整数倍才会变成 0 Hz。' } },
    ok: '<p>|620 − 1000| = 380 Hz。所以固件里写了 <code>write8(0x1A, 0x02)</code>：让芯片<b>先在内部用 98 Hz 低通滤掉高频，再降到 1 kHz 输出</b>。这就是课本里的抗混叠滤波器。</p>' },
  { sec: '动手', title: '一阶低通和陷波器', stage: 'chart', chart: CH_LPF,
    body: '<p>固件的陀螺仪滤波只有一行，就是一阶 IIR 低通的差分方程：</p><div class="eq">gyroF += a * (gyro - gyroF);    // a = dt/(dt + 1/(2π·fc))</div><p>截止频率 fc 越低，滤得越干净，但输出也越“慢半拍”。再试试<b>陷波器</b>：它只在振动频率附近挖一个坑。</p>',
    ctrls: [{ s: 'fc', l: '低通截止频率 fc', min: 5, max: 200, step: 1, v: 80, f: function (v) { return v + ' Hz'; } }, { s: 'fv', l: '振动频率', min: 40, max: 240, step: 1, v: 150, f: function (v) { return v + ' Hz'; } }, { tog: 'notch', l: '加陷波器', v: 0 }],
    reads: function (S, P) { var nc = P.notch ? notchCoef(P.fv, 500, 2) : null, h10 = Hf(10, 500, P.fc, nc), hv = Hf(P.fv, 500, P.fc, nc), lag = -h10.ph; return [R('振动衰减', (20 * Math.log10(hv.mag)).toFixed(0) + ' dB'), R('10 Hz 相位滞后', lag.toFixed(1) + '°', lag > 15 ? 'bad' : ''), R('相当于延迟', (lag / 3.6).toFixed(1) + ' ms')]; },
    task: { kind: 'check', goal: '打开陷波器，再把 fc 拖到 30 Hz 以下对比一下', fn: function (S, P, F) { return F.notch && P.fc < 30; } },
    ok: '<p>低通滤得越狠，10 Hz 处的相位滞后越大，相当于飞控晚了几毫秒才知道飞机在转。陷波器只对振动下手，低频几乎不受影响。Betaflight 的“动态陷波”就是让这个坑跟着电机转速移动。</p>' },
  { sec: '动手', title: '滤波和稳定在打架', stage: 'drone', sim: { mode: 'pid', arrowAmp: 5 }, P: { kp: .12, kd: .02, vib: 6, fv: 180, noise: 1 },
    body: '<p>现在陀螺仪上叠加了 180 Hz 的电机振动。D 项会把振动直接送到电机上（推力箭头放大了 5 倍）。</p><p>调低通截止频率：太高，电机抖；太低，相位滞后太多，稳定裕度不够。找一个两边都满足的值。</p>',
    ctrls: [{ s: 'fc', l: '陀螺仪低通 fc', min: 5, max: 250, step: 1, v: 150, f: function (v) { return v + ' Hz'; } }],
    reads: function (S, P) { var j = S.jitter(), pm = pdMargin(P.kp, P.kd, P.fc).pm; return [R('电机抖动', j.toFixed(1) + '%', j < 6 ? 'good' : 'bad'), R('相位裕度', pm.toFixed(0) + '°', pm > 32 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: '电机抖动 < 6%，同时相位裕度 > 32°，保持 1.5 秒', fn: function (S, P, F, hold) { return hold('lp', S.jitter() < 6 && pdMargin(P.kp, P.kd, P.fc).pm > 32) > 1.5; } },
    hints: ['从 150 Hz 往下拖，盯着两个读数。', '20 到 40 Hz 之间。'],
    ok: '<p>这就是滤波器设计和控制设计“打架”的地方：DSP 想滤得狠，控制想要相位。项目固件选了 80 Hz，再加上芯片内部 98 Hz，是在实测振动后做的折中。相位裕度是什么，下一章细讲。</p>' },
  { sec: '定义与公式', title: 'z 变换看滤波器', read: true, stage: 'chart', chart: CH_LPF, P: { fc: 80, fv: 150, notch: 0 },
    body: '<p>一阶低通的差分方程和 z 变换：</p><div class="eq">y[n] = y[n−1] + a·(x[n] − y[n−1])\nH(z) = a / (1 − (1−a)·z⁻¹)</div><p>把 z = e<sup>jω</sup> 代进去，就得到右下图的频率响应。陷波器是二阶 IIR（双二阶，biquad），有两个零点正好放在振动频率上。</p>' + course('dsp', 'DSP：采样定理与混叠 · z 变换与差分方程 · IIR 滤波器设计（程佩青版第 1、2、6 章附近）') }
] },
{ id: 'c10', title: '频域：一张图看懂稳不稳', tags: 'ctl', sum: '波特图和相位裕度：滤波、采样率、PID 都在偷相位。再用根轨迹看 Kp 加到多少会抖。', steps: [
  { sec: '动手', title: '调出好的相位裕度', stage: 'chart', chart: CH_BODE,
    body: '<p>这是固件角速度环的开环波特图。上图幅值穿过 0 dB 的地方叫<b>截止频率 ω<sub>c</sub></b>，代表反应有多快；那里相位离 −180° 还差多少，叫<b>相位裕度</b>，代表离“抖起来”有多远。</p><p>目标：反应更快（ω<sub>c</sub> ≥ 40），同时裕度 ≥ 45°。</p>',
    ctrls: [{ s: 'kp', l: 'Kp（角速度环）', min: .005, max: .08, step: .001, v: .02, f: function (v) { return v.toFixed(3); } }, { s: 'kd', l: 'Kd（角速度环）', min: 0, max: .003, step: .0001, v: .0006, f: function (v) { return v.toFixed(4); } }, { s: 'fc', l: '陀螺仪低通', min: 20, max: 300, step: 1, v: 80, f: function (v) { return v + ' Hz'; } }, { sel: 'hz', l: '循环频率', v: 500, opts: [[100, '100 Hz'], [250, '250 Hz'], [500, '500 Hz（固件）'], [1000, '1000 Hz'], [2000, '2000 Hz']] }],
    reads: function (S, P) { var r = rateMargins(P); return [R('截止频率 ωc', fmt(r.wc, 0) + ' rad/s', r.wc >= 40 ? 'good' : ''), R('相位裕度', fmt(r.pm, 0) + '°', r.pm >= 45 ? 'good' : 'bad'), R('增益裕度', fmt(r.gm, 1) + ' dB')]; },
    task: { kind: 'check', goal: 'ωc ≥ 40 rad/s 且相位裕度 ≥ 45°', fn: function (S, P) { var r = rateMargins(P); return r.wc >= 40 && r.pm >= 45; } },
    hints: ['只加 Kp，ωc 变大，但裕度会掉。', 'D 能把相位往回拉。试试 Kp 0.04、Kd 0.001。'],
    ok: '<p>Kp 让曲线整体上移，截止频率变高；D 在截止频率附近“抬”相位，这就是第 6 章的超前校正。再试试把循环频率降到 100 Hz，看相位曲线右边掉得多快：采样延迟 e<sup>−sT</sup> 的相位随频率直线下降。</p>' },
  { sec: '小测', title: '循环频率', stage: 'chart', chart: CH_BODE, P: { kp: .02, kd: .0006, fc: 80, hz: 100 },
    body: '<p>图上已经把循环频率改成了 100 Hz。</p>',
    task: { kind: 'quiz', q: '循环从 500 Hz 降到 100 Hz，相位裕度会？', opts: ['变大', '变小，因为延迟变长、相位滞后变大', '不变，Kp 没变'], ans: 1, why: { 0: '延迟只会偷相位，不会给相位。', 2: '幅值曲线几乎不变，但相位曲线变了。' } },
    ok: '<p>这就是项目仿真实验 4 的结论，也是飞控循环要跑到 500 Hz 以上的原因。课本第 7 章离散系统讲的就是采样带来的这些影响。</p>' },
  { sec: '动手', title: '根轨迹：Kp 加到多少会抖', stage: 'chart', chart: CH_LOCUS,
    body: '<p>只用 P 控制角速度时，闭环有三个极点（电机、机体、陀螺仪滤波各一个）。拖 Kp，红点就是闭环极点。灰色的线是所有 Kp 下极点走过的路，就是<b>根轨迹</b>。</p><p>红点跑进右边红色区域，系统就不稳定了。</p>',
    ctrls: [{ s: 'lk', l: 'Kp', min: -2.3, max: 0, step: .01, v: -1.7, log: true, f: function (v) { return v.toFixed(3); } }, { s: 'lf', l: '陀螺仪低通', min: 20, max: 300, step: 1, v: 80, f: function (v) { return v + ' Hz'; } }],
    reads: function (S, P) { var I = locusInfo(P); return [R('临界 Kp（劳斯）', I.kcrit.toFixed(3)), R('阻尼比 ζ', I.stable ? I.z.toFixed(2) : '< 0', I.stable ? '' : 'bad'), R('振荡频率', I.fosc.toFixed(1) + ' Hz')]; },
    task: { kind: 'check', goal: '把 Kp 拖过临界值，让极点跑进右半平面', fn: function (S, P) { return !locusInfo(P).stable; } },
    ok: '<p>没有滤波时，这是二阶系统，根轨迹永远在左边，Kp 多大都稳定（课本最常见的例子）。滤波多了一个极点，根轨迹就弯进了右半平面。把滤波截止频率往下拖，临界 Kp 跟着下降：又是 DSP 和控制在打架。</p>' },
  { sec: '定义与公式', title: '三种看法，同一个环', read: true, stage: 'chart', chart: CH_BODE, P: { kp: .02, kd: .0006, fc: 80, hz: 500 },
    body: '<div class="scroll"><table><tr><th>方法</th><th>看什么</th><th>在飞控里回答</th></tr><tr><td>时域（第 3 章）</td><td>超调、调节时间、稳态误差</td><td>推一下多久回正，会不会歪着</td></tr><tr><td>根轨迹（第 4 章）</td><td>闭环极点随增益怎么走</td><td>Kp 最大能到多少</td></tr><tr><td>频域（第 5 章）</td><td>截止频率、相位裕度</td><td>滤波、延迟让它离抖起来还有多远</td></tr><tr><td>离散（第 7 章）</td><td>采样、零阶保持</td><td>循环要跑多快</td></tr></table></div><p>工程上最常用的是频域：每一个新加的东西（滤波器、延迟、电机）都只是在波特图上“加一条线”，一眼就能看出它偷了多少相位。</p>' + course('ctl', '自动控制原理 第 4 章 根轨迹 · 第 5 章 频域分析 · 第 7 章 线性离散系统') }
] },
{ id: 'c11', title: '电机驱动：MOS 管与 PWM', tags: 'ana,dig', sum: '一个 MOS 管、两个电阻、一个二极管就能驱动电机。19.5 kHz 这个数也是算出来的。', steps: [
  { sec: '动手', title: '拆掉续流二极管', stage: 'chart', chart: CH_MOS,
    body: '<p>ESP32 的引脚经过 47 Ω 电阻接到 AO3400A 的栅极。引脚高电平，MOS 导通，电流从电池流过电机；低电平，MOS 关断。这样快速开关就是 <b>PWM</b>，占空比决定平均电流。</p><p>电机是个线圈（电感），电流不能突变。看看拆掉续流二极管会发生什么。</p>',
    ctrls: [{ s: 'duty', l: '占空比（油门）', min: .05, max: .95, step: .01, v: .55, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'pf', l: 'PWM 频率', min: 2000, max: 40000, step: 500, v: 19500, f: function (v) { return (v / 1000).toFixed(1) + ' kHz'; } }, { tog: 'nodiode', l: '拆掉续流二极管', v: 0 }],
    reads: function (S, P) { var r = mosSim(P.duty, P.pf, P.nodiode); return [R('平均电流', r.iavg.toFixed(2) + ' A'), R('电流纹波', r.ripple.toFixed(2) + ' A'), R('漏极最高', r.vmax.toFixed(1) + ' V', r.vmax > 10 ? 'bad' : ''), R('人耳', P.pf < 18000 ? '能听到啸叫' : '听不到', P.pf < 18000 ? 'bad' : '')]; },
    task: { kind: 'check', goal: '拆掉续流二极管，看漏极电压', fn: function (S, P, F) { return F.nodiode; } },
    ok: '<p>MOS 一关断，电感要维持电流，就把漏极电压顶到 30 多伏，直到 MOS 管雪崩击穿。有二极管时，电流绕一圈回到电池，电压只比电池高零点几伏。每次都这么冲，MOS 管迟早坏。</p>' },
  { sec: '小测', title: 'PWM 频率怎么选', stage: 'chart', chart: CH_MOS, P: { duty: .55, pf: 5000, nodiode: 0 },
    body: '<p>图上把 PWM 频率改成了 5 kHz。</p>',
    task: { kind: 'quiz', q: '频率低有什么问题？', opts: ['电流纹波变大，而且能听到电机啸叫', '没有问题，还更省电', '电机会转得更快'], ans: 0, why: { 1: '看电流波形：纹波明显变大，电机发热和噪声都会增加。', 2: '平均电流由占空比决定，频率不改变转速。' } },
    ok: '<p>频率越高，电感电流越平；高于 20 kHz，人耳就听不见了。但频率也不能无限高，下一步看为什么。</p>' },
  { sec: '小测', title: '19.5 kHz 的来历', stage: 'chart', chart: CH_MOS, P: { duty: .55, pf: 19500, nodiode: 0 },
    body: '<p>ESP32 的 LEDC 外设就是一个<b>计数器</b>：用 80 MHz 时钟计数，计满 2<sup>位数</sup> 个算一个周期。固件用 12 位（0~4095 级油门）。</p>',
    task: { kind: 'quiz', q: '12 位时，PWM 最高能开到多少？', opts: ['80 MHz', '约 19.5 kHz', '4096 Hz', '约 312.5 kHz'], ans: 1, why: { 0: '那是计数时钟，一个 PWM 周期要数 4096 下。', 2: '4096 是一个周期的计数个数，不是频率。', 3: '这是 8 位（256 级）时的频率。' } },
    ok: '<p>80 MHz ÷ 4096 ≈ 19.53 kHz。所以 <code>MOTOR_PWM_FREQ 19500</code> 刚好卡在人耳听不到的边上，又保留了 4096 级油门。分辨率和频率只能二选一，这是数电里计数器的基本约束。</p>' + course('dig', '数字电路：计数器与分频 · 单片机：定时器 / PWM 外设') },
  { sec: '定义与公式', title: '每个元件为什么在那里', read: true, stage: 'chart', chart: CH_MOS, P: { duty: .55, pf: 19500, nodiode: 0 },
    body: '<div class="scroll"><table><tr><th>元件</th><th>作用</th><th>对应的课</th></tr><tr><td>AO3400A</td><td>逻辑电平 MOS，开启电压约 1 V，3.3 V 就能完全导通，导通电阻几十毫欧</td><td>模电：场效应管的转移特性</td></tr><tr><td>R11 47 Ω</td><td>限制栅极充电电流，减小开关时的振铃</td><td>电路：RC 充放电</td></tr><tr><td>R21 10 kΩ 下拉</td><td>ESP32 上电瞬间引脚悬空，下拉保证 MOS 默认关断，电机不会乱转</td><td>数电：悬空输入</td></tr><tr><td>SS34 二极管</td><td>给电感电流一条回路（续流）</td><td>电路：电感储能</td></tr><tr><td>C1、C2 47 µF</td><td>电机电流忽大忽小，电容就近供电，减小电池线上的压降</td><td>模电：去耦</td></tr></table></div>' + course('ana', '模拟电子技术：场效应管（半导体器件） · 电路分析：电感与 RC 电路') }
] },
{ id: 'c12', title: '电池与电源', tags: 'ana', sum: '电池有内阻，油门一推电压就塌。LDO 用负反馈稳住 3.3 V，但它有极限。', steps: [
  { sec: '动手', title: '让 3.3 V 掉下去', stage: 'chart', chart: CH_POWER,
    body: '<p>锂电池可以看成一个理想电压源串一个内阻（戴维南等效）。四个电机一起推要好几安培，内阻上的压降 I·R 直接从电池电压里扣掉。</p><p>ESP32 要的 3.3 V 由 AP2112K 这颗 LDO 提供。它要求输入至少比输出高一点点。试试：电池用旧（内阻大）、电量低、再猛推油门。</p>',
    ctrls: [{ s: 'voc', l: '电池开路电压（电量）', min: 3.3, max: 4.2, step: .01, v: 3.9, f: function (v) { return v.toFixed(2) + ' V'; } }, { s: 'ri', l: '电池内阻', min: .03, max: .5, step: .01, v: .06, f: function (v) { return v.toFixed(2) + ' Ω'; } }, { s: 'im', l: '电机总电流（油门）', min: .5, max: 8, step: .1, v: 3, f: function (v) { return v.toFixed(1) + ' A'; } }],
    reads: function (S, P) { var r = powerCalc(P.voc, P.ri, P.im); return [R('3.3 V 电源轨', r.v33 < 2.7 ? '可能复位' : r.v33 < 3.25 ? '掉了' : '稳', r.v33 < 3.25 ? 'bad' : 'good'), R('此电压下悬停油门', r.hover > 1 ? '飞不起来' : Math.round(r.hover * 100) + '%', r.hover > .8 ? 'bad' : ''), R('内阻发热', r.heat.toFixed(1) + ' W')]; },
    task: { kind: 'check', goal: '让 LDO 输出掉到 3.25 V 以下', fn: function (S, P) { return powerCalc(P.voc, P.ri, P.im).v33 < 3.25; } },
    hints: ['内阻拉到 0.2 Ω 以上，电流拉到 6 A。'],
    ok: '<p>电压一掉，ESP32 可能直接复位，飞机在空中断电。这就是为什么要买正规电池，以及原理图上电池旁边要放大电容。新电池内阻大约 0.05 Ω，用旧了或者虚标的会到 0.2 Ω 以上。</p>' },
  { sec: '小测', title: 'LDO 是怎么稳压的', stage: 'chart', chart: CH_POWER, P: { voc: 3.9, ri: .06, im: 3 },
    body: '<p>LDO 里面是一个运放（误差放大器）加一个调整管。</p>',
    task: { kind: 'quiz', q: '它靠什么把输出稳在 3.3 V？', opts: ['负反馈：运放比较输出和基准电压，低了就把调整管开大', '里面的电容存了很多电', '电阻分压'], ans: 0, why: { 1: '电容只能应付很短的瞬间。', 2: '分压只能按比例降，输入一变输出就跟着变。' } },
    ok: '<p>和飞控一模一样的思想：测输出、和目标比、按差值调整。只不过飞控是用代码算，LDO 是用一个运放在模拟电路里实时算。模电课“放大电路中的反馈”那一章，讲的就是这类电路。</p>' + course('ana', '模拟电子技术：直流稳压电源 · 放大电路中的负反馈 · 电路分析：戴维南等效') },
  { sec: '定义与公式', title: '飞控怎么测电池电压', read: true, stage: 'chart', chart: CH_POWER, P: { voc: 3.9, ri: .06, im: 3 },
    body: '<p>ESP32 的 ADC 最高只能测 3.3 V 左右，而电池满电 4.2 V。原理图上用两个 100 kΩ 电阻分压，4.2 V 变成 2.1 V 再送进 ADC：</p><div class="eq">V_adc = V_bat × 100k / (100k + 100k) = V_bat / 2\nvbat = adc读数 × 2          // config.h: VBAT_DIVIDER 2.0</div><p>为什么用 100 kΩ 这么大的电阻？电流小、省电。代价是源阻抗高，ADC 内部的采样电容来不及充满，所以要在 ADC 引脚上并一个小电容“补货”。这是测控电路里信号调理的入门题。</p><p>固件每 50 圈读一次，再用 <code>vbat += 0.1·(新读数 − vbat)</code> 平滑一下。认出来了吗？又是一个一阶低通。</p>' + course('ana,mea', '电路分析：分压 · 测控电路：信号调理与 ADC 采样') }
] },
{ id: 'c13', title: '2 毫秒：把一切塞进一圈', tags: 'dig', sum: '所有东西每 2 毫秒跑一遍。I²C 要花多久、状态机怎么保证安全。', steps: [
  { sec: '动手', title: '一圈循环的时间账', stage: 'chart', chart: CH_LOOP, anim: true,
    body: '<p>前面所有的东西，都塞在 <code>loop()</code> 的一圈里，每 2 毫秒跑一次：读传感器、滤波、算姿态、两层 PID、混控、写 PWM。</p><p>其中最花时间的是用 I²C 读传感器。每个字节要 9 个时钟（8 位数据 + 1 位应答），读一次大约 18 个字节。</p>',
    ctrls: [{ sel: 'ic', l: '传感器总线', v: 400000, opts: [[100000, 'I²C 100 kHz'], [400000, 'I²C 400 kHz（固件）'], [1000000, 'SPI 1 MHz'], [10000000, 'SPI 10 MHz（MPU6500 支持）']] }],
    reads: function (S, P) { var u = loopBudget(P).reduce(function (s, r) { return s + r[1]; }, 0); return [R('用掉', (u / 2 * 100).toFixed(0) + '%'), R('还能跑多快', Math.floor(1000 / u) + ' Hz')]; },
    task: { kind: 'quiz', q: '400 kHz 的 I²C，读 18 个字节大约要多久？', opts: ['0.04 ms', '0.4 ms', '4 ms'], ans: 1, why: { 0: '18 × 9 = 162 个时钟，162 ÷ 400000 = 0.4 ms。少算了一个数量级。', 2: '那样一圈 2 ms 根本放不下。' } },
    ok: '<p>0.4 ms，占了一圈的五分之一。讲究的飞控会换成 SPI：琛光 E1 Mini 用的 MPU6500 就支持 SPI，速度能快几十倍。在上面切换一下总线看看。</p>' },
  { sec: '动手', title: '状态机：什么时候允许电机转', stage: 'chart', chart: CH_SM,
    body: '<p>飞控不是一上电就转电机的。它有四个状态，只有满足条件才会跳转。这是数电课里<b>有限状态机</b>的标准写法，也是飞控安全的核心（<code>main.cpp</code> 里的 <code>switch (state)</code>）。</p><p>用下面的按钮把四个状态都走一遍。</p>',
    ctrls: [{ btn: '拨开解锁开关', act: function (S, P, F) { smGo(F, 0, 1); } }, { btn: '拨回开关', act: function (S, P, F) { smGo(F, 1, 0) || smGo(F, 3, 0); } }, { btn: '遥控信号断了', act: function (S, P, F) { smGo(F, 1, 2); } }, { btn: '信号恢复', act: function (S, P, F) { smGo(F, 2, 1); } }, { btn: '等 3 秒', act: function (S, P, F) { smGo(F, 2, 0); } }, { btn: '撞树，翻了', act: function (S, P, F) { smGo(F, 1, 3) || smGo(F, 2, 3); } }],
    reads: function (S, P, F) { return [R('当前状态', SM.states[F.sm || 0]), R('到过', Object.keys(F.vis || {}).length + ' / 4')]; },
    task: { kind: 'check', goal: '四个状态都到过一次', fn: function (S, P, F) { return Object.keys(F.vis || {}).length >= 4; } },
    ok: '<p>注意“炸机”只能拨回开关才能离开，不会因为摆正了就自己重新转起来。状态机让每一种情况都有确定的行为，不会出现“摔了以后电机突然又满转”这种危险。</p>' + course('dig', '数字电路：时序逻辑与有限状态机 · 单片机：I²C / SPI 串行总线') },
  { sec: '定义与公式', title: '负数是怎么来的', read: true, stage: 'chart', chart: CH_LOOP, anim: true, P: { ic: 400000 },
    body: '<p>陀螺仪每个轴给两个字节，固件把它们拼成一个 16 位数：</p><div class="eq">int16_t r = (高字节 &lt;&lt; 8) | 低字节;\nfloat gx = r * 0.0174533 / 16.4;     // LSB → °/s → rad/s</div><p>放进 <code>int16_t</code> 以后，最高位就是符号位，这是<b>补码</b>：0xFFFF 是 −1，0x8000 是 −32768。往左转、往右转就这样区分出来。</p>' + course('dig', '数字电路：数制与补码 · 单片机：寄存器读写') }
] },
{ id: 'c14', title: '毕业：调一台你自己的飞机', tags: 'ctl,dsp,ana,dig,mea', sum: '强风、噪声、电池装歪全部打开，用前面学到的所有东西调参。然后看看除了无人机还能做什么。', steps: [
  { sec: '闯关', title: '强风挑战', stage: 'drone', sim: { mode: 'pid' }, P: { noise: 1 },
    body: '<p>阵风、陀螺仪噪声、电池装歪全部打开。用项目默认参数，阵风一来它会歪到 20° 左右。</p><p>把 P、I、D 和滤波都用上，让它在强风里 10 秒都不超过 12°。</p>',
    ctrls: [{ s: 'kp', l: 'Kp', min: .02, max: .4, step: .005, v: .12, f: function (v) { return v.toFixed(3); } }, { s: 'kd', l: 'Kd', min: 0, max: .06, step: .001, v: .02, f: function (v) { return v.toFixed(3); } }, { s: 'ki', l: 'Ki', min: 0, max: .6, step: .01, v: .15, f: function (v) { return v.toFixed(2); } }, { s: 'fc', l: '陀螺仪低通', min: 10, max: 250, step: 1, v: 80, f: function (v) { return v + ' Hz'; } }, { tog: 'gusts', l: '强风', v: 1, on: 1.5 }, { tog: 'offT', l: '电池装歪', v: 1 }],
    reads: function (S, P) { var m = S.maxAbs(Math.min(10, S.t)); return [R('最近 10 秒最大倾角', m.toFixed(1) + '°', m < 12 ? 'good' : 'bad'), R('电机抖动', S.jitter().toFixed(1) + '%'), R('相位裕度', fmt(pdMargin(P.kp, P.kd, P.fc).pm, 0) + '°')]; },
    task: { kind: 'check', goal: '强风和电池装歪都开着，连续 10 秒倾角不超过 12°', fn: function (S, P, F, hold) { return hold('g', P.gusts && P.off && Math.abs(S.th * D2) < 12 && !S.crashed) > 10; } },
    hints: ['Kp 和 Kd 一起加大，保持 ζ 在 0.7 到 1 之间（ζ = 0.7 时 Kd ≈ 0.043 × √Kp）。', '试试 Kp 0.25、Kd 0.03。', '增益加大后相位裕度会往下掉、电机抖动会变大，这就是“快”和“稳”的取舍，只要它不晃就行。'],
    ok: '<p>你刚才同时用上了：时域（超调、稳态误差）、阻尼比、积分、滤波器和相位裕度。这些就是你在五门课里分开学的东西，在一台飞机上合在一起。下一步看看还能用它们做什么。</p>' },
  { sec: '下一步', title: '课程对照表和下一个项目', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .25, kd: .03, ki: .2, gusts: 1, noise: 1 },
    body: '<h3>学到哪章，就去项目里看哪个文件</h3><div class="scroll"><table><tr><th>课</th><th>章节</th><th>项目里的位置</th></tr>' +
      [['ctl', '第 2 章 数学模型', 'sim/quadsim.py Params'], ['ctl', '第 3 章 时域 · PID', 'firmware/drone_fc/src/pid.h'], ['ctl', '第 5、7 章 频域、离散', 'config.h LOOP_HZ · 仿真实验 4、8'], ['ctl', '串级', 'main.cpp 角度环 + 角速度环'], ['dsp', '采样与混叠', 'imu.h 寄存器 0x1A'], ['dsp', 'IIR · 互补滤波', 'main.cpp 80 Hz 低通 · ahrs.h'], ['ana', '场效应管 · 稳压', '原理图 Q1–Q4、U3 · sim_circuit/'], ['dig', '计数器 · 状态机 · I²C', 'motors.h · main.cpp · imu.h'], ['mea', '标定 · 误差', 'imu.h calibrateGyro()']].map(function (r) { return '<tr><td>' + tag(r[0]) + '</td><td>' + r[1] + '</td><td><code>' + r[2] + '</code></td></tr>'; }).join('') +
      '</table></div><h3>除了无人机，还能做什么</h3><div class="cards">' +
      [['两轮自平衡小车', 'ctl,dsp,ana,mea', '约 150–250 元', '和无人机几乎同一套：倒立摆、串级 PID、互补滤波，再加 H 桥和编码器。摔了不坏，最适合先把调参练熟。'],
       ['磁悬浮小球', 'ana,mea,ctl', '约 80–120 元', '电磁铁吸住小磁铁，霍尔传感器测距离。对象天生不稳定，必须靠超前校正才能悬住，运放调理和 MOS 驱动全用上。'],
       ['数控直流电子负载', 'ana,mea,ctl', '约 80–150 元', '运放 + MOS + 采样电阻做恒流源，是模电负反馈的教科书电路。做好了正好拿来测电池内阻。'],
       ['Buck 降压数控电源', 'ana,ctl,dig', '约 60–120 元', 'PWM 开关、电感电容滤波、电压环补偿，会遇到波特图里真正的 II 型、III 型补偿。'],
       ['简易示波器 + 频谱仪', 'dsp,ana,dig', '约 60–100 元', '运放前端、抗混叠滤波、DMA 采样、FFT。混叠、窗函数、频谱泄漏都会摆在屏幕上。'],
       ['心电（ECG）采集板', 'mea,ana,dsp', '约 60–100 元', '仪表放大器、共模抑制、50 Hz 陷波、基线漂移高通，测控电路的核心全在里面。只用电池供电，不接市电和充电器。'],
       ['电子秤', 'mea,ana', '约 30–50 元', '应变片 + 惠斯通电桥 + 24 位 ADC，做标定和温漂补偿，一个周末能做完。'],
       ['PID 恒温箱 / 恒温烙铁', 'ctl,mea,ana', '约 50–100 元', '一阶惯性 + 纯滞后的对象，正好用 Ziegler–Nichols 整定法。'],
       ['无刷云台（FOC）', 'ctl,dsp,ana,dig', '约 150–300 元', '进阶：Clarke / Park 变换，电流环套速度环套位置环。适合做完无人机之后。']].map(function (p) { return '<div class="card"><h3>' + p[0] + '</h3><div class="meta">' + p[1].split(',').map(tag).join('') + '<span>' + p[2] + '</span></div><p>' + p[3] + '</p></div>'; }).join('') +
      '</div><p class="note">全国大学生电子设计竞赛逢单数年举办，下一届是 2027 年。它的控制类和测量类题目，基本就是上面这些的组合。</p>' }
] }
];

/* ---------- 学习页 ---------- */
var CUR = null, STEP = null, SIM = null, PV = {}, FLAGS = {}, TIMERS = {}, slow = false, frameDt = 0, dirty = true;
var canvas, g2d, hero = null;
function setP(k, v) { PV[k] = v; var el = document.getElementById('c_' + k); if (el) { el.value = v; var b = document.getElementById('v_' + k); if (b) b.textContent = ctrlFmt(k, v); } }
function ctrlFmt(k, v) { var c = (STEP.ctrls || []).filter(function (x) { return x.s === k; })[0]; return c ? c.f(c.log ? Math.pow(10, v) : v) : v; }
function hold(name, cond) { TIMERS[name] = cond ? (TIMERS[name] || 0) + frameDt : 0; return TIMERS[name]; }
function smGo(F, from, to) { var cur = F.sm || 0; if (cur !== from) return false; F.sm = to; F.vis = F.vis || { 0: true }; F.vis[to] = true; dirty = true; return true; }
var toastT = 0;
function toast(msg) { var el = $('#toast'); if (!el) return; el.textContent = msg; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(function () { el.style.display = 'none'; }, 3500); }

function openChapter(ci, si) {
  CUR = ci; store.last = { ch: ci, step: si }; save();
  app.innerHTML = '<main class="layout"><div class="stage" id="stage"><canvas id="cv"></canvas><div class="stage-tools" id="tools"></div><div class="manual" id="manual"></div></div>' +
    '<aside class="panel"><div class="lesson-head"><div class="lh-row"><button class="btn btn-ghost" id="home">← 首页</button><div class="lesson-title" id="ltitle"></div><button class="btn btn-ghost" id="tocb">目录</button></div><div class="step-dots" id="dots"></div><div class="sections" id="secs"></div></div>' +
    '<div class="lesson-scroll" id="scroll"></div><footer class="lesson-nav"><button class="btn" id="prev">上一步</button><span class="sp"></span><button class="btn-link" id="skip">先跳过</button><button class="btn btn-primary" id="next">下一步</button></footer></aside></main>';
  canvas = $('#cv'); g2d = canvas.getContext('2d');
  $('#home').onclick = renderHome; $('#tocb').onclick = showToc;
  new ResizeObserver(function () { sizeCanvas(); dirty = true; }).observe($('#stage'));
  sizeCanvas(); openStep(si);
}
function sizeCanvas() { if (!canvas) return; var r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1; canvas.width = Math.max(1, r.width * d); canvas.height = Math.max(1, r.height * d); g2d.setTransform(d, 0, 0, d, 0, 0); }
function showToc() {
  var sc = $('#scroll');
  sc.innerHTML = '<h2 class="step-title">目录</h2><ol class="toc">' + CHAPTERS.map(function (c, i) { var d = (store.done[c.id] || []).length; return '<li><button data-c="' + i + '" class="' + (i === CUR ? 'current' : '') + '"><span class="n">' + (i + 1) + '</span><span>' + c.title + '</span><span class="s">' + d + ' / ' + c.steps.length + '</span></button></li>'; }).join('') + '</ol><p class="note" style="margin-top:12px"><button class="btn" id="wbb">错题本</button></p>';
  sc.querySelectorAll('.toc button').forEach(function (b) { b.onclick = function () { openChapter(+b.dataset.c, 0); }; });
  $('#wbb').onclick = renderWrong;
}
function openStep(si) {
  var ch = CHAPTERS[CUR], st = ch.steps[si]; STEP = st; STEP._i = si; st._doneNow = false;
  store.last = { ch: CUR, step: si }; save();
  PV = {}; FLAGS = { vis: { 0: true } }; TIMERS = {}; slow = false; dirty = true;
  Object.keys(st.P || {}).forEach(function (k) { PV[k] = st.P[k]; });
  (st.ctrls || []).forEach(function (c) { if (c.s) PV[c.s] = c.log ? Math.pow(10, c.v) : c.v; if (c.sel) PV[c.sel] = c.v; if (c.tog) applyTog(c, c.v); });
  SIM = st.stage === 'drone' ? new Sim(st.sim || {}, PV) : null;
  if (SIM && (st.sim || {}).mode === 'off') SIM = null;
  $('#ltitle').textContent = '第 ' + (CUR + 1) + ' 章 · ' + ch.title;
  $('#dots').innerHTML = ch.steps.map(function (s, i) { return '<button class="dot' + (isDone(ch.id, i) ? ' done' : '') + (i === si ? ' current' : '') + '" data-i="' + i + '" title="第 ' + (i + 1) + ' 步：' + esc(s.title) + '" aria-label="第 ' + (i + 1) + ' 步：' + esc(s.title) + '"></button>'; }).join('');
  $('#dots').querySelectorAll('.dot').forEach(function (d) { d.onclick = function () { openStep(+d.dataset.i); }; });
  var secs = []; ch.steps.forEach(function (s) { if (secs.indexOf(s.sec) < 0) secs.push(s.sec); });
  $('#secs').innerHTML = secs.map(function (s) { return '<span class="' + (s === st.sec ? 'current' : '') + '">' + s + '</span>'; }).join('');
  // 画布工具
  var tools = $('#tools'); tools.innerHTML = '';
  if (SIM) {
    if (!st.sim.alt && st.sim.mode !== 'open') addTool('推一下', function () { SIM.push(); });
    addTool('重来', function () { SIM.reset(true); SIM.flags = {}; TIMERS = {}; });
  }
  var man = $('#manual'); man.innerHTML = '';
  if (st.manual) {
    ['←', '→'].forEach(function (lab, k) {
      var b = document.createElement('button'); b.className = 'btn'; b.textContent = lab; b.setAttribute('aria-label', k ? '向右推' : '向左推');
      var on = function (e) { e.preventDefault(); SIM.man = k ? -1 : 1; b.classList.add('on'); }, off = function () { SIM.man = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
      man.appendChild(b);
    });
  }
  // 讲解
  var sc = $('#scroll'), done = isDone(ch.id, si);
  var html = '<article><div class="step-kicker"><span>第 ' + (si + 1) + ' / ' + ch.steps.length + ' 步</span><span>·</span><span>' + st.sec + '</span></div><h2 class="step-title">' + st.title + '</h2><div class="step-body">' + st.body + '</div>';
  if (st.ctrls) html += '<div class="ctrls" id="ctrls"></div>';
  if (st.reads) html += '<div class="reads" id="reads"></div>';
  if (st.task && st.task.kind === 'check') html += '<p class="task-line" id="taskline"><span class="goal">任务：</span>' + st.task.goal + (done ? '<br><span style="color:var(--i)">✓ 之前完成过，可以直接下一步</span>' : '') + '</p>';
  if (st.task && st.task.kind === 'quiz') html += '<p class="quiz-q">' + st.task.q + '</p><div class="quiz" id="quiz"></div><p class="feedback wrong" id="fb" hidden></p>';
  if (st.task && st.task.kind === 'ex') html += '<div class="exbox" id="exbox"></div>';
  html += '<div id="succ"></div>';
  if (st.hints) html += '<div class="hints" id="hints"><button class="btn btn-ghost" id="hintb">要一个提示</button></div>';
  html += '<div id="toast" class="note" style="display:none"></div></article>';
  sc.innerHTML = html; sc.scrollTop = 0;
  if (st.ctrls) buildCtrls(st.ctrls);
  if (st.task && st.task.kind === 'quiz') buildQuiz(st.task, ch, si);
  if (st.task && st.task.kind === 'ex') buildEx(st.task, ch, si);
  if (st.hints) { var hn = 0; $('#hintb').onclick = function () { var p = document.createElement('p'); p.className = 'hint-item'; p.textContent = '提示 ' + (hn + 1) + '：' + st.hints[hn]; $('#hints').insertBefore(p, $('#hintb')); hn++; if (hn >= st.hints.length) $('#hintb').remove(); }; }
  if (st.read || !st.task) complete();
  else if (done && st.ok) showSuccess(false);
  updateNav();
  $('#prev').onclick = function () { if (si > 0) openStep(si - 1); else if (CUR > 0) openChapter(CUR - 1, CHAPTERS[CUR - 1].steps.length - 1); };
  $('#next').onclick = goNext; $('#skip').onclick = goNext;
}
function goNext() { var ch = CHAPTERS[CUR], si = STEP._i; if (si < ch.steps.length - 1) openStep(si + 1); else if (CUR < CHAPTERS.length - 1) openChapter(CUR + 1, 0); else renderHome(); }
function updateNav() {
  var ch = CHAPTERS[CUR], si = STEP._i, ok = isDone(ch.id, si), last = si === ch.steps.length - 1;
  $('#prev').disabled = CUR === 0 && si === 0;
  $('#next').disabled = !ok; $('#skip').hidden = ok;
  $('#next').textContent = last ? (CUR < CHAPTERS.length - 1 ? '下一章 →' : '回到首页') : '下一步';
  $('#dots').querySelectorAll('.dot').forEach(function (d, i) { d.classList.toggle('done', isDone(ch.id, i)); });
}
function addTool(label, fn) { var b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = fn; $('#tools').appendChild(b); }
function applyTog(c, on) {
  if (c.tog === 'slow') { slow = !!on; return; }
  if (c.tog === 'offT') { PV.off = on ? .015 : 0; return; }
  PV[c.tog] = on ? (c.on || 1) : 0;
}
function buildCtrls(list) {
  var box = $('#ctrls'), row = null;
  list.forEach(function (c) {
    if (c.s) {
      var lab = document.createElement('label');
      lab.innerHTML = '<span>' + c.l + ' <b id="v_' + c.s + '">' + c.f(c.log ? Math.pow(10, c.v) : c.v) + '</b></span><input type="range" id="c_' + c.s + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + c.v + '">';
      box.appendChild(lab);
      lab.querySelector('input').addEventListener('input', function (e) { var v = +e.target.value, val = c.log ? Math.pow(10, v) : v; PV[c.s] = val; $('#v_' + c.s).textContent = c.f(val); FLAGS['moved_' + c.s] = true; if (STEP.onInput) STEP.onInput(c.s, PV, FLAGS); dirty = true; });
    } else if (c.sel) {
      var l2 = document.createElement('label');
      l2.innerHTML = '<span>' + c.l + '</span><select id="c_' + c.sel + '">' + c.opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === c.v ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
      box.appendChild(l2);
      l2.querySelector('select').addEventListener('change', function (e) { PV[c.sel] = +e.target.value; FLAGS['moved_' + c.sel] = true; if (STEP.onInput) STEP.onInput(c.sel, PV, FLAGS); dirty = true; });
    } else {
      if (!row) { row = document.createElement('div'); row.className = 'btnrow'; box.appendChild(row); }
      var b = document.createElement('button'); b.className = 'btn';
      if (c.tog) {
        var on = !!c.v; b.textContent = c.l; b.setAttribute('aria-pressed', on);
        b.onclick = function () { on = !on; b.setAttribute('aria-pressed', on); applyTog(c, on); if (on) FLAGS[c.tog] = true; FLAGS['moved_' + c.tog] = true; if (STEP.onInput) STEP.onInput(c.tog, PV, FLAGS); dirty = true; };
      } else { b.textContent = c.btn; b.onclick = function () { c.act(SIM, PV, FLAGS); dirty = true; }; }
      row.appendChild(b);
    }
  });
}
function buildEx(t, ch, si) {
  var box = $('#exbox'), solved = isDone(ch.id, si), k = 0;
  function addPart(i, pre) {
    var p = t.parts[i], d = document.createElement('div'); d.className = 'ex-part';
    d.innerHTML = '<p class="quiz-q"><span class="ex-no">' + (i + 1) + '/' + t.parts.length + '</span> ' + p.q + '</p><div class="quiz"></div><p class="feedback wrong" hidden></p><p class="ex-reveal" hidden></p>';
    box.appendChild(d);
    var qz = d.querySelector('.quiz'), fb = d.querySelector('.feedback'), rv = d.querySelector('.ex-reveal'), over = false;
    if (p.num !== undefined) {
      qz.className = 'numin';
      qz.innerHTML = '<input type="number" step="any" inputmode="decimal" placeholder="填一个数" aria-label="答案"' + (pre ? ' value="' + p.num + '" disabled' : '') + '><span class="unit">' + (p.unit || '') + '</span><button class="btn btn-primary">核对</button>';
      var inp = qz.querySelector('input'), btn = qz.querySelector('button');
      var finishN = function () { over = true; fb.hidden = true; inp.disabled = true; btn.remove(); inp.classList.add('right'); if (p.reveal) { rv.hidden = false; rv.innerHTML = p.reveal; } };
      if (pre) { finishN(); return; }
      var check = function () {
        if (over || inp.value === '') return; var v = +inp.value;
        if (Math.abs(v - p.num) <= p.tol) { finishN(); if (i < t.parts.length - 1) addPart(i + 1, false); else complete(); }
        else {
          var msg = (p.diag && p.diag(v)) || (v > p.num ? '偏大了，再算一遍。' : '偏小了，再算一遍。');
          fb.hidden = false; fb.textContent = msg; inp.classList.add('wrong'); setTimeout(function () { inp.classList.remove('wrong'); }, 600);
          store.wrong.unshift({ ch: CUR + 1, title: STEP.title, q: p.q.replace(/<[^>]+>/g, ''), yours: String(v) + ' ' + (p.unit || ''), a: String(p.num) + ' ' + (p.unit || ''), why: msg, time: Date.now() });
          store.wrong = store.wrong.slice(0, 60); save();
        }
      };
      btn.onclick = check; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
      return;
    }
    qz.innerHTML = p.opts.map(function (o, j) { return '<button class="quiz-option' + (pre && j === p.ans ? ' right' : '') + '" data-i="' + j + '"><span class="quiz-letter">' + 'ABCD'[j] + '</span><span>' + o + '</span></button>'; }).join('');
    function finish() { over = true; fb.hidden = true; if (p.reveal) { rv.hidden = false; rv.innerHTML = p.reveal; } }
    if (pre) { finish(); return; }
    qz.querySelectorAll('.quiz-option').forEach(function (b) {
      b.onclick = function () {
        if (over) return; var j = +b.dataset.i;
        if (j === p.ans) { b.className = 'quiz-option right'; finish(); if (i < t.parts.length - 1) addPart(i + 1, false); else complete(); }
        else {
          b.className = 'quiz-option wrong'; fb.hidden = false; fb.textContent = (p.why && p.why[j]) || '再算一遍。';
          store.wrong.unshift({ ch: CUR + 1, title: STEP.title, q: p.q.replace(/<[^>]+>/g, ''), yours: p.opts[j].replace(/<[^>]+>/g, ''), a: p.opts[p.ans].replace(/<[^>]+>/g, ''), why: fb.textContent, time: Date.now() });
          store.wrong = store.wrong.slice(0, 60); save();
        }
      };
    });
  }
  if (solved) t.parts.forEach(function (_, i) { addPart(i, true); }); else addPart(0, false);
}
function buildQuiz(t, ch, si) {
  var box = $('#quiz'), fb = $('#fb'), solved = isDone(ch.id, si);
  box.innerHTML = t.opts.map(function (o, i) { return '<button class="quiz-option' + (solved && i === t.ans ? ' right' : '') + '" data-i="' + i + '"><span class="quiz-letter">' + 'ABCD'[i] + '</span><span>' + o + '</span></button>'; }).join('');
  box.querySelectorAll('.quiz-option').forEach(function (b) {
    b.onclick = function () {
      var i = +b.dataset.i;
      if (i === t.ans) { b.className = 'quiz-option right'; fb.hidden = true; complete(); }
      else {
        b.className = 'quiz-option wrong'; fb.hidden = false; fb.textContent = (t.why && t.why[i]) || '再想想。';
        store.wrong.unshift({ ch: CUR + 1, title: STEP.title, q: t.q.replace(/<[^>]+>/g, ''), yours: t.opts[i].replace(/<[^>]+>/g, ''), a: t.opts[t.ans].replace(/<[^>]+>/g, ''), why: fb.textContent, time: Date.now() });
        store.wrong = store.wrong.slice(0, 60); save();
      }
    };
  });
}
function complete() {
  var ch = CHAPTERS[CUR], si = STEP._i, was = isDone(ch.id, si);
  markDone(ch.id, si); updateNav();
  if (STEP.ok && !$('#succ').innerHTML) showSuccess(!was);
}
function showSuccess(fresh) {
  $('#succ').innerHTML = '<div class="success" role="status"><span class="success-icon">✓</span><div>' + STEP.ok + '</div></div>';
  if (fresh) { var s = $('#succ'); if (s.scrollIntoView) s.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  var tl = $('#taskline'); if (tl && fresh) tl.innerHTML = '<span class="goal">任务完成 ✓</span> ' + STEP.task.goal;
}

/* ---------- 动画循环 ---------- */
var lastT = performance.now(), readT = 0;
function frame(now) {
  var dt = Math.min(.05, (now - lastT) / 1000); lastT = now; frameDt = dt;
  if (CUR !== null && canvas && document.body.contains(canvas)) {
    var W = canvas.clientWidth, H = canvas.clientHeight;
    if (SIM) {
      SIM.advance(dt * (slow ? .5 : 1));
      if (STEP.tick) STEP.tick(SIM, PV, FLAGS);
      g2d.clearRect(0, 0, W, H); drawDrone(g2d, W, H, SIM);
    } else if (STEP.chart && (dirty || STEP.anim)) {
      g2d.fillStyle = col('surface'); g2d.fillRect(0, 0, W, H); STEP.chart(g2d, W, H, PV, FLAGS); dirty = false;
    }
    if (STEP.task && STEP.task.kind === 'check' && !STEP._doneNow) {
      if (STEP.task.fn(SIM, PV, FLAGS, hold)) { STEP._doneNow = true; complete(); }
    }
    readT += dt;
    if (STEP.reads && readT > .12) { readT = 0; var el = $('#reads'); if (el) el.innerHTML = STEP.reads(SIM, PV, FLAGS).map(function (r) { return '<div>' + r[0] + '<b class="' + r[2] + '">' + r[1] + '</b></div>'; }).join(''); }
  }
  if (hero && document.body.contains(hero.cv)) {
    var hc = hero.cv, hw = hc.clientWidth, hh = hc.clientHeight, d = devicePixelRatio || 1;
    if (hc.width !== Math.round(hw * d)) { hc.width = hw * d; hc.height = hh * d; }
    var hg = hc.getContext('2d'); hg.setTransform(d, 0, 0, d, 0, 0);
    hero.sim.advance(dt); hero.t += dt; if (hero.t > 3.2) { hero.t = 0; hero.sim.push(); }
    hg.clearRect(0, 0, hw, hh); drawDrone(hg, hw, hh, hero.sim);
  }
  requestAnimationFrame(frame);
}
document.addEventListener('keydown', function (e) {
  if (!SIM || !STEP || !STEP.manual) return;
  if (e.key === 'ArrowLeft') { SIM.man = 1; e.preventDefault(); } if (e.key === 'ArrowRight') { SIM.man = -1; e.preventDefault(); }
});
document.addEventListener('keyup', function (e) { if (SIM && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) SIM.man = 0; });

/* ---------- 首页 ---------- */
function renderHome() {
  CUR = null; canvas = null; SIM = null; STEP = null;
  var any = Object.keys(store.done).some(function (k) { return store.done[k].length; }), last = store.last || { ch: 0, step: 0 };
  var feats = [['01', '先猜，再看', '四轴里反直觉的东西很多：Kp 越大越晃、滤得越干净越不稳。先凭直觉选一个答案，再让飞机飞给你看。'], ['02', '你来当飞控', '先自己按方向键稳住飞机，再一步步把 P、D、I、滤波交给电脑。每加一样东西，都能看到它解决了什么问题。'], ['03', '一步只讲一件事', '每一步一个任务：调滑块、推一下、选一个答案。完成了才往下走，卡住了随时点提示。'], ['04', '每章挂一门课', '自控、DSP、模电、数电、测控，每一步都标出是哪门课的哪一章，做错的题自动记进错题本。']];
  app.innerHTML = '<div class="home"><div class="topbar"><span class="brand">飞控，看得见</span><button class="btn" id="wbh">错题本' + (store.wrong.length ? '（' + store.wrong.length + '）' : '') + '</button></div>' +
    '<section class="hero"><div><p class="eyebrow">交互式教程 · 用一台小四轴串起五门课</p><h1 class="hero-title">让飞控<br><em>看得见</em></h1><p class="hero-lede">你学的自动控制原理、数字信号处理、模电、数电、传感器，全都装在一台 45 克的小四轴里。在这里，你先亲手试着让它别翻，再一步步把 PID、滤波、传感器和电路加上去，看懂每一样东西为什么在那儿。</p>' +
    '<button class="cta" id="start">' + (any ? '继续学习：第 ' + (last.ch + 1) + ' 章 · 第 ' + (last.step + 1) + ' 步' : '开始学习') + ' <span aria-hidden="true">→</span></button><p class="hero-note">不需要注册，进度自动保存在这台设备的浏览器里。参数来自你项目里的 ESP32 飞控固件，琛光 E1 Mini 是同一套架构。</p></div>' +
    '<figure class="hero-visual"><canvas id="herocv"></canvas><figcaption>阵风每隔几秒推它一下，PID 每 2 毫秒把它拉回来</figcaption></figure></section>' +
    '<section aria-label="学习方式" class="features">' + feats.map(function (f) { return '<article class="feature"><span class="feature-no">' + f[0] + '</span><h3>' + f[1] + '</h3><p>' + f[2] + '</p></article>'; }).join('') + '</section>' +
    (typeof ACTS !== 'undefined' ? '<section><div class="chapters-head"><h2>一条主线：从一台会翻的飞机，到稳稳悬停</h2><span class="hero-note">每一章都从上一章解决不了的问题开始</span></div><ol class="acts">' + ACTS.map(function (x, i) { var first = CHAPTERS.findIndex(function (c) { return x.ids.indexOf(c.id) >= 0; }), last = first + x.ids.length; return '<li><em>第 ' + (i + 1) + ' 段 · 第 ' + (first + 1) + (last - 1 > first ? '~' + last : '') + ' 章</em><b>' + x.t + '</b><span>' + x.q + '</span></li>'; }).join('') + '</ol></section>' : '') +
    (typeof SPEC_TABLE === 'function' ? '<section><div class="chapters-head"><h2>本机参数表</h2><span class="hero-note">全课只用这一台飞机，所有章节的数都以这张表为准</span></div><div class="scroll spec">' + SPEC_TABLE() + '</div></section>' : '') +
    '<section><div class="chapters-head"><h2>' + CHAPTERS.length + ' 章，从让它飘起来到毕业挑战</h2><span class="hero-note">前面的章节是后面的基础，建议按顺序学</span></div><ol class="ch-list">' +
    CHAPTERS.map(function (c, i) { var d = (store.done[c.id] || []).length, n = c.steps.length; return '<li><button class="ch-card" data-c="' + i + '"><span class="ch-num">' + (i + 1) + '</span><span class="ch-title">' + c.title + '</span><span class="ch-sum">' + c.sum + '</span><span class="ch-meta">' + c.tags.split(',').map(tag).join('') + '<span class="ch-bar"><i style="width:' + (d / n * 100) + '%"></i></span>' + d + ' / ' + n + '</span></button></li>'; }).join('') + '</ol></section></div>';
  $('#start').onclick = function () { openChapter(last.ch || 0, last.step || 0); };
  $('#wbh').onclick = renderWrong;
  app.querySelectorAll('.ch-card').forEach(function (b) { b.onclick = function () { var i = +b.dataset.c, ch = CHAPTERS[i], s = 0; while (s < ch.steps.length - 1 && isDone(ch.id, s)) s++; openChapter(i, s); }; });
  hero = { cv: $('#herocv'), sim: new Sim({ mode: 'pid', scopeLim: 30 }, { kp: .12, kd: .02, ki: .15, turb: .0006 }), t: 1.5 };
  window.scrollTo(0, 0);
}
function renderWrong() {
  CUR = null; canvas = null; SIM = null; STEP = null; hero = null;
  app.innerHTML = '<div class="wb"><button class="btn" id="back">← 首页</button><h2 style="margin:16px 0 4px">错题本</h2>' +
    (store.wrong.length ? '<button class="btn-link" id="clr">清空</button>' + store.wrong.map(function (e) { return '<div class="wb-item"><div class="hero-note">第 ' + e.ch + ' 章 · ' + esc(e.title) + '</div><p><b>' + esc(e.q) + '</b></p><p>你的答案：<span class="bad">' + esc(e.yours) + '</span>　正确答案：<span class="ok">' + esc(e.a) + '</span></p><p class="hero-note" style="margin:0">' + esc(e.why) + '</p></div>'; }).join('') : '<p class="note">还没有错题。各章里的选择题做错了，会自动记在这里。</p>') + '</div>';
  $('#back').onclick = renderHome; var c = $('#clr'); if (c) c.onclick = function () { store.wrong = []; save(); renderWrong(); };
}
new MutationObserver(function () { dirty = true; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
var hm = /^#c(\d+)-(\d+)$/.exec(location.hash);
if (hm && CHAPTERS[hm[1] - 1]) openChapter(hm[1] - 1, Math.min(hm[2] - 1, CHAPTERS[hm[1] - 1].steps.length - 1)); else renderHome();
requestAnimationFrame(frame);
})();
