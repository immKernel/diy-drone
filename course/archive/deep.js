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

var DEEP = {};
/* ======================= 第 1 章 ======================= */
DEEP.c1 = [
  CHAPTERS[0].steps[0], CHAPTERS[0].steps[1],
  { sec: '直觉', title: '油门多给一点点', stage: 'drone', sim: { alt: true }, P: { vbat: 4.2 },
    body: '<p>如果油门比悬停多一点，飞机会不会越飞越快、一直加速？</p><p>把油门推到 60% 以上，盯着“上升速度”看。</p>',
    ctrls: [{ s: 'thr', l: '油门', min: 0, max: 1, step: .01, v: .5, f: pct }],
    reads: function (S, P) { var a = 0.88 * Math.pow(P.vbat / 4.2, 2) * P.thr / 0.045 - 9.81; return [R('上升速度', S.vz.toFixed(2) + ' m/s'), R('理论最终速度', a > 0 ? (a / 3.3).toFixed(2) + ' m/s' : '会往下掉'), R('高度', S.z.toFixed(2) + ' m')]; },
    task: { kind: 'check', goal: '油门 ≥ 60%，让上升速度稳定下来 1 秒', fn: function (S, P, F, hold) { var a = 0.88 * P.thr / 0.045 - 9.81; return hold('vt', P.thr >= .6 && S.z > .15 && S.z < 2.5 && Math.abs(S.vz - a / 3.3) < .06) > 1; } },
    hints: ['推到 60% 后不要动，等它飞起来。', '高度到顶（2.6 m）就会停住，可以先点“重来”再试。'],
    ok: '<p>速度没有一直涨，而是停在一个值上。因为空气阻力和速度成正比：飞得越快阻力越大，直到“多出来的推力”刚好被阻力抵消。这个速度叫<b>终端速度</b>。</p><p>这其实就是你在电路课里见过的 RC 充电：油门一变，速度按指数曲线靠近新的值。<b>一阶系统</b>的影子到处都是。</p>' },

  { sec: '推力从哪来', title: '螺旋桨的平方关系', stage: 'chart', chart: CH_THRUST, P: { vbat: 4.2 },
    body: '<p>螺旋桨推力和转速的<b>平方</b>成正比；电机转速又大致和“电压 × 占空比”成正比。所以直接给 PWM 的话：</p><div class="eq">推力 = 0.88 N × (电压 / 4.2)² × 占空比²</div><p>先关掉“开根号”，找到刚好能托住 45 克的占空比。</p>',
    ctrls: [{ s: 'd', l: '滑块（占空比 / 油门）', min: 0, max: 1, step: .005, v: .5, f: pct }, { tog: 'lin', l: '开根号（固件做法）', v: 1 }],
    reads: function (S, P) { var T = 88 * (P.lin ? P.d : P.d * P.d); return [R('总推力', T.toFixed(1) + ' 克', Math.abs(T - 45) < 1.5 ? 'good' : ''), R('推力 ÷ 重力', (T / 45).toFixed(2))]; },
    task: { kind: 'check', goal: '关掉开根号，把总推力调到 45 克附近（±1.5 克）', fn: function (S, P) { return !P.lin && Math.abs(88 * P.d * P.d - 45) < 1.5; } },
    hints: ['不开根号时，悬停的占空比在 70% 左右。'],
    ok: '<p>直接给 PWM 时悬停在 71% 左右，而不是 51%。√0.51 ≈ 0.71，正好对上。</p><p>更要紧的是曲线的<b>斜率</b>：低油门的地方很平，高油门的地方很陡。下一步看看这意味着什么。</p>' },
  { sec: '推力从哪来', title: '先猜：同样加 10%', stage: 'chart', chart: CH_THRUST, P: { vbat: 4.2, d: .85, lin: 0 },
    body: '<p>还是不开根号。占空比从 20% 加到 30%，和从 80% 加到 90%，都是加 10%。</p>',
    task: { kind: 'quiz', q: '哪一次推力增加得多？', opts: ['一样多', '20→30% 多', '80→90% 多，大约是前者的 3.4 倍'], ans: 2, why: { 0: '如果是直线才会一样多。推力是占空比的平方，是一条往上弯的曲线。', 1: '低油门那段曲线很平，加 10% 几乎没反应。' } },
    ok: '<p>88 × (0.09 − 0.04) = 4.4 克，88 × (0.81 − 0.64) = 15 克，差 3.4 倍。</p><p>对控制来说这很糟：PID 输出同样的“+1%”，在低油门几乎没效果，在高油门却很猛。等于<b>控制器的增益跟着油门变</b>，在一个油门下调好的参数，换个油门就不对了。</p>' },
  { sec: '推力从哪来', title: '把弯的掰直', read: true, stage: 'chart', chart: CH_THRUST, P: { vbat: 4.2, d: .51, lin: 1 },
    body: '<p>固件的办法非常简单：控制器算出的是“想要的推力比例” m，在送给 PWM 之前<b>开一个根号</b>：</p>' +
      CODE('firmware/drone_fc/src/main.cpp', 'for (int i = 0; i < 4; i++)\n  duty[i] = sqrtf(Pid::clampf(m[i], 0, 1));   // 推力线性化', '推力 ∝ duty² = (√m)² = m，于是推力和 m 成正比。') +
      DER(['螺旋桨：推力 T = k<sub>T</sub>·n²（n 是转速）', '空心杯电机空载：n ≈ k<sub>V</sub>·V·d（d 是占空比）', '合起来：T = k<sub>T</sub>k<sub>V</sub>²·V²·d²', '令 d = √m：T = k<sub>T</sub>k<sub>V</sub>²·V²·m，对 m 是直线']) +
      DEF('线性化', '把一个非线性环节变成线性的。常见两种：一是在工作点附近取切线（泰勒展开一阶项，自控第 2 章讲的就是这种）；二是像这里一样，串一个“反函数”把非线性整个抵消掉。') +
      DEF('推重比', '满油门总推力 ÷ 重量。这台是 88 / 45 ≈ 2。推重比 2 意味着悬停只用一半油门，另一半留给姿态控制和抗风。推重比低于 1.5 的飞机会很“肉”，低于 1.2 基本控不住。') +
      PIT(['“开根号以后推力就精确了”：不对。电机有反电动势和铜损，螺旋桨效率也随转速变，开根号只是一阶近似。真飞控（比如 Betaflight）还会再加一个可调的“推力线性化”系数。', '“推重比越大越好”：推重比大的电机和电池更重，而且低油门区间变窄，悬停时分辨率反而变差。']) +
      course('phy,ctl', '大学物理：动量定理（螺旋桨推力）· 自动控制原理 第 2 章 非线性数学模型的线性化') },

  CHAPTERS[0].steps[2],
  { sec: '电池', title: '电压为什么这么要紧', read: true, stage: 'chart', chart: CH_THRUST, P: { vbat: 3.6, d: .7, lin: 1 },
    body: '<p>图上是电池 3.6 V 时的曲线：同样的油门，整条线都矮了一截。推力和电压的平方成正比，电压降 14%，推力降 27%。</p><div class="eq">悬停油门 = 0.51 × (4.2 / 电压)²</div><table class="tbl"><tr><th>电池电压</th><th>推力剩下</th><th>悬停油门</th><th>推重比</th></tr><tr><td>4.2 V（满电）</td><td>100%</td><td>51%</td><td>1.96</td></tr><tr><td>3.9 V</td><td>86%</td><td>58%</td><td>1.69</td></tr><tr><td>3.6 V</td><td>73%</td><td>68%</td><td>1.44</td></tr><tr><td>3.4 V（固件报警）</td><td>66%</td><td>77%</td><td>1.28</td></tr></table>' +
      '<p>所以固件在电压过低时直接限油门，逼你降落：</p>' + CODE('firmware/drone_fc/src/main.cpp', 'if (vbat * 1000 < VBAT_CRIT_MV) thr = fminf(thr, 0.45f);   // 电压太低，强制限油门', 'VBAT_CRIT_MV = 3200，在 config.h 里。限到 45% 后飞机会慢慢往下掉。') +
      ANA('爬楼梯', '满电时你空手上楼，轻松；没电时像背了一袋米：还能上，但已经没有余力做别的动作了。飞机也是，悬停油门越高，留给姿态控制的余量越少。') +
      PIT(['低电量时飞机晃、反应迟钝，很多人第一反应是“PID 没调好”。其实是推重比掉了，控制余量不够。', '电压还不是全部：电池有内阻，油门一推电压会瞬间再掉一截（第 20 章“电池与电源”专门讲）。']) +
      course('ana', '模拟电子技术：电源与负载 · 电路分析：功率与电压的关系') },

  CHAPTERS[0].steps[3],
  { sec: '模型', title: '电机不是一按就到', stage: 'chart', chart: CH_LAG,
    body: '<p>飞控在 20 ms 时把油门从 0 突然给到 60%（虚线），电机的推力（蓝线）要一会儿才跟上来。拖动时间常数 τ，看曲线怎么变。</p>',
    ctrls: [{ s: 'tau', l: '电机时间常数 τ', min: 5, max: 120, step: 1, v: 30, f: function (v) { return v + ' ms'; } }],
    reads: function (S, P) { return [R('到 63% 用时', P.tau + ' ms'), R('到 95% 用时', 3 * P.tau + ' ms'), R('比一圈控制循环慢', Math.round(P.tau / 2) + ' 倍')]; },
    task: { kind: 'check', goal: '把 τ 拖到 80 ms 以上看一眼，再拖回 30 ms 附近', fn: function (S, P, F) { if (P.tau >= 80) F.big = true; return F.big && Math.abs(P.tau - 30) <= 3; } },
    ok: '<p>一阶惯性环节的阶跃响应：</p><div class="eq">输出 = 60% × (1 − e<sup>−t/τ</sup>)</div><p>t = τ 时到 63%，t = 3τ 时到 95%。空心杯电机 τ 大约 30 ms，是控制循环（2 ms）的 15 倍。飞控每 2 ms 改一次主意，电机要 30 ms 才跟上，这个“慢半拍”会在第 3 章让 P 控制越晃越大。</p>' +
      DEF('时间常数 τ', '一阶系统走完 63% 路程用的时间。它决定系统有多“快”。在 s 域里，1/(τs+1) 有一个极点在 −1/τ，τ 越小极点离虚轴越远，系统越快。') },

  exStep('例题', '例题 1：电量、推力和速度', '<p>机重 45 g，满电（4.2 V）满油门总推力 88 克力（0.88 N），空气阻力 = 0.045 kg × 3.3 × 速度。</p>', [
    num('电池掉到 3.7 V，悬停油门是多少？（填百分数）', 65, 2, '%', '0.51 × (4.2/3.7)² = 0.51 × 1.289 ≈ 0.65，也就是 65%。', function (v) { return Math.abs(v - 58) < 2 ? '你可能只乘了 4.2/3.7 一次。推力和电压是平方关系。' : null; }),
    num('这时推重比是多少？', 1.52, .04, '', '88 × (3.7/4.2)² ÷ 45 = 88 × 0.776 ÷ 45 ≈ 1.52。'),
    num('回到满电，油门固定 70%，最后的上升速度是多少 m/s？', 1.18, .08, 'm/s', '多出来的加速度 = 0.88×0.7/0.045 − 9.81 = 3.88 m/s²；阻力平衡时 3.3·v = 3.88，v ≈ 1.18 m/s。', function (v) { return v > 3 ? '别忘了减掉重力加速度 9.81。' : null; })
  ], '<p>三道题对应三件事：推力和电压的平方关系、推重比、一阶系统的稳态值。</p>', { stage: 'chart', chart: CH_THRUST, P: { vbat: 3.7, d: .65, lin: 1 } }),
  exStep('例题', '例题 2：一阶惯性的数字', '<p>电机 τ = 30 ms。飞控在 t = 0 把指令从 0 跳到 60%。</p>', [
    { q: 't = 30 ms 时推力大约到了多少？', opts: ['30%', '约 38%', '60%', '约 57%'], ans: 1, why: { 0: '一阶系统在 t = τ 时走完 63%，不是 50%。', 2: '一阶系统永远“快到但还没到”，不会在有限时间内正好到达。', 3: '这是 3τ = 90 ms 时的值。' }, reveal: '60% × (1 − e⁻¹) = 60% × 0.632 ≈ 38%。' },
    num('要到 57%（95%）需要多少毫秒？', 90, 5, 'ms', '1 − e^(−t/τ) = 0.95 → t = τ·ln20 ≈ 3τ = 90 ms。'),
    { q: '用传递函数写，这个电机是？', opts: ['1 / (0.03s + 1)', '0.03s + 1', '1 / s', 'e^(−0.03s)'], ans: 0, why: { 1: '这是它的倒数，相当于一个超前环节。', 2: '这是积分环节，输出会一直涨，不会停在 60%。', 3: '这是纯延迟：30 ms 内完全不动，然后瞬间跳到位。电机不是这样的。' }, reveal: '一阶惯性环节 K/(τs+1)，这里 K = 1、τ = 0.03 s。' }
  ], '<p>记住 τ、3τ 这两个点，以后看任何一阶曲线都能一眼估出时间常数。</p>', { stage: 'chart', chart: CH_LAG, P: { tau: 30 } }),
  exStep('练习', '本章练习', '<p>五道小题，覆盖这一章的全部内容。做错的会进错题本。</p>', [
    num('装一个 10 g 的摄像头（总重 55 g），满电悬停油门是多少？（%）', 62.5, 1.5, '%', '55 / 88 = 62.5%。开了根号后油门和推力成正比，直接按重量算。'),
    num('不开根号，满电悬停的 PWM 占空比是多少？（%）', 71, 1.5, '%', '√0.51 ≈ 0.714，也就是 71%。'),
    { q: '换了一副推力大 20% 的桨，满电悬停油门变成？', opts: ['约 42%', '约 61%', '不变'], ans: 0, why: { 1: '推力变大，需要的油门应该变小。', 2: '桨的推力系数变了，悬停油门会跟着变。' }, reveal: '0.51 / 1.2 ≈ 0.425。' },
    { q: '电机时间常数 τ 越大，对控制来说？', opts: ['越好，动作更柔和', '越难控，因为执行器更慢、相位滞后更大', '没有影响'], ans: 1, why: { 0: '“柔和”的代价是慢。控制器发出指令后要等更久才见效，容易反应过头。', 2: '第 3 章会看到，正是这 30 ms 让 P 控制发散。' }, reveal: '执行器越慢，闭环越难做得又快又稳。这也是大飞机（τ 大）比小飞机难调的原因之一。' },
    { q: '低电量时飞机变得晃、反应迟钝，最可能的原因是？', opts: ['PID 参数漂了', '推重比下降，控制余量不够', '陀螺仪坏了'], ans: 1, why: { 0: 'PID 参数是写死的数字，不会因为电压变。', 2: '陀螺仪和电池电压基本无关（有 LDO 稳压）。' }, reveal: '电压低 → 推力上限低 → 悬停油门高 → 剩给姿态控制的余量少。' }
  ], '<p>第 1 章完成。你已经有了飞机最基本的数学模型。</p>', { stage: 'drone', sim: { alt: true, z0: 1 }, P: { thr: .505, vbat: 4.2 } }),
  { sec: '小结', title: '本章小结', read: true, stage: 'drone', sim: { alt: true, z0: 1 }, P: { thr: .505, vbat: 4.2 },
    body: SUMM(['<b>悬停油门</b>：推力 = 重力。这台飞机满电 51%。', '<b>推力 ∝ 占空比² × 电压²</b>。固件用 <code>sqrtf</code> 把它掰成和油门成正比，这叫线性化。', '<b>推重比</b>约 2，电压一低就往下掉，控制余量随之变少。', '<b>终端速度</b>和<b>电机惯性</b>都是一阶系统：时间常数 τ，t = τ 到 63%，3τ 到 95%。', '模型：m·a = 推力 − 重力 − 阻力，电机 1/(0.03s + 1)。后面每一章都在这个模型上加东西。']) +
      MORE(['胡寿松《自动控制原理》第 2 章：传递函数、典型环节、非线性特性的线性化。', '全权《多旋翼飞行器设计与控制》第 4 章：动力系统建模（螺旋桨、电机、电池）。', '你的项目 <code>docs/03_仿真实验说明.md</code> 和 <code>sim/quadsim.py</code>：本章模型的 Python 版本，可以自己改参数跑。', 'Betaflight 文档里的 “Thrust Linear” 参数：真实飞控怎么做推力线性化。']) },
];

