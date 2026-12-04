/* ===================== 第 15~17 章：频域、系统辨识、状态空间 ===================== */
var O15 = chById('c10').steps.slice(), O16 = chById('n_sysid').steps.slice(), O17 = chById('n_ss').steps.slice();
var FW = { kp: .02, kd: .0006, fc: 80, hz: 500 };
function lg10(v) { return Math.log10(Math.max(v, 1e-9)); }
function wrap180(a) { while (a > 180) a -= 360; while (a <= -180) a += 360; return a; }

/* ---------- 正弦进，正弦出 ---------- */
function sineG(sys, w) {
  if (+sys === 1) return { mag: 1 / w, ph: -90 };
  if (+sys === 2) return { mag: 1, ph: -w * .002 * D2 };
  return { mag: 1 / Math.hypot(1, w * TAU), ph: -Math.atan(w * TAU) * D2 };
}
var CH_SINE = function (g, W, H, P) {
  var f = P.sf, w = 2 * Math.PI * f, G = sineG(P.sys, w), T = 1 / f, tx = [], u = [], y = [];
  var ys = +P.sys === 1 ? Math.max(1, 1 / w * 1.0) : 1;
  for (var i = 0; i <= 600; i++) { var t = i / 600 * 3 * T; tx.push(t * 1000); u.push(Math.sin(w * t)); y.push(G.mag * Math.sin(w * t + G.ph / D2)); }
  var h1 = Math.round(H * .6), x1 = 3 * T * 1000;
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: x1, y0: -1.3 * ys, y1: 1.3 * ys, xl: '时间 / ms', yl: '信号', xf: function (v) { return v >= 100 ? Math.round(v) : +v.toFixed(1); }, series: [{ x: tx, y: u, c: col('text-muted'), w: 2, dash: [6, 4] }, { x: tx, y: y, c: col('k'), w: 3 }],
    after: function (g2, X, Y) {
      var tin = T / 4 * 1000 + T * 1000, tout = tin + (-G.ph / D2) / w * 1000;
      g2.strokeStyle = col('j'); g2.fillStyle = col('j'); g2.lineWidth = 2;
      g2.beginPath(); g2.moveTo(X(tin), Y(1.12 * ys)); g2.lineTo(X(tout), Y(1.12 * ys)); g2.stroke();
      [tin, tout].forEach(function (t) { g2.beginPath(); g2.moveTo(X(t), Y(1.05 * ys)); g2.lineTo(X(t), Y(1.19 * ys)); g2.stroke(); });
      g2.font = '600 13px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('晚到 ' + ((-G.ph / D2) / w * 1000).toFixed(1) + ' ms', X(tout) + 6, Y(1.12 * ys) + 4);
    } });
  legend(g, 60, 15, [['输入：正弦', col('text-muted')], ['输出：同频率的正弦，变小、变晚', col('k')]]);
  var fx = [], fp = [];
  for (var k = 0; k <= 200; k++) { var ff = Math.pow(10, -.6 + k / 200 * 2.4); fx.push(ff); fp.push(sineG(P.sys, 2 * Math.PI * ff).ph); }
  plot(g, { x: 0, y: h1 + 6, w: W, h: H - h1 - 6 }, { x0: .25, x1: 63, y0: -100, y1: 5, logx: true, xl: '频率 / Hz（对数）', yl: '相位 / °', series: [{ x: fx, y: fp, c: col('k'), w: 2 }], hl: [{ y: -45, c: col('text-muted') }, { y: -90, c: col('text-muted') }], dots: [{ x: f, y: G.ph, c: col('j'), r: 7 }] });
};

/* ---------- 一环一环叠上去 ---------- */
function stackParts(w, P) {
  var wd = 2 * Math.PI * 30, den = 1 + (w / wd) * (w / wd), re = .02, im = 0, out = [];
  if (P.spid) { re = .02 + .0006 * w * w / wd / den; im = -.15 / w + .0006 * w / den; }
  out.push({ n: P.spid ? 'PID 控制器' : '只有 P', m: 20 * lg10(Math.hypot(re, im)), p: Math.atan2(im, re) * D2, c: 'v' });
  out.push({ n: '机体 B/s', m: 20 * lg10(B / w), p: -90, c: 'text-muted' });
  if (P.smot) out.push({ n: '电机', m: -20 * lg10(Math.hypot(1, w * TAU)), p: -Math.atan(w * TAU) * D2, c: 'ana' });
  if (P.sflt) { var a1 = w / (2 * Math.PI * 98), a2 = w / (2 * Math.PI * 80); out.push({ n: '两级低通', m: -20 * lg10(Math.hypot(1, a1) * Math.hypot(1, a2)), p: -(Math.atan(a1) + Math.atan(a2)) * D2, c: 'dsp' }); }
  if (P.sdel) out.push({ n: '2 ms 延迟', m: 0, p: -w * .002 * D2, c: 'dig' });
  var m = 0, p = 0; out.forEach(function (o) { m += o.m; p += o.p; });
  return { parts: out, m: m, p: p };
}
function stackMargins(P) {
  var ws = [], ms = [], ps = [], wc = NaN, pm = NaN;
  for (var i = 0; i <= 500; i++) { var w = Math.pow(10, i / 500 * 3.3), s = stackParts(w, P); ws.push(w); ms.push(s.m); ps.push(s.p); if (isNaN(wc) && i > 0 && ms[i - 1] >= 0 && s.m < 0) { wc = w; pm = 180 + s.p; } }
  return { ws: ws, ms: ms, ps: ps, wc: wc, pm: pm };
}
var CH_STACK = function (g, W, H, P) {
  var r = stackMargins(P), h1 = Math.round(H * .42), hot = col('j'), names = stackParts(10, P).parts, comp = names.map(function () { return []; });
  r.ws.forEach(function (w) { stackParts(w, P).parts.forEach(function (o, j) { comp[j].push(o.p); }); });
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 1, x1: 2000, y0: -40, y1: 60, logx: true, yl: '幅值 / dB', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: [{ x: r.ws, y: r.ms, c: col('k'), w: 3 }], hl: [{ y: 0, c: col('text-muted') }], vl: isNaN(r.wc) ? [] : [{ x: r.wc, c: hot }] });
  var ser = names.map(function (o, j) { return { x: r.ws, y: comp[j], c: col(o.c), w: 1.6, dash: [5, 4] }; });
  ser.push({ x: r.ws, y: r.ps, c: col('k'), w: 3 });
  plot(g, { x: 0, y: h1, w: W, h: H - h1 }, { x0: 1, x1: 2000, y0: -280, y1: 90, logx: true, xl: '角频率 ω / (rad/s)', yl: '相位 / °', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: ser, hl: [{ y: -180, c: col('text-muted') }, { y: 0, c: col('border') }], vl: isNaN(r.wc) ? [] : [{ x: r.wc, c: hot }],
    after: function (g2, X, Y) { if (isNaN(r.wc)) return; var x = X(r.wc); g2.strokeStyle = hot; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(x, Y(-180)); g2.lineTo(x, Y(-180 + r.pm)); g2.stroke(); g2.fillStyle = hot; g2.font = '600 14px system-ui,sans-serif'; g2.textAlign = 'left'; g2.fillText('相位裕度 ' + r.pm.toFixed(0) + '°', x + 8, Y(-180 + r.pm / 2)); } });
  legend(g, 60, 15, [['粗线：所有环节加起来', col('k')]].concat(names.map(function (o) { return [o.n, col(o.c)]; })));
};

/* ---------- 绕一圈回来 ---------- */
var CH_RTLOOP = function (g, W, H, P) {
  var w = P.lw, r = rateL(w, FW), mag = r.mag * P.lg, back = wrap180(r.ph + 180), T = 2 * Math.PI / w, tx = [], e = [], y = [];
  var inph = Math.abs(back) < 5, grow = inph && mag >= 1, ys = Math.max(1.3, Math.min(mag, 3) * 1.15);
  for (var i = 0; i <= 600; i++) { var t = i / 600 * 3 * T; tx.push(t * 1000); e.push(Math.sin(w * t)); y.push(mag * Math.sin(w * t + back / D2)); }
  var h1 = Math.round(H * .58), cc = grow ? col('j') : inph ? col('v') : col('k');
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 0, x1: 3 * T * 1000, y0: -ys, y1: ys, xl: '时间 / ms', yl: '误差信号', xf: function (v) { return v >= 100 ? Math.round(v) : +v.toFixed(1); }, series: [{ x: tx, y: e, c: col('text-muted'), w: 2, dash: [6, 4] }, { x: tx, y: y, c: cc, w: 3 }] });
  legend(g, 60, 15, [['出发时的误差', col('text-muted')], ['绕环路一圈、再经过负号回来的样子', cc]]);
  var ws = [], ph = [];
  for (var k = 0; k <= 300; k++) { var ww = Math.pow(10, .7 + k / 300 * 2.1); ws.push(ww); ph.push(rateL(ww, FW).ph); }
  plot(g, { x: 0, y: h1 + 6, w: W, h: H - h1 - 6 }, { x0: 5, x1: 630, y0: -250, y1: -60, logx: true, xl: '角频率 ω / (rad/s)', yl: '环路相位 / °', series: [{ x: ws, y: ph, c: col('k'), w: 2 }], hl: [{ y: -180, c: col('j') }], dots: [{ x: w, y: r.ph, c: cc, r: 7 }] });
};
function loopReads(P) { var r = rateL(P.lw, FW), mag = r.mag * P.lg, back = wrap180(r.ph + 180); return { r: r, mag: mag, back: back, ten: Math.pow(mag, 10) }; }

/* ---------- 两个旋钮互相牵连 ---------- */
var CH_SSK = function (g, W, H, P) { var wn = Math.sqrt(B * P.k1), z = B * P.k2 / (2 * wn); CH_SS(g, W, H, { zeta: z, wn: wn, lqr: 0 }); };
function sskInfo(P) { var wn = Math.sqrt(B * P.k1); return { wn: wn, z: B * P.k2 / (2 * wn) }; }

