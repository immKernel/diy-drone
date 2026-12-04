/* ===================== 加厚：第 4~6 章（D、I、串级） ===================== */
function ST(id, title) { var ch = CHAPTERS.filter(function (c) { return c.id === id; })[0]; var s = ch.steps.filter(function (x) { return x.title === title; })[0]; if (!s) throw new Error('缺少步骤 ' + id + ' ' + title); return s; }
function EXS(id) { var ch = CHAPTERS.filter(function (c) { return c.id === id; })[0]; return ch.steps.filter(function (x) { return x.task && x.task.kind === 'ex'; }); }
function setSteps(id, list) { CHAPTERS.filter(function (c) { return c.id === id; })[0].steps = list.filter(Boolean); }
function summary(stage, items, more) { var s = { sec: '小结', title: '本章小结', read: true, body: SUMM(items) + MORE(more) }; for (var k in stage) s[k] = stage[k]; return s; }
function practice(parts, ok, stage) { return exStep('练习', '本章练习', '<p>' + parts.length + ' 道小题，覆盖这一章的全部内容。做错的会进错题本。</p>', parts, ok, stage); }
function osOf(z) { return z <= 0 ? 100 : z >= 1 ? 0 : Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) * 100; }
function step2(z, wn, T, n) { var x = 0, v = 0, dt = T / n, xs = [], ys = []; for (var i = 0; i <= n; i++) { xs.push(i * dt); ys.push(x); var a = -2 * z * wn * v - wn * wn * (x - 1); v += a * dt; x += v * dt; } return { t: xs, y: ys }; }
function settleOf(r) { for (var i = r.y.length - 1; i >= 0; i--) if (Math.abs(r.y[i] - 1) > .02) return r.t[Math.min(i + 1, r.t.length - 1)]; return 0; }

/* ---- 第 4 章图 ---- */
var CH_ZETA = function (g, W, H, P) {
  var wn = Math.sqrt(B * P.kp), z = B * P.kd / (2 * wn), ser = [];
  [.2, .5, 1].forEach(function (zz) { var r = step2(zz, wn, 1, 1000); ser.push({ x: r.t, y: r.y.map(function (v) { return v * 20; }), c: col('text-muted'), w: 1, a: .45 }); });
  var r = step2(z, wn, 1, 1000); ser.push({ x: r.t, y: r.y.map(function (v) { return v * 20; }), c: col('ctl'), w: 3 });
  var ts = settleOf(r);
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 1, y0: 0, y1: 36, xl: '时间 / s', yl: '角度 / °（目标从 0 跳到 20°）', bands: [], hl: [{ y: 20 * 1.02, c: ca('i', .6), dash: [2, 3] }, { y: 20 * .98, c: ca('i', .6), dash: [2, 3] }], vl: ts < 1 ? [{ x: ts, c: col('i') }] : [], series: ser,
    after: function (g2, X, Y, m) { g2.font = '12px system-ui,sans-serif'; g2.fillStyle = col('text-muted'); g2.textAlign = 'left'; g2.fillText('灰线：ζ = 0.2、0.5、1', m.l + 8, Y(33)); if (ts < 1) { g2.fillStyle = col('i'); g2.fillText('进入 ±2%：' + (ts * 1000).toFixed(0) + ' ms', Math.min(X(ts) + 5, m.r - 120), Y(6)); } } });
  legend(g, 14, 12, [['当前 ζ = ' + z.toFixed(2), col('ctl')]]);
};
function dkick(derr) {
  var th = 0, w = 0, m = 0, dt = .002, prevE = 0, xs = [], ys = [], us = [], first = true;
  for (var t = 0; t <= .8; t += dt) {
    var sp = t >= .1 ? 20 / D2 : 0, e = sp - th, d = derr ? (first ? 0 : (e - prevE) / dt) : -w; first = false; prevE = e;
    var u = clamp(.12 * e + .02 * d, -.3, .3);
    for (var j = 0; j < 10; j++) { m += (u - m) * dt / 10 / TAU; w += B * m * dt / 10; th += w * dt / 10; }
    xs.push(t); ys.push(th * D2); us.push(u * 100);
  }
  return { t: xs, th: ys, u: us };
}
var CH_DKICK = function (g, W, H, P) {
  var a = dkick(1), b = dkick(0), h2 = (H - 30) / 2, cur = P.derr ? a : b, oth = P.derr ? b : a;
  plot(g, { x: 0, y: 26, w: W, h: h2 }, { x0: 0, x1: .8, y0: -5, y1: 30, yl: '角度 / °', hl: [{ y: 20, c: col('text-muted') }], series: [{ x: oth.t, y: oth.th, c: col('text-muted'), w: 1.5, a: .5 }, { x: cur.t, y: cur.th, c: col('ctl'), w: 3 }] });
  plot(g, { x: 0, y: 26 + h2, w: W, h: h2 + 4 }, { x0: 0, x1: .8, y0: -32, y1: 32, xl: '时间 / s', yl: '推力差 u / %（上限 ±30%）', hl: [{ y: 30, c: col('j') }, { y: -30, c: col('j') }], series: [{ x: oth.t, y: oth.u, c: col('text-muted'), w: 1.5, a: .5 }, { x: cur.t, y: cur.u, c: P.derr ? col('j') : col('ctl'), w: 3 }] });
  legend(g, 14, 12, [[P.derr ? 'D 作用在误差上' : 'D 作用在测量值上（固件做法）', P.derr ? col('j') : col('ctl')], ['另一种做法', col('text-muted')]]);
};