/* ======================= 第 2 章 ======================= */
var C2 = CHAPTERS[1].steps;
DEEP.c2 = [
  C2[0], C2[1],
  { sec: '直觉', title: '慢动作看它怎么翻', stage: 'chart', chart: CH_CHAIN,
    body: '<p>把刚才的翻倒过程拆成三张图：推力差（上）→ 转速（中）→ 角度（下）。拖动推力差，看看翻倒要多久。</p>',
    ctrls: [{ s: 'uc', l: '推力差 u', min: .0005, max: .02, step: .0001, v: .005, f: function (v) { return (v * 100).toFixed(2) + '%'; } }],
    reads: function (S, P) { return [R('角加速度', (B * P.uc).toFixed(1) + ' rad/s²'), R('翻到 75° 用时', Math.sqrt(2 * 1.31 / (B * P.uc)).toFixed(2) + ' s', Math.sqrt(2 * 1.31 / (B * P.uc)) > 1 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: '找一个推力差，让飞机坚持 1 秒以上才翻', fn: function (S, P) { return Math.sqrt(2 * 1.31 / (B * P.uc)) > 1; } },
    hints: ['要非常小，0.25% 以下。'],
    ok: '<p>只有 0.24% 的推力差，1 秒就翻。而且翻倒时间和 √u 成反比：推力差减小 4 倍，也只多撑一倍时间。</p><p>注意三张图的形状：常数 → 斜线 → 抛物线。每过一层，就是做了一次<b>积分</b>。</p>' },
  { sec: '定义与公式', title: '两个积分器串在一起', read: true, stage: 'chart', chart: CH_CHAIN, P: { uc: .005 },
    body: DER(['推力差 u 产生力矩：M = 4 × 0.216 N × 0.0354 m × u ≈ 0.0306·u（N·m）', '力矩让转速变：J·ω̇ = M，J ≈ 2.86×10⁻⁵ kg·m²', '合起来：ω̇ = B·u，B = 0.0306 / 2.86×10⁻⁵ ≈ 1070', '角度是转速的积分：θ̇ = ω']) +
      '<p>拉普拉斯变换后：</p><div class="eq">G(s) = θ(s) / u(s) = B / s²</div>' +
      DEF('积分环节', '传递函数 1/s。输入恒定时输出一直匀速涨，永远不会自己停。飞机的横滚轴是两个积分环节串联，叫<b>双积分器</b>。') +
      '<p>它的两个极点都在原点（s = 0，二重）。按第 3 章的判据，极点不在左半平面，系统<b>不稳定</b>：任何一点点不平衡都会无限放大。</p>' +
      ANA('冰面上的箱子', '在光滑冰面上推一下箱子，它会一直滑；一直推，它越滑越快。没有摩擦力（阻尼）、没有弹簧（回复力），这就是双积分器。悬停的四轴就是一个“转动的冰面箱子”。') +
      PIT(['“重心放低，四轴就会像不倒翁一样自己回正”：不会。推力总是沿着机身方向，跟着机身一起歪，重心高低不产生回正力矩。这个误区有个名字叫“摆式火箭谬误”（pendulum rocket fallacy），火箭先驱戈达德早期的设计也犯过。', '“B = 1070 是随便取的”：它由推力、力臂、转动惯量算出来。换大电池（J 变大）或换长机臂，B 都会变，PID 参数要跟着改。']) +
      course('ctl', '自动控制原理 第 2 章 典型环节（积分环节）· 第 3 章 稳定性的概念 · 理论力学：刚体定轴转动') },
  { sec: '开环', title: '提前算好行不行？', stage: 'drone', sim: { mode: 'open', seed: 7 }, P: { off: .0037 },
    body: '<p>电池装得有点偏，产生了一个你<b>不知道大小</b>的推力差。如果不用反馈，只靠事先调一个反方向的推力差把它抵消掉呢？</p><p>拖动滑块“配平”。往哪边翻，就往反方向调一点。翻了会自动重来，也可以点“重来”。</p>',
    ctrls: [{ s: 'u', l: '配平推力差', min: -.01, max: .01, step: .0001, v: 0, f: function (v) { return (v * 100).toFixed(2) + '%'; } }],
    reads: function (S) { return [R('倾角', (S.th * D2).toFixed(1) + '°', Math.abs(S.th * D2) > 45 ? 'bad' : ''), R('坚持了', (TIMERS.ol || 0).toFixed(1) + ' s')]; },
    task: { kind: 'check', goal: '配平后点“重来”，坚持 2 秒不超过 45°', fn: function (S, P, F, hold) { return hold('ol', Math.abs(S.th * D2) < 45 && !S.crashed) > 2; } },
    hints: ['看飞机往哪边倒：往左倒，就把滑块往负的方向拖。', '答案在 −0.40% 到 −0.34% 之间。调好后点“重来”。'],
    ok: '<p>你得调到误差只有 ±0.03% 才能撑 2 秒，就算调到完美，它还是会慢慢歪：乱流、电池掉电、电机发热，都会让那个“偏”变掉。</p>' + DEF('开环控制', '控制量事先算好，不看结果。它要求模型<b>完全准确</b>、干扰<b>完全已知</b>。洗衣机按时间洗、烤面包机按时间烤都是开环；它们能用，是因为差一点也没关系。四轴差一点就翻。') },
  C2[2],
  { sec: '动手', title: '符号接反了会怎样', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0003 },
    body: '<p>画面里这台已经装好了飞控，稳稳的。现在模拟一个装机时最常见的错误：<b>陀螺仪装反了</b>（或者电机顺序接错了），飞控以为往左歪，其实是往右歪。</p>',
    ctrls: [{ tog: 'flip', l: '陀螺仪装反', v: 0 }],
    onInput: function (k, P) { if (k === 'flip') { P.kp = P.flip ? -.12 : .12; P.kd = P.flip ? -.02 : .02; } },
    task: { kind: 'check', goal: '打开“陀螺仪装反”，看它翻一次', fn: function (S, P, F) { return F.moved_flip && S.flags.crashed; } },
    ok: '<p>不到半秒就翻了，比没有飞控（开环）翻得还快。因为现在它是在<b>帮倒忙</b>：越歪越往歪的方向推。这叫<b>正反馈</b>。</p><p>真飞机第一次解锁“原地一翻”，十有八九是这个原因。固件里有一个电机测试命令，就是让你在装桨之前一个一个确认电机位置和转向。</p>' +
      CODE('firmware/drone_fc/src/config.h', '#define PIN_M1  4   // 右后  顺时针 CW\n#define PIN_M2  5   // 右前  逆时针 CCW\n#define PIN_M3  6   // 左后  逆时针 CCW\n#define PIN_M4  7   // 左前  顺时针 CW', '引脚和位置必须和混控矩阵对得上，接错一个就是正反馈。') },
  { sec: '定义与公式', title: '负反馈为什么能稳', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0008 },
    body: C2[3].body.replace(course('ctl', '自动控制原理 第 1 章 自动控制的一般概念：开环、闭环、负反馈'), '') +
      '<p>用最简单的比例反馈 u = −K·θ 代进双积分器，看看符号的作用：</p>' +
      DER(['θ̈ = B·u = −B·K·θ', '特征方程：s² + B·K = 0', 'K > 0（负反馈）：s = ±j√(BK)，在虚轴上，来回摆（下一章细讲）', 'K < 0（正反馈）：s = ±√(B|K|)，一个正实根，按 e<sup>√(B|K|)·t</sup> 爆炸']) +
      '<p>所以反馈的<b>符号</b>决定了方向对不对，反馈的<b>形式</b>（P、D、I）决定了能不能稳下来。只有负号还不够，下面三章就是在解决“怎么稳”。</p>' +
      ANA('空调', '空调测到室温比设定高，就加大制冷；低了就减小。这是负反馈。如果接反了，越热越制热，房间温度会一路飙上去。') +
      PIT(['“反馈就是负反馈”：正反馈也有用，比如施密特触发器、振荡器（模电课会讲）。但在稳定控制里，你要的是负反馈。', '“有了反馈就一定稳”：不对。下一章你会看到，负反馈加上延迟照样会发散。']) +
      course('ctl,ana', '自动控制原理 第 1 章 开环、闭环、负反馈 · 模拟电子技术：反馈放大电路（正反馈与负反馈）') },
  { sec: '固件', title: '一圈循环就是一次反馈', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0008 },
    body: '<p>固件的 <code>loop()</code> 每 2 ms 走一遍，结构就是反馈环本身：</p>' +
      CODE('firmware/drone_fc/src/main.cpp（节选）', 'void loop() {\n  while ((int32_t)(micros() - nextUs) < 0) {}   // 等到下一个 2 ms\n  nextUs += periodUs;\n\n  // ---- 1. 读传感器 ----            ← 测量（反馈那条线）\n  // ---- 2. 姿态解算 ----            ← 算出“实际角度”\n  // ---- 3. 遥控器 ----              ← 拿到“目标角度”\n  // ---- 4~6. 控制 ----              ← 比较、算 PID、混控\n  motors.write(duty);                // ← 执行器\n  // ---- 7. 低频任务：遥测、串口、LED ----\n}', '前面那个 while 循环保证每一圈正好 2 ms。控制理论默认采样周期是固定的，抖动太大会让离散化的 PID 不准（第 22 章细讲）。') +
      '<table class="tbl"><tr><th>方框图里</th><th>固件里</th><th>硬件</th></tr><tr><td>传感器</td><td><code>imu.read()</code></td><td>MPU6050 陀螺仪 + 加速度计</td></tr><tr><td>比较点</td><td><code>sp − ahrs.roll</code></td><td>ESP32 算</td></tr><tr><td>控制器</td><td><code>pidRoll.update()</code></td><td>ESP32 算</td></tr><tr><td>执行器</td><td><code>motors.write()</code></td><td>LEDC PWM → MOS 管 → 电机</td></tr><tr><td>被控对象</td><td>（不在代码里）</td><td>机身和螺旋桨</td></tr></table>' +
      NOTE('第 7 章讲传感器，第 11、18 章讲执行器的电路，第 22 章讲这 2 ms 怎么分配。整门课其实就是把这张表一格一格填满。') +
      course('dig', '微机原理 / 嵌入式系统：定时循环、外设驱动') },
  exStep('例题', '例题 1：多久会翻', '<p>推力差 u = 0.5%，B = 1070 rad/(s²·单位推力差)，从静止开始，不加控制。</p>', [
    num('角加速度是多少 rad/s²？', 5.35, .1, 'rad/s²', 'ω̇ = B·u = 1070 × 0.005 = 5.35 rad/s²。', function (v) { return Math.abs(v - 535) < 5 ? '0.5% 是 0.005，不是 0.5。' : null; }),
    num('0.5 秒后歪了多少度？', 38, 2, '°', 'θ = ½·5.35·0.5² = 0.669 rad ≈ 38°。', function (v) { return Math.abs(v - 0.67) < .05 ? '这是弧度，换成度要乘 57.3。' : Math.abs(v - 77) < 3 ? '别忘了 ½。' : null; }),
    num('翻到 75°（1.31 rad）用了几秒？', .70, .03, 's', 't = √(2θ/ω̇) = √(2 × 1.31 / 5.35) ≈ 0.70 s。')
  ], '<p>人的反应时间大约 0.2 秒，0.7 秒内要判断、出手、修正，还要不能过头，难度可想而知。</p>', { stage: 'chart', chart: CH_CHAIN, P: { uc: .005 } }),
  exStep('例题', '例题 2：B 是怎么来的', '<p>单个电机满推力 0.216 N，电机到横滚轴的距离 3.54 cm，转动惯量 J = 2.86×10⁻⁵ kg·m²。横滚时左边两个 +u，右边两个 −u。</p>', [
    num('u = 1% 时，总力矩是多少 mN·m？', .306, .01, 'mN·m', '4 × 0.216 × 0.0354 × 0.01 = 3.06×10⁻⁴ N·m = 0.306 mN·m。', function (v) { return Math.abs(v - .153) < .01 ? '左边两个加、右边两个减，四个电机都贡献力矩，是 4 不是 2。' : null; }),
    { q: '换一块大电池，J 变成 1.5 倍，B 变成多少？', opts: ['约 1600', '约 713', '不变'], ans: 1, why: { 0: 'J 在分母上，J 变大 B 变小。', 2: 'B = 力矩系数 ÷ J，J 变了 B 就变。' }, reveal: '1070 / 1.5 ≈ 713。飞机变“迟钝”了，同样的 PID 参数会显得偏软。' },
    { q: '机臂加长一倍（力臂 ×2，J 大约 ×4），B 大约变成？', opts: ['×2', '×½', '×4', '不变'], ans: 1, why: { 0: '力矩确实 ×2，但别忘了 J ×4。', 2: '力臂和 J 都变了，要一起算。', 3: '两个都变了，变化不会正好抵消。' }, reveal: '2 / 4 = ½。大飞机天生更“懒”，这是它们需要更大 PID 增益的原因。' }
  ], '<p>以后换电池、换桨、换机架，你就知道 PID 为什么要重调了。</p>', { stage: 'chart', chart: CH_CHAIN, P: { uc: .01 } }),
  exStep('练习', '本章练习', '<p>五道小题。</p>', [
    { q: '横滚轴从推力差到角度的传递函数是？', opts: ['B / s', 'B / s²', 'B / (s + 1)', 'B·s'], ans: 1, why: { 0: '这是推力差到<b>转速</b>的传递函数，再积分一次才是角度。', 2: '这是一阶惯性，会自己停下来，飞机不会。', 3: '这是微分，方向反了。' }, reveal: '推力差 → 转速积分一次，转速 → 角度再积分一次：B/s²。' },
    { q: 'B/s² 的极点在哪？', opts: ['s = −1070', 's = 0（二重）', 's = ±1070j', '没有极点'], ans: 1, why: { 0: 'B 只是增益，不决定极点位置。', 2: '这是 s² + 1070 = 0 的根，不是 s² = 0。', 3: '分母是 s²，令它为 0 就有极点。' }, reveal: '分母 s² = 0，二重极点在原点。' },
    num('推力差 1%，几秒翻到 75°？', .49, .03, 's', '√(2 × 1.31 / 10.7) ≈ 0.49 s。'),
    { q: '洗衣机按设定时间洗衣服，属于？', opts: ['开环控制', '闭环控制'], ans: 0, why: { 1: '它不测衣服洗干净了没有，只按时间走。' }, reveal: '开环。高端洗衣机会测水的浑浊度来决定漂洗次数，那就变成了闭环。' },
    { q: '新装好的四轴一解锁就原地翻，首先该查？', opts: ['把 Kp 调大', '电机顺序、转向和陀螺仪方向', '换电池'], ans: 1, why: { 0: '如果是正反馈，Kp 越大翻得越快。', 2: '没电只会飞不起来，不会一解锁就翻。' }, reveal: '一解锁就翻，几乎总是符号问题（正反馈）。先用电机测试命令逐个确认。' }
  ], '<p>第 2 章完成。你已经知道为什么需要反馈，接下来三章搭出反馈的具体形式。</p>', { stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0008 } }),
  { sec: '小结', title: '本章小结', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0008 },
    body: SUMM(['四轴横滚轴是<b>双积分器</b> B/s²，B ≈ 1070，两个极点在原点，天生不稳定。', '0.24% 的推力差就能在 1 秒内翻掉，翻倒时间 ∝ 1/√u。', '<b>开环</b>要求模型和干扰完全已知，对四轴不可行。', '<b>负反馈</b>把输出测回来和目标比较；符号接反就是<b>正反馈</b>，翻得比不控还快。', '固件的 <code>loop()</code> 每 2 ms 走一次“测量 → 比较 → 计算 → 执行”，就是反馈环本身。', '重心高低不会让四轴自己回正（摆式火箭谬误）。']) +
      MORE(['胡寿松《自动控制原理》第 1 章：开环、闭环、反馈控制的基本概念和方框图。', '胡寿松《自动控制原理》第 2 章 2.3 节：典型环节的传递函数。', 'Ogata《现代控制工程》第 1、2 章：英文教材里讲得最直观的一本，例子很多。', '维基百科 “Pendulum rocket fallacy” 词条：重心为什么救不了火箭和四轴。']) },
];

