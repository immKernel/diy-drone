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
    if (Math.abs(th) > 1.4) th = 1.4 * Math.sign(th);
    xs.push(t2); ys.push(th * D2); mx = Math.max(mx, Math.abs(th * D2));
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
  for (var t = 0; t <= .3; t += dt) { var e = sp - w; integ = clamp(integ + .15 * e * dt, -.1, .1); var u = clamp(kr * e + integ, -.3, .3); m += (u - m) * dt / TAU; w += B * m * dt; xs.push(t); ys.push(w * D2); }
  var mx = Math.max.apply(null, ys), t10 = null, t90 = null; ys.forEach(function (v, i) { if (t10 === null && v >= 10) t10 = xs[i]; if (t90 === null && v >= 90) t90 = xs[i]; });
  return { t: xs, y: ys, os: Math.max(0, mx - 100), tr: t90 === null ? 1 : t90 - t10 };
}
var CH_RATE = function (g, W, H, P) {
  var r = rateRun(P.kr);
  plot(g, { x: 0, y: 26, w: W, h: H - 26 }, { x0: 0, x1: 300, y0: 0, y1: 160, xl: '时间 / ms', yl: '转速 / (°/s)（目标 100°/s）', hl: [{ y: 100, c: col('text-muted') }, { y: 115, c: ca('j', .6), dash: [2, 3] }], series: [{ x: r.t.map(function (v) { return v * 1000; }), y: r.y, c: col('ctl'), w: 3 }] });
  legend(g, 14, 12, [['只看内环：给一个转速指令，看转速跟得怎么样', col('ctl')]]);
};