/* ---- 第 5 章图：积分饱和 ---- */
function windupRun(P) {
  var tilt = 8 / D2, ki = .3, integ = 0, dt = .002, xs = [], ys = [], mx = 0;
  for (var t = 0; t < P.tg; t += dt) { if (!P.rst) { integ += ki * (0 - tilt) * dt; if (P.lim) integ = clamp(integ, -.1, .1); } }
  var th = tilt, w = 0, m = 0;
  for (var t2 = 0; t2 <= 2; t2 += dt) {
    var e = -th; integ += ki * e * dt; if (P.lim) integ = clamp(integ, -.1, .1);
    var u = clamp(.12 * e + integ - .02 * w, -.3, .3);
    for (var j = 0; j < 5; j++) { m += (u - m) * dt / 5 / TAU; w += B * m * dt / 5; th += w * dt / 5; }
    xs.push(t2); ys.push(th * D2); mx = Math.max(mx, Math.abs(th * D2));
    if (Math.abs(th) > 1.31) break;
  }
  return { t: xs, y: ys, max: mx, i0: P.rst ? 0 : (P.lim ? clamp(-ki * tilt * P.tg, -.1, .1) : -ki * tilt * P.tg) };
}
var CH_WINDUP = function (g, W, H, P) {
  var r = windupRun(P);
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 2, y0: -80, y1: 80, xl: '起飞后的时间 / s', yl: '倾角 / °', hl: [{ y: 75, c: col('j') }, { y: -75, c: col('j') }], series: [{ x: r.t, y: r.y, c: r.max > 45 ? col('j') : col('ctl'), w: 3 }],
    after: function (g2, X, Y, m) { g2.font = '600 13px system-ui,sans-serif'; g2.fillStyle = r.max > 75 ? col('j') : col('text'); g2.textAlign = 'right'; g2.fillText(r.max > 75 ? '起飞就翻了' : '最大倾角 ' + r.max.toFixed(0) + '°', m.r - 8, Y(-65)); } });
  legend(g, 14, 12, [['地上斜放 8°，起飞那一刻积分里已经攒了 ' + (Math.abs(r.i0) * 100).toFixed(0) + '% 推力差', col('ctl')]]);
};

/* ---- 第 6 章图：内环阶跃 ---- */
function rateRun(kr) {
  var w = 0, m = 0, integ = 0, dt = .0005, xs = [], ys = [], sp = 100 / D2;
  for (var t = 0; t <= .3; t += dt) { var e = sp - w; var u = clamp(kr * e + integ, -.3, .3); m += (u - m) * dt / TAU; w += B * m * dt; xs.push(t); ys.push(w * D2); }
  var mx = Math.max.apply(null, ys), t10 = null, t90 = null; ys.forEach(function (v, i) { if (t10 === null && v >= 10) t10 = xs[i]; if (t90 === null && v >= 90) t90 = xs[i]; });
  return { t: xs, y: ys, os: Math.max(0, mx - 100), tr: t90 === null ? 1 : t90 - t10 };
}
var CH_RATE = function (g, W, H, P) {
  var r = rateRun(P.kr);
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 300, y0: 0, y1: 160, xl: '时间 / ms', yl: '转速 / (°/s)（目标 100°/s）', hl: [{ y: 100, c: col('text-muted') }, { y: 115, c: ca('j', .6), dash: [2, 3] }], series: [{ x: r.t.map(function (v) { return v * 1000; }), y: r.y, c: col('ctl'), w: 3 }] });
  legend(g, 14, 12, [['只看内环：给一个转速指令，看转速跟得怎么样', col('ctl')]]);
};