/* ---------- 模型错了：设计的 τ 和真实的 τ ---------- */
function rateLt(w, p, tau) {
  var wd = 2 * Math.PI * 30, den = 1 + (w / wd) * (w / wd);
  var re = p.kp + p.kd * w * w / wd / den, im = -0.15 / w + p.kd * w / den;
  var mag = Math.hypot(re, im) * B / (w * Math.hypot(1, w * tau)) / Math.hypot(1, w / (2 * Math.PI * 98)) / Math.hypot(1, w / (2 * Math.PI * p.fc));
  var ph = Math.atan2(im, re) * D2 - 90 - Math.atan(w * tau) * D2 - Math.atan(w / (2 * Math.PI * 98)) * D2 - Math.atan(w / (2 * Math.PI * p.fc)) * D2 - w * (1 / p.hz) * D2;
  return { mag: mag, ph: ph };
}
function marginT(p, tau) {
  var ws = [], ms = [], ps = [], wc = NaN, pm = NaN;
  for (var i = 0; i <= 500; i++) { var w = Math.pow(10, i / 500 * 3.3), r = rateLt(w, p, tau), m = 20 * lg10(r.mag); ws.push(w); ms.push(m); ps.push(r.ph); if (isNaN(wc) && i > 0 && ms[i - 1] >= 0 && m < 0) { wc = w; pm = 180 + r.ph; } }
  return { ws: ws, ms: ms, ps: ps, wc: wc, pm: pm };
}
function mismInfo(P) { var p = { kp: .02, kd: P.nod ? 0 : .0006, fc: 80, hz: 500 }; return { d: marginT(p, .03), r: marginT(p, P.tr) }; }
var CH_MISM = function (g, W, H, P) {
  var I = mismInfo(P), h1 = Math.round(H * .45), m = col('text-muted'), hot = col('j');
  plot(g, { x: 0, y: 30, w: W, h: h1 - 30 }, { x0: 1, x1: 2000, y0: -40, y1: 60, logx: true, yl: '幅值 / dB', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: [{ x: I.d.ws, y: I.d.ms, c: m, w: 2, dash: [6, 4] }, { x: I.r.ws, y: I.r.ms, c: col('k'), w: 3 }], hl: [{ y: 0, c: m }] });
  plot(g, { x: 0, y: h1, w: W, h: H - h1 }, { x0: 1, x1: 2000, y0: -270, y1: -60, logx: true, xl: '角频率 ω / (rad/s)', yl: '相位 / °', xf: function (v) { return v >= 1000 ? v / 1000 + 'k' : v; }, series: [{ x: I.d.ws, y: I.d.ps, c: m, w: 2, dash: [6, 4] }, { x: I.r.ws, y: I.r.ps, c: col('k'), w: 3 }], hl: [{ y: -180, c: m }],
    after: function (g2, X, Y) { [[I.d, m], [I.r, I.r.pm < 45 ? hot : col('i')]].forEach(function (q, j) { if (isNaN(q[0].wc)) return; var x = X(q[0].wc) + (j ? 0 : -6); g2.strokeStyle = q[1]; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(x, Y(-180)); g2.lineTo(x, Y(-180 + q[0].pm)); g2.stroke(); }); g2.fillStyle = I.r.pm < 45 ? hot : col('i'); g2.font = '600 14px system-ui,sans-serif'; g2.textAlign = 'left'; if (!isNaN(I.r.wc)) g2.fillText('真实裕度 ' + I.r.pm.toFixed(0) + '°', X(I.r.wc) + 10, Y(-180 + I.r.pm / 2)); } });
  legend(g, 60, 15, [['设计时以为 τ = 30 ms', m], ['真实电机 τ = ' + Math.round(P.tr * 1000) + ' ms', col('k')]]);
};

/* ======================= 第 15 章 频域 ======================= */
var stB = { stage: 'chart', chart: CH_BODE, P: { kp: .02, kd: .0006, fc: 80, hz: 500 } };
var stS = { stage: 'chart', chart: CH_STACK, P: { smot: 1, sflt: 1, sdel: 1, spid: 1 } };
var stL = { stage: 'chart', chart: CH_RTLOOP, P: { lw: 161.4, lg: 1 } };
function sineCtrlsFor(sys, f) { return [{ s: 'sf', l: '输入正弦的频率', min: -.5, max: 1.7, step: .005, v: Math.log10(f), log: true, f: function (v) { return (v < 10 ? v.toFixed(2) : v.toFixed(1)) + ' Hz（ω = ' + (2 * Math.PI * v).toFixed(0) + ' rad/s）'; } },
  { sel: 'sys', l: '被测的环节', v: sys, opts: [[0, '电机 1/(τs+1)，τ = 30 ms'], [1, '积分器 1/s（角速度 → 角度）'], [2, '2 ms 纯延迟（主循环）']] }]; }
function sineReads(S, P) { var w = 2 * Math.PI * P.sf, G = sineG(P.sys, w); return [R('幅值比', G.mag.toFixed(3) + '（' + (20 * lg10(G.mag)).toFixed(1) + ' dB）'), R('相位', G.ph.toFixed(1) + '°', Math.abs(G.ph + 45) < 5 && +P.sys === 0 ? 'good' : ''), R('相当于晚到', (-G.ph / D2 / w * 1000).toFixed(1) + ' ms')]; }