/* ======================= 第 4 章 D ======================= */
(function () {
  var stD = { stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, turb: .0003 } };
  setSteps('c4', [
    ST('c4', '加一个刹车'), ST('c4', '先猜：D 用的是什么信号'),
    { sec: '动手', title: '把 ζ 从小拖到大', stage: 'chart', chart: CH_ZETA, P: { kp: .12 },
      body: '<p>这次不用飞机，直接看“目标从 0 跳到 20°”时角度怎么走。Kp 固定 0.12，只调 Kd。</p><p>找一组让它<b>超调小于 5%</b>、并且 <b>0.5 秒内进入 ±2%</b> 的 Kd。</p>',
      ctrls: [{ s: 'kd', l: 'Kd', min: .002, max: .05, step: .0005, v: .006, f: function (v) { return v.toFixed(4); } }],
      reads: function (S, P) { var wn = Math.sqrt(B * P.kp), z = B * P.kd / (2 * wn), ts = settleOf(step2(z, wn, 1, 1000)); return [R('ζ', z.toFixed(2)), R('超调', osOf(z).toFixed(1) + '%', osOf(z) < 5 ? 'good' : 'bad'), R('调节时间', (ts * 1000).toFixed(0) + ' ms', ts < .5 ? 'good' : 'bad')]; },
      task: { kind: 'check', goal: '超调 < 5% 并且调节时间 < 0.5 s', fn: function (S, P) { var wn = Math.sqrt(B * P.kp), z = B * P.kd / (2 * wn); return osOf(z) < 5 && settleOf(step2(z, wn, 1, 1000)) < .5; } },
      hints: ['ζ 要在 0.7 以上。', 'Kd 大约 0.015~0.02。'],
      ok: '<p>两个要求在“抢”同一个 ζ：太小超调大，太大又慢（ζ = 1 以后，越大越慢，像在泥里走）。ζ ≈ 0.7 附近两边都兼顾，这就是课本里“最佳阻尼比 0.707”的由来。</p>' +
        DEF('调节时间 t<sub>s</sub>', '响应进入并保持在终值 ±2%（或 ±5%）以内所需的时间。欠阻尼时近似 t<sub>s</sub> ≈ 4 / (ζω<sub>n</sub>)，所以 ζω<sub>n</sub>（极点的实部）决定了衰减有多快。') },
    ST('c4', '刹车太灵也不好'),
    ST('c4', '阻尼比和超调'),
    { sec: '定义与公式', title: '加上电机惯性以后', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .004, turb: .0002 },
      body: '<p>第 3 章说过，电机慢 30 ms 让只有 P 的系统发散。加了 D 以后呢？特征方程变成三阶：</p><div class="eq">0.03·s³ + s² + B·Kd·s + B·Kp = 0</div><p>列劳斯表：</p><div class="eq">s³ │ 0.03        B·Kd\ns² │ 1           B·Kp\ns¹ │ B·Kd − 0.03·B·Kp\ns⁰ │ B·Kp</div>' +
        DER(['第一列全正才稳定', '只要看 s¹ 那一行：B·Kd − 0.03·B·Kp > 0', '化简：<b>Kd > 0.03·Kp</b>（0.03 就是电机时间常数 τ）', 'Kp = 0.12 时，Kd 至少要 0.0036']) +
        '<p>直觉上：电机慢 τ 秒，D 的“提前量”至少要把这 τ 秒补回来。画面里这台飞机 Kd = 0.004，刚过临界，你能看到它晃很久才停。</p>' +
        ANA('汽车减震器', 'P 是弹簧，D 是减震器。弹簧再硬，没有减震器车会一直上下颠。减震器（D）太软，颠很久；太硬，过坎时又会把冲击直接传给车身（对应 D 放大噪声）。') +
        PIT(['“D 越大越稳”：在这个简化模型里没有上限，但真实系统还有滤波和采样延迟，D 太大会让高频噪声和延迟一起作怪，第 13 章会看到。', '“D 是对误差求导”：固件里是对<b>测量值</b>求导（下一步讲为什么）。']) +
        course('ctl', '自动控制原理 第 3 章 劳斯判据 · 第 6 章 PD 控制与超前校正') },
    { sec: '动手', title: 'D 作用在谁身上', stage: 'chart', chart: CH_DKICK, P: {},
      body: '<p>摇杆猛地一打，目标角度从 0 瞬间跳到 20°。如果 D 对<b>误差</b>求导，误差在那一瞬间跳了 20°，导数是无穷大……</p><p>切换两种写法，看下面的推力差曲线。</p>',
      ctrls: [{ tog: 'derr', l: 'D 作用在误差上', v: 0 }],
      task: { kind: 'check', goal: '打开再关掉，对比两种写法', fn: function (S, P, F) { if (P.derr) F.on = true; return F.on && !P.derr; } },
      ok: '<p>对误差求导时，打杆那一下推力差直接顶到上限 30%，这叫<b>微分冲击</b>（derivative kick）。电机会“咯噔”一下，飞机也会多冲一点。</p><p>目标不变的时候，误差的导数 = −测量值的导数，两种写法完全一样；只有目标跳变时才不同。所以固件用测量值：</p>' +
        CODE('firmware/drone_fc/src/pid.h', '// 微分作用在测量值上：摇杆猛打时不会产生冲击\nfloat d = first ? 0 : -(meas - prevMeas) / dt;\nfloat a = dt / (dt + 1.0f / (2 * M_PI * dLpfHz));   // 一阶低通，D 项对噪声很敏感\ndFilt += a * (d - dFilt);', 'dLpfHz 默认 30 Hz。first 标志让第一次调用不产生假的导数。') },
    EXS('c4')[0],
    exStep('例题', '例题 2：D 至少要多大', '<p>电机 τ = 0.03 s，B = 1070，Kp 想加到 0.2。</p>', [
      num('稳定所需的最小 Kd 是多少？', .006, .0003, '', 'Kd > τ·Kp = 0.03 × 0.2 = 0.006。', function (v) { return Math.abs(v - .0036) < .0003 ? '这是 Kp = 0.12 时的值，现在 Kp 是 0.2。' : null; }),
      num('取这个最小值，ζ（按二阶公式）大约是多少？', .22, .02, '', 'ωn = √(1070 × 0.2) = 14.6；ζ = 1070 × 0.006 / (2 × 14.6) ≈ 0.22。'),
      num('想要 ζ = 0.7，Kd 应该取多少？', .0191, .0008, '', 'Kd = 2ζωn / B = 2 × 0.7 × 14.6 / 1070 ≈ 0.019。')
    ], '<p>“刚好稳定”和“好用”差很远：临界值只能保证不发散，ζ 才决定好不好用。</p>', { stage: 'chart', chart: CH_ZETA, P: { kp: .2, kd: .019 } }),
    practice([
      { q: '加了 D 以后，特征方程里多出来的是哪一项？', opts: ['s³ 项', 's 的一次项', '常数项'], ans: 1, why: { 0: 's³ 来自电机惯性，不是 D。', 2: '常数项来自 Kp。' }, reveal: 'D 给了“和转速成正比的力”，在特征方程里就是 B·Kd·s。' },
      { q: 'ζ = 0.5 时阶跃超调大约是？', opts: ['5%', '16%', '50%'], ans: 1, why: { 0: '这是 ζ ≈ 0.7 的超调。', 2: '超调不等于 ζ。' }, reveal: 'e^(−πζ/√(1−ζ²)) = e^(−1.81) ≈ 16%。' },
      num('Kp = 0.12、Kd = 0.02，按 ts ≈ 4/(ζωn) 估算调节时间（秒）？', .37, .03, 's', 'ζωn = B·Kd/2 = 10.7，ts ≈ 4/10.7 ≈ 0.37 s。'),
      { q: '固件的 D 项为什么对测量值而不是误差求导？', opts: ['算得快', '避免摇杆猛打时的微分冲击', '陀螺仪只能这样用'], ans: 1, why: { 0: '计算量一样。', 2: '两种写法都能用陀螺仪。' }, reveal: '目标突变时，误差的导数会瞬间很大，测量值的导数不会。' },
      { q: '飞机电机发烫、有尖锐的嗡嗡声，姿态却很稳，最可能是？', opts: ['Kp 太小', 'Kd 太大，把陀螺仪噪声放大送进了电机', 'Ki 太大'], ans: 1, why: { 0: 'Kp 小只会软，不会尖叫。', 2: 'Ki 太大是低频的慢摆，不是高频。' }, reveal: 'D 对高频噪声的增益最大。先降 Kd 或降低 D 项低通的截止频率。' }
    ], '<p>第 4 章完成。PD 已经能让飞机稳住了，但还剩一个问题：稳在哪。</p>', stD),
    summary(stD, ['D 项 = −Kd × 转速，陀螺仪直接给出转速，所以 D 几乎是“免费”的。', '二阶系统：ωn = √(B·Kp) 决定快慢，ζ = B·Kd/(2ωn) 决定冲不冲过头，ζ ≈ 0.7 最均衡。', '超调 = e^(−πζ/√(1−ζ²))，调节时间 ≈ 4/(ζωn)。', '考虑电机惯性时，劳斯判据给出 Kd > τ·Kp。', 'D 对测量值求导，避免微分冲击；再加 30 Hz 低通，压住噪声。'],
      ['胡寿松《自动控制原理》第 3 章 3.3 节：欠阻尼二阶系统的性能指标推导。', '胡寿松《自动控制原理》第 6 章 6.3 节：串联超前校正（PD 的频域解释）。', 'Brett Beauregard 的博客系列 “Improving the Beginner’s PID”：Derivative Kick 那一篇，和固件做法一致。'])
  ]);
})();

