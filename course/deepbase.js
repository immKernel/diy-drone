/* ===================== 加厚：第 1~3 章重写 ===================== */
function DEF(t, x) { return '<div class="def"><div class="dt">' + t + '</div>' + x + '</div>'; }
function NOTE(x) { return '<div class="note">' + x + '</div>'; }
function ANA(t, x) { return '<div class="box analogy"><div class="bt">打个比方 · ' + t + '</div>' + x + '</div>'; }
function PIT(items) { return '<div class="box pitfall"><div class="bt">常见误区</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function CODE(file, code, note) { return '<div class="code"><div class="code-file">' + file + '</div><pre>' + esc(code) + '</pre>' + (note ? '<div class="code-note">' + note + '</div>' : '') + '</div>'; }
function DER(lines) { return '<ol class="derive">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol>'; }
function MORE(items) { return '<div class="box more"><div class="bt">拓展阅读</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function SUMM(items) { return '<ul class="summary">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>'; }
function pct(v) { return Math.round(v * 100) + '%'; }
function num(q, value, tol, unit, reveal, diag) { return { q: q, num: value, tol: tol, unit: unit || '', reveal: reveal, diag: diag }; }

/* ---- 第 1 章用的图 ---- */
var CH_THRUST = function (g, W, H, P) {
  var V = P.vbat, f = (V / 4.2) * (V / 4.2), xs = [], raw = [], lin = [];
  for (var i = 0; i <= 100; i++) { var d = i / 100; xs.push(d * 100); raw.push(88 * f * d * d); lin.push(88 * f * d); }
  var cur = P.lin ? 88 * f * P.d : 88 * f * P.d * P.d;
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 100, y0: 0, y1: 95, xl: P.lin ? '油门指令 / %（开根号后再给 PWM）' : 'PWM 占空比 / %（直接给）', yl: '四个电机总推力 / 克力', xf: function (v) { return v; },
    hl: [{ y: 45, c: col('j'), dash: [6, 4] }],
    series: [{ x: xs, y: raw, c: col('ctl'), w: P.lin ? 1.5 : 3, a: P.lin ? .35 : 1 }, { x: xs, y: lin, c: col('i'), w: P.lin ? 3 : 1.5, a: P.lin ? 1 : .35 }],
    dots: [{ x: P.d * 100, y: cur, c: col('text'), r: 6 }],
    after: function (g2, X, Y, m) { g2.fillStyle = col('j'); g2.font = '13px system-ui,sans-serif'; g2.textAlign = 'right'; g2.fillText('飞机重 45 克', m.r - 6, Y(45) - 8); } });
  legend(g, 14, 12, [['不开根号：推力 ∝ 占空比²', col('ctl')], ['开根号以后：推力 ∝ 油门', col('i')]]);
};
var CH_LAG = function (g, W, H, P) {
  var tau = P.tau / 1000, xs = [], cmd = [], out = [], v = 0, dt = .0005;
  for (var t = 0; t <= .3; t += dt) { var c = t >= .02 ? .6 : 0; v += (c - v) * dt / tau; xs.push(t * 1000); cmd.push(c * 100); out.push(v * 100); }
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 300, y0: 0, y1: 70, xl: '时间 / ms', yl: '油门 / %',
    hl: [{ y: 60 * .632, c: col('text-muted') }, { y: 57, c: col('text-muted'), dash: [2, 4] }],
    vl: [{ x: 20 + P.tau, c: col('accent') }, { x: 20 + 3 * P.tau, c: col('accent'), dash: [2, 4] }],
    series: [{ x: xs, y: cmd, c: col('text'), w: 1.5, dash: [5, 4] }, { x: xs, y: out, c: col('accent'), w: 3 }],
    after: function (g2, X, Y, m) { g2.font = '13px system-ui,sans-serif'; g2.fillStyle = col('accent'); g2.textAlign = 'left';
      if (X(20 + P.tau) + 120 < m.r) g2.fillText('τ：到 63%', X(20 + P.tau) + 5, Y(18)); if (X(20 + 3 * P.tau) + 110 < m.r) g2.fillText('3τ：到 95%', X(20 + 3 * P.tau) + 5, Y(8)); } });
  legend(g, 14, 12, [['飞控的指令', col('text')], ['电机真实的推力', col('accent')]]);
};
/* ---- 第 2 章用的图 ---- */
var CH_CHAIN = function (g, W, H, P) {
  var u = P.uc, a = B * u, tc = u > 0 ? Math.sqrt(2 * 1.31 / a) : Infinity, T1 = 1.5, xs = [], w = [], th = [];
  for (var t = 0; t <= T1; t += .005) { xs.push(t); w.push(a * t * D2); th.push(.5 * a * t * t * D2); }
  var h3 = (H - 30) / 3, vl = isFinite(tc) && tc < T1 ? [{ x: tc, c: col('j') }] : [];
  plot(g, { x: 0, y: 4, w: W, h: h3 }, { x0: 0, x1: T1, y0: 0, y1: 2, yl: '推力差 u / %', series: [{ x: [0, T1], y: [u * 100, u * 100], c: col('ctl'), w: 3 }], vl: vl });
  plot(g, { x: 0, y: 4 + h3, w: W, h: h3 }, { x0: 0, x1: T1, y0: 0, y1: 400, yl: '转速 ω / (°/s)：斜线', series: [{ x: xs, y: w, c: col('mea'), w: 3 }], vl: vl });
  plot(g, { x: 0, y: 4 + 2 * h3, w: W, h: h3 + 26 }, { x0: 0, x1: T1, y0: 0, y1: 90, xl: '时间 / s', yl: '角度 θ / °：抛物线', hl: [{ y: 75, c: col('j') }], series: [{ x: xs, y: th, c: col('j'), w: 3 }], vl: vl,
    after: function (g2, X, Y, m) { if (isFinite(tc) && tc < T1) { g2.fillStyle = col('j'); g2.font = '600 13px system-ui,sans-serif'; g2.textAlign = tc > T1 * .7 ? 'right' : 'left'; g2.fillText(tc.toFixed(2) + ' 秒翻到 75°', X(tc) + (tc > T1 * .7 ? -6 : 6), Y(84)); } } });
};
/* ---- 第 3 章用的图：P 控制的时间响应 + 极点 ---- */
var CH_PRESP = function (g, W, H, P) {
  var kp = P.kp, lag = P.lag, xs = [], th = [], th0 = [], wn = Math.sqrt(B * kp);
  var x = 10 / D2, w = 0, m = 0, dt = .0005, sw = W > 640 ? W * .34 : 0;
  for (var t = 0; t <= 3; t += dt) {
    var u = -kp * x; if (lag) m += (u - m) * dt / TAU; else m = u;
    w += B * m * dt; x += w * dt; if (Math.abs(x) > 2) x = 2 * Math.sign(x);
    if (Math.round(t / dt) % 6 === 0) { xs.push(t); th.push(x * D2); th0.push(10 * Math.cos(wn * t)); }
  }
  plot(g, { x: 0, y: 26, w: W - sw, h: H - 26 }, { x0: 0, x1: 3, y0: -40, y1: 40, xl: '时间 / s', yl: '倾角 / °（从 10° 松手）',
    series: [{ x: xs, y: th0, c: col('text-muted'), w: 1.5, dash: [5, 4] }, { x: xs, y: th, c: lag ? col('j') : col('ctl'), w: 3 }] });
  legend(g, 14, 12, [['理想（没有电机惯性）', col('text-muted')], [lag ? '真实（电机慢 30 ms）' : '同样是理想情况', lag ? col('j') : col('ctl')]]);
  if (sw) {
    var r = lag ? cubicRoots(TAU, 1, 0, B * kp) : [[0, wn], [0, -wn]];
    plot(g, { x: W - sw, y: 26, w: sw, h: H - 26 }, { x0: -8, x1: 8, y0: -20, y1: 20, xl: '实部 σ', yl: '极点（s 平面）',
      bands: [{ x0: 0, x1: 8, c: ca('j', .07) }], vl: [{ x: 0, c: col('text'), dash: [] }],
      dots: r.filter(function (z) { return Math.abs(z[0]) < 8; }).map(function (z) { return { x: z[0], y: z[1], c: col('j'), r: 6 }; }),
      after: function (g2, X, Y, m) { g2.fillStyle = col('j'); g2.font = '12px system-ui,sans-serif'; g2.textAlign = 'right'; g2.fillText('右半边 = 发散', m.r - 4, m.b - 8); } });
  }
};