chById('c10').steps = [
  { sec: '开篇', title: '参数是试出来的，心里没底', read: true, stage: 'chart', chart: CH_SINE, P: { sf: 2, sys: 0 },
    body: ROAD('c10') + HOOK('<p>第 9~14 章结束时，飞控终于能可靠地“看见”自己的姿态了。但回头翻一翻：第 4 章的 Kd 是拖到不晃为止，第 13 章的滤波截止频率是拖到两个读数都变绿为止。每一个数都是<b>试</b>出来的。</p>', '<p>换一套看系统的方法：不再问“推一下它怎么动”，而是问“给它一个某个频率的正弦，它怎么回应”。这套方法叫<b>频域法</b>。学完这一章，你能在动手之前，用一张图看出参数好不好、离“抖起来”还有多远。</p>') +
      '<h3>为什么以前的办法不够用了</h3><p>第 3 章用特征方程和劳斯判据判断稳定，那时的系统只有机体和电机，特征方程是三次的。现在把这一路上加进来的东西数一数，角速度环里串着：</p><ol><li>机体：力矩变成角加速度，再积分成角速度（1 个积分）</li><li>电机：30 ms 的一阶惯性（第 1 章）</li><li>MPU6050 芯片内部的 98 Hz 数字低通（第 13 章）</li><li>固件里的 80 Hz 陀螺仪低通（第 13 章）</li><li>D 项自己的 30 Hz 低通（第 4 章）</li><li>PID 的积分（第 5 章）</li><li>每 2 ms 才算一次带来的延迟（第 13 章）</li></ol><p>前六样乘起来，特征方程是六次的；最后一样更麻烦，延迟的传递函数是 e<sup>−sT</sup>，根本不是多项式，劳斯判据用不上。解微分方程更不现实。</p><p>更要命的是：<b>每加一个滤波器，所有东西都要重算一遍</b>。工程师需要一种“加一个环节，只多算一项”的办法。</p>' +
      '<h3>换一个问法</h3><p>画面里是这一章的第一个实验：给电机输入一个正弦（灰色虚线），看输出（蓝线）。你会发现输出还是<b>同一个频率</b>的正弦，只是变小了、变晚了。这不是巧合，对所有线性系统都成立。</p><p>所以描述一个线性系统，只需要知道在每个频率上它把正弦“缩小多少、推迟多少”。这两个数随频率变化的曲线，就是这一章的主角：<b>频率特性</b>，画出来叫<b>波特图</b>。</p>' +
      NOTE('这一章的路线：正弦进、正弦出（频率特性）→ 一环一环叠加（波特图）→ 为什么 −180° 是红线（绕一圈回来）→ 增益裕度、相位裕度 → 用它们调参 → 裕度和超调的换算 → 另一种看法：根轨迹。') +
      course('ctl', '自动控制原理 第 5 章 线性系统的频域分析') },
  { sec: '频率特性', title: '正弦进，正弦出', stage: 'chart', chart: CH_SINE, P: { sys: 0 },
    body: '<p>先只看电机这一个环节：输入是占空比，输出是转速，传递函数 G(s) = 1/(τs + 1)，τ = 30 ms。</p><p>拖动频率。频率低时，电机跟得上，输出和输入几乎重合；频率高了，电机来不及，输出变小，而且明显落后。</p><h3>为什么输出一定还是正弦</h3><p>把 s 换成 jω，输入 e<sup>jωt</sup> 经过 G 以后变成 G(jω)·e<sup>jωt</sup>：形状不变，只乘了一个复数。复数有大小和角度，大小就是幅值比，角度就是相位：</p><div class="eq">G(jω) = 1 / (1 + jωτ)\n|G(jω)| = 1 / √(1 + ω²τ²)\n∠G(jω) = −arctan(ωτ)</div><p>线性代数里有个对应：e<sup>jωt</sup> 是线性系统的“特征函数”，就像特征向量经过矩阵只被拉长一样，正弦经过线性系统只被缩放、平移。</p>',
    ctrls: sineCtrlsFor(0, 1), reads: sineReads,
    task: { kind: 'check', goal: '找到让电机输出落后 45° 的频率', fn: function (S, P) { return +P.sys === 0 && Math.abs(sineG(0, 2 * Math.PI * P.sf).ph + 45) < 3; } },
    hints: ['相位从 0 往下走，−45° 正好在中间。', '让 ωτ = 1：ω = 1/0.03 ≈ 33 rad/s，也就是约 5.3 Hz。'],
    ok: '<p>大约在 5.3 Hz（ω ≈ 33 rad/s）。这时 ωτ = 1：相位 −arctan(1) = −45°，幅值 1/√2 ≈ 0.707，也就是 −3 dB。这个频率叫<b>转折频率</b>，正好是 1/τ。</p><p>反过来，这也给了你一种<b>测</b> τ 的办法：扫频，找到落后 45° 的那个频率，取倒数。第 16 章会用到。</p>' },
  { sec: '频率特性', title: '先猜：积分器和延迟', stage: 'chart', chart: CH_SINE, P: { sf: 2, sys: 1 },
    body: '<p>被测环节已经换成了“积分器”：角速度积分成角度。你可以在下拉框里切换，也可以切到“2 ms 纯延迟”看看。</p>', ctrls: sineCtrlsFor(1, 2), reads: sineReads,
    task: { kind: 'quiz', q: '积分器的相位随频率怎么变？', opts: ['不管什么频率，都正好落后 90°', '频率越高落后越多', '不落后'], ans: 0, why: { 1: '那是延迟的特点。拖一拖频率，看相位读数。', 2: '积分器输出 −cos，比 sin 晚四分之一个周期。' } },
    ok: '<p>sin 积分是 −cos，永远晚四分之一个周期，也就是 90°。写成公式：1/(jω) = −j/ω，大小 1/ω，角度恒为 −90°。</p><p>延迟则相反：大小永远是 1，相位 −ωT 随频率<b>直线</b>下降。2 ms 的延迟在 5 Hz 时只拿走 3.6°，在 50 Hz 时拿走 36°。延迟在低频几乎无害，在高频是相位杀手。</p>' +
      '<table class="tbl"><tr><th>环节</th><th>幅值</th><th>相位</th></tr><tr><td>积分 1/s</td><td>1/ω，每十倍频 −20 dB</td><td>恒 −90°</td></tr><tr><td>一阶惯性 1/(τs+1)</td><td>1/τ 以前平，之后每十倍频 −20 dB</td><td>0 → −90°，1/τ 处 −45°</td></tr><tr><td>纯延迟 e<sup>−sT</sup></td><td>恒 1（0 dB）</td><td>−ωT，越来越多</td></tr><tr><td>微分 s</td><td>ω，每十倍频 +20 dB</td><td>恒 +90°</td></tr></table>' },
  { sec: '波特图', title: '为什么用对数坐标', read: true, stage: 'chart', chart: CH_STACK, P: { smot: 0, sflt: 0, sdel: 0, spid: 0 },
    body: '<p>一个环路里的环节是<b>串</b>起来的，传递函数相乘：</p><div class="eq">L(jω) = C(jω) · G<sub>机体</sub>(jω) · G<sub>电机</sub>(jω) · G<sub>滤波</sub>(jω) · e<sup>−jωT</sup></div><p>复数相乘，大小相乘、角度相加。乘法不好画，但取对数以后乘法就变成了加法：</p>' +
      DER(['大小：20·lg|L| = 20·lg|C| + 20·lg|G<sub>机体</sub>| + 20·lg|G<sub>电机</sub>| + …（单位 dB）', '角度：∠L = ∠C + ∠G<sub>机体</sub> + ∠G<sub>电机</sub> + …（单位 度）', '所以在“dB-对数频率”和“度-对数频率”两张图上，每个环节就是一条线，整个环路就是把这些线<b>竖着加起来</b>。']) +
      '<p>这就是 1930 年代贝尔实验室的 Bode 设计电话放大器时发明的画法。横轴用对数，是因为我们关心的频率跨好几个数量级：从 1 rad/s 的慢漂到几百 rad/s 的振动。</p>' +
      ANA('记账', '<p>把 −180° 想成“破产线”，相位就是一笔预算。每个环节都要花掉一些：机体固定花 90°，电机在 20 rad/s 附近花 30 多度，滤波器和延迟各花几度。D 项能“挣”回一些。最后剩下多少，就是这一章后面要讲的<b>相位裕度</b>。</p>') +
      '<p>画面里现在只有最简单的环路：纯 P 控制 × 机体。幅值是一条每十倍频 −20 dB 的斜线，相位是平的 −90°。下一页，你来把其他环节一个个加上去。</p>' +
      course('ctl', '自动控制原理 第 5 章：典型环节的频率特性、开环对数频率特性（波特图）的绘制') },
  { sec: '波特图', title: '一环一环叠上去', stage: 'chart', chart: CH_STACK, P: { smot: 0, sflt: 0, sdel: 0, spid: 0 },
    body: '<p>这是固件角速度环的开环波特图，参数就是 config.h 里的那组。打开下面的开关，一个环节一个环节加进去。虚线是每个环节自己的相位，粗线是它们的和。</p><p>每加一个，盯着红色的“相位裕度”看它被拿走了多少。</p>',
    ctrls: [{ tog: 'smot', l: '加上电机（τ = 30 ms）', v: 0 }, { tog: 'sflt', l: '加上两级低通（98 Hz + 80 Hz）', v: 0 }, { tog: 'sdel', l: '加上 2 ms 延迟', v: 0 }, { tog: 'spid', l: 'P 换成完整 PID（加上 I 和 D）', v: 0 }],
    reads: function (S, P) { var r = stackMargins(P), out = [R('截止频率 ωc', fmt(r.wc, 1) + ' rad/s'), R('相位裕度', fmt(r.pm, 1) + '°', r.pm >= 45 ? 'good' : 'bad')]; if (!isNaN(r.wc)) stackParts(r.wc, P).parts.forEach(function (o) { out.push(R('　' + o.n + ' 在 ωc 处', (o.p >= 0 ? '+' : '') + o.p.toFixed(1) + '°')); }); return out; },
    task: { kind: 'check', goal: '把四个环节全部加上，读出最终的相位裕度', fn: function (S, P) { return P.smot && P.sflt && P.sdel && P.spid; } },
    ok: '<p>一笔一笔算下来（在截止频率 20 rad/s 附近）：机体 −90°，电机约 −31°，两级低通约 −4°，延迟约 −2.3°。纯 P 时还剩约 55°。换成 PID 后，D 项把相位往上抬，I 项往下拉（I 在低频偷相位），合起来在截止频率处净赚约 12°，最后剩约 <b>64°</b>。（第 5 章说过 I 项会让系统更容易晃，在这里看得清清楚楚：它在偷相位。）</p><p>注意：加电机、滤波器、延迟时，幅值线在截止频率附近几乎没动，变的主要是<b>相位</b>。这就是为什么说滤波和延迟在“偷相位”。</p>' +
      CODE('firmware/drone_fc/src/config.h', '#define RATE_RP_KP      0.020f\n#define RATE_RP_KI      0.15f\n#define RATE_RP_KD      0.0006f', '画面里的 PID 就是这三个数；D 项的 30 Hz 低通在 pid.h 里（dLpfHz 默认 30）。') },
  { sec: '稳定判据', title: '为什么是 −180°：绕一圈回来', stage: 'chart', chart: CH_RTLOOP, P: { lg: 1 },
    body: '<p>为什么偏偏盯着 −180°？做一个思想实验。</p><p>假设环路里有一个某频率的小误差正弦。它经过控制器、电机、机体、传感器、滤波器，绕一圈回到起点，会被 L(jω) 缩放和推迟；然后经过负反馈的那个<b>负号</b>，再翻转 180°。</p><p>如果在某个频率上，环路本身正好落后 180°，再加上负号的 180°，回来的信号就和出发时<b>同相</b>了：它会叠加到原来的误差上。负反馈变成了正反馈。</p><p>拖动频率，找到“回来的信号”（实线）和出发时的误差（虚线）同相的那个频率。下面的小图告诉你现在在环路相位曲线的哪里。</p>',
    ctrls: [{ s: 'lw', l: '误差的角频率 ω', min: 1, max: 2.7, step: .002, v: 1.3, log: true, f: function (v) { return v.toFixed(0) + ' rad/s（' + (v / 2 / Math.PI).toFixed(1) + ' Hz）'; } }],
    reads: function (S, P) { var q = loopReads(P); return [R('环路相位 ∠L', q.r.ph.toFixed(1) + '°'), R('回来时和出发时相差', q.back.toFixed(1) + '°', Math.abs(q.back) < 5 ? 'good' : ''), R('回来的大小 |L|', q.mag.toFixed(3) + ' 倍'), R('绕 10 圈后', q.ten < 1e-3 ? '≈ 0' : q.ten.toPrecision(3) + ' 倍')]; },
    task: { kind: 'check', goal: '找到“回来的信号”和出发时同相的频率', fn: function (S, P) { return Math.abs(loopReads(P).back) < 5; } },
    hints: ['看下面小图：找相位曲线穿过红色 −180° 线的位置。', '在 160 rad/s 附近，大约 25 Hz。'],
    ok: '<p>在约 <b>161 rad/s（25.7 Hz）</b>，环路正好落后 180°，回来的信号和原来同相。但它只有原来的 <b>0.11 倍</b>：每绕一圈缩小到十分之一，很快就消失了。所以系统是稳的。</p><p>如果在这个频率上回来的是 1 倍或更多呢？绕一圈不衰减，误差自己养活自己，<b>频率就是 25.7 Hz 的持续振荡</b>。这就是飞机“抖起来”的物理图像。</p>' +
      DEF('相位交界频率与增益裕度', '<p>环路相位等于 −180° 的频率叫<b>相位交界频率</b> ω<sub>g</sub>。这时 |L| 离 1 还差多少倍，叫<b>增益裕度</b>：GM = 1/|L(jω<sub>g</sub>)|，常用 dB 表示。这里 1/0.108 ≈ 9.3 倍，约 19 dB。</p>') +
      course('ctl', '自动控制原理 第 5 章：奈奎斯特稳定判据、对数稳定判据') },
  { sec: '稳定判据', title: '增益裕度：再大几倍就抖', stage: 'chart', chart: CH_RTLOOP, P: { lw: 161.4 },
    body: '<p>频率已经停在相位交界频率上了。现在把整个控制器（Kp、Ki、Kd 一起）乘上一个倍数。</p><p>倍数增大，|L| 跟着成比例变大，但相位不变：同相的频率还在原地，只是回来的信号越来越大。找到它刚好 ≥ 1 的那个倍数。</p>',
    ctrls: [{ s: 'lg', l: 'PID 整体放大倍数', min: 1, max: 12, step: .1, v: 1, f: function (v) { return '× ' + v.toFixed(1); } }, { s: 'lw', l: '误差的角频率 ω', min: 1, max: 2.7, step: .002, v: Math.log10(161.4), log: true, f: function (v) { return v.toFixed(0) + ' rad/s'; } }],
    reads: function (S, P) { var q = loopReads(P), gm = rateMargins(FW).gm; return [R('回来的大小 |L|', q.mag.toFixed(2) + ' 倍', q.mag >= 1 ? 'bad' : ''), R('回来时相差', q.back.toFixed(1) + '°'), R('绕 10 圈后', q.ten < 1e-3 ? '≈ 0' : q.ten.toPrecision(3) + ' 倍', q.ten > 1 ? 'bad' : ''), R('原始增益裕度', gm.toFixed(1) + ' dB')]; },
    task: { kind: 'check', goal: '把倍数调到刚好让系统在 ωg 处“养活”振荡', fn: function (S, P) { return P.lg * rateL(161.4, FW).mag >= 1; } },
    hints: ['增益裕度 19.3 dB，换成倍数是 10^(19.3/20)。', '大约 9.3 倍。'],
    ok: '<p>大约 <b>9.3 倍</b>就到了临界。这就是增益裕度的意思：增益再大这么多倍，系统就开始等幅振荡。真飞机上，把 PID 一路往大调，最后出现的就是这种二十几赫兹的高频“嗡嗡”抖。</p>' +
      DEF('截止频率与相位裕度', '<p>反过来问：在 |L| = 1（0 dB）的那个频率上，相位离 −180° 还有多远？这个频率叫<b>截止频率</b> ω<sub>c</sub>，剩下的角度叫<b>相位裕度</b> PM = 180° + ∠L(jω<sub>c</sub>)。</p><p>增益裕度回答“增益还能再大多少倍”，相位裕度回答“还能再多忍多少相位滞后（多少延迟、多少滤波）”。飞控里后者更有用，因为我们经常加滤波器。</p>') +
      PIT(['“相位到了 −180° 就不稳定”：要同时看那里的幅值。|L| < 1 时绕一圈会衰减，照样稳定。', '“裕度越大越好”：裕度大往往意味着增益小、反应慢。经验上相位裕度 45°~65° 是好的平衡。']) },
  W(O15[0], { sec: '用它调参', title: '调出好的相位裕度',
    body: '<p>现在你会读这张图了。这是完整的固件角速度环开环波特图：上图幅值穿过 0 dB 的地方是截止频率 ω<sub>c</sub>，它代表环路“能管到多快的变化”；红色竖条是相位裕度。</p><p>当前参数（固件默认）ω<sub>c</sub> ≈ 20 rad/s，裕度 64°，很稳但不算快。目标：反应快一倍（ω<sub>c</sub> ≥ 40），同时裕度不低于 45°。</p><h3>思路</h3><p>Kp 让整条幅值线上移，截止频率右移；但右边的相位更低（电机、滤波、延迟都在那里花得更多），所以裕度会掉。Kd 在截止频率附近给相位“加钱”。两个一起调。</p>',
    ok: '<p>Kp 让曲线整体上移，截止频率变高；D 在截止频率附近“抬”相位，这就是第 4 章说的 D 项的“提前量”，在频域里叫<b>超前校正</b>。再试试把循环频率降到 100 Hz，看相位曲线右边掉得多快：采样延迟 e<sup>−sT</sup> 的相位随频率直线下降。</p>' }),
  exStep('例题', '例题 1：相位裕度怎么一项项算', '<p>固件角速度环的截止频率 ω<sub>c</sub> ≈ 20 rad/s。在这个频率上，每个环节各拿走（或贡献）多少相位？PID 本身在这里贡献约 +12°（D 项往上抬、I 项往下拉，合起来的净值）。</p>', [
    { q: '机体 1/s 在任何频率都是多少相位？', opts: ['−90°', '−45°', '0°'], ans: 0, why: { 1: '−45° 是一阶惯性在转折频率处。', 2: '积分器永远滞后 90°。' }, reveal: '−90°。' },
    num('电机 1/(0.03s+1) 在 20 rad/s 处，相位 −arctan(20 × 0.03) 是多少度？', -31, 1, '°', '−arctan(0.6) ≈ −31°。', function (v) { return Math.abs(v + .6) < .1 ? '0.6 是 arctan 的参数，不是结果。' : v > 0 ? '是滞后，结果应为负。' : null; }),
    num('2 ms 延迟在 20 rad/s 处，相位 −ω·T 是多少度？', -2.3, .2, '°', '20 × 0.002 = 0.04 rad ≈ −2.3°。', function (v) { return Math.abs(v + .04) < .01 ? '0.04 是弧度，要换成度。' : null; }),
    num('两级低通（98 Hz、80 Hz）合计约 −4°。把所有项加起来，相位裕度是多少度？', 64.7, 2, '°', '+12 − 90 − 31 − 4 − 2.3 ≈ −115°，离 −180° 还有约 65°，和图上读到的 64° 一致。')
  ], '<p>把每个环节的相位加起来，就是频域法最大的好处：想加一个滤波器？算一下它在 ω<sub>c</sub> 处拿走几度，从裕度里减掉就行。</p>', stB),
  { sec: '用它调参', title: '裕度换算成超调', read: true, stage: 'chart', chart: CH_ZETA, P: { kp: .12, kd: .0138 },
    body: '<p>频域的裕度和第 3、4 章时域里的超调、阻尼比，是同一件事的两种说法。用最典型的二阶系统可以把它们精确连起来：</p>' +
      DER(['开环 L(s) = ω<sub>n</sub>² / (s(s + 2ζω<sub>n</sub>))，闭环正好是标准二阶系统 ω<sub>n</sub>² / (s² + 2ζω<sub>n</sub>s + ω<sub>n</sub>²)。', '令 |L(jω<sub>c</sub>)| = 1，解出 ω<sub>c</sub> = ω<sub>n</sub>·√(√(1 + 4ζ⁴) − 2ζ²)。', '相位裕度 PM = arctan(2ζω<sub>n</sub> / ω<sub>c</sub>)，只和 ζ 有关。']) +
      '<table class="tbl"><tr><th>相位裕度</th><th>阻尼比 ζ</th><th>超调</th></tr><tr><td>23°</td><td>0.2</td><td>53%</td></tr><tr><td>33°</td><td>0.3</td><td>37%</td></tr><tr><td>43°</td><td>0.4</td><td>25%</td></tr><tr><td>52°</td><td>0.5</td><td>16%</td></tr><tr><td>59°</td><td>0.6</td><td>9.5%</td></tr><tr><td><b>65°</b></td><td><b>0.7</b></td><td><b>4.6%</b></td></tr></table>' +
      '<p>在 0.2~0.7 之间有个好记的经验公式：<b>ζ ≈ PM / 100</b>。固件角速度环 PM = 64°，相当于 ζ ≈ 0.65，超调约 7%。画面里是 ζ = 0.65 的阶跃响应。</p><h3>截止频率管快慢</h3><p>同样，截止频率和反应速度对应：上升时间大约是 1.2/ω<sub>c</sub> 到 1.8/ω<sub>c</sub>。ω<sub>c</sub> = 20 rad/s，上升时间约 60~90 ms，和第 6 章实测角速度环的 72 ms 对得上。</p>' +
      NOTE('一句话：<b>相位裕度管“稳不稳、超不超调”，截止频率管“快不快”。</b>调参时盯这两个数，就不用每次都飞一趟。') },
  W(O15[2], { sec: '用它调参', title: '先猜：循环频率',
    body: '<p>图上已经把主循环从 500 Hz 改成了 100 Hz，也就是每 10 ms 才算一次。其他参数不变。</p>' }),
  exStep('例题', '例题 2：延迟预算', '<p>你把截止频率调到了 ω<sub>c</sub> = 40 rad/s，这时相位裕度 50°。你想再加一个滤波器，又不想让裕度低于 45°。</p>', [
    num('主循环从 500 Hz 降到 250 Hz，延迟从 2 ms 变成 4 ms。在 40 rad/s 处，多出来的 2 ms 拿走多少度？', 4.6, .3, '°', '40 × 0.002 = 0.08 rad ≈ 4.6°。'),
    num('不降循环频率，留给新滤波器的相位预算是 5°。在 40 rad/s 处，这相当于最多多少毫秒的等效延迟？', 2.2, .15, 'ms', '5° = 0.0873 rad，0.0873 / 40 ≈ 2.2 ms。'),
    num('一阶低通在低频的等效延迟约 1/(2π·fc)。要不超过 2.2 ms，fc 至少多少 Hz？', 72, 4, 'Hz', '1/(2π × 0.0022) ≈ 72 Hz。固件用 80 Hz，刚好在这个预算里。')
  ], '<p>这就是工程上“延迟预算”的算法：先定截止频率和裕度目标，再算每个滤波器、每毫秒延迟能花多少相位。第 22 章讲 2 ms 主循环时还会用到。</p>', stB),
  W(O15[3], { sec: '另一种看法', title: '根轨迹：Kp 加到多少会抖',
    body: '<p>频域看的是“开环在各个频率怎么样”，根轨迹看的是“闭环极点在哪里”。两者回答同一个问题，只是角度不同。</p><p>只用 P 控制角速度时，闭环有三个极点（电机、机体、陀螺仪滤波各一个）。拖 Kp，红点就是闭环极点。灰色的线是所有 Kp 下极点走过的路，就是<b>根轨迹</b>。红点跑进右边红色区域，系统就不稳定了：这和上面“增益再大几倍就抖”是同一个临界点。</p>' }),
  W(O15[4], { title: '三种看法，同一个环',
    body: '<div class="scroll"><table class="tbl"><tr><th>方法</th><th>看什么</th><th>在飞控里回答</th><th>本课</th><th>课本</th></tr><tr><td>时域</td><td>超调、调节时间、稳态误差</td><td>推一下多久回正，会不会歪着</td><td>第 3~6 章</td><td>第 3 章</td></tr><tr><td>根轨迹</td><td>闭环极点随增益怎么走</td><td>Kp 最大能到多少</td><td>本章</td><td>第 4 章</td></tr><tr><td>频域</td><td>截止频率、相位裕度</td><td>滤波、延迟让它离抖起来还有多远</td><td>本章</td><td>第 5 章</td></tr><tr><td>离散</td><td>采样、零阶保持、z 变换</td><td>循环要跑多快</td><td>第 13、22 章</td><td>第 7 章</td></tr></table></div><p>工程上最常用的是频域：每一个新加的东西（滤波器、延迟、电机）都只是在波特图上“加一条线”，一眼就能看出它偷了多少相位。而且波特图可以直接<b>测</b>出来，不需要知道传递函数，下一章就会用到这一点。</p>' + course('ctl', '自动控制原理 第 4 章 根轨迹 · 第 5 章 频域分析 · 第 6 章 校正 · 第 7 章 线性离散系统') }),
  practice([
    { q: '线性系统输入 10 Hz 正弦，稳态输出是？', opts: ['10 Hz 正弦，幅值和相位可能变', '可能出现 20 Hz', '一定变成方波'], ans: 0, why: { 1: '线性系统不会产生新频率；产生新频率是非线性的特征。', 2: '线性系统不改变波形。' }, reveal: 'e^{jωt} 是线性系统的特征函数。' },
    num('一阶惯性 τ = 20 ms，转折频率是多少 rad/s？', 50, 1, 'rad/s', '1/τ = 50 rad/s。'),
    num('在转折频率处，一阶惯性的幅值是多少 dB？', -3, .2, 'dB', '1/√2 → 20·lg(0.707) ≈ −3 dB。'),
    { q: '为什么波特图上串联环节可以直接相加？', opts: ['取对数后，乘法变加法；相位本来就相加', '因为环节之间互不影响', '因为都是线性的'], ans: 0, why: { 1: '环节之间是相乘关系。', 2: '线性是必要条件，但“相加”来自对数。' }, reveal: '20lg|G1G2| = 20lg|G1| + 20lg|G2|。' },
    num('某环路在相位 −180° 处 |L| = 0.25，增益裕度是多少 dB？', 12, .3, 'dB', '20·lg(1/0.25) = 20·lg4 ≈ 12 dB。'),
    { q: '相位裕度 30°，阶跃响应大概会怎样？', opts: ['超调 35% 以上，振荡几下', '几乎没有超调', '不稳定'], ans: 0, why: { 1: '那要 65° 以上。', 2: '裕度为正，是稳定的。' }, reveal: 'ζ ≈ 0.3，超调约 37%。' },
    num('在 ωc = 30 rad/s 处，3 ms 延迟拿走多少度相位？', 5.2, .3, '°', '30 × 0.003 = 0.09 rad ≈ 5.2°。')
  ], '<p>第 15 章完成。</p>', stS),
  W(stB, { sec: '小结', title: '本章小结', read: true,
    body: '<h3>你得到了什么</h3>' + SUMM(['线性系统把正弦变成同频率的正弦，只改变大小和相位：G(jω)。', '波特图用 dB 和对数频率，把串联环节的乘法变成加法，每个环节“加一条线”。', '积分器恒 −90°；一阶惯性在 1/τ 处 −45°、−3 dB；延迟幅值不变，相位 −ωT 越来越多。', '−180° 处绕一圈回来同相：|L| ≥ 1 就会持续振荡。增益裕度、相位裕度量的是离这一点有多远。', 'ζ ≈ PM/100；截止频率决定快慢。固件角速度环 ωc ≈ 20 rad/s、PM ≈ 64°、GM ≈ 19 dB。']) +
      NEXTQ('<p>这一章的每一张图都建立在两个数上：机体增益 B = 1070，电机时间常数 τ = 30 ms。B 是第 2 章从“推力、力臂、转动惯量”算出来的，τ 是第 1 章直接给的估计值。</p><p>如果真实电机的 τ 是 60 ms 呢？你精心算出来的 64° 裕度还剩多少？这些数到底该怎么<b>量</b>出来？</p>') +
      MORE(['胡寿松《自动控制原理》第 5 章：频域分析法；第 6 章：校正。', 'Karl Åström, Richard Murray《Feedback Systems》第 9~10 章（免费电子版）：频率响应和奈奎斯特判据讲得很直观。', 'Betaflight 社区的 “PID Toolbox”：用飞行日志画出真实飞机的波特图。']) })
].filter(Boolean);