/* ======================= 第 5 章 I ======================= */
(function () {
  var stI = { stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, ki: .15, off: .015 } };
  setSteps('c5', [
    ST('c5', '电池往右挪了一点'), ST('c5', '先猜'),
    { sec: '定义与公式', title: '稳态误差从哪来', read: true, stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, off: .015 },
      body: '<p>重心偏移相当于一个恒定的干扰 d 加在推力差上。稳定以后什么都不动了：转速 0、角加速度 0。</p>' +
        DER(['稳态时 θ̈ = 0，所以 B·(u + d) = 0，即 u = −d', 'PD 稳态时转速为 0，D 项输出 0，所以 u = Kp·e', '于是 e = −d / Kp：误差和干扰成正比、和 Kp 成反比', 'd = 1.5%、Kp = 0.12：e = 0.125 rad ≈ 7.2°']) +
        '<p>用拉普拉斯变换和<b>终值定理</b>写也一样：e<sub>ss</sub> = lim<sub>s→0</sub> s·E(s)。在 s → 0 时 PD 控制器的增益就是 Kp，有限；而 I 项 Ki/s 的增益趋于无穷，所以误差被“压”成 0。</p>' +
        DEF('终值定理', '若 sF(s) 的极点都在左半平面，则 f(∞) = lim<sub>s→0</sub> sF(s)。它让你不用解微分方程，直接算出稳定后的值。') +
        '<table class="tbl"><tr><th>控制器</th><th>恒定干扰下</th></tr><tr><td>P / PD</td><td>e = d / Kp，有稳态误差</td></tr><tr><td>PI / PID</td><td>e = 0</td></tr></table>' +
        course('ctl', '自动控制原理 第 3 章 3.6 节 稳态误差 · 拉普拉斯变换终值定理') },
    ST('c5', '加上 I'),
    { sec: '动手', title: 'Ki 太大会怎样', stage: 'drone', sim: { mode: 'pid' }, P: { kp: .12, kd: .02, off: .015 },
      body: '<p>Ki 越大，误差消得越快。那是不是越大越好？把 Ki 拖到 2.5 以上试试。</p>',
      ctrls: [{ s: 'ki', l: 'Ki 积分', min: 0, max: 4, step: .05, v: .15, f: function (v) { return v.toFixed(2); } }],
      reads: function (S) { return [R('倾角', (S.th * D2).toFixed(1) + '°'), R('最近 2 秒最大', S.maxAbs(2).toFixed(1) + '°', S.maxAbs(2) > 5 ? 'bad' : '')]; },
      task: { kind: 'check', goal: 'Ki ≥ 2.5，看到 5° 以上的慢摆', fn: function (S, P) { return P.ki >= 2.5 && S.t > 3 && S.maxAbs(2) > 5; } },
      ok: '<p>出现了一个慢慢的大摆。I 项是“过去误差的总和”，它对现在的反应天生慢半拍（相位滞后 90°）。Ki 太大，等于把一个很慢的东西放大了，它就会推过头、再推回来。</p><p>经验：先用 P、D 调好，再从小往大加 Ki，加到偏差能在一两秒内消掉就停。固件 Ki = 0.15。</p>' },
    ST('c5', '积分会“攒过头”'),
    { sec: '动手', title: '地上斜放，一起飞就翻', stage: 'chart', chart: CH_WINDUP, P: { tg: 10, lim: 0, rst: 0 },
      body: '<p>飞机放在一个 8° 的斜坡上，解锁后在地上等了一会儿才推油门。这段时间它一直“觉得”自己歪了 8°。</p><p>先把两个保护都关掉，看起飞后会怎样；再一个个打开。</p>',
      ctrls: [{ s: 'tg', l: '在地上等了', min: 0, max: 20, step: .5, v: 10, f: function (v) { return v.toFixed(1) + ' 秒'; } }, { tog: 'lim', l: '积分限幅 ±10%', v: 0 }, { tog: 'rst', l: '低油门时清零积分', v: 0 }],
      reads: function (S, P) { var r = windupRun(P); return [R('起飞时积分', (Math.abs(r.i0) * 100).toFixed(0) + '%', Math.abs(r.i0) > .1 ? 'bad' : ''), R('最大倾角', r.max > 75 ? '翻了' : r.max.toFixed(0) + '°', r.max > 45 ? 'bad' : 'good')]; },
      task: { kind: 'check', goal: '先看到“翻了”，再把两个保护都打开', fn: function (S, P, F) { var r = windupRun(P); if (r.max > 75) F.big = true; return F.big && P.lim && P.rst && r.max < 15; } },
      ok: '<p>只开限幅时，积分最多攒到 10%，起飞时还是会猛地歪一下；再加上“低油门清零”，起飞时积分从 0 开始，干干净净。这两句就是固件里的：</p>' +
        CODE('firmware/drone_fc/src/pid.h + main.cpp', 'integ = clampf(integ + ki * err * dt, -iLimit, iLimit);   // 限幅，iLimit = 0.1\n...\nif (thrIn < 0.05f && state == ARMED) resetPids();   // 地面上不积分') +
        PIT(['“积分限幅设成和输出限幅一样就行”：积分只该负责“补偿慢变化的偏差”，它的限幅应该明显小于总输出，给 P、D 留空间。', '“清零积分就好了，限幅没必要”：空中也可能饱和（比如撞到东西被卡住），限幅是第二道保险。']) },
    EXS('c5')[0],
    exStep('例题', '例题 2：积分要攒多久', '<p>干扰 1.5%，Kp = 0.12，Ki = 0.15（单位：推力差 / (rad·s)）。只看 I 项，假设误差一直保持在初始的 7.2°（0.125 rad）。</p>', [
      num('I 项每秒能攒多少推力差（%）？', 1.88, .1, '%/s', '0.15 × 0.125 = 0.0188/s，约 1.9%/s。'),
      num('攒到 1.5% 大约要几秒？', .8, .08, 's', '1.5 / 1.88 ≈ 0.8 s。（实际误差边攒边变小，所以真实时间更长，大约 2~3 秒。）'),
      { q: '想让它快一倍消除偏差，最直接的办法是？', opts: ['Ki 翻倍', 'Kp 翻倍', 'Kd 翻倍'], ans: 0, why: { 1: 'Kp 翻倍让初始误差减半，I 项攒得也慢了一半，总时间差不多。', 2: 'D 只在转动时起作用。' }, reveal: 'Ki 翻倍，攒得快一倍。但别忘了上一步：Ki 太大会慢摆。' }
    ], '<p>估算的意义不在精确，而在数量级：知道是 1 秒还是 10 秒，就知道参数在不在合理范围。</p>', stI),
    ST('c5', '本章小测'),
    practice([
      num('干扰 2%，Kp = 0.1，PD 控制的稳态误差是多少度？', 11.5, .6, '°', 'e = 0.02 / 0.1 = 0.2 rad ≈ 11.5°。', function (v) { return Math.abs(v - .2) < .02 ? '这是弧度，要换成度。' : null; }),
      { q: '终值定理的使用前提是？', opts: ['系统必须稳定（sF(s) 极点都在左半平面）', '输入必须是阶跃', '系统必须是二阶'], ans: 0, why: { 1: '任何输入都可以，只要终值存在。', 2: '和阶数无关。' }, reveal: '不稳定的系统没有终值，强行套公式会得到错误答案。' },
      { q: 'I 项在频域里带来多少相位滞后？', opts: ['0°', '45°', '90°', '180°'], ans: 2, why: { 0: '那是 P。', 1: '一阶惯性在转折频率处才是 45°。', 3: '那是两个积分。' }, reveal: '1/s 的相位恒为 −90°，这是它容易让系统慢摆的原因。' },
      { q: '什么情况会导致积分饱和？', opts: ['误差长时间存在但系统无法响应', '陀螺仪噪声大', 'Kp 太大'], ans: 0, why: { 1: '噪声均值为 0，积分会互相抵消。', 2: 'Kp 和积分饱和无关。' }, reveal: '地面上、电机顶满时、被东西卡住时，误差在但飞机动不了，积分就越攒越多。' },
      { q: '固件里哪一句防止了地面积分？', opts: ['clampf(integ, -iLimit, iLimit)', 'if (thrIn < 0.05f) resetPids()', 'dFilt += a * (d - dFilt)'], ans: 1, why: { 0: '这是限幅，空中地面都起作用。', 2: '这是 D 项低通。' }, reveal: '油门低于 5% 就认为在地上，把积分清零。' }
    ], '<p>第 5 章完成。P、I、D 三项都齐了。</p>', stI),
    summary(stI, ['P/PD 控制在恒定干扰下有稳态误差 e = d / Kp。', 'I 项把误差累加起来，s → 0 时增益无穷大，稳态误差为 0（终值定理）。', 'I 项有 90° 相位滞后，Ki 太大会出现低频慢摆。', '积分饱和：误差在但系统动不了，积分越攒越多。用积分限幅 + 低油门清零防止。', 'P 管现在、I 管过去、D 管将来。'],
      ['胡寿松《自动控制原理》第 3 章 3.6 节：稳态误差与误差系数。', 'Åström & Hägglund《PID Controllers: Theory, Design, and Tuning》第 3 章：积分饱和和各种抗饱和方法。', '固件 <code>pid.h</code>：一共 30 行，现在每一行你都能看懂了。'])
  ]);
})();