/* ======================= 第 3 章 ======================= */
var C3 = CHAPTERS[2].steps, ROUTH = C3.filter(function (s) { return s.task && s.task.kind === 'ex'; })[0], C3WHY = C3.filter(function (s) { return s.title === '为什么只用 P 不行'; })[0];
DEEP.c3 = [
  C3[0], C3[1], C3[2],
  { sec: '动手', title: '理想和真实差在哪', stage: 'chart', chart: CH_PRESP,
    body: '<p>左图：从 10° 松手，只有 P 控制。灰色虚线是“电机反应无限快”的理想情况，彩色线可以切换成“电机慢 30 ms”的真实情况。右图是对应的<b>极点</b>。</p>',
    ctrls: [{ s: 'kp', l: 'Kp', min: .01, max: .3, step: .005, v: .1, f: function (v) { return v.toFixed(3); } }, { tog: 'lag', l: '加上电机惯性', v: 0 }],
    reads: function (S, P) { var wn = Math.sqrt(B * P.kp), r = cubicRoots(TAU, 1, 0, B * P.kp).filter(function (z) { return Math.abs(z[1]) > .1; })[0]; return [R('ωn', wn.toFixed(1) + ' rad/s'), R('周期', (2 * Math.PI / wn).toFixed(2) + ' s'), R('真实情况发散速率 σ', P.lag ? r[0].toFixed(2) + ' /s' : '（理想情况为 0）', P.lag ? 'bad' : '')]; },
    task: { kind: 'check', goal: '打开“电机惯性”，并把 Kp 拖到 0.2 以上对比', fn: function (S, P) { return P.lag && P.kp >= .2; } },
    ok: '<p>理想情况：极点正好在虚轴上，一直等幅摆，不增不减。真实情况：极点被电机惯性推到了<b>右半平面</b>，振幅按 e<sup>σt</sup> 增长。Kp 越大，极点越往右，发散越快。</p><p>这就是“只用 P 必然不稳”的图像版。下一步用公式讲清楚。</p>' },
  { sec: '定义与公式', title: '为什么只用 P 不行', read: true, stage: 'chart', chart: CH_PRESP, P: { kp: .12, lag: 0 },
    body: C3WHY.body.replace(/<div class="note">[\s\S]*?<\/div>/, '').replace(course('ctl', '自动控制原理 第 3 章 时域分析：二阶系统、劳斯稳定判据'), '') +
      '<p>理想情况的解可以直接写出来：从 θ₀ 松手，</p><div class="eq">θ(t) = θ₀ · cos(ω<sub>n</sub>t)，ω<sub>n</sub> = √(B·Kp)</div>' +
      DEF('无阻尼自然频率 ω<sub>n</sub>', '没有阻尼时系统自己振荡的角频率。弹簧越硬（Kp 越大）、质量越小（B 越大），振得越快。Kp = 0.12 时 ω<sub>n</sub> = 11.3 rad/s，约 1.8 Hz。') +
      course('ctl', '自动控制原理 第 3 章 时域分析：二阶系统、劳斯稳定判据') },
  { sec: '定义与公式', title: '慢半拍为什么会越摆越大', read: true, stage: 'chart', chart: CH_PRESP, P: { kp: .12, lag: 1 },
    body: '<p>电机慢 30 ms，相当于飞控的指令总是“晚到”一点。用泰勒展开近似一下：</p>' +
      DER(['电机输出 ≈ 指令往后推 τ：u(t − τ)', 'u(t − τ) ≈ u(t) − τ·u̇(t)，而 u = −Kp·θ，所以 u̇ = −Kp·θ̇', '代回去：θ̈ = −B·Kp·θ <b>+ B·Kp·τ·θ̇</b>', '多出来的那一项和速度同号，是一个<b>负的阻尼</b>', '等效阻尼比 ζ ≈ −ω<sub>n</sub>τ / 2 = −11.3 × 0.03 / 2 ≈ −0.17']) +
      '<p>阻尼为负，意思是系统每摆一次，非但不消耗能量，反而被“推”进去一点能量。精确解（解三次方程）给出 ζ ≈ −0.15，和这个近似很接近。</p>' +
      ANA('荡秋千', '荡秋千时，你在秋千往前走的时候用力，越荡越高。电机晚 30 ms，恰好让推力的一部分落在“顺着运动方向”的时刻，就像一个在错误时机帮你荡秋千的人。') +
      PIT(['“延迟很小，可以忽略”：30 ms 相对 1.8 Hz 的摆动周期（550 ms）只有 5%，就足以让系统发散。在控制里，延迟和相位是“小数字，大后果”。', '“把 Kp 调小就稳了”：Kp 小只是发散得慢，σ 永远大于 0。']) +
      course('ctl', '自动控制原理 第 3 章 二阶系统的阻尼比 · 第 5 章 延迟环节的相位滞后（预告）') },
  ROUTH,
  { sec: '固件', title: '固件里有一个纯 P 控制', stage: 'drone', sim: { mode: 'cascade' }, P: { kr: .02, turb: .0003 },
    body: '<p>奇怪的是，固件的角度环恰恰就是一个纯 P：</p>' + CODE('firmware/drone_fc/src/main.cpp', 'rr = Pid::clampf(gains.angleKp * (spRoll * radians(MAX_ANGLE_DEG) - ahrs.roll),\n                 -maxRate, maxRate);    // 角度环：外环 P，ANGLE_KP = 6', '输出的不是推力差，而是“想要的转速”。') +
      '<p>它不发散，因为它后面还有一个角速度环（内环）。拖一拖角度环的 Kp，推一下看看。</p>',
    ctrls: [{ s: 'ka', l: '角度环 Kp（固件 6）', min: 1, max: 14, step: .5, v: 6, f: function (v) { return v.toFixed(1); } }],
    reads: function (S, P) { return [R('回正时间常数 1/Kp', (1000 / P.ka).toFixed(0) + ' ms'), R('倾角', (S.th * D2).toFixed(1) + '°')]; },
    task: { kind: 'check', goal: '试两个不同的 Kp，各推一下', fn: function (S, P, F) { F.kas = F.kas || {}; if (S.flags.pushed && S.t - S.flags.pushT > .8) F.kas[P.ka] = 1; return Object.keys(F.kas).length >= 2; } },
    ok: '<p>内环把飞机变成了“你要多快转，它就多快转”。在外环看来，被控对象从 B/s²（双积分）变成了约 1/s（单积分）：</p><div class="eq">θ̇ = Ka·(θ<sub>目标</sub> − θ)  →  一阶系统，时间常数 1/Ka</div><p>对单积分器，纯 P 就够了，而且没有稳态误差。Ka = 6 时时间常数约 170 ms。<b>同一个 P 控制，换一个被控对象，结论完全不同。</b>第 6 章会把这个串级结构讲透。</p>' +
      DEF('系统的型别', '开环传递函数里积分环节（1/s）的个数。双积分器是 2 型，单积分器是 1 型。型别决定了 P 控制能不能稳、有没有稳态误差（第 5 章）。') },
  exStep('例题', '例题 1：算摆动频率', '<p>只有 P 控制，忽略电机惯性，B = 1070，Kp = 0.1。</p>', [
    num('ωn 是多少 rad/s？', 10.34, .15, 'rad/s', '√(1070 × 0.1) = √107 ≈ 10.34 rad/s。', function (v) { return Math.abs(v - 107) < 1 ? '还要开根号。' : null; }),
    num('摆动频率是多少 Hz？', 1.65, .05, 'Hz', 'f = ωn / 2π = 10.34 / 6.28 ≈ 1.65 Hz。', function (v) { return Math.abs(v - 10.3) < .3 ? '这是角频率 rad/s，要除以 2π 才是 Hz。' : null; }),
    num('想让它以 2 Hz 摆动，Kp 应该是多少？', .148, .006, '', 'ωn = 2π × 2 = 12.57，Kp = ωn² / B = 158 / 1070 ≈ 0.148。')
  ], '<p>频率和 √Kp 成正比：Kp 翻 4 倍，摆动频率才翻倍。</p>', { stage: 'chart', chart: CH_PRESP, P: { kp: .1, lag: 0 } }),
  exStep('例题', '例题 2：负阻尼有多危险', '<p>Kp = 0.12，电机 τ = 0.03 s。精确解出的复数极点是 1.6 ± 10.7j。</p>', [
    { q: '振幅大约多久翻一倍？', opts: ['约 0.04 s', '约 0.43 s', '约 4.3 s'], ans: 1, why: { 0: '把 σ 当成了 16。实部是 1.6 /s。', 2: '多算了一个 10 倍。' }, reveal: '振幅 ∝ e^(1.6t)，翻倍时间 = ln2 / 1.6 ≈ 0.43 s。' },
    num('从 2° 开始，大约几秒后超过 75°？', 2.3, .25, 's', '75 / 2 = 37.5 倍，ln(37.5) / 1.6 ≈ 2.3 s。'),
    { q: '用近似公式 ζ ≈ −ωnτ/2 算的阻尼比是？', opts: ['−0.17', '+0.17', '−1.7'], ans: 0, why: { 1: '电机延迟给的是负阻尼，符号是负的。', 2: '30 ms 是 0.03 s，不是 0.3 s。' }, reveal: '−11.3 × 0.03 / 2 ≈ −0.17，精确值 −1.6 / 10.8 ≈ −0.15。' }
  ], '<p>两秒就翻，这就是你在第 3 步看到的“越摆越大”。</p>', { stage: 'chart', chart: CH_PRESP, P: { kp: .12, lag: 1 } }),
  exStep('练习', '本章练习', '<p>五道小题。</p>', [
    { q: '理想情况（无电机惯性）下，P 控制的闭环极点在？', opts: ['左半平面', '虚轴上', '右半平面', '原点'], ans: 1, why: { 0: '没有阻尼项，极点不会往左。', 2: '这是加了电机惯性以后的情况。', 3: '原点是不加控制时的极点。' }, reveal: 's² + B·Kp = 0 → s = ±j√(B·Kp)，在虚轴上：等幅振荡，临界稳定。' },
    { q: 'Kp 从 0.05 调到 0.2，摆动频率变成原来的？', opts: ['4 倍', '2 倍', '√2 倍', '不变'], ans: 1, why: { 0: '频率和 √Kp 成正比，不是和 Kp 成正比。', 2: '0.2 / 0.05 = 4，√4 = 2。', 3: 'Kp 变了，ωn 就变了。' }, reveal: '√4 = 2 倍。' },
    { q: '只有 P 控制时，电机越慢（τ 越大），飞机？', opts: ['发散得越快', '发散得越慢', '反而稳定了'], ans: 0, why: { 1: 'τ 越大，指令晚到得越多，负阻尼越大。', 2: 'τ 越大越不稳。' }, reveal: 'ζ ≈ −ωnτ/2，τ 越大，负阻尼越大。' },
    num('固件角度环 Kp = 6，回正时间常数是多少毫秒？', 167, 5, 'ms', '1 / 6 ≈ 0.167 s = 167 ms。'),
    { q: '为什么固件的角度环可以只用 P？', opts: ['因为 ANGLE_KP 很小', '因为内环把被控对象变成了近似单积分器', '因为陀螺仪很准'], ans: 1, why: { 0: 'Kp 大小只影响快慢，不改变“双积分器 + P 必然不稳”的结论。', 2: '传感器准不准不改变系统结构。' }, reveal: '对 1/s，P 控制得到一阶系统，稳定；对 1/s²，P 控制得到无阻尼振荡。' }
  ], '<p>第 3 章完成。你已经知道 P 缺的是什么：阻尼。下一章加上 D。</p>', { stage: 'drone', sim: { mode: 'pid' }, P: { kp: .1, turb: .0002 } }),
  { sec: '小结', title: '本章小结', read: true, stage: 'chart', chart: CH_PRESP, P: { kp: .12, lag: 1 },
    body: SUMM(['P 控制：u = Kp × 误差，像一根弹簧，Kp 是硬度。', '对双积分器，P 控制的极点在虚轴上：±j√(B·Kp)，等幅振荡，ωn ∝ √Kp。', '电机 30 ms 惯性带来<b>负阻尼</b>（ζ ≈ −ωnτ/2），极点跑进右半平面，越摆越大。', '劳斯判据：特征方程缺 s 的一次项，不管 Kp 多少都不稳定。', '同样是 P，对单积分器（固件角度环）就是稳定的一阶系统。被控对象的<b>型别</b>决定了 P 够不够用。']) +
      MORE(['胡寿松《自动控制原理》第 3 章 3.3 节：二阶系统的时域分析；3.6 节：劳斯判据。', 'Åström & Murray《Feedback Systems》第 4 章：免费在线教材，用“负阻尼”解释振荡的那一段非常清楚。', '你的项目 <code>docs/</code> 里的调参指南：为什么先调内环、再调外环。']) },
];

/* ---- 替换进 CHAPTERS ---- */
['c1', 'c2', 'c3'].forEach(function (id) { var ch = CHAPTERS.filter(function (c) { return c.id === id; })[0]; ch.steps = DEEP[id].filter(Boolean); });