/* ======================= 第 16 章 系统辨识 ======================= */
var stM = { stage: 'chart', chart: CH_MISM, P: { tr: .042, nod: 0 } };
var stY = { stage: 'chart', chart: CH_SYSID, P: { sk: 41000, st: .042 } };
chById('n_sysid').steps = [
  { sec: '开篇', title: '图是对的，前提是模型是对的', read: true, stage: 'chart', chart: CH_MISM, P: { tr: .03, nod: 0 },
    body: ROAD('n_sysid') + HOOK('<p>第 15 章的波特图能算出裕度、预测超调，但每一条曲线都来自模型：B = 1070，τ = 30 ms。</p>', '<p>学会<b>系统辨识</b>：用实验数据把模型里的参数量出来。先看模型错了有多危险，再学怎么设计实验、怎么从数据里拟合参数、怎么测转动惯量，最后认识直接测波特图的扫频法。</p>') +
      '<h3>建模的三种办法</h3><table class="tbl"><tr><th>办法</th><th>怎么做</th><th>这台飞机里的例子</th></tr><tr><td>白箱（机理建模）</td><td>从物理定律推方程，参数查手册或计算</td><td>第 1、2 章：牛顿定律、推力 ∝ 转速²</td></tr><tr><td>黑箱</td><td>不管内部，只看输入输出，拟合一个数学模型</td><td>扫频直接测出波特图</td></tr><tr><td>灰箱</td><td>结构从物理来，参数从实验来</td><td><b>本章主要做法</b>：知道电机是一阶，用阶跃实验量 K 和 τ</td></tr></table>' +
      '<p>画面里，灰色虚线是“设计时以为的”角速度环（τ = 30 ms），黑线是真实的（现在也设成了 30 ms，两条重合）。下一页，你来让真实电机变慢。</p>' +
      NOTE('这一章的路线：模型错了有多危险 → 阶跃实验怎么做 → 拟合一阶模型 → 63% 和两点法 → 最小二乘 → 测转动惯量 → 扫频法。') +
      course('ctl,mea', '自动控制：数学模型的建立 · 传感器与测控：系统辨识、实验数据处理') },
  { sec: '为什么要量', title: '模型错多少才危险', stage: 'chart', chart: CH_MISM, P: { tr: .03, nod: 0 },
    body: '<p>你按 τ = 30 ms 设计好了 PID（灰线，裕度 64°）。现在拖动“真实电机的 τ”：电机越慢，相位曲线越往下掉。</p><p>找出电机慢到多少，真实的相位裕度就会跌破 45°。</p>',
    ctrls: [{ s: 'tr', l: '真实电机的 τ', min: .02, max: .12, step: .001, v: .03, f: function (v) { return Math.round(v * 1000) + ' ms'; } }, { tog: 'nod', l: '去掉 D 项（纯 PI）', v: 0 }],
    reads: function (S, P) { var I = mismInfo(P); return [R('设计时的裕度', fmt(I.d.pm, 0) + '°'), R('真实的裕度', fmt(I.r.pm, 0) + '°', I.r.pm < 45 ? 'bad' : 'good'), R('真实截止频率', fmt(I.r.wc, 1) + ' rad/s')]; },
    task: { kind: 'check', goal: '保留 D 项，找出让真实裕度跌破 45° 的 τ', fn: function (S, P) { return !P.nod && mismInfo(P).r.pm < 45; } },
    hints: ['τ 每增大 10 ms，裕度大约掉 7~9°。', '大约 55 ms。'],
    ok: '<p>大约 <b>55 ms</b>，也就是模型错了将近一倍才出问题。设计时留 64° 的裕度，就是给模型误差买的保险。课本里说的<b>鲁棒性</b>，就是“模型不准时还能稳”。</p><p>再打开“去掉 D 项”：纯 PI 时设计裕度只有 32°，电机稍慢一点（42 ms）就只剩 24°。D 项不只让响应更好，还让系统对模型误差更不敏感。</p>' },
  { sec: '做实验', title: '阶跃实验怎么做', read: true, stage: 'chart', chart: CH_SYSID, P: { sk: 30000, st: .02 },
    body: '<p>要量电机的 τ，最直接的办法是给它一个阶跃：占空比突然跳变，记录转速怎么爬上去。看起来简单，真做起来有很多讲究：</p><h3>1. 把要测的东西隔离出来</h3><p>只测电机，就把飞机固定住，别让它飞起来；否则转速里会混进机体运动和气流的影响。</p><h3>2. 怎么测转速</h3><table class="tbl"><tr><th>方法</th><th>原理</th><th>注意</th></tr><tr><td>光电转速计</td><td>桨叶或反光纸每转一圈挡一次光</td><td>最常用，要算好每转几个脉冲</td></tr><tr><td>麦克风 + FFT</td><td>录电机声音，找叶片通过频率（第 14 章）</td><td>频率除以叶片数才是转频</td></tr><tr><td>测电流</td><td>转速变化时电流也变（第 19 章）</td><td>间接，要换算</td></tr></table><h3>3. 采样要够快</h3><p>τ 在几十毫秒，采样间隔至少要比 τ 小一个数量级。这里每 2 ms 一个点，τ 内有 15~20 个点，够用。</p><h3>4. 阶跃从哪跳到哪</h3><p>空心杯电机有启动死区，从 0 开始跳，开头一段会不准。更好的做法是在工作点附近跳，比如从 40% 跳到 60%，测出来的是飞行时真正起作用的“小信号”模型。画面里的数据为了简单，是从 0 跳到 60%。</p><h3>5. 多做几次取平均</h3><p>每次的噪声不一样。重复 N 次平均，噪声降为 1/√N（第 9 章校准陀螺仪时同一个道理）。</p>' +
      PIT(['“阶跃越大越好，信号清楚”：太大会进入非线性区（电流限幅、电压跌落），测到的不是工作点附近的模型。', '“一次就够”：一次实验的噪声和偶然因素会直接变成参数误差。']) },
  W(O16[0], { sec: '拟合', title: '用数据拟合一阶模型',
    body: '<p>画面里的灰点是一次阶跃实验：20 ms 时占空比从 0 跳到 60%，每 2 ms 记一次转速。数据里有约 700 rpm 的测量噪声。</p><p>假设电机是一阶系统：转速 = 0.6·K·(1 − e<sup>−(t−20ms)/τ</sup>)。K 决定最后的平台高度，τ 决定爬得多快。拖动 K 和 τ，让蓝线穿过这些点。读数里的“拟合误差”是所有点到曲线距离的均方根。</p>' }),
  { sec: '拟合', title: '63% 从哪来', read: true, stage: 'chart', chart: CH_SYSID, P: { sk: 41000, st: .042 },
    body: '<p>上一页的提示说“t = τ 时到达最终值的 63%”。这个数是这样来的：</p>' +
      DER(['一阶系统阶跃响应 y(t) = y<sub>∞</sub>·(1 − e<sup>−t/τ</sup>)。', 't = τ 时：y = y<sub>∞</sub>·(1 − e<sup>−1</sup>) = 0.632·y<sub>∞</sub>。', '在 t = 0 处，曲线的切线斜率是 y<sub>∞</sub>/τ：沿切线一直走，正好在 t = τ 时到达 y<sub>∞</sub>。', '所以从曲线上读 τ 有两种办法：找 63% 的点，或者画起点的切线。']) +
      '<h3>两点法</h3><p>只要曲线上任意两个点，也能算 τ。由 1 − y/y<sub>∞</sub> = e<sup>−t/τ</sup>，取对数：</p><div class="eq">ln(1 − y/y<sub>∞</sub>) = −t / τ\nτ = −t / ln(1 − y/y<sub>∞</sub>)</div><p>左边对 t 是一条直线，斜率 −1/τ。这又给了一个画图办法：把数据画成 ln(1 − y/y<sub>∞</sub>) 对 t 的图，如果模型对，点就排成一条直线。</p>' +
      PIT(['“取对数后用所有点拟合直线”：曲线后半段 y 接近 y<sub>∞</sub>，1 − y/y<sub>∞</sub> 很小，一点噪声就让对数剧烈跳动，甚至出现负数取不了对数。只能用前面 10%~80% 的那段。', '“y<sub>∞</sub> 读个大概就行”：y<sub>∞</sub> 错一点，直线就弯了，算出的 τ 会偏很多。']) +
      course('ctl,mea', '自动控制：一阶系统的时域分析 · 测控：实验数据处理') },
  exStep('例题', '例题 1：两点法算 τ', '<p>同一次实验：转速最终稳定在 24600 rpm。跳变后 30 ms 时，转速读数是 12500 rpm。</p>', [
    num('这时 y/y<sub>∞</sub> 是多少？', .508, .01, '', '12500 / 24600 ≈ 0.508。'),
    num('τ = −t / ln(1 − y/y<sub>∞</sub>) 是多少毫秒？', 42.3, 1.5, 'ms', 'ln(0.492) ≈ −0.709，30 / 0.709 ≈ 42.3 ms。', function (v) { return Math.abs(v - 30) < 2 ? '30 ms 是读数的时刻，不是 τ。' : null; }),
    num('占空比跳了 0.6，增益 K = y<sub>∞</sub> / 0.6 是多少 rpm？', 41000, 300, 'rpm', '24600 / 0.6 = 41000 rpm（满占空比时的转速）。')
  ], '<p>两个点就得到了 τ ≈ 42 ms，和上一页拟合的结果一致。但两点法只用了两个数据，噪声全压在它们身上；拟合用了全部 150 个点，更可靠。</p>', stY),
  W(O16[2], { sec: '拟合', title: '最小二乘：让电脑来拟合',
    body: '<p>你手动拖 K 和 τ 的过程，电脑用<b>最小二乘法</b>自动做：找使所有点到曲线距离的平方和最小的参数。</p><div class="eq">最小化 J(K, τ) = Σ [y<sub>i</sub> − 模型(t<sub>i</sub>; K, τ)]²</div><h3>对 K：线性最小二乘</h3><p>模型对 K 是线性的：y = K·φ(t)，φ(t) = 0.6·(1 − e<sup>−t/τ</sup>)。令 dJ/dK = 0：</p><div class="eq">K̂ = Σ y<sub>i</sub>·φ<sub>i</sub> / Σ φ<sub>i</sub>²</div><p>写成矩阵就是线性代数里的 Ax ≈ b：A 是 φ 排成的列，最小二乘解 x̂ = (AᵀA)⁻¹Aᵀb，几何意义是把数据 b 投影到 A 的列空间上，残差和列空间垂直。</p><h3>对 τ：非线性</h3><p>τ 在指数里，没有公式解。常用两种办法：在一个范围里扫一遍 τ，每个 τ 用上面的公式算最优 K，取误差最小的那组；或者用<b>高斯-牛顿法</b>迭代：在当前估计附近把模型线性化，解一次线性最小二乘，更新，重复。</p><h3>为什么是“平方”</h3><p>如果测量噪声是独立的高斯分布，那么让平方和最小，等价于找“最可能产生这组数据”的参数（极大似然估计）。这是概率论和测量的连接点；也是第 11 章卡尔曼滤波背后的同一个思想。</p>' + course('ctl,mea', '线性代数：最小二乘与投影 · 概率论：极大似然估计 · 测控：曲线拟合') }),
  exStep('例题', '例题 2：转动惯量怎么测', '<p>第 2 章直接给了 J = 2.86×10⁻⁵ kg·m²。实际上它可以用<b>双线摆</b>测：用两根平行细线把飞机吊起来，轻轻扭一下，它会绕竖直轴来回摆动。周期 T 和绕这根竖直轴的转动惯量的关系是 J = m·g·D²·T² / (16π²·L)。要测横滚轴，就把飞机<b>侧过来吊</b>，让横滚轴（机头—机尾方向）竖直。</p><p>飞机侧吊（横滚轴竖直），质量 m = 45 g，两根线相距 D = 8 cm，线长 L = 50 cm。用秒表测 20 个周期用了 17.8 s。</p>', [
    num('一个周期 T 是多少秒？', .89, .01, 's', '17.8 / 20 = 0.89 s。测 20 个周期再除，是为了把按秒表的反应误差摊薄（误差分到 20 份里）。'),
    num('J 是多少 ×10⁻⁵ kg·m²？', 2.83, .1, '×10⁻⁵', '0.045 × 9.81 × 0.08² × 0.89² / (16π² × 0.5) ≈ 2.83×10⁻⁵，和第 2 章横滚轴用的 2.86 差 1%。'),
    { q: '如果把飞机水平吊（机身平放），测出来的是哪个轴？', opts: ['偏航轴（竖直轴）', '横滚轴', '俯仰轴'], ans: 0, why: { 1: '双线摆只测绕竖直轴的惯量；横滚轴这时是水平的。', 2: '同理，俯仰轴也是水平的。' }, reveal: '双线摆永远测绕竖直轴的惯量。水平吊测偏航，侧吊测横滚，机头朝下吊测俯仰。四轴的偏航惯量大约是横滚的 1.5~2 倍。' }
  ], '<p>推力用电子秤测（第 1 章），力臂用尺子量，转动惯量用双线摆测，合起来就是 B。每一个都是测量，都有误差：这又是为什么设计要留裕度。</p>', stY),
  { sec: '扫频', title: '直接测出波特图', read: true, stage: 'chart', chart: CH_BODE, P: { kp: .02, kd: .0006, fc: 80, hz: 500 },
    body: '<p>阶跃实验需要先假设模型结构（一阶）。如果结构本身就不清楚呢？比如电机驱动里有没有藏着别的延迟？</p><p>第 15 章说过：波特图可以直接<b>测</b>。办法就是这一章开头那个实验的工程版：</p><h3>扫频（chirp）</h3><p>给系统输入一个频率从低到高慢慢变化的正弦：</p><div class="eq">u(t) = A · sin(2π · f(t) · t)，f 从 0.5 Hz 扫到 100 Hz</div><p>同时记录输出。然后对输入、输出各做 FFT（第 14 章），每个频率上相除：</p><div class="eq">G(jω) ≈ Y(jω) / U(jω)</div><p>大小就是幅值，角度就是相位，直接得到一张实测的波特图。</p><h3>它能发现什么</h3><ul><li>实测相位比模型掉得快：说明有没建模的延迟（电调、滤波器、通信）。</li><li>某个频率出现尖峰：机架共振。</li><li>和模型曲线一比，就知道模型哪里错了。</li></ul><h3>闭环也能测</h3><p>飞机飞着的时候没法拆开环路。可以在指令上叠加一个小的扫频信号，用飞行日志里的指令和陀螺仪数据算。穿越机社区的 PID Toolbox、Betaflight 的日志分析，做的就是这件事。</p>' +
      PIT(['“扫频信号越大越清楚”：太大飞机会被晃得进入非线性，太小又被噪声淹没。', '“只在一个频率上看就够了”：要在截止频率附近看得最仔细，那里的相位决定裕度。']) +
      course('ctl,dsp,mea', '自动控制：频率特性的实验测定 · DSP：FFT 与传递函数估计 · 测控：动态特性测试') },
  practice([
    { q: '一阶系统阶跃响应到达最终值 63% 的时刻是？', opts: ['t = τ', 't = 2τ', 't = τ/2'], ans: 0, why: { 1: '2τ 时到 86.5%。', 2: 'τ/2 时约 39%。' }, reveal: '1 − e⁻¹ ≈ 0.632。' },
    num('一阶系统 t = 3τ 时到达最终值的百分之几？', 95, .5, '%', '1 − e⁻³ ≈ 0.950。工程上常说“3τ 到 95%，5τ 基本到位”。'),
    { q: '按 τ = 30 ms 设计，实际是 42 ms，最可能怎样？', opts: ['相位裕度比设计的小，可能有点晃', '完全没影响', '会更稳'], ans: 0, why: { 1: 'τ 越大，电机环节偷的相位越多。', 2: '电机更慢，相位滞后更多，只会更不稳。' }, reveal: '实际裕度从 64° 掉到约 54°，还在安全范围内。' },
    { q: '用 ln(1 − y/y∞) 对 t 拟合直线时，为什么不能用曲线末尾的点？', opts: ['1 − y/y∞ 接近 0，噪声被对数放大', '末尾的点不是一阶系统', '末尾数据量太少'], ans: 0, why: { 1: '模型对整段都成立。', 2: '末尾的点反而最多。' }, reveal: '对数在 0 附近斜率无穷大。' },
    { q: '最小二乘对应极大似然估计，前提是？', opts: ['噪声独立且服从高斯分布', '噪声为 0', '模型是线性的'], ans: 0, why: { 1: '没有噪声就不需要估计了。', 2: '非线性模型也可以，只是没有公式解。' }, reveal: '高斯分布的对数似然正好是负的平方和。' },
    num('扫频时某频率输入幅值 0.1，输出幅值 0.025，这个频率的幅值是多少 dB？', -12, .3, 'dB', '20·lg(0.25) ≈ −12 dB。')
  ], '<p>第 16 章完成。</p>', stY),
  W(stY, { sec: '小结', title: '本章小结', read: true,
    body: '<h3>你得到了什么</h3>' + SUMM(['频域设计的前提是模型准；裕度就是给模型误差留的保险（τ 从 30 ms 错到 55 ms，裕度才跌破 45°）。', '灰箱辨识：结构从物理来，参数从实验来。阶跃实验要隔离、要在工作点附近、要多次平均。', '一阶系统：t = τ 时到 63%；两点法 τ = −t / ln(1 − y/y∞)。', '最小二乘：线性参数有公式解（投影），非线性参数要扫描或迭代；高斯噪声下等价于极大似然。', '扫频 + FFT 直接测出波特图，能发现模型没包含的延迟和共振。']) +
      NEXTQ('<p>现在模型是量出来的，可以信了。但回头看我们是怎么用模型的：还是 PID，一个环一个环地调，每个环三个旋钮，旋钮之间还互相牵连：第 4 章加 Kp，阻尼比就掉。</p><p>既然已经有了准确的模型，能不能反过来：先说“我要多快、多稳”，再让数学直接算出全部增益？</p>') +
      MORE(['Lennart Ljung《System Identification: Theory for the User》：系统辨识的经典教材。', '方崇智、萧德云《过程辨识》：中文教材，阶跃响应法讲得细。', 'PID Toolbox（Brian White）文档：用飞行日志估计阶跃响应和频率响应。']) })
].filter(Boolean);