/* ======================= 第 6 章 串级 ======================= */
(function () {
  var stC = { stage: 'drone', sim: { mode: 'cascade' }, P: { ka: 6, kr: .02, turb: .0005 } };
  setSteps('c6', [
    ST('c6', '你的 PID 就是固件的串级'),
    { sec: '动手', title: '先把内环调好', stage: 'chart', chart: CH_RATE, P: {},
      body: '<p>内环（角速度环）只管一件事：你要多快转，它就多快转。给它一个“100°/s”的指令，看它跟得怎么样。</p><p>调内环 Kp，让<b>超调不超过 15%</b>（红色虚线），同时<b>上升时间小于 80 ms</b>。</p>',
      ctrls: [{ s: 'kr', l: '内环 Kp', min: .004, max: .06, step: .001, v: .008, f: function (v) { return v.toFixed(3); } }],
      reads: function (S, P) { var r = rateRun(P.kr); return [R('超调', r.os.toFixed(1) + '%', r.os <= 15 ? 'good' : 'bad'), R('上升时间（10%→90%）', (r.tr * 1000).toFixed(0) + ' ms', r.tr < .08 ? 'good' : 'bad')]; },
      task: { kind: 'check', goal: '超调 ≤ 15% 且上升时间 < 80 ms', fn: function (S, P) { var r = rateRun(P.kr); return r.os <= 15 && r.tr < .08; } },
      hints: ['在 0.015 到 0.03 之间找。'],
      ok: '<p>固件的 RATE_RP_KP = 0.020 就在这个范围里。内环是“机身 + 电机”，被控对象是 B/(s(τs+1))，只有一个积分，所以 P（加一点 I）就够了，这和第 3 章最后说的一样。</p>' },
    ST('c6', '内环太慢会怎样'),
    { sec: '定义与公式', title: '为什么是 3 到 5 倍', read: true, stage: 'drone', sim: { mode: 'cascade' }, P: { ka: 6, kr: .02, turb: .0005 },
      body: '<p>把调好的内环看成一个一阶系统，带宽 ω<sub>r</sub>：</p>' +
        DER(['内环闭环 ≈ 1 / (s/ω<sub>r</sub> + 1)：指令转速 → 实际转速', '外环的被控对象 = 内环 × 积分 = 1 / (s·(s/ω<sub>r</sub> + 1))', '外环 P 控制，闭环特征方程：s²/ω<sub>r</sub> + s + Ka = 0', '化成标准形式：ω<sub>n</sub>² = Ka·ω<sub>r</sub>，2ζω<sub>n</sub> = ω<sub>r</sub>', '所以 <b>ζ = ½·√(ω<sub>r</sub> / Ka)</b>']) +
        '<table class="tbl"><tr><th>ω<sub>r</sub> / Ka</th><th>外环 ζ</th><th>效果</th></tr><tr><td>1</td><td>0.5</td><td>超调 16%</td></tr><tr><td>2</td><td>0.71</td><td>刚好</td></tr><tr><td>4</td><td>1.0</td><td>不超调</td></tr><tr><td>固件 26.7 / 6 ≈ 4.4</td><td>1.05</td><td>稳，略保守</td></tr></table>' +
        '<p>“内环快 3~5 倍”就是从这里来的：让外环看到的内环几乎是“瞬间响应”，外环的阻尼自然就够。</p>' +
        ANA('司机和方向盘', '外环是司机（决定要往哪拐多少），内环是助力转向（让方向盘转到司机要的角度）。助力转向反应慢，司机就会打过头再回，车开成 S 形。') +
        PIT(['“串级比单层 PID 好，是因为参数多”：好处在于内环能在角度还没变时就压住转速扰动，并且内外环可以分开调。', '“外环也要加 D”：内环已经直接控制了转速，外环再加 D 是重复的。固件外环只有 P。']) +
        course('ctl', '过程控制 / 自动控制原理：串级控制系统 · 第 3 章 二阶系统参数') },
    { sec: '固件', title: '两层环在固件里', read: true, stage: 'drone', sim: { mode: 'cascade' }, P: { ka: 6, kr: .02, turb: .0005 },
      body: CODE('firmware/drone_fc/src/main.cpp', 'if (rc.flags & RC_FLAG_ACRO && state == ARMED) {\n  rr = spRoll * radians(MAX_RATE_DPS);           // 特技模式：摇杆直接给转速\n} else {\n  float maxRate = radians(MAX_RATE_DPS);\n  rr = Pid::clampf(gains.angleKp * (spRoll * radians(MAX_ANGLE_DEG) - ahrs.roll),\n                   -maxRate, maxRate);             // 自稳模式：外环 P\n}\nfloat uR = pidRoll.update(rr, gyroF[0], dt);       // 内环 PID', '特技模式就是把外环拿掉，摇杆直接当内环的指令。所以穿越机玩家说的“手动模式”，其实仍然有一个闭环在帮你。') +
        '<p>三处细节：</p><ol><li><b>外环输出限幅</b> ±300°/s：就算角度误差很大，也不会要求内环转得离谱。</li><li><b>摇杆映射</b>：自稳模式摇杆打满 = 30°（MAX_ANGLE_DEG），特技模式打满 = 300°/s。</li><li><b>偏航只有内环</b>：偏航没有“目标角度”，摇杆直接给偏航转速。</li></ol>' +
        NOTE('固件可以通过串口改参数：<code>set akp 6</code>、<code>set rkp 0.025</code>，不用重新烧录。调参时很方便。') },
    ST('c6', '调参顺序'),
    exStep('例题', '例题 1：两种写法互相换算', '<p>固件参数：ANGLE_KP = 6，RATE_RP_KP = 0.02，B = 1070。</p>', [
      num('等效的单层 Kp 是多少？', .12, .005, '', '0.02 × 6 = 0.12。'),
      num('等效的单层 Kd 是多少？', .02, .001, '', '内环 Kp 直接乘转速：0.02。'),
      num('等效 ζ（按二阶公式）是多少？', .94, .03, '', 'ωn = √(1070×0.12) = 11.3；ζ = 1070×0.02/(2×11.3) ≈ 0.94。')
    ], '<p>串级和单层 PD 只是同一组数的两种组织方式。</p>', stC),
    exStep('例题', '例题 2：带宽比和阻尼', '<p>内环带宽 ωr ≈ 26.7 rad/s。</p>', [
      num('外环 Ka = 6 时，外环 ζ 是多少？', 1.05, .04, '', '½·√(26.7/6) = ½·2.11 ≈ 1.05。'),
      num('想让外环 ζ = 0.7，Ka 最大取多少？', 13.6, .6, '', 'ζ = ½√(ωr/Ka) → Ka = ωr/(4ζ²) = 26.7/1.96 ≈ 13.6。'),
      { q: '把外环拉到 20，会怎样？', opts: ['更快更好', 'ζ ≈ 0.58，开始有明显超调', '没有影响'], ans: 1, why: { 0: '外环快过了内环能跟上的程度。', 2: '外环增益直接决定外环阻尼。' }, reveal: '½√(26.7/20) ≈ 0.58，超调约 11%，再大就晃了。' }
    ], '<p>以后调外环，心里有一条上限：Ka 不超过内环带宽的四分之一左右。</p>', stC),
    practice([
      { q: '串级控制里，哪个环应该更快？', opts: ['外环', '内环', '一样快'], ans: 1, why: { 0: '反了。外环的指令要靠内环执行。', 2: '一样快会互相打架。' }, reveal: '内环快 3~5 倍。' },
      { q: '特技模式（acro）下飞控在做什么？', opts: ['什么都不做，完全手动', '只有内环：摇杆给转速，飞控保证转速', '只有外环'], ans: 1, why: { 0: '完全手动的话，你在第 2 章已经体验过有多难。', 2: '外环需要目标角度，特技模式没有。' }, reveal: '内环仍在工作，松杆时飞机保持当前姿态不再转。' },
      num('自稳模式，摇杆打满且飞机水平，外环要求的转速是多少 °/s？', 180, 5, '°/s', '6 × 30° = 180°/s（换成弧度算结果一样），没有超过 300°/s 的限幅。'),
      { q: '为什么偏航只有内环？', opts: ['偏航不重要', '偏航一般不需要“保持某个航向角”，摇杆直接控制转速更自然', '偏航没有陀螺仪'], ans: 1, why: { 0: '偏航同样需要控制。', 2: '陀螺仪 Z 轴就是测偏航转速的。' }, reveal: '要锁航向需要磁力计，这台飞机没有，所以偏航只控转速。' },
      { q: '外环 Ka 加大以后飞机开始晃，第一反应应该是？', opts: ['加外环 D', '先检查内环是不是够快，再减小 Ka', '加 Ki'], ans: 1, why: { 0: '外环加 D 和内环重复。', 2: 'Ki 会让晃得更厉害。' }, reveal: '带宽比不够是外环晃的最常见原因。' }
    ], '<p>第 6 章完成。控制部分的骨架已经齐了，接下来看四个电机怎么分工、高度怎么控。</p>', stC),
    summary(stC, ['固件是串级：外环角度 P（Ka = 6）→ 内环角速度 PID（Kr = 0.02）。', '代进去就是 Kp = Ka·Kr = 0.12、Kd = Kr = 0.02 的单层 PD。', '内环被控对象只有一个积分，P 就能控；外环看到的是“内环 × 积分”。', '外环 ζ = ½√(ωr/Ka)：内环要快 3~5 倍。', '调参顺序：先内环、后外环。特技模式 = 只有内环。'],
      ['胡寿松《自动控制原理》或任一本《过程控制》教材：串级控制系统一章。', 'PX4 文档 “Controller Diagrams”：真实开源飞控的串级结构图，和这里一模一样，只是多了位置环和速度环。', '你的项目 <code>docs/</code> 里的调参指南。'])
  ]);
})();
