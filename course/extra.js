/* ===================== 扩充：新图表 ===================== */
var CH_MIX = function (g, W, H, P) {
  var r = mixer(P.mthr, P.mr, P.mp, P.my, P.desat), cx = W / 2, cy = H * 0.42, L = Math.min(W, H) * 0.26;
  var pos = [[1, 1], [1, -1], [-1, 1], [-1, -1]]; // M1 右后, M2 右前, M3 左后, M4 左前（x 右，y 前为负）
  var names = ['M1 右后 · 顺时针', 'M2 右前 · 逆时针', 'M3 左后 · 逆时针', 'M4 左前 · 顺时针'];
  g.strokeStyle = col('text'); g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - L, cy - L); g.lineTo(cx + L, cy + L); g.moveTo(cx + L, cy - L); g.lineTo(cx - L, cy + L); g.stroke();
  g.fillStyle = col('w'); roundRect(g, cx - 28, cy - 18, 56, 36, 8); g.fill();
  g.fillStyle = col('j'); g.beginPath(); g.moveTo(cx, cy - L * 1.25); g.lineTo(cx - 10, cy - L * 1.05); g.lineTo(cx + 10, cy - L * 1.05); g.fill();
  g.font = '13px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = col('j'); g.fillText('机头', cx, cy - L * 1.3);
  pos.forEach(function (p, i) {
    var x = cx + p[0] * L, y = cy + p[1] * L, raw = r.raw[i], out = r.out[i], R0 = Math.min(46, L * 0.42);
    g.fillStyle = col('surface-2'); g.beginPath(); g.arc(x, y, R0, 0, 7); g.fill();
    var bad = raw > 1.001 || raw < -0.001;
    g.fillStyle = bad ? ca('j', .5) : ca('result', .55); g.beginPath(); g.moveTo(x, y); g.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + out * Math.PI * 2); g.fill();
    g.strokeStyle = bad ? col('j') : col('border'); g.lineWidth = 2; g.beginPath(); g.arc(x, y, R0, 0, 7); g.stroke();
    g.fillStyle = col('text'); g.font = '700 16px system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillText(Math.round(raw * 100) + '%', x, y);
    g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); g.fillText(names[i], x, p[1] > 0 ? y + R0 + 18 : y - R0 - 10);
  });
  g.textBaseline = 'alphabetic';
  var rows = [['想要的横滚', P.mr, r.roll], ['想要的俯仰', P.mp, r.pitch], ['想要的偏航', P.my, r.yaw]], y0 = H * 0.82;
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left';
  rows.forEach(function (row, i) {
    var y = y0 + i * 24, ok = Math.abs(row[1] - row[2]) < .005;
    g.fillStyle = col('text-muted'); g.fillText(row[0] + ' ' + (row[1] * 100).toFixed(0) + '%', 16, y);
    g.fillStyle = ok ? col('i') : col('j'); g.fillText('实际得到 ' + (row[2] * 100).toFixed(0) + '%' + (ok ? '' : '（打折了）'), Math.min(220, W * .45), y);
  });
};
function rotM(roll, pitch, yaw) {
  var a = roll / D2, b = pitch / D2, c = yaw / D2, ca_ = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [[cc * cb, cc * sb * sa - sc * ca_, cc * sb * ca_ + sc * sa], [sc * cb, sc * sb * sa + cc * ca_, sc * sb * ca_ - cc * sa], [-sb, cb * sa, cb * ca_]];
}
function quatOf(roll, pitch, yaw) {
  var cr = Math.cos(roll / D2 / 2), sr = Math.sin(roll / D2 / 2), cp = Math.cos(pitch / D2 / 2), sp = Math.sin(pitch / D2 / 2), cy = Math.cos(yaw / D2 / 2), sy = Math.sin(yaw / D2 / 2);
  return [cr * cp * cy + sr * sp * sy, sr * cp * cy - cr * sp * sy, cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy];
}
var CH_ATT = function (g, W, H, P) {
  var M = rotM(P.roll, P.pitch, P.yaw), cx = W / 2, cy = H * 0.5, S = Math.min(W, H) * 0.3;
  function pr(v) { var x = v[0], y = v[1], z = v[2]; return [cx + (x * 0.87 - y * 0.87) * S, cy + ((x + y) * 0.5 - z) * S]; } // x 前, y 右, z 上
  function rot(v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; }
  function line(a, b, c, w, dash) { var p = pr(a), q = pr(b); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); }
  var O = [0, 0, 0];
  [[1.4, 0, 0, '北（前）'], [0, 1.4, 0, '东（右）'], [0, 0, 1.2, '上']].forEach(function (a) { line(O, a, col('border'), 1.5, [5, 5]); var p = pr(a); g.fillStyle = col('text-muted'); g.font = '13px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(a[3], p[0], p[1] - 6); });
  var arms = [[.7, .7, 0], [.7, -.7, 0], [-.7, .7, 0], [-.7, -.7, 0]];
  arms.forEach(function (a, i) { var e = rot(a); line(O, e, i < 2 ? col('j') : col('text'), 6); var p = pr(e); g.fillStyle = col('surface-2'); g.strokeStyle = col('text-muted'); g.lineWidth = 2; g.beginPath(); g.ellipse(p[0], p[1], S * .22, S * .09, 0, 0, 7); g.fill(); g.stroke(); });
  var up = rot([0, 0, .8]); line(O, up, col('result'), 4); var pu = pr(up); g.fillStyle = col('result'); g.font = '600 13px system-ui,sans-serif'; g.fillText('推力方向', pu[0], pu[1] - 8);
  var nose = rot([1.1, 0, 0]); line(O, nose, col('j'), 2, [3, 3]); var pn = pr(nose); g.fillStyle = col('j'); g.fillText('机头', pn[0], pn[1] - 6);
  if (Math.abs(P.pitch) > 85) { g.fillStyle = col('j'); g.font = '700 18px "Noto Serif SC",serif'; g.textAlign = 'center'; g.fillText('万向节锁：横滚和偏航在绕同一根轴转', cx, 34); }
};
var CH_KAL = function (g, W, H, P) {
  var o = kalmanRun(P.kq, P.kr, { kc: 3 }), h1 = Math.round(H * .66);
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: 12, y0: -35, y1: 35, xl: '时间 / s', yl: '角度 / °', series: [{ x: o.t, y: o.cf, c: col('mea'), w: 1.4, a: .8 }, { x: o.t, y: o.tru, c: col('text'), w: 1.5, dash: [6, 4] }, { x: o.t, y: o.kf, c: col('dsp'), w: 2.4 }] });
  legend(g, 60, 15, [['真实角度', col('text')], ['互补滤波（k=3）', col('mea')], ['卡尔曼滤波', col('dsp')]]);
  plot(g, { x: 0, y: h1 + 4, w: W, h: H - h1 - 4 }, { x0: 0, x1: 12, y0: 0, y1: Math.max(.1, Math.min(1, Math.max.apply(null, o.kg.slice(5)) * 1.2)), xl: '时间 / s', yl: '卡尔曼增益 K', yf: function (v) { return v.toFixed(2); }, series: [{ x: o.t, y: o.kg, c: col('dsp'), w: 2 }] });
  return o;
};
function fft(re, im) {
  var n = re.length, i, j = 0;
  for (i = 1; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (var len = 2; len <= n; len <<= 1) { var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (var k = 0; k < len / 2; k++) { var ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k + len / 2] = re[i + k] - ar; im[i + k + len / 2] = im[i + k] - ai; re[i + k] += ar; im[i + k] += ai; var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
}
function fmOf(P) { return 70 + P.fthr * 140; }
var CH_FFT = function (g, W, H, P) {
  var N = 1024, fs = 1000, fm = fmOf(P), r = rng(41), re = [], im = [], tx = [], ty = [];
  for (var n = 0; n < N; n++) {
    var t = n / fs, v = 2 * Math.sin(2 * Math.PI * 3 * t) + .35 * Math.sin(2 * Math.PI * fm * t + .4) + 1.0 * Math.sin(2 * Math.PI * 2 * fm * t + 1.1) + .25 * Math.sin(2 * Math.PI * 3 * fm * t) + gaussOf(r) * .3;
    var w = P.hann ? 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1)) : 1;
    re.push(v * w); im.push(0); if (n < 200) { tx.push(t * 1000); ty.push(v); }
  }
  fft(re, im);
  var fx = [], fy = []; for (var k = 1; k < N / 2; k++) { fx.push(k * fs / N); fy.push(20 * Math.log10(Math.hypot(re[k], im[k]) / N * 2 + 1e-6)); }
  var h1 = Math.round(H * .34);
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: 200, y0: -4, y1: 4, xl: '时间 / ms', yl: '陀螺仪原始数据', series: [{ x: tx, y: ty, c: col('text-muted'), w: 1.3 }] });
  plot(g, { x: 0, y: h1 + 8, w: W, h: H - h1 - 8 }, { x0: 0, x1: 500, y0: -70, y1: 10, xl: '频率 / Hz', yl: '频谱 / dB', series: [{ x: fx, y: fy, c: col('dsp'), w: 1.6 }], vl: [{ x: P.fn, c: col('k'), dash: [] }],
    after: function (g2, X, Y, m) { g2.fillStyle = col('k'); g2.font = '600 13px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('陷波器 ' + P.fn + ' Hz', Math.min(X(P.fn) + 6, m.r - 110), m.t + 18); } });
  legend(g, 60, 15, [['看起来乱糟糟，频谱里却一清二楚', col('text-muted')]]);
};
var CH_SYSID = function (g, W, H, P) {
  var d = sysidData(), mx = [], my = [];
  for (var i = 0; i <= 300; i++) { var t = i / 1000; mx.push(t * 1000); my.push(t < .02 ? 0 : .6 * P.sk * (1 - Math.exp(-(t - .02) / P.st))); }
  var tauLine = (0.02 + P.st) * 1000;
  plot(g, { x: 0, y: 30, w: W, h: H - 30 }, { x0: 0, x1: 300, y0: -2000, y1: 32000, xl: '时间 / ms', yl: '电机转速 / rpm', yf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; },
    dots: d.t.map(function (t, i) { return { x: t * 1000, y: d.y[i], c: col('text-muted'), r: 2.5 }; }), series: [{ x: mx, y: my, c: col('k'), w: 2.5 }], vl: [{ x: tauLine, c: col('i') }], hl: [{ y: .6 * P.sk * .632, c: col('i') }],
    after: function (g2, X, Y, m) { g2.fillStyle = col('i'); g2.font = '13px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('t = τ 时到达 63%', X(tauLine) + 6, m.b - 10); } });
  legend(g, 60, 15, [['测量数据（转速计）', col('text-muted')], ['你的模型', col('k')]]);
};
function ssGains(P) { var wn = P.wn, z = P.zeta; return { k1: wn * wn / B, k2: 2 * z * wn / B, wn: wn, z: z }; }
function lqrGains(P) { var qr = Math.pow(10, P.lq), k1 = Math.sqrt(qr), k2 = Math.sqrt(2 * k1 / B), wn = Math.sqrt(B * k1); return { k1: k1, k2: k2, wn: wn, z: B * k2 / (2 * wn) }; }
function step2(z, wn, t) { if (z < 1) { var wd = wn * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + z / Math.sqrt(1 - z * z) * Math.sin(wd * t)); } if (z === 1) return 1 - Math.exp(-wn * t) * (1 + wn * t); var a = wn * (z - Math.sqrt(z * z - 1)), b = wn * (z + Math.sqrt(z * z - 1)); return 1 - (b * Math.exp(-a * t) - a * Math.exp(-b * t)) / (b - a); }
var CH_SS = function (g, W, H, P) {
  var G = P.lqr ? lqrGains(P) : ssGains(P), wide = W > 560, pw = wide ? W * .42 : W, ph = wide ? H : H * .48;
  var re = -G.z * G.wn, imv = G.z < 1 ? G.wn * Math.sqrt(1 - G.z * G.z) : 0, poles = G.z < 1 ? [[re, imv], [re, -imv]] : [[-G.wn * (G.z - Math.sqrt(G.z * G.z - 1)), 0], [-G.wn * (G.z + Math.sqrt(G.z * G.z - 1)), 0]];
  var lim = 60;
  plot(g, { x: 0, y: 26, w: pw, h: ph - 26 }, { x0: -lim * 1.4, x1: lim * .4, y0: -lim, y1: lim, xl: '实部', yl: '闭环极点', series: [], vl: [{ x: 0, c: col('text'), dash: [] }], hl: [{ y: 0, c: col('text-muted'), dash: [] }], dots: poles.map(function (p) { return { x: Math.max(-lim * 1.4, p[0]), y: p[1], c: col('j'), r: 7 }; }),
    after: function (g2, X, Y) { g2.strokeStyle = ca('i', .6); g2.setLineDash([4, 4]); g2.beginPath(); g2.moveTo(X(0), Y(0)); g2.lineTo(X(-lim * 1.4), Y(lim * 1.4)); g2.moveTo(X(0), Y(0)); g2.lineTo(X(-lim * 1.4), Y(-lim * 1.4)); g2.stroke(); g2.setLineDash([]); g2.fillStyle = col('i'); g2.font = '13px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('ζ = 0.707 的线', X(-lim * 1.1), Y(lim * .85)); } });
  var tx = [], ty = []; for (var i = 0; i <= 300; i++) { var t = i / 300 * .8; tx.push(t); ty.push(step2(G.z, G.wn, t) * 20); }
  plot(g, wide ? { x: pw, y: 26, w: W - pw, h: H - 26 } : { x: 0, y: ph, w: W, h: H - ph }, { x0: 0, x1: .8, y0: -2, y1: 30, xl: '时间 / s', yl: '角度阶跃 20° 的响应', series: [{ x: tx, y: tx.map(function () { return 20; }), c: col('text'), w: 1.4, dash: [6, 4] }, { x: tx, y: ty, c: col('k'), w: 2.5 }] });
};
var CH_OPAMP = function (g, W, H, P) {
  var Rs = P.rs / 1000, G = P.og, tx = [], iy = [], vy = [], clip = false;
  for (var n = 0; n <= 600; n++) { var t = n / 600 * 1.2, I = 3 + 5 * (Math.sin(2 * Math.PI * 1.2 * t) > .55 ? 1 : 0) * Math.min(1, ((t * 1.2) % 1) * 12) + .4 * Math.sin(2 * Math.PI * 9 * t); var v = I * Rs * G; if (v > 3.3) { v = 3.3; clip = true; } tx.push(t); iy.push(I); vy.push(v); }
  var h1 = Math.round(H * .45);
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: 1.2, y0: 0, y1: 9, yl: '电机总电流 / A', series: [{ x: tx, y: iy, c: col('k'), w: 2 }] });
  plot(g, { x: 0, y: h1, w: W, h: H - h1 }, { x0: 0, x1: 1.2, y0: 0, y1: 4, xl: '时间 / s', yl: '运放输出（进 ADC）/ V', series: [{ x: tx, y: vy, c: clip ? col('j') : col('ana'), w: 2.2 }], hl: [{ y: 3.3, c: col('j') }],
    after: function (g2, X, Y, m) { g2.fillStyle = col('j'); g2.font = '13px system-ui,sans-serif'; g2.textAlign = 'right'; g2.fillText('ADC 上限 3.3 V' + (clip ? '：削顶了！' : ''), m.r - 4, Y(3.3) - 8); } });
  legend(g, 60, 15, [['采样电阻 → 同相放大 → ADC', col('text-muted')]]);
};
function opampInfo(P) { var RG = P.rs / 1000 * P.og; return { full: 3.3 / RG, res: 3.3 / 4096 / RG * 1000, loss: 64 * P.rs / 1000, clip: 8.4 * RG > 3.3 }; }
var CH_END = function (g, W, H, P) {
  var xs = [], ys = [], ok = [];
  for (var C = 150; C <= 1600; C += 10) { var e = endurance(C); xs.push(C); ys.push(e.t); ok.push(e.hov <= .6 ? e.t : NaN); }
  var cur = endurance(P.cap);
  plot(g, { x: 0, y: 30, w: W, h: H - 30 }, { x0: 150, x1: 1600, y0: 0, y1: 12, xl: '电池容量 / mAh', yl: '续航 / 分钟', shade: { x0: 795, x1: 1600, c: ca('j', .07) }, series: [{ x: xs, y: ys, c: col('border'), w: 2 }, { x: xs, y: ok, c: col('i'), w: 3 }], dots: [{ x: P.cap, y: cur.t, c: cur.hov > .6 ? col('j') : col('k'), r: 7 }],
    after: function (g2, X, Y, m) { g2.fillStyle = col('j'); g2.font = '13px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('悬停油门 > 60%：没有余量控制姿态', X(820), m.t + 18); } });
  legend(g, 60, 15, [['能好好飞', col('i')], ['太重了', col('border')]]);
};
var CH_RADIO = function (g, W, H, P) {
  var o = radioRun(P.loss, P.burst, P.seed || 9), x0 = 20, bw = W - 40, y = 70, n = o.got.length;
  g.font = '14px system-ui,sans-serif'; g.fillStyle = col('text'); g.textAlign = 'left'; g.fillText('遥控器每 20 ms 发一个包，下面是 3 秒内的 150 个包', x0, 34);
  var gap = 0, state = [];
  o.got.forEach(function (ok, i) { gap = ok ? 0 : gap + 20; state.push(gap > 300); var x = x0 + i / n * bw; g.fillStyle = ok ? col('i') : col('j'); g.fillRect(x, y, Math.max(1.5, bw / n - 1.5), ok ? 34 : 14); });
  g.fillStyle = col('text-muted'); g.font = '13px system-ui,sans-serif'; g.fillText('绿 = 收到，红 = 丢了', x0, y + 56);
  var y2 = y + 90; g.fillStyle = col('text'); g.font = '600 14px system-ui,sans-serif'; g.fillText('飞控状态', x0, y2 - 10);
  state.forEach(function (s, i) { g.fillStyle = s ? col('warn') : ca('i', .35); g.fillRect(x0 + i / n * bw, y2, bw / n + .5, 26); });
  g.fillStyle = col('text-muted'); g.font = '13px system-ui,sans-serif'; g.fillText('浅绿 = 正常飞行，橙 = 超过 300 ms 没信号，进入失控保护（自动放平、慢慢降落）', x0, y2 + 46);
  var lam = P.loss, run = Math.pow(lam, 15);
  g.fillStyle = col('text'); g.font = '14px system-ui,sans-serif'; if (y2 + 90 < H) g.fillText('若每个包独立以 ' + Math.round(lam * 100) + '% 概率丢失，连丢 15 个（300 ms）的概率 = ' + (run < 1e-4 ? run.toExponential(1) : (run * 100).toFixed(2) + '%'), x0, y2 + 80);
};

/* ===================== 扩充：新章节 ===================== */
function exStep(sec, title, problem, parts, ok, stage, extra) {
  var s = { sec: sec || '例题', title: title, body: problem, stage: stage ? stage.stage : 'drone', sim: stage ? stage.sim : { mode: 'pid' }, P: stage ? stage.P : { kp: .12, kd: .02, turb: .0003 }, chart: stage ? stage.chart : null, task: { kind: 'ex', parts: parts }, ok: ok };
  if (extra) for (var k in extra) s[k] = extra[k];
  return s;
}
var NEWCH = {
mix: { id: 'n_mix', title: '混控矩阵：四个电机怎么分工', tags: 'ctl', sum: '油门、横滚、俯仰、偏航四个指令，用一个 4×4 矩阵分给四个电机。电机顶满时要舍弃谁？', steps: [
  { sec: '直觉', title: '四个指令，四个电机', stage: 'chart', chart: CH_MIX,
    body: '<p>前面一直只看“左右”。真飞机有四个指令：<b>油门</b>（上下）、<b>横滚</b>（左右歪）、<b>俯仰</b>（前后歪）、<b>偏航</b>（原地转圈）。俯视图里，红色三角是机头。</p><p>拖一拖，看哪几个电机变快、哪几个变慢。</p>',
    ctrls: [{ s: 'mthr', l: '油门', min: 0, max: 1, step: .01, v: .5, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'mr', l: '横滚（往右歪）', min: -.3, max: .3, step: .01, v: 0, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'mp', l: '俯仰（抬头）', min: -.3, max: .3, step: .01, v: 0, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'my', l: '偏航（俯视顺时针转）', min: -.3, max: .3, step: .01, v: 0, f: function (v) { return Math.round(v * 100) + '%'; } }], P: { desat: 1 },
    task: { kind: 'check', goal: '横滚、俯仰、偏航三个滑块都动一动', fn: function (S, P, F) { return F.moved_mr && F.moved_mp && F.moved_my; } },
    ok: '<p>横滚：左边两个快、右边两个慢；俯仰：前两个和后两个反着来；偏航最有意思：<b>对角</b>的两个电机一起变快。因为电机转的时候，机身会被反方向扭（反扭矩），顺时针的一对和逆时针的一对力量一不平衡，飞机就原地转起来。</p>' },
  { sec: '定义与公式', title: '写成矩阵', read: true, stage: 'chart', chart: CH_MIX, P: { mthr: .5, mr: .1, mp: 0, my: .05, desat: 1 },
    body: '<p>固件 <code>main.cpp</code> 里的混控四行，就是一个矩阵乘向量：</p><div class="eq">[M1]   [1  −1  −1  −1] [油门]\n[M2] = [1  −1  +1  +1] [横滚]\n[M3]   [1  +1  −1  +1] [俯仰]\n[M4]   [1  +1  +1  −1] [偏航]</div><p>这个矩阵的四列互相<b>正交</b>，所以四个指令互不干扰：加横滚不会改变总推力，也不会带出偏航。线性代数里“正交基”的意思，在这里就是“四个旋钮各管各的”。</p><div class="note">你的线性代数课第 8 章（点积与正交）可以拿这个矩阵当例子：算一算任意两列的点积，都是 0。</div>' + course('ctl', '线性代数：矩阵乘法、正交 · 自动控制：多输入多输出系统') },
  { sec: '动手', title: '电机顶满了怎么办', stage: 'chart', chart: CH_MIX,
    body: '<p>油门推到 90%，再要一个大横滚：左边的电机需要超过 100%，可它最多只能 100%。</p><p>先关掉“饱和处理”看看横滚被打了几折，再打开它对比。</p>',
    ctrls: [{ s: 'mthr', l: '油门', min: 0, max: 1, step: .01, v: .9, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'mr', l: '横滚', min: -.3, max: .3, step: .01, v: .2, f: function (v) { return Math.round(v * 100) + '%'; } }, { tog: 'desat', l: '饱和处理（固件做法）', v: 0 }], P: { mp: 0, my: 0 },
    reads: function (S, P) { var r = mixer(P.mthr, P.mr, P.mp, P.my, P.desat); return [R('想要横滚', Math.round(P.mr * 100) + '%'), R('实际横滚', Math.round(r.roll * 100) + '%', Math.abs(r.roll - P.mr) > .005 ? 'bad' : 'good'), R('实际总推力', Math.round(r.thr * 100) + '%')]; },
    task: { kind: 'check', goal: '打开饱和处理，让横滚一点不打折', fn: function (S, P) { var r = mixer(P.mthr, P.mr, 0, 0, P.desat); return P.desat && P.mthr > .75 && Math.abs(P.mr) > .1 && Math.abs(r.roll - P.mr) < .005; } },
    ok: '<p>固件的做法：如果最大的电机超过 100%，就把<b>四个电机一起往下挪</b>，保住它们之间的差（姿态），牺牲一点总推力（高度）。道理很简单：少一点推力只是掉一点高度，姿态控制不住就直接翻了。这是控制里“优先级”的思想。</p>' },
  exStep('例题', '算一个混控', '<p>油门 50%，横滚 +10%，俯仰 0，偏航 +5%。按上一步的矩阵算。</p>', [
    { q: 'M1（右后）是多少？', opts: ['35%', '45%', '55%', '65%'], ans: 0, why: { 1: '别忘了偏航那一项：M1 的偏航系数是 −1。', 2: '横滚系数是 −1，应该减。', 3: '符号全反了。' }, reveal: 'M1 = 50 − 10 − 0 − 5 = 35%。' },
    { q: 'M3（左后）是多少？', opts: ['45%', '55%', '65%', '60%'], ans: 2, why: { 0: 'M3 的横滚系数是 +1。', 1: '偏航系数是 +1，也要加上。', 3: '再加一遍：50 + 10 − 0 + 5。' }, reveal: 'M3 = 50 + 10 − 0 + 5 = 65%。' },
    { q: '四个电机加起来平均是多少？', opts: ['50%', '55%', '60%'], ans: 0, why: { 1: '横滚和偏航在四个电机里一加一减，互相抵消。', 2: '矩阵第一列以外的列，元素之和都是 0。' }, reveal: '平均还是 50%：横滚、偏航只改变“分配”，不改变总推力。' }
  ], '<p>手算一遍，矩阵就不再是抽象的东西了。真飞控里这四行每 2 毫秒算一次。</p>', { stage: 'chart', chart: CH_MIX, P: { mthr: .5, mr: .1, mp: 0, my: .05, desat: 1 } })
] },
alt: { id: 'n_alt', title: '定高：再搭一个 PID', tags: 'ctl,mea', sum: '用同样的 PID 思路控制高度。前馈、积分、电池掉压，一样一样来。', steps: [
  { sec: '动手', title: '高度也能用 P 控制', stage: 'drone', sim: { alt: true, altCtl: true, mode: 'pid' }, P: { kp: .12, kd: .02, hov: .51, vbat: 4.2, zsp: 1 },
    body: '<p>第 1 章你手动推油门找悬停。现在让飞控自己来：</p><div class="eq">油门 = 悬停油门（猜的 50%）+ Kz × (目标高度 − 高度) − Kv × 上升速度</div><p>前面那个“50%”叫<b>前馈</b>：先根据经验给一个大概的值，反馈只负责修正剩下的误差。</p>',
    ctrls: [{ s: 'kz', l: 'Kz（高度 P）', min: 0, max: 1.5, step: .01, v: 0, f: function (v) { return v.toFixed(2); } }, { s: 'kvz', l: 'Kv（速度阻尼）', min: 0, max: .5, step: .01, v: 0, f: function (v) { return v.toFixed(2); } }, { s: 'zsp', l: '目标高度', min: .3, max: 2, step: .05, v: 1, f: function (v) { return v.toFixed(2) + ' m'; } }],
    reads: function (S) { return [R('高度', S.z.toFixed(2) + ' m'), R('油门', Math.round((S.thrCmd || 0) * 100) + '%')]; },
    task: { kind: 'check', goal: '让它稳在目标高度 ±5 cm 内 2 秒', fn: function (S, P, F, hold) { return hold('z', Math.abs(S.z - P.zsp) < .05 && Math.abs(S.vz) < .1 && P.kz > 0) > 2; } },
    hints: ['Kz 拖到 0.3 左右。', '如果冲过头，加一点 Kv。'],
    ok: '<p>和姿态环一模一样的结构。不同的是：空气阻力本身就给了高度很大的阻尼，所以这里不太需要 D；而姿态在空中没有任何阻尼，D 非有不可。</p>' },
  { sec: '直觉', title: '先猜：电池没电了', stage: 'drone', sim: { alt: true, altCtl: true, z0: 1, mode: 'pid' }, P: { kp: .12, kd: .02, hov: .51, vbat: 3.7, zsp: 1, kz: .3, kvz: .15 },
    body: '<p>电池掉到 3.7 V，推力只剩 78%，但前馈还是按 50% 猜的。</p>',
    task: { kind: 'quiz', q: '只有 P 和前馈时，飞机会停在哪？', opts: ['还是 1 米', '低于 1 米的某个高度', '一直掉到地上'], ans: 1, why: { 0: '要多出来的油门全靠 P 项，P 项需要误差才有输出。', 2: 'P 项会随着高度误差变大而加油门，总会在某处平衡。' } },
    ok: '<p>又是稳态误差：和第 5 章“电池装歪”一样的道理。画面里能看到它停在了半米左右。</p>' },
  { sec: '动手', title: '加上积分', stage: 'drone', sim: { alt: true, altCtl: true, z0: 1, mode: 'pid' }, P: { kp: .12, kd: .02, hov: .51, vbat: 3.7, zsp: 1, kz: .3, kvz: .15 },
    body: '<p>电池还是 3.7 V。加一点高度积分 Ki，看它能不能自己补上那缺的油门。</p>',
    ctrls: [{ s: 'kiz', l: 'Ki（高度积分）', min: 0, max: .6, step: .01, v: 0, f: function (v) { return v.toFixed(2); } }],
    reads: function (S) { return [R('高度', S.z.toFixed(2) + ' m', Math.abs(S.z - 1) < .05 ? 'good' : 'bad'), R('积分补了', '+' + Math.round((S.integZ || 0) * 100) + '% 油门')]; },
    task: { kind: 'check', goal: '回到 1 m ±5 cm，保持 2 秒', fn: function (S, P, F, hold) { return hold('z', P.kiz > 0 && Math.abs(S.z - 1) < .05) > 2; } },
    ok: '<p>积分补上了约 14% 的油门，正好是电压降低损失的推力。这就是第 1 章说的“后面积分项会自动帮你做这件事”。</p>' },
  { sec: '定义与公式', title: '高度从哪里测', read: true, stage: 'drone', sim: { alt: true, altCtl: true, z0: 1, mode: 'pid' }, P: { kp: .12, kd: .02, hov: .51, vbat: 4.2, zsp: 1, kz: .3, kvz: .15, kiz: .2 },
    body: '<div class="scroll"><table><tr><th>传感器</th><th>原理</th><th>优点</th><th>缺点</th></tr><tr><td>气压计（BMP280）</td><td>每升高 1 米气压降约 12 Pa</td><td>便宜、量程大</td><td>噪声约 ±10 cm，开窗、吹风都会跳</td></tr><tr><td>ToF 激光（VL53L1X）</td><td>测光飞回来的时间</td><td>近距离几毫米精度</td><td>只能测 4 米内，地面要反光</td></tr><tr><td>加速度计积分</td><td>竖直加速度积分两次</td><td>很平滑、很快</td><td>漂得比陀螺仪还快</td></tr></table></div><p>又是那个套路：快而漂的 + 慢而稳的 = 互补滤波 / 卡尔曼。琛光 E1 Mini 作者的定高模块就是这么做的（那部分没开源），项目文档 04 里的升级路线也提到了。</p>' + course('ctl,mea', '自动控制：前馈 + 反馈复合控制 · 传感器：气压、光学测距') },
  exStep('例题', '前馈猜错了多少', '<p>电池 3.7 V，前馈按满电的 51% 给，Kz = 0.3（单位：油门/米）。</p>', [
    { q: '3.7 V 时真正的悬停油门是多少？（满电时 51%，推力 ∝ 电压²）', opts: ['约 58%', '约 66%', '约 44%'], ans: 1, why: { 0: '少了一次方：要除以 (3.7/4.2)² ≈ 0.776。', 2: '电压低了，油门应该更大才对。' }, reveal: '51% ÷ 0.776 ≈ 66%。' },
    { q: '只靠 P 项补这约 15% 的油门，需要多大的高度误差？', opts: ['约 5 cm', '约 50 cm', '约 5 m'], ans: 1, why: { 0: '0.147 ÷ 0.3 是多少？', 2: '单位：Kz 是“每米多少油门”。' }, reveal: '0.15 ÷ 0.3 ≈ 0.5 m，所以它会停在 0.5 m 左右，和刚才看到的一样。' }
  ], '<p>稳态误差 = 需要补的量 ÷ 比例增益，和第 5 章的公式完全一样。</p>')
] },
kal: { id: 'n_kal', title: '卡尔曼滤波：让数学替你选 k', tags: 'dsp,mea', sum: '互补滤波的 k 要你自己调。卡尔曼滤波根据噪声大小自动算最优权重，还能顺手把零偏估计出来。', steps: [
  { sec: '直觉', title: '两个不确定，怎么合并', read: true, stage: 'chart', chart: CH_KAL, P: { kq: 1, kr: 36 },
    body: '<p>假设陀螺仪积分说“现在 10°，误差大约 ±2°”，加速度计说“现在 14°，误差大约 ±6°”。你会信谁？</p><p>直觉是：都信一点，但更信误差小的那个。具体信多少，概率论给出了答案：<b>按方差的倒数加权</b>。</p><div class="eq">最优估计 = (10/2² + 14/6²) / (1/2² + 1/6²) = 10.4°\n新的方差 = 1 / (1/2² + 1/6²) = 3.6   → 误差 ±1.9°，比两个都小</div><p>卡尔曼滤波就是把这个合并，每 5 毫秒做一次：先用陀螺仪<b>预测</b>（方差变大），再用加速度计<b>修正</b>（方差变小）。</p>' + course('mea,dsp', '概率论：正态分布、方差、最优线性估计 · 现代控制 / 估计理论') },
  { sec: '动手', title: '调 Q 和 R', stage: 'chart', chart: CH_KAL,
    body: '<p>卡尔曼滤波只有两个旋钮：</p><p><b>Q</b>：你觉得“模型”（陀螺仪积分）每一步会走偏多少。<b>R</b>：你觉得加速度计有多吵。真实加速度计噪声是 ±6°，也就是 R ≈ 36。</p><p>它同时在估计陀螺仪零偏（真值 2°/s）。调 Q 和 R，让卡尔曼的误差小于 0.6°，并且比互补滤波好。</p>',
    ctrls: [{ s: 'kq', l: 'Q（过程噪声）', min: -1, max: 3, step: .05, v: 2, log: true, f: function (v) { return v < 10 ? v.toFixed(2) : v.toFixed(0); } }, { s: 'kr', l: 'R（测量噪声）', min: 0, max: 2.3, step: .05, v: 0, log: true, f: function (v) { return v.toFixed(1); } }],
    reads: function (S, P) { var o = kalmanRun(P.kq, P.kr, { kc: 3 }); return [R('卡尔曼误差', o.rmsK.toFixed(2) + '°', o.rmsK < .6 ? 'good' : 'bad'), R('互补滤波误差', o.rmsC.toFixed(2) + '°'), R('估计的零偏', o.bias.toFixed(2) + ' °/s'), R('稳态增益 K', o.kss.toFixed(3))]; },
    task: { kind: 'check', goal: '卡尔曼误差 < 0.6°', fn: function (S, P) { return kalmanRun(P.kq, P.kr, { kc: 3 }).rmsK < .6; } },
    hints: ['Q 太大 = 不信陀螺仪，结果和只用加速度计差不多吵。', '把 R 设成真实值 36 左右，再把 Q 往小调。'],
    ok: '<p>看下面那张图：卡尔曼增益 K 一开始很大（刚上电，什么都不确定，多信加速度计），然后自己收敛到一个很小的值。它算出来的稳态 K，就相当于互补滤波里那个 k × dt。区别是：它是<b>算</b>出来的，而且还顺便把零偏估了出来，所以比互补滤波准。</p>' },
  exStep('例题', '一步卡尔曼更新', '<p>预测：角度 10°，方差 P = 4。测量：加速度计读 14°，方差 R = 36。</p>', [
    { q: '卡尔曼增益 K = P / (P + R) 是多少？', opts: ['0.1', '0.9', '0.4'], ans: 0, why: { 1: '那是 R/(P+R)。', 2: '4 / 40 = ？' }, reveal: 'K = 4 / (4 + 36) = 0.1。' },
    { q: '更新后的角度 = 预测 + K × (测量 − 预测) 是多少？', opts: ['10.4°', '13.6°', '12°'], ans: 0, why: { 1: '把 K 和 1−K 弄反了。', 2: '那是简单平均，没考虑谁更可信。' }, reveal: '10 + 0.1 × 4 = 10.4°，和上一页按方差加权的结果一样。' },
    { q: '更新后的方差 (1 − K)·P 是多少？', opts: ['3.6', '4', '40'], ans: 0, why: { 1: '有了新测量，不确定性一定会变小。', 2: '那是 P + R。' }, reveal: '0.9 × 4 = 3.6。' }
  ], '<p>这就是卡尔曼滤波的全部核心。二维、三维的版本只是把数换成矩阵：P 变成协方差矩阵，除法变成求逆。线性代数又出场了。</p>', { stage: 'chart', chart: CH_KAL, P: { kq: 1, kr: 36 } })
] },
att: { id: 'n_att', title: '三维姿态：欧拉角与四元数', tags: 'ctl', sum: '横滚、俯仰、偏航三个角，转起来顺序不同结果不同；俯仰到 90° 还会“锁死”。所以固件用四元数。', steps: [
  { sec: '直觉', title: '在三维里转一转', stage: 'chart', chart: CH_ATT,
    body: '<p>到现在只看了一个轴。真飞机的姿态要三个角：<b>横滚</b>（绕机头轴）、<b>俯仰</b>（绕左右轴）、<b>偏航</b>（绕竖直轴）。红色的两根是机头方向的机臂，橙色是推力方向。</p><p>三个滑块都拖一拖。</p>',
    ctrls: [{ s: 'roll', l: '横滚', min: -180, max: 180, step: 1, v: 20, f: function (v) { return v + '°'; } }, { s: 'pitch', l: '俯仰', min: -90, max: 90, step: 1, v: 10, f: function (v) { return v + '°'; } }, { s: 'yaw', l: '偏航', min: -180, max: 180, step: 1, v: 30, f: function (v) { return v + '°'; } }],
    reads: function (S, P) { var M = rotM(P.roll, P.pitch, P.yaw); return [R('旋转矩阵第 1 行', M[0].map(function (v) { return v.toFixed(2); }).join(' ')), R('第 2 行', M[1].map(function (v) { return v.toFixed(2); }).join(' ')), R('第 3 行', M[2].map(function (v) { return v.toFixed(2); }).join(' '))]; },
    task: { kind: 'check', goal: '三个角都改一改', fn: function (S, P, F) { return F.moved_roll && F.moved_pitch && F.moved_yaw; } },
    ok: '<p>下面那 3×3 个数就是<b>旋转矩阵</b>：把机体坐标里的向量变到地面坐标。它是三个单轴旋转矩阵相乘 R = R<sub>z</sub>(偏航)·R<sub>y</sub>(俯仰)·R<sub>x</sub>(横滚)。线性代数第 3、4 章（线性变换、矩阵乘法）讲的就是这个。</p>' },
  { sec: '直觉', title: '先猜：顺序重要吗', stage: 'chart', chart: CH_ATT, P: { roll: 90, pitch: 0, yaw: 90 },
    body: '<p>拿起手机试一下：先横滚 90° 再偏航 90°，和先偏航 90° 再横滚 90°。</p>',
    task: { kind: 'quiz', q: '两种顺序，手机最后的朝向一样吗？', opts: ['一样，都是转了两个 90°', '不一样'], ans: 1, why: { 0: '三维旋转不能交换顺序：矩阵乘法 AB ≠ BA。' } },
    ok: '<p>三维旋转不满足交换律，这就是矩阵乘法不满足交换律在现实里的样子。所以说“欧拉角”时一定要说清楚顺序，飞控和航空里最常用的是 Z-Y-X（偏航、俯仰、横滚）。</p>' },
  { sec: '动手', title: '万向节锁', stage: 'chart', chart: CH_ATT,
    body: '<p>把俯仰拖到 90°（机头朝天），然后分别拖横滚和偏航。</p>',
    ctrls: [{ s: 'roll', l: '横滚', min: -180, max: 180, step: 1, v: 0, f: function (v) { return v + '°'; } }, { s: 'pitch', l: '俯仰', min: -90, max: 90, step: 1, v: 0, f: function (v) { return v + '°'; } }, { s: 'yaw', l: '偏航', min: -180, max: 180, step: 1, v: 0, f: function (v) { return v + '°'; } }],
    onInput: function (k, P, F) { if (Math.abs(P.pitch) > 85 && (k === 'roll' || k === 'yaw')) F['lock_' + k] = true; },
    task: { kind: 'check', goal: '俯仰在 ±85° 以上时，分别拖动横滚和偏航', fn: function (S, P, F) { return F.lock_roll && F.lock_yaw; } },
    ok: '<p>机头朝天时，横滚和偏航变成了绕同一根轴转，少了一个自由度，这就是<b>万向节锁</b>。欧拉角在这里会出现除以 cos(90°) = 0 的情况，算法直接崩掉。特技飞行时翻跟头必然经过这个位置。</p>' },
  { sec: '定义与公式', title: '四元数：四个数表示一次旋转', read: true, stage: 'chart', chart: CH_ATT, P: { roll: 30, pitch: 20, yaw: 40 },
    body: '<p>任何一个姿态，都可以看成“绕某一根轴转了某个角度 θ”。四元数就用四个数记下它：</p><div class="eq">q = [cos(θ/2),  轴x·sin(θ/2),  轴y·sin(θ/2),  轴z·sin(θ/2)]</div><p>好处：没有万向节锁；更新只要乘加，没有三角函数；归一化一下就能消掉累积误差。固件 <code>ahrs.h</code> 里的这几行就是四元数积分：</p><div class="eq">q0 += (-q1*gx - q2*gy - q3*gz) * dt/2;\nq1 += ( q0*gx + q2*gz - q3*gy) * dt/2;\n...\n归一化：q /= |q|</div><p>只在最后要显示、要做角度环时，才转换回欧拉角。</p>' + course('ctl', '线性代数：旋转矩阵、正交矩阵 · 刚体运动学（理论力学）') },
  { sec: '小测', title: '四元数长度', stage: 'chart', chart: CH_ATT, P: { roll: 30, pitch: 20, yaw: 40 },
    body: '<p>表示旋转的四元数必须是单位长度。</p>',
    task: { kind: 'quiz', q: '固件每次积分后都做一次归一化，是为了什么？', opts: ['数值积分有误差，长度会慢慢偏离 1，不归一化旋转就不再是纯旋转', '让计算更快', '把四元数转成欧拉角'], ans: 0, why: { 1: '归一化要开方，反而多算了。', 2: '转欧拉角是另一段代码。' } },
    ok: '<p>旋转矩阵也有同样的问题（要保持正交），但修正 4 个数比修正 9 个数简单得多。这就是飞控、游戏引擎、手机陀螺仪都用四元数的原因。</p>' }
] },
fft: { id: 'n_fft', title: 'FFT：给振动拍一张 X 光', tags: 'dsp', sum: '时域里乱糟糟的振动，在频谱里是几根清楚的尖峰。找到它，陷波器才知道往哪挖坑。', steps: [
  { sec: '动手', title: '找到振动的频率', stage: 'chart', chart: CH_FFT,
    body: '<p>上面是陀螺仪原始数据，看起来只是一团噪声。下面是对它做 <b>FFT</b>（快速傅里叶变换）后的频谱：每个频率的成分有多大。</p><p>电机转一圈，两片桨叶各扫过一次机臂，所以最大的尖峰在<b>两倍转速</b>（叶片通过频率）。推油门看尖峰怎么移动，再把蓝色陷波器对准最高的那根。</p>',
    ctrls: [{ s: 'fthr', l: '油门', min: .1, max: 1, step: .01, v: .5, f: function (v) { return Math.round(v * 100) + '%'; } }, { s: 'fn', l: '陷波器频率', min: 20, max: 500, step: 1, v: 100, f: function (v) { return v + ' Hz'; } }, { tog: 'hann', l: '汉宁窗', v: 0 }],
    reads: function (S, P) { var fm = fmOf(P); return [R('电机转速', Math.round(fm * 60) + ' rpm'), R('转频', Math.round(fm) + ' Hz'), R('陷波器偏差', Math.round(P.fn - 2 * fm) + ' Hz', Math.abs(P.fn - 2 * fm) < 6 ? 'good' : '')]; },
    task: { kind: 'check', goal: '把陷波器对准最高的尖峰（误差 6 Hz 以内）', fn: function (S, P) { return Math.abs(P.fn - 2 * fmOf(P)) < 6; } },
    hints: ['最高的尖峰不是最左边那根，是第二根。', '读数里有转频，乘 2 就是目标。'],
    ok: '<p>你刚才做的，就是 Betaflight “RPM 滤波”的原理：电调告诉飞控每个电机的转速，飞控把陷波器实时对准转速和它的倍频。油门一变，坑跟着动。</p>' },
  { sec: '小测', title: '为什么要加窗', stage: 'chart', chart: CH_FFT, P: { fthr: .5, fn: 100, hann: 0 },
    body: '<p>打开和关闭“汉宁窗”对比一下尖峰两边的“裙子”。（上一步的开关在这里也能用。）</p>',
    ctrls: [{ tog: 'hann', l: '汉宁窗', v: 0 }],
    task: { kind: 'quiz', q: '不加窗时尖峰两边抬起来一片，这叫什么？', opts: ['频谱泄漏：截取的一段信号首尾接不上，相当于加了突变', '混叠', '量化噪声'], ans: 0, why: { 1: '混叠是采样率不够，频率折叠到别处，形状不会这样“拖裙子”。', 2: '量化噪声是平的底噪。' } },
    ok: '<p>FFT 假设这一段信号是无限重复的。首尾接不上就等于人为加了一个跳变，能量就“泄漏”到旁边的频率。窗函数把两端压到 0，代价是尖峰稍微变宽。</p>' },
  exStep('例题', '频率分辨率', '<p>采样率 1000 Hz，FFT 点数 N = 1024。</p>', [
    { q: '相邻两个频率格子相差多少？', opts: ['约 0.98 Hz', '1000 Hz', '1024 Hz'], ans: 0, why: { 1: '要除以点数。', 2: '是采样率除以点数。' }, reveal: 'Δf = fs / N = 1000 / 1024 ≈ 0.98 Hz。' },
    { q: '这次 FFT 需要多长时间的数据？', opts: ['约 1 秒', '约 0.1 秒', '约 10 秒'], ans: 0, why: { 1: '1024 个点，每个 1 ms。', 2: '1024 × 1 ms。' }, reveal: '1024 × 1 ms ≈ 1 秒。想要频率分得更细，就得等更久，这是时频分辨率的取舍。' }
  ], '<p>飞控里的动态陷波一般用 64~256 点的小 FFT，牺牲一点分辨率，换取每几毫秒就能更新一次。</p>', { stage: 'chart', chart: CH_FFT, P: { fthr: .5, fn: 100, hann: 1 } })
] },
sysid: { id: 'n_sysid', title: '系统辨识：先量出模型', tags: 'ctl,mea', sum: '前面的 τ = 30 ms 是怎么来的？用阶跃实验和曲线拟合，把电机的模型量出来。', steps: [
  { sec: '动手', title: '用数据拟合一阶模型', stage: 'chart', chart: CH_SYSID,
    body: '<p>在电机上贴一小块反光纸，用光电转速计测转速。在 20 ms 时把占空比从 0 突然跳到 60%，得到这些灰点。</p><p>假设电机是一阶系统：转速 = 0.6·K·(1 − e<sup>−t/τ</sup>)。拖动 K 和 τ，让蓝线穿过这些点。</p>',
    ctrls: [{ s: 'sk', l: '增益 K（rpm / 满占空比）', min: 20000, max: 60000, step: 200, v: 30000, f: function (v) { return Math.round(v); } }, { s: 'st', l: '时间常数 τ', min: .01, max: .1, step: .001, v: .02, f: function (v) { return Math.round(v * 1000) + ' ms'; } }],
    reads: function (S, P) { var e = sysidRms(P.sk, P.st); return [R('拟合误差 RMS', Math.round(e) + ' rpm', e < 1000 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: '拟合误差小于 1000 rpm', fn: function (S, P) { return sysidRms(P.sk, P.st) < 1000; } },
    hints: ['先调 K，让曲线最后的平台高度对上。', '再调 τ：绿色竖线处曲线应该到达最终值的 63%。'],
    ok: '<p>你量出了 K ≈ 41000 rpm、τ ≈ 42 ms（项目仿真用的 30 ms 是估的，真电机要实测）。课本里的“一阶系统 t = τ 时到达 63.2%”，就是用来从实验曲线上直接读 τ 的。</p>' },
  { sec: '小测', title: '模型错了会怎样', stage: 'chart', chart: CH_SYSID, P: { sk: 41000, st: .042 },
    body: '<p>假如你按 τ = 30 ms 设计了 PID，可实际电机是 42 ms。</p>',
    task: { kind: 'quiz', q: '实际飞起来最可能怎样？', opts: ['相位裕度比设计的小，可能有点晃', '完全没影响', '会更稳'], ans: 0, why: { 1: 'τ 越大，电机环节偷的相位越多。', 2: '电机更慢，相位滞后更多，只会更不稳。' } },
    ok: '<p>这就是为什么设计要留裕度：模型永远不完全准。课本里说的“鲁棒性”，就是在模型有误差时还能稳。45° 的相位裕度，相当于给模型误差留的保险。</p>' },
  { sec: '定义与公式', title: '最小二乘', read: true, stage: 'chart', chart: CH_SYSID, P: { sk: 41000, st: .042 },
    body: '<p>你刚才手动调的过程，电脑会用<b>最小二乘法</b>自动做：找使“所有点到曲线的距离平方和”最小的参数。</p><div class="eq">最小化 Σ [y_i − 模型(t_i; K, τ)]²</div><p>如果模型对参数是线性的（比如对 K），这就是线性代数里的 Ax ≈ b 求最小二乘解（第 12 章投影）；对 τ 是非线性的，就要用迭代（高斯-牛顿法）。</p><p>真实的调参流程：先辨识电机和机体（项目仿真实验 8 做了线性化），再在模型上设计 PID，最后上真机微调。</p>' + course('ctl,mea', '自动控制：系统辨识、一阶系统时域响应 · 线性代数：最小二乘 · 测控：数据处理') }
] },
ss: { id: 'n_ss', title: '状态空间：从 PID 到 LQR', tags: 'ctl', sum: '把飞机写成矩阵形式，直接指定闭环极点；再用 LQR 让数学帮你选增益。你会发现它们和 PD 是一回事。', steps: [
  { sec: '定义与公式', title: '把飞机写成矩阵', read: true, stage: 'chart', chart: CH_SS, P: { zeta: .7, wn: 15, lqr: 0 },
    body: '<p>状态就是“要知道哪些数，才能预测未来”。对横滚轴，需要角度 θ 和角速度 ω：</p><div class="eq">x = [θ, ω]ᵀ\nẋ = A x + B u      A = [0  1]      B = [  0 ]\n                       [0  0]          [1070]</div><p>控制律写成 u = −K x = −k₁·θ − k₂·ω。对比一下第 4 章：k₁ 就是 Kp，k₂ 就是 Kd。PD 控制在状态空间里叫<b>状态反馈</b>。</p>' + course('ctl', '自动控制原理 第 9 章 线性系统的状态空间分析与综合（现代控制理论）') },
  { sec: '动手', title: '极点配置', stage: 'chart', chart: CH_SS, P: { lqr: 0 },
    body: '<p>状态反馈后，闭环特征方程是 s² + 1070·k₂·s + 1070·k₁ = 0。你可以<b>先决定极点放在哪</b>，再反算 k₁、k₂。</p><p>把极点放在 ζ = 0.7 的线上，并且 ω<sub>n</sub> ≥ 15 rad/s。</p>',
    ctrls: [{ s: 'zeta', l: '阻尼比 ζ', min: .1, max: 1.5, step: .01, v: .3, f: function (v) { return v.toFixed(2); } }, { s: 'wn', l: '自然频率 ωn', min: 3, max: 40, step: .5, v: 8, f: function (v) { return v.toFixed(1) + ' rad/s'; } }],
    reads: function (S, P) { var G = ssGains(P); return [R('k₁（= Kp）', G.k1.toFixed(3)), R('k₂（= Kd）', G.k2.toFixed(4))]; },
    task: { kind: 'check', goal: 'ζ 在 0.65~0.75，ωn ≥ 15', fn: function (S, P) { return P.zeta >= .65 && P.zeta <= .75 && P.wn >= 15; } },
    ok: '<p>想要什么响应，就直接放极点，增益自己算出来。ωn = 15、ζ = 0.7 算出 k₁ ≈ 0.21、k₂ ≈ 0.020，和你在毕业挑战里调出来的参数是一个量级。</p>' },
  { sec: '动手', title: 'LQR：告诉它你在乎什么', stage: 'chart', chart: CH_SS, P: { lqr: 1 },
    body: '<p>极点放哪也是要选的。LQR 换了个问法：你在乎“角度偏差”（权重 Q）多一点，还是在乎“电机用力”（权重 R）多一点？</p><div class="eq">最小化 ∫ (Q·θ² + R·u²) dt</div><p>拖动 Q/R，看看极点怎么走，注意阻尼比。</p>',
    ctrls: [{ s: 'lq', l: 'Q / R（对数）', min: -3, max: 0, step: .01, v: -2, f: function (v) { return '10^' + v.toFixed(1); } }],
    reads: function (S, P) { var G = lqrGains(P); return [R('k₁', G.k1.toFixed(3)), R('k₂', G.k2.toFixed(4)), R('阻尼比 ζ', G.z.toFixed(3), 'good'), R('ωn', G.wn.toFixed(1) + ' rad/s')]; },
    task: { kind: 'quiz', q: 'Q/R 变来变去，阻尼比 ζ 一直是多少？', opts: ['0.707', '1', '0.5', '一直在变'], ans: 0, why: { 1: '看读数。', 2: '看读数。', 3: '再拖一拖，盯着 ζ 那一格。' } },
    ok: '<p>对“双积分器”这种对象，LQR 的最优解永远是 ζ = 1/√2 ≈ 0.707！Q/R 只改变快慢，不改变“形状”。这也解释了为什么工程上总说 ζ = 0.7 是最好的阻尼比：它刚好是这个最优问题的答案。</p>' },
  exStep('例题', '手算极点配置', '<p>想要 ζ = 0.7、ωn = 20 rad/s，B = 1070。</p>', [
    { q: 'k₁ = ωn² / B 是多少？', opts: ['约 0.37', '约 0.019', '约 400'], ans: 0, why: { 1: '那是 ωn / B。', 2: '忘了除以 B。' }, reveal: '400 / 1070 ≈ 0.374。' },
    { q: 'k₂ = 2ζωn / B 是多少？', opts: ['约 0.026', '约 0.26', '约 28'], ans: 0, why: { 1: '2 × 0.7 × 20 = 28，再除以 1070。', 2: '忘了除以 B。' }, reveal: '28 / 1070 ≈ 0.026。' }
  ], '<p>两行公式就把“想要的响应”翻译成了 Kp 和 Kd。状态多了（比如加上电机转速、位置），公式就变成矩阵运算，思路完全一样。</p>', { stage: 'chart', chart: CH_SS, P: { zeta: .7, wn: 20, lqr: 0 } })
] },
opamp: { id: 'n_opamp', title: '运放：测电流的放大器', tags: 'ana,mea', sum: '想知道电机吃了多少电流？串一个很小的电阻，用运放放大再进 ADC。增益选大了削顶，选小了看不清。', steps: [
  { sec: '直觉', title: '电阻上那一点点电压', read: true, stage: 'chart', chart: CH_OPAMP, P: { rs: 10, og: 30 },
    body: '<p>项目的飞控板没有电流检测，这是一个很实用的升级。方法：在电池负极串一个毫欧级的<b>采样电阻</b>，电流流过时两端有电压 V = I·R。</p><p>问题是这电压太小：8 A × 10 mΩ = 80 mV，而 ADC 量程是 3.3 V，直接测只用了 2% 的刻度。所以要先用运放放大：</p><div class="eq">同相放大器：增益 G = 1 + Rf / Rg\n例：Rf = 29 kΩ，Rg = 1 kΩ  →  G = 30</div>' + course('ana', '模拟电子技术：集成运放的线性应用（同相 / 差分放大）') },
  { sec: '动手', title: '选采样电阻和增益', stage: 'chart', chart: CH_OPAMP,
    body: '<p>三个要求一起满足：</p><p>1. 8 A 时不削顶（运放输出不超过 3.3 V）；2. 分辨率 ≤ 3 mA（ADC 每一格对应的电流）；3. 采样电阻在 8 A 时发热 ≤ 0.8 W。</p>',
    ctrls: [{ s: 'rs', l: '采样电阻', min: 2, max: 50, step: 1, v: 40, f: function (v) { return v + ' mΩ'; } }, { s: 'og', l: '运放增益 G', min: 1, max: 200, step: 1, v: 20, f: function (v) { return v + ' 倍'; } }],
    reads: function (S, P) { var o = opampInfo(P); return [R('满量程电流', o.full.toFixed(1) + ' A', o.clip ? 'bad' : 'good'), R('分辨率', o.res.toFixed(2) + ' mA', o.res <= 3 ? 'good' : 'bad'), R('电阻发热@8A', o.loss.toFixed(2) + ' W', o.loss <= .8 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: '三项都满足', fn: function (S, P) { var o = opampInfo(P); return !o.clip && o.res <= 3 && o.loss <= .8; } },
    hints: ['电阻先降到 10 mΩ 左右，发热就够低了。', '然后调增益，让 R×G 在 0.27 到 0.41 之间。'],
    ok: '<p>电阻小，发热少、对飞机影响小，但信号也小，要靠运放补回来。增益太大会削顶，太小精度不够。这种“量程 vs 精度 vs 损耗”的权衡，就是测控电路课的日常。</p>' },
  { sec: '定义与公式', title: '真实运放的坑', read: true, stage: 'chart', chart: CH_OPAMP, P: { rs: 10, og: 30 },
    body: '<div class="scroll"><table><tr><th>问题</th><th>后果</th><th>对策</th></tr><tr><td>失调电压（几 mV）</td><td>放大 30 倍后，0 电流也读到几十 mV</td><td>选零漂运放，或上电时标定零点</td></tr><tr><td>单电源轨到轨</td><td>普通运放输出到不了 0 V 和 3.3 V</td><td>选轨到轨（rail-to-rail）运放</td></tr><tr><td>电机 PWM 噪声</td><td>19.5 kHz 方波电流直接被放大</td><td>运放后加 RC 低通（又是一阶低通）</td></tr><tr><td>地线压降</td><td>大电流地线上的压降混进测量</td><td>开尔文接法 + 差分放大器（如 INA180）</td></tr></table></div><p>现成的电流检测芯片（INA180、INA219）就是把差分运放、固定增益和这些对策封装在一起。</p>' + course('ana,mea', '模拟电子技术：运放的非理想特性 · 测控电路：信号调理、差分测量') },
  exStep('例题', '算一个分辨率', '<p>采样电阻 10 mΩ，运放增益 30，ADC 12 位、3.3 V 满量程。</p>', [
    { q: '8 A 时运放输出多少伏？', opts: ['2.4 V', '0.08 V', '24 V'], ans: 0, why: { 1: '这是放大前的电压。', 2: '10 mΩ = 0.01 Ω。' }, reveal: '8 × 0.01 × 30 = 2.4 V，没超过 3.3 V。' },
    { q: 'ADC 一格（3.3 V / 4096）对应多少电流？', opts: ['约 2.7 mA', '约 0.8 mA', '约 27 mA'], ans: 0, why: { 1: '一格是 0.806 mV，还要除以 R×G = 0.3。', 2: '多除了一个 10。' }, reveal: '0.806 mV ÷ 0.3 Ω ≈ 2.7 mA。' }
  ], '<p>满量程 11 A、分辨率 2.7 mA，对小四轴足够了。有了电流，就能算剩余电量、检测电机卡死。</p>', { stage: 'chart', chart: CH_OPAMP, P: { rs: 10, og: 30 } })
] },
radio: { id: 'n_radio', title: '无线遥控：丢包与失控保护', tags: 'dig,mea', sum: 'ESP-NOW 每 20 ms 发一个包。随机丢包几乎不会触发失控保护，可一堵墙就够了。这里用到概率论。', steps: [
  { sec: '动手', title: '丢包实验', stage: 'chart', chart: CH_RADIO,
    body: '<p>项目的遥控器用 ESP-NOW 每 20 ms 发一个包（<code>protocol.h</code>）。飞控超过 300 ms（连丢 15 个包）没收到，就进入失控保护。</p><p>先调随机丢包率看看，再打开“飞到墙后面”（丢包会成片出现）。</p>',
    ctrls: [{ s: 'loss', l: '随机丢包率', min: 0, max: .9, step: .01, v: .2, f: function (v) { return Math.round(v * 100) + '%'; } }, { tog: 'burst', l: '飞到墙后面', v: 0 }, { btn: '再来一次', act: function (S, P) { P.seed = (P.seed || 9) + 7; } }],
    reads: function (S, P) { var o = radioRun(P.loss, P.burst, P.seed || 9); return [R('实际丢包率', Math.round(o.loss * 100) + '%'), R('最长断联', o.maxGap + ' ms', o.maxGap > 300 ? 'bad' : ''), R('失控保护', o.fs + ' 次', o.fs ? 'bad' : 'good')]; },
    task: { kind: 'check', goal: '在丢包率不高于 30% 的情况下，触发一次失控保护', fn: function (S, P) { return P.loss <= .3 && radioRun(P.loss, P.burst, P.seed || 9).fs > 0; } },
    hints: ['随机丢包 30% 怎么都触发不了，试试“飞到墙后面”。'],
    ok: '<p>丢包率一样，<b>丢的方式</b>决定了危险程度。随机丢包几乎不会连丢 15 个；可飞到障碍物后面，信号是成片消失的。这就是为什么要有失控保护，而且要“自动放平 + 慢慢降落”，而不是直接停电机。</p>' },
  exStep('例题', '用概率算一算', '<p>假设每个包独立地以 30% 的概率丢失。</p>', [
    { q: '连续丢 2 个包的概率是多少？', opts: ['9%', '60%', '30%'], ans: 0, why: { 1: '独立事件同时发生要相乘，不是相加。', 2: '那只是丢 1 个的概率。' }, reveal: '0.3 × 0.3 = 0.09。' },
    { q: '连续丢 15 个（触发失控保护）的概率大约是？', opts: ['约 1.4 × 10⁻⁸', '约 4.5%', '约 0.3%'], ans: 0, why: { 1: '那是 0.3 × 15，独立事件要连乘。', 2: '差了好几个数量级，0.3 的 15 次方非常小。' }, reveal: '0.3¹⁵ ≈ 1.4 × 10⁻⁸。每秒 50 个包，平均 1/(1.4×10⁻⁸ × 50) ≈ 1.4×10⁶ 秒，也就是连续飞约 16 天才碰到一次；按一块电池 7 分钟算，相当于三千多块电池。' },
    { q: '那为什么刚才墙后面一下就触发了？', opts: ['墙后面丢包不独立，一丢就是一大片', '墙后面丢包率是 100%', '计算错了'], ans: 0, why: { 1: '有时也能收到几个，只是丢包是成串的。', 2: '计算没错，是前提“独立”不成立。' }, reveal: '独立性假设不成立。概率论里“独立”这个条件，在工程里经常就是答案的关键。' }
  ], '<p>你概率课第 2 章的“独立性”和“乘法公式”，在这里直接决定了失控保护阈值怎么定。阈值太短，正常丢包也会误触发；太长，真断联时飞机要乱飞好一会儿。</p>', { stage: 'chart', chart: CH_RADIO, P: { loss: .3, burst: 0 } }),
  { sec: '定义与公式', title: '一个包里有什么', read: true, stage: 'chart', chart: CH_RADIO, P: { loss: .1, burst: 0 },
    body: '<p>项目的 <code>firmware/common/protocol.h</code> 定义了遥控包和遥测包：配对 ID、四个摇杆值、开关标志位。几个设计细节：</p><div class="scroll"><table><tr><th>字段</th><th>为什么</th></tr><tr><td>pair_id</td><td>只认自己的遥控器，别人的包直接丢掉</td></tr><tr><td>摇杆用 int16</td><td>±1000 两个字节就够，包越短越不容易被干扰</td></tr><tr><td>标志位 flags</td><td>解锁、特技模式等开关压进一个字节的不同位（数电里的位运算）</td></tr><tr><td>ESP-NOW 自带校验</td><td>数据错了整包丢弃，不会把乱码当成摇杆值</td></tr></table></div><p>更远距离的方案是 ELRS（琛光 E1 Mini 支持）：LoRa 调制、跳频，抗干扰比 Wi-Fi 频段的 ESP-NOW 强得多，是通信原理课的内容。</p>' + course('dig,mea', '数字电路：位运算与编码 · 通信原理：调制与跳频 · 概率论：独立事件') }
] }
};
/* 原有章节里插入的例题和新步骤 */
var INSERTS = {
  c3: [3, exStep('例题', '用劳斯判据证明“只有 P 必然不稳”', '<p>加上电机惯性后，P 控制的特征方程是 0.03s³ + s² + 0·s + 1070·Kp = 0。取 Kp = 0.12，常数项是 128。</p>', [
    { q: '劳斯表前两行是 [0.03, 0] 和 [1, 128]。第三行（s¹ 行）第一个数 = (1×0 − 0.03×128) / 1 = ？', opts: ['−3.84', '0', '128'], ans: 0, why: { 1: '0.03 × 128 不是 0。', 2: '那是 s⁰ 行的数。' }, reveal: 's¹ 行第一列是 −3.84，是个负数。' },
    { q: '第一列是 0.03、1、−3.84、128，符号变了几次？说明有几个右半平面的根？', opts: ['2 次，2 个根', '1 次，1 个根', '0 次，稳定'], ans: 0, why: { 1: '从 1 到 −3.84 变一次，从 −3.84 到 128 又变一次。', 2: '有负数就一定有变号。' }, reveal: '变号两次：有两个右半平面的根，系统不稳定，而且和 Kp 取多少无关。' }
  ], '<p>s 的一次项系数是 0，这是根源。加上 D 项，这一项变成 1070·Kd，劳斯表第一列就能全为正了。</p>')],
  c4: [4, exStep('例题', '算阻尼比和超调', '<p>项目固件换算出的 PD 参数：Kp = 0.12，Kd = 0.02，B = 1070。</p>', [
    { q: 'ωn = √(B·Kp) 是多少？', opts: ['约 11.3 rad/s', '约 128 rad/s', '约 0.35 rad/s'], ans: 0, why: { 1: '忘了开根号。', 2: '忘了乘 B。' }, reveal: '√128.4 ≈ 11.3 rad/s，约 1.8 Hz。' },
    { q: 'ζ = B·Kd / (2ωn) 是多少？', opts: ['约 0.94', '约 1.9', '约 0.47'], ans: 0, why: { 1: '忘了除以 2。', 2: '多除了一个 2。' }, reveal: '21.4 / 22.7 ≈ 0.94。' },
    { q: '超调大约是多少？', opts: ['几乎没有（< 0.1%）', '约 16%', '约 50%'], ans: 0, why: { 1: '那是 ζ = 0.5 时的值。', 2: '那是 ζ ≈ 0.2 时。' }, reveal: 'e^(−πζ/√(1−ζ²)) ≈ e^(−8.7) ≈ 0.02%。项目参数偏保守，宁可慢一点也不冲过头。' }
  ], '<p>记住两个公式：ωn = √(B·Kp) 决定快慢，ζ = B·Kd / (2ωn) 决定冲不冲过头。调参时心里有这两个数，就不是瞎调了。</p>')],
  c5: [4, exStep('例题', '稳态误差有多大', '<p>电池装偏产生的干扰等效于 1.5% 的推力差，Kp = 0.12。</p>', [
    { q: '只有 P 时，稳态倾角 = 干扰 ÷ Kp 是多少？', opts: ['约 7.2°', '约 0.125°', '约 18°'], ans: 0, why: { 1: '0.125 是弧度，要换成度。', 2: '0.015 / 0.12 = 0.125 rad。' }, reveal: '0.125 rad × 57.3 ≈ 7.2°。' },
    { q: '想让倾角小于 2°，只靠加大 Kp，Kp 至少要多少？', opts: ['约 0.43', '约 0.2', '约 1.5'], ans: 0, why: { 1: '0.015 / (2/57.3) = ？', 2: '算多了。' }, reveal: '0.015 ÷ 0.0349 ≈ 0.43，比现在大 3.6 倍，ωn 变成原来的 1.9 倍，D 也得跟着加，噪声也放大了。所以用 I 项是更聪明的办法。' }
  ], '<p>这就是“为什么要积分”的定量答案：靠 P 消误差代价太大，I 项用很小的增益就能把它彻底消掉。</p>')],
  c7: [4, exStep('例题', '零偏会漂多远', '<p>校准后零偏还剩 0.05°/s，假设只靠陀螺仪积分。</p>', [
    { q: '飞 3 分钟，角度会漂多少？', opts: ['9°', '0.15°', '150°'], ans: 0, why: { 1: '3 分钟是 180 秒。', 2: '0.05 × 180 = ？' }, reveal: '0.05 × 180 = 9°。' },
    { q: '没校准（零偏 3°/s）时，多久就漂到 30°？', opts: ['10 秒', '1 秒', '1 分钟'], ans: 0, why: { 1: '3°/s × 1 s 只有 3°。', 2: '算多了。' }, reveal: '30 ÷ 3 = 10 秒。所以校准不能省，而且校准完也还要加速度计来纠正（下一章）。' }
  ], '<p>系统误差积分后线性增长，随机误差积分后按 √t 增长（随机游走）。两种误差的长期表现完全不同，这是测控课误差分析的重点。</p>')],
  c9: [5, exStep('例题', '算滤波器系数', '<p>主循环 500 Hz（dt = 2 ms），陀螺仪低通截止频率 fc = 80 Hz。</p>', [
    { q: 'a = dt / (dt + 1/(2π·fc)) 是多少？', opts: ['约 0.50', '约 0.08', '约 0.92'], ans: 0, why: { 1: '1/(2π·80) ≈ 0.00199，和 dt 差不多大。', 2: '算反了。' }, reveal: '0.002 / (0.002 + 0.00199) ≈ 0.50。每次新数据占一半，旧数据占一半。' },
    { q: '这个低通在 10 Hz 处的相位滞后约是 arctan(10/80)，等于？', opts: ['约 7°', '约 45°', '约 0.7°'], ans: 0, why: { 1: '45° 是在截止频率 80 Hz 处。', 2: 'arctan(0.125) ≈ 0.124 rad。' }, reveal: 'arctan(0.125) ≈ 7.1°，换成延迟是 7.1 / 360 / 10 ≈ 2 ms。' }
  ], '<p>一阶低通在截止频率处滞后 45°、衰减 3 dB；远低于截止频率时，相当于一个大约 1/(2π·fc) 的纯延迟。这两个数记住，滤波器对控制的影响就能心算了。</p>')],
  c10: [1, exStep('例题', '相位裕度怎么一项项算', '<p>固件角速度环在截止频率 ωc ≈ 20 rad/s 处，每一项各拿走多少相位？（PID 本身贡献约 +43°）</p>', [
    { q: '积分环节 1/s（机体）在任何频率都是多少相位？', opts: ['−90°', '−45°', '0°'], ans: 0, why: { 1: '−45° 是一阶惯性在转折频率处。', 2: '积分器永远滞后 90°。' }, reveal: '−90°。' },
    { q: '电机 1/(0.03s+1) 在 20 rad/s 处，相位 = −arctan(20×0.03) = ？', opts: ['约 −31°', '约 −0.6°', '约 −60°'], ans: 0, why: { 1: '0.6 是 arctan 的参数，不是结果。', 2: 'arctan(0.6) 约 31°。' }, reveal: '−arctan(0.6) ≈ −31°。' },
    { q: '2 ms 延迟在 20 rad/s 处，相位 = −ω·T = ？', opts: ['约 −2.3°', '约 −0.04°', '约 −40°'], ans: 0, why: { 1: '0.04 是弧度，要换成度。', 2: '20 × 0.002 = 0.04 rad。' }, reveal: '0.04 rad ≈ −2.3°。滤波器再拿走约 −5°。' }
  ], '<p>合计：+43 − 90 − 31 − 2.3 − 5 ≈ −85°，离 −180° 还有约 64°（波特图上读到的就是这个数）。把每个环节的相位加起来，就是频域法最大的好处。</p>', { stage: 'chart', chart: CH_BODE, P: { kp: .02, kd: .0006, fc: 80, hz: 500 } })],
  c11: [1, exStep('例题', 'PWM 的平均电压', '<p>电池 3.9 V，占空比 55%，忽略 MOS 和二极管压降。</p>', [
    { q: '电机两端平均电压是多少？', opts: ['约 2.1 V', '3.9 V', '约 1.8 V'], ans: 0, why: { 1: 'MOS 一半时间关着，平均不会是满电压。', 2: '那是 45% 的占空比。' }, reveal: '3.9 × 0.55 ≈ 2.1 V。' },
    { q: '电机反电动势 1.2 V、线圈电阻 1 Ω，平均电流约多少？', opts: ['约 0.9 A', '约 2.1 A', '约 3.9 A'], ans: 0, why: { 1: '要先减掉反电动势。', 2: '那是用电池电压直接除了。' }, reveal: '(2.1 − 1.2) / 1 ≈ 0.9 A，和左边仿真的平均电流差不多。' }
  ], '<p>PWM 把“数字的开关”变成了“模拟的平均电压”，电感负责把它抹平。这就是 D 类功放和开关电源的共同原理。</p>', { stage: 'chart', chart: CH_MOS, P: { duty: .55, pf: 19500, nodiode: 0 } })],
  c12: [2, { sec: '动手', title: '电池多大最好', stage: 'chart', chart: CH_END,
    body: '<p>电池越大电越多，但也越重，越重就越费电。估算模型：机身不含电池 33 g，电池每 mAh 约 0.025 g，悬停电流随重量的 1.5 次方增长。</p><p>另一个约束：悬停油门最好不超过 60%，留 40% 的余量给姿态控制和抗风。找出满足这个约束的最大容量。</p>',
    ctrls: [{ s: 'cap', l: '电池容量', min: 150, max: 1600, step: 10, v: 300, f: function (v) { return v + ' mAh'; } }],
    reads: function (S, P) { var e = endurance(P.cap); return [R('起飞重量', e.m.toFixed(1) + ' g'), R('悬停电流', e.I.toFixed(2) + ' A'), R('悬停油门', Math.round(e.hov * 100) + '%', e.hov > .6 ? 'bad' : 'good'), R('续航', e.t.toFixed(1) + ' 分钟')]; },
    task: { kind: 'check', goal: '悬停油门 ≤ 60% 时，续航最长的容量（±60 mAh）', fn: function (S, P) { return P.cap >= 735 && P.cap <= 795; } },
    hints: ['往右拖，直到悬停油门刚好到 60%。'],
    ok: '<p>约 790 mAh，续航 6 分钟左右。项目用 500 mAh 是在续航和灵活性之间的折中：越接近推力上限，飞机越“肉”，抗风越差。这是一个典型的带约束优化问题。</p>' }]
};
function mergeExtra() {
  Object.keys(INSERTS).forEach(function (id) { var ch = CHAPTERS.filter(function (c) { return c.id === id; })[0]; if (!ch) return; var ins = INSERTS[id]; ch.steps.splice(ins[0], 0, ins[1]); });
  function after(id, nc) { var i = CHAPTERS.findIndex(function (c) { return c.id === id; }); CHAPTERS.splice(i + 1, 0, nc); }
  after('c6', NEWCH.mix); after('n_mix', NEWCH.alt);
  after('c8', NEWCH.kal); after('n_kal', NEWCH.att);
  after('c9', NEWCH.fft);
  after('c10', NEWCH.sysid); after('n_sysid', NEWCH.ss);
  after('c11', NEWCH.opamp);
  after('c12', NEWCH.radio);
}
mergeExtra();