/* ======================= 第 17 章 状态空间 ======================= */
var stSS = { stage: 'chart', chart: CH_SS, P: { zeta: .7, wn: 15, lqr: 0 } };
chById('n_ss').steps = [
  { sec: '开篇', title: '两个旋钮，互相牵连', read: true, stage: 'chart', chart: CH_SSK, P: { k1: .12, k2: .02 },
    body: ROAD('n_ss') + HOOK('<p>第 16 章把模型量准了。但设计控制器的方式还是老样子：拧旋钮，看结果。</p>', '<p>换一个方向：把飞机写成矩阵形式（状态空间），<b>先指定想要的闭环极点，再反算增益</b>。然后用 LQR 让数学帮你选极点。最后你会发现，固件里的串级 PID 就是状态反馈的一种写法。</p>') +
      '<h3>旋钮为什么会打架</h3><p>回到最简单的角度 PD 控制（第 4 章），忽略电机惯性，闭环特征方程是：</p><div class="eq">s² + B·Kd·s + B·Kp = 0\nω<sub>n</sub> = √(B·Kp)        ζ = B·Kd / (2√(B·Kp))</div><p>Kp 同时出现在 ω<sub>n</sub> 和 ζ 里。你想让它快一点，加大 Kp，ω<sub>n</sub> 变大了，可 ζ 也跟着变小，超调变大；于是再去加 Kd……两个旋钮都要动，而且得来回试。</p><p>画面左边是闭环极点（虚线是 ζ = 0.707 的线），右边是阶跃响应。现在是固件串级 PID 等效出来的增益，下一页你自己拧。</p>' +
      NOTE('这一章的路线：手动拧旋钮的困难 → 状态和矩阵 → 极点配置 → 固件串级等于状态反馈 → 电机也算进来（三个状态、观测器）→ LQR → 积分和离散化 → 为什么飞控还在用 PID。') +
      course('ctl', '自动控制原理 第 9 章：线性系统的状态空间分析与综合') },
  { sec: '开篇', title: '动手：靠拧旋钮凑出指标', stage: 'chart', chart: CH_SSK, P: {},
    body: '<p>两个旋钮直接就是 Kp 和 Kd（状态空间里叫 k₁、k₂）。目标：比现在快（ω<sub>n</sub> ≥ 20 rad/s），同时阻尼比 ζ 在 0.65~0.75 之间。</p><p>注意每拧一个旋钮，两个读数怎么一起变。</p>',
    ctrls: [{ s: 'k1', l: 'k₁（角度增益，相当于 Kp）', min: .02, max: .6, step: .005, v: .12, f: function (v) { return v.toFixed(3); } }, { s: 'k2', l: 'k₂（角速度增益，相当于 Kd）', min: .004, max: .05, step: .0005, v: .02, f: function (v) { return v.toFixed(4); } }],
    reads: function (S, P) { var I = sskInfo(P); return [R('ωn', I.wn.toFixed(1) + ' rad/s', I.wn >= 20 ? 'good' : ''), R('ζ', I.z.toFixed(2), I.z >= .65 && I.z <= .75 ? 'good' : 'bad')]; },
    task: { kind: 'check', goal: 'ωn ≥ 20 rad/s，同时 0.65 ≤ ζ ≤ 0.75', fn: function (S, P) { var I = sskInfo(P); return I.wn >= 20 && I.z >= .65 && I.z <= .75; } },
    hints: ['先拧 k₁ 让 ωn 到 20：需要 k₁ ≥ 400/1070 ≈ 0.374。', '再拧 k₂ 把 ζ 拉回来：k₂ ≈ 2 × 0.7 × 20 / 1070 ≈ 0.026。'],
    ok: '<p>你可能来回拧了好几次，或者看了提示里的公式。注意提示里的做法：<b>先定 ω<sub>n</sub> 和 ζ，再用公式反算 k₁、k₂</b>，一步到位。这就是“极点配置”。二阶时手算还行；状态多了（比如加上电机、位置），就需要矩阵来系统地做。</p>' },
  W(O17[0], { sec: '状态空间', title: '把飞机写成矩阵',
    body: '<h3>什么是状态</h3><p>状态就是“要知道哪些数，才能预测未来”。</p>' + ANA('抛出去的球', '<p>只知道球现在的位置，猜不出它下一秒在哪；再知道它的速度，就能算出整条轨迹。位置和速度就是球的状态。加速度不用另外知道，它由受力决定。</p>') +
      '<p>横滚轴同理：需要角度 θ 和角速度 ω。（先忽略电机惯性，后面再加。）</p><div class="eq">x = [θ, ω]ᵀ\nẋ = A x + B u\n\nA = [0  1]      B = [  0 ]\n    [0  0]          [1070]</div><p>第一行说“角度的变化率是角速度”，第二行说“角速度的变化率是 1070 × 控制量”。A 的特征值是 0、0：两个积分器串联，所以不加控制它不会回正（第 2 章“一放手就翻”的原因）。</p><h3>状态反馈</h3><p>控制律写成 u = −K x = −k₁·θ − k₂·ω。代入：</p>' +
      DER(['ẋ = A x − B K x = (A − BK) x', 'A − BK = [0, 1; −1070k₁, −1070k₂]', '闭环极点 = A − BK 的特征值：det(sI − (A − BK)) = s² + 1070k₂·s + 1070k₁ = 0']) +
      '<p>和第 4 章 PD 的特征方程一模一样：k₁ 就是 Kp，k₂ 就是 Kd。PD 控制在状态空间里叫<b>状态反馈</b>。线性代数里求特征值的那一套，在这里就是求闭环极点。</p>' + course('ctl', '自动控制原理 第 9 章：状态空间表达式、状态反馈 · 线性代数：特征值') }),
  W(O17[1], { sec: '极点配置', title: '极点配置：先定极点再算增益',
    ok: '<p>想要什么响应，就直接放极点，增益自己算出来。ω<sub>n</sub> = 15、ζ = 0.7 算出 k₁ ≈ 0.21、k₂ ≈ 0.020，和下一页固件串级等效出来的 k₁ = 0.12、k₂ = 0.02 是同一个量级。</p><h3>能不能随便放？</h3><p>二阶时可以。一般情况下，只要系统<b>能控</b>，n 个极点就能任意配置。判断方法是能控性矩阵满秩：</p><div class="eq">rank [B  AB  A²B … Aⁿ⁻¹B] = n</div><p>这里 [B AB] = [0, 1070; 1070, 0]，秩为 2，能控。直观地说：控制量能直接推角速度，角速度又推角度，每个状态都“够得着”。</p>' }),
  W(O17[3], { title: '例题 1：手算极点配置' }),
  exStep('例题', '例题 2：固件的串级就是状态反馈', '<p>固件的串级控制（第 6 章）：角度环 ω<sub>目标</sub> = Ka·(θ<sub>目标</sub> − θ)，Ka = 6；角速度环 u = kr·(ω<sub>目标</sub> − ω)，kr = 0.02。只看比例项，忽略电机惯性。</p>', [
    { q: '把两式合并，u = ？', opts: ['kr·Ka·(θ目标 − θ) − kr·ω', 'Ka·θ + kr·ω', 'kr·(θ目标 − θ)'], ans: 0, why: { 1: '符号和乘积都不对：把第一式代入第二式。', 2: '少了 Ka 和角速度那一项。' }, reveal: 'u = kr·Ka·(θ目标 − θ) − kr·ω：正是状态反馈 u = −k₁θ − k₂ω（加上参考输入）。' },
    num('等效的 k₁ = kr·Ka 是多少？', .12, .005, '', '0.02 × 6 = 0.12。'),
    num('闭环 ωn = √(1070·k₁) 是多少 rad/s？', 11.3, .3, 'rad/s', '√128.4 ≈ 11.3 rad/s。'),
    num('闭环 ζ = 1070·k₂ / (2ωn) 是多少？', .94, .03, '', '1070 × 0.02 / (2 × 11.33) ≈ 0.94。和第 6 章的公式 ζ = ½√(ωr/Ka) = ½√(21.4/6) ≈ 0.94 完全一致。')
  ], '<p>串级 PID 和状态反馈不是两种东西：内环反馈角速度、外环反馈角度，合起来就是同时反馈两个状态。固件的参数相当于把极点放在 ζ ≈ 0.94、ω<sub>n</sub> ≈ 11 rad/s：偏保守、几乎不超调，适合新手飞。</p>', stSS),
  { sec: '更多状态', title: '把电机也算进来', read: true, stage: 'chart', chart: CH_SS, P: { zeta: .7, wn: 15, lqr: 0 },
    body: '<p>前面一直忽略了电机的 30 ms。把它也写进状态：设 m 为电机实际输出（经过惯性以后的力矩指令）。</p><div class="eq">x = [θ, ω, m]ᵀ\n\n    [0  1     0   ]        [  0  ]\nA = [0  0   1070  ]    B = [  0  ]\n    [0  0  −1/τ   ]        [ 1/τ ]</div><p>三个状态，三个极点，需要三个增益 u = −k₁θ − k₂ω − k₃m。三个极点可以任意配置，比 PD 多了一个自由度：第 4 章用劳斯判据算出来的“Kd 必须大于 τ·Kp”这类限制，在这里都变成了可以直接指定的极点位置。</p><h3>问题：m 测不到</h3><p>状态反馈要求每个状态都能测到。θ 有姿态估计，ω 有陀螺仪，但电机的实际输出 m 没有传感器（这台飞机没有电调回传转速）。</p><p>办法是<b>观测器</b>：用模型和能测到的量，把测不到的状态<b>估计</b>出来。</p><div class="eq">x̂̇ = A x̂ + B u + L (y − C x̂)</div><p>这个式子眼熟吗？第 11 章的卡尔曼滤波就是这个形状：先用模型预测，再用测量修正，L 就是卡尔曼增益。<b>卡尔曼滤波就是噪声意义下最优的观测器。</b></p>' +
      NOTE('分离原理：观测器和状态反馈可以分开设计，合起来照样稳定。最优的状态反馈（LQR，下一页）加上最优的观测器（卡尔曼），叫 <b>LQG</b>。这一段（第 9~17 章）学的东西在这里汇合了。') +
      course('ctl', '自动控制原理 第 9 章：能控性、能观性、状态观测器 · 现代控制理论：分离原理、LQG') },
  W(O17[2], { sec: 'LQR', title: 'LQR：告诉它你在乎什么',
    body: '<p>极点配置把问题变成了“极点放哪”。可放哪也是要选的：放得越靠左越快，但需要的控制量越大，电机会顶满（第 7 章的饱和）。</p><p>LQR（线性二次型调节器）换了个问法：不直接说极点，而是说你在乎什么。</p><div class="eq">最小化 J = ∫ (Q·θ² + R·u²) dt</div><p>Q 大，表示你很在乎角度偏差；R 大，表示你很在乎电机用力。只要给出 Q/R 的比例，数学（解一个叫 Riccati 方程的矩阵方程）就会算出使 J 最小的 K。</p><p>拖动 Q/R，看看极点怎么走，特别注意阻尼比那一格。</p>' }),
  { sec: '工程细节', title: '积分和离散化', read: true, stage: 'chart', chart: CH_SS, P: { zeta: .7, wn: 15, lqr: 0 },
    body: '<h3>状态反馈没有积分怎么办</h3><p>u = −Kx 和 PD 一样，有恒定扰动（电池装偏、重心不正）时会留稳态误差（第 5 章）。办法也一样：把误差的积分当成一个新状态加进去：</p><div class="eq">x<sub>i</sub> = ∫ (θ<sub>目标</sub> − θ) dt\nu = −k₁θ − k₂ω + k<sub>i</sub>·x<sub>i</sub></div><p>这就是 PID 里的 I。增广以后再做极点配置或 LQR，叫 LQI。</p><h3>飞控是每 2 ms 算一次的</h3><p>上面的方程都是连续时间的，固件是离散的。把 ẋ = Ax + Bu 在一个采样周期 T 内精确积分（假设 u 在周期内不变，零阶保持）：</p><div class="eq">x[k+1] = Φ x[k] + Γ u[k]\nΦ = e<sup>AT</sup>        Γ = ∫₀ᵀ e<sup>Aσ</sup> dσ · B</div><p>对这台飞机的二阶模型：Φ = [1, T; 0, 1]，Γ = [1070T²/2; 1070T]。T = 2 ms 时它和连续模型几乎一样；T 大了，就要直接在离散域里设计（第 13 章的 z 变换）。矩阵指数 e<sup>AT</sup> 又是线性代数里的内容。</p>' +
      course('ctl', '自动控制原理 第 9 章 · 第 7 章 离散系统 · 线性代数：矩阵指数') },
  { sec: '工程细节', title: '那为什么飞控还在用 PID', read: true, stage: 'chart', chart: CH_SS, P: { zeta: .94, wn: 11.3, lqr: 0 },
    body: '<p>状态空间这么强，几乎所有开源飞控（Betaflight、PX4 的姿态内环、这台飞机的固件）却还在用 PID。原因很实际：</p><table class="tbl"><tr><th></th><th>PID</th><th>状态反馈 / LQR</th></tr><tr><td>需要模型吗</td><td>不需要，可以直接上机试</td><td>需要，而且要准（第 16 章）</td></tr><tr><td>调参</td><td>每个旋钮含义直观，飞手也能调</td><td>改 Q、R，再重新算</td></tr><tr><td>三个轴</td><td>基本解耦，各调各的</td><td>可以一起设计耦合项</td></tr><tr><td>测不到的状态</td><td>不需要</td><td>要观测器</td></tr></table><p>而且这一章已经证明了：对这种简单对象，串级 PID 和状态反馈是<b>等价</b>的。用状态空间的思路<b>设计</b>（算出好的极点、好的增益），再用 PID 的形式<b>实现</b>，是很常见的做法。</p><p>大飞机、火箭、多变量强耦合的系统，以及需要处理约束的场合（模型预测控制 MPC），状态空间方法才真正不可替代。</p>' +
      PIT(['“LQR 是最优的，所以一定比 PID 好”：它只在你给的那个代价函数和那个模型下最优。模型错了，最优也就不最优了。', '“状态反馈不需要滤波”：测量的状态一样有噪声，一样要滤波，滤波一样偷相位。']) },
  practice([
    { q: '对横滚轴，选 x = [θ, ω] 作为状态的原因是？', opts: ['知道这两个数，加上之后的输入，就能预测未来', '它们最容易测', '它们单位相同'], ans: 0, why: { 1: '能测是另一回事（能观性）。', 2: '单位不同。' }, reveal: '状态的定义：完全描述系统“现在”所需的最少变量。' },
    { q: '闭环极点是哪个矩阵的特征值？', opts: ['A − BK', 'A', 'BK'], ans: 0, why: { 1: '那是开环极点。', 2: 'BK 本身不是闭环系统矩阵。' }, reveal: 'ẋ = (A − BK)x。' },
    num('B = 1070，想要 ωn = 25 rad/s，k₁ 是多少？', .584, .01, '', '625 / 1070 ≈ 0.584。'),
    num('接上题，想要 ζ = 0.7，k₂ 是多少？', .0327, .001, '', '2 × 0.7 × 25 / 1070 ≈ 0.0327。'),
    { q: '固件串级 Ka = 6、kr = 0.02，等效状态反馈的 k₂ 是？', opts: ['0.02', '0.12', '6'], ans: 0, why: { 1: '0.12 是 k₁ = kr·Ka。', 2: 'Ka 是角度环增益。' }, reveal: 'k₂ = kr。' },
    { q: '状态测不到时，用什么估计它？', opts: ['观测器（例如卡尔曼滤波）', '多加一个 PID', '把它当成 0'], ans: 0, why: { 1: 'PID 不估计状态。', 2: '当成 0 会让反馈出错。' }, reveal: '观测器 = 模型预测 + 测量修正。' },
    { q: '对双积分器，只惩罚角度的 LQR，闭环阻尼比总是？', opts: ['0.707', '1', '随 Q/R 变'], ans: 0, why: { 1: '回到 LQR 那一页看读数。', 2: 'Q/R 只改变 ωn。' }, reveal: 'ζ = 1/√2。' }
  ], '<p>第 17 章完成。</p>', stSS),
  W(stSS, { sec: '小结', title: '本章小结', read: true,
    body: '<h3>你得到了什么</h3>' + SUMM(['状态：预测未来所需的最少变量。横滚轴 x = [θ, ω]，ẋ = Ax + Bu。', '状态反馈 u = −Kx，闭环极点是 A − BK 的特征值；系统能控时极点可以任意配置。', '固件串级 PID 等价于状态反馈：k₁ = kr·Ka = 0.12，k₂ = kr = 0.02，ζ ≈ 0.94，ωn ≈ 11 rad/s。', '测不到的状态用观测器估计；卡尔曼滤波就是最优观测器。LQR + 卡尔曼 = LQG。', 'LQR 用代价函数代替“极点放哪”；对双积分器，最优 ζ = 0.707。', '积分作用 = 增广一个积分状态；离散化用 Φ = e^{AT}。']) +
      NEXTQ('<p>“看清稳不稳、调得更好”这一段结束了。到这里，控制器算出来的 u 一直只是一个数：0.12、−0.03……</p><p>可电机不认识数字。ESP32 的引脚只能输出 0 V 或 3.3 V，电机却要从电池吸 1 安培以上的电流。这个数，到底怎么变成电机线圈里真实的电流？下一段：变成真的硬件。</p>') +
      MORE(['胡寿松《自动控制原理》第 9 章；郑大钟《线性系统理论》。', 'Brian Douglas 的 YouTube 系列 “Understanding LQR Control”（MATLAB Tech Talks）。', 'Åström & Murray《Feedback Systems》第 6~8 章：状态反馈、观测器、LQR。']) })
].filter(Boolean);
