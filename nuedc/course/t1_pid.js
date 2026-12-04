/* ===================== 专题一 · 第 1 章：让电机听话（速度环） ===================== */
var LIN = function (P) { return [['左轮', col('k')], ['右轮', col('j')]]; };
/* 开环：两个电机给同样 PWM */
var CH_OPEN = function (g, W, H, P) {
  var pwm = P.pwm == null ? 57 : P.pwm, ld = P.ld ? 60 : 0;
  var L = motorRun({ open: function () { return pwm; }, T: 2, quant: false, load: function (t) { return t > 1 ? ld : 0; } });
  var R2 = motorRun({ open: function () { return pwm; }, T: 2, quant: false, Kmul: 0.9, load: function (t) { return t > 1 ? ld : 0; } });
  var h1 = Math.round(H * 0.5);
  plot(g, { x: 0, y: 0, w: W, h: h1 }, { x0: 0, x1: 2, y0: 0, y1: 360, yl: '转速 rpm（1 秒时开始上坡）', xl: '时间 s', series: [{ x: L.t, y: L.w, c: col('k') }, { x: R2.t, y: R2.w, c: col('j') }], hl: [{ y: 200, c: col('text-muted') }], vl: ld ? [{ x: 1, c: col('warn') }] : [] });
  legend(g, 60, h1 - 6, [['左轮（标称）', col('k')], ['右轮（慢 10%）', col('j')]]);
  /* 俯视轨迹：轮距 15 cm */
  var x = 0, y = 0, th = Math.PI / 2, pts = [[0, 0]], tw = 0.15;
  for (var i = 1; i < L.t.length; i++) { var d = L.t[i] - L.t[i - 1], vl = L.w[i] / 60 * Math.PI * MOT.wheel, vr = R2.w[i] / 60 * Math.PI * MOT.wheel; th += (vr - vl) / tw * d; x += (vl + vr) / 2 * Math.cos(th) * d; y += (vl + vr) / 2 * Math.sin(th) * d; pts.push([x, y]); }
  var top = h1 + 18, bh = H - top - 10, sc = bh / 1.6, ox = W / 2, oy = top + bh;
  g.strokeStyle = col('border'); g.setLineDash([5, 5]); g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox, top); g.stroke(); g.setLineDash([]);
  g.strokeStyle = col('result'); g.lineWidth = 3; g.beginPath(); pts.forEach(function (p, k) { var X = ox + p[0] * sc, Y = oy - p[1] * sc; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
  var e = pts[pts.length - 1]; g.fillStyle = col('result'); g.beginPath(); g.arc(ox + e[0] * sc, oy - e[1] * sc, 6, 0, 7); g.fill();
  g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); g.textAlign = 'left';
  g.fillText('俯视：虚线是想走的直线，橙线是小车 2 秒走出的路', 12, top + 4);
  g.fillText('终点偏了 ' + Math.abs(e[0] * 100).toFixed(0) + ' cm', ox + e[0] * sc + 10, oy - e[1] * sc);
};
/* 编码器量化 */
var CH_ENC = function (g, W, H, P) {
  var Ts = (P.ts || 10) / 1000, r = motorRun({ open: function () { return 57; }, T: 1, Ts: Ts });
  plot(g, { x: 0, y: 0, w: W, h: H }, { x0: 0, x1: 1, y0: 0, y1: 260, yl: '转速 rpm', xl: '时间 s', series: [{ x: r.t, y: r.w, c: col('text-muted'), w: 3, a: .6 }, { x: r.t, y: r.m, c: col('k'), w: 2 }] });
  legend(g, 60, H - 44, [['真实转速', col('text-muted')], ['编码器算出来的（每 ' + (Ts * 1000).toFixed(0) + ' ms 一次）', col('k')]]);
};
function pCfg(P, extra) { var o = { kp: P.kp, ki: P.ki || 0, kd: 0, aw: true, Ts: (P.ts || 10) / 1000, T: 1.6, ref: function (t) { return 200; }, load: function (t) { return t > 0.9 && P.ld ? 60 : 0; } }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
var CH_LOOP1 = function (g, W, H, P) {
  var r = motorRun(pCfg(P, P._x || {}));
  twoPlots(g, W, H, { x0: 0, x1: 1.6, y0: 0, y1: 300, yl: '转速 rpm', series: [{ x: r.t, y: r.r, c: col('text-muted'), dash: [6, 5] }, { x: r.t, y: r.m, c: col('k') }], vl: P.ld ? [{ x: 0.9, c: col('warn') }] : [] },
    { x0: 0, x1: 1.6, y0: -10, y1: 110, yl: 'PWM %', xl: '时间 s', series: [{ x: r.t, y: r.u, c: col('result') }], hl: [{ y: 100, c: col('j') }] });
};
function loopReads(P, x) { var r = motorRun(pCfg(P, x || P._x || {})), a = stepInfo(r.t, r.m, 200, 0.88); return [['到 90%（180 rpm）', a.tr == null ? '没到' : f2(a.tr) + ' s', a.tr != null && a.tr < .3 ? 'ok' : ''], ['超调', f0(a.os) + ' %', a.os < 10 ? 'ok' : 'bad'], ['稳态误差', f0(a.ess) + ' rpm', Math.abs(a.ess) < 3 ? 'ok' : 'bad']]; }
var CH_WIND = function (g, W, H, P) {
  var r = motorRun({ kp: 0.8, ki: 20, Ts: 0.01, T: 1.6, ref: function () { return 200; }, stall: function (t) { return t > 0.2 && t < 0.8; }, aw: !!P.aw });
  twoPlots(g, W, H, { x0: 0, x1: 1.6, y0: 0, y1: 420, yl: '转速 rpm（0.2~0.8 s 轮子被卡住）', bands: [{ x0: .2, x1: .8, c: ca('warn', .12) }], series: [{ x: r.t, y: r.r, c: col('text-muted'), dash: [6, 5] }, { x: r.t, y: r.m, c: col('k') }] },
    { x0: 0, x1: 1.6, y0: -10, y1: 110, yl: 'PWM %', xl: '时间 s', series: [{ x: r.t, y: r.u, c: col('result') }], hl: [{ y: 100, c: col('j') }] });
};
function windOS(P) { var r = motorRun({ kp: 0.8, ki: 20, Ts: 0.01, T: 1.6, ref: function () { return 200; }, stall: function (t) { return t > 0.2 && t < 0.8; }, aw: !!P.aw }), mx = 0; r.t.forEach(function (t, i) { if (t > .8) mx = Math.max(mx, r.m[i]); }); return (mx - 200) / 2; }
var CH_TS = function (g, W, H, P) {
  var Ts = P.ts / 1000, a = motorRun({ kp: 0.8, ki: 20, aw: true, Ts: 0.002, T: 1.2, ref: function () { return 200; } }), b = motorRun({ kp: 0.8, ki: 20, aw: true, Ts: Ts, T: 1.2, ref: function () { return 200; } });
  twoPlots(g, W, H, { x0: 0, x1: 1.2, y0: 0, y1: 320, yl: '转速 rpm', series: [{ x: a.t, y: a.m, c: col('text-muted'), w: 3, a: .5 }, { x: b.t, y: b.m, c: col('k') }] },
    { x0: 0, x1: 1.2, y0: -10, y1: 110, yl: 'PWM %', xl: '时间 s', series: [{ x: b.t, y: b.u, c: col('result') }] });
  legend(g, 60, Math.round(H * .64) - 6, [['每 2 ms 算一次', col('text-muted')], ['每 ' + P.ts + ' ms 算一次', col('k')]]);
};

CHAPTERS.push({ id: 'p1', title: '让电机听话：速度环', tags: 'ctl,emb', sum: '同样的 PWM 两个轮子转得不一样，上坡还会掉速。用编码器测速，P 让它跟上，I 让它不差，再处理积分饱和、采样周期和增量式写法。', steps: [
  { sec: '开篇', title: '一辆走不直的小车', read: true, stage: 'chart', chart: CH_OPEN, P: { pwm: 57 },
    body: ROAD('p1') +
      '<p>这门课跟着一支三人队伍备战电赛。他们手上有一道典型的题（2025 年 E 题的简化版）：<b>小车沿 1 米见方的黑线跑一圈，20 秒内跑完，车上的云台还要让激光一直指着靶心</b>。拆开看，这道题要用到这门课的全部八样功夫：电机要听话、要看得见靶、要知道自己跑到哪、几块板子之间要通信、电源不能掉链子、结构要稳、整个流程要一键完成，最后还要写成报告。</p>' +
      '<p>第一件事最朴素：让小车<b>走直线</b>。队员把左右两个电机都接上 57% 的 PWM（标称转速大约 200 rpm），放在地上一按启动。</p>' +
      '<h3>看右边的画面</h3><p>上半部分是两个轮子的转速，下半部分是从上往下看小车走出来的路。右轮这颗电机比左轮慢了 10%，这在同一批买来的电机里非常常见：绕线、磁钢、齿轮箱的摩擦都有差别。结果是：<b>2 秒走了 1.3 米，终点已经偏离直线快半米</b>，跑一整圈根本不可能留在线上。</p>' +
      '<h3>这一章的路线</h3><ol><li>先承认问题：“给一样的油门”不等于“转一样快”。</li><li>给电机装上“眼睛”：编码器怎么测转速，测得准不准。</li><li>让单片机根据测到的转速去改 PWM：先用 P。</li><li>发现 P 永远差一点，加上 I。</li><li>处理两个实战中一定会遇到的坑：积分饱和、采样周期。</li><li>最后写成能直接放进工程的代码（位置式和增量式）。</li></ol>' +
      NOTE('你的飞控课里，PID 管的是飞机的角度，对象是“转动惯量 + 电机延迟”。这里管的是电机转速，对象更简单（一阶系统），但电赛里几乎每辆小车、每个云台都从这一步开始。两门课的 PID 是同一个东西，可以互相印证。') },
  { sec: '开篇', title: '先猜：给一样的 PWM 会怎样', stage: 'chart', chart: CH_OPEN, P: { pwm: 57 },
    body: '<p>假设你换了一对“精挑细选”的电机，两个电机在桌上空转时转速完全一样。把它们装到车上，给同样的 57% PWM，放到电赛的喷绘布场地上跑。</p>',
    task: { kind: 'quiz', q: '小车能走直吗？', opts: ['能，电机一样，车就走直', '大致能，但跑几米后还是会偏，而且上坡、电池没电时速度会变', '一定会原地打转', '只有换成步进电机才可能走直'], ans: 1,
      why: ['空转一样，不代表带上负载也一样：两个轮子的摩擦、地面、车身重心都不同。', '', '差 10% 会偏，但不会原地打转。', '步进电机也会丢步，而且电赛小车几乎都用直流编码电机。'] },
    ok: '<p>即使电机本身一样，<b>负载</b>不一样（轮胎、轴承、重心偏向一边），转速就不一样；电池从 8.4 V 降到 7.4 V，所有转速一起掉 12%；遇到斜坡、地毯，又会再掉。</p><p>这类“你没法事先算清楚、而且会变”的因素，在控制里统称为<b>扰动</b>和<b>模型误差</b>。对付它们只有一个办法：<b>测量实际转速，发现不对就改</b>。这就是反馈。</p>' },
  { sec: '开环', title: '动手：开环能对付上坡吗', stage: 'chart', chart: CH_OPEN, P: { pwm: 57, ld: 0 },
    body: '<p>“开环”的意思是：只按事先定好的数给 PWM，不看结果。</p><p>拖动 PWM 滑块，看看能不能让左轮正好 200 rpm（灰色虚线）。然后打开“上坡”，模拟小车在 1 秒时开上一段坡（相当于每个轮子多了一份阻力）。</p>',
    ctrls: [{ s: 'pwm', l: 'PWM 占空比', min: 30, max: 90, step: 1, v: 57, f: function (v) { return v + ' %'; } }, { tog: 'ld', l: '1 秒时上坡', v: 0 }],
    task: { kind: 'check', goal: '打开“上坡”，看看左轮转速掉了多少。', fn: function (S, P, F) { return F.ld && P.ld; } },
    hints: ['点一下“1 秒时上坡”按钮。'],
    ok: '<p>上坡以后左轮从 200 rpm 掉到 140 rpm 左右。你当然可以把 PWM 加大一点，但那样平地时又太快了。开环只能对“事先知道的情况”调好，<b>对付不了变化</b>。</p><p>要让单片机自己发现“掉速了”，它首先得能<b>测</b>转速。</p>' },
  { sec: '测量', title: '编码器：怎么数出转速', read: true, stage: 'chart', chart: CH_ENC, P: { ts: 10 },
    body: '<p>电赛常用的直流减速电机，尾部都带一个<b>霍尔编码器</b>：电机轴上装一块多极磁环，旁边两个霍尔传感器。电机每转一圈，每个传感器输出若干个方波脉冲，两路相差 90°（叫 A 相、B 相）。</p>' +
      DEF('编码器的三个数', '<b>线数</b>：电机轴转一圈，一路输出几个脉冲（常见 11 或 13 线）。<br><b>倍频</b>：A、B 两路的上升沿和下降沿都数，一个周期数 4 次，叫 4 倍频；单片机的“编码器模式”定时器就是这么数的。<br><b>减速比</b>：电机轴转 N 圈，输出轴（轮子）才转 1 圈，常见 20、30、48。') +
      '<p>于是轮子转一圈，单片机数到的脉冲数是：</p><div class="eq">每圈脉冲 = 线数 × 4 × 减速比 = 13 × 4 × 30 = 1560</div>' +
      '<p>测速最常用的是 <b>M 法</b>：每隔一个固定时间 T<sub>s</sub>（比如 10 ms）读一次计数器，看这段时间数了多少个脉冲 N，然后：</p><div class="eq">转速（rpm）= N ÷ 1560 ÷ T<sub>s</sub> × 60</div>' +
      '<p>右边的蓝线就是这样算出来的。注意它是一个一个台阶：因为 N 只能是整数。10 ms 里多数 1 个脉冲，转速就跳 60 ÷ 1560 ÷ 0.01 ≈ <b>3.85 rpm</b>，这叫<b>测速分辨率</b>。</p>' +
      '<h3>为什么要有 B 相</h3><p>只有 A 相也能数出“转了多少”，但分不出正转反转。B 相比 A 相超前还是滞后 90°，就告诉你方向。单片机的编码器模式会自动根据这个关系让计数器加或减。</p>' +
      PIT(['把电机轴的脉冲数当成轮子的：忘了乘减速比，算出来的转速大了几十倍。', '计数器是 16 位的，会从 65535 回到 0。每次读数后算“这次减上次”，用有符号 16 位数相减，溢出会自动处理对。', '在主循环里读编码器：主循环的周期不固定，T<sub>s</sub> 一变，算出的转速就乱跳。要在定时器中断里按固定周期读。']) +
      course('mea,emb', '传感器与测控：光电/霍尔编码器 · 单片机：定时器编码器接口模式') },
  { sec: '测量', title: '动手：采样周期和分辨率', stage: 'chart', chart: CH_ENC, P: { ts: 10 },
    body: '<p>测速周期 T<sub>s</sub> 越短，转速更新越及时；但每个周期数到的脉冲越少，台阶就越大。拖动滑块，找一找这个取舍。</p>',
    ctrls: [{ s: 'ts', l: '测速周期 T<sub>s</sub>', min: 1, max: 50, step: 1, v: 10, f: function (v) { return v + ' ms'; } }],
    task: { kind: 'check', goal: '把周期拖到 2 ms 以下看一次，再拖到 30 ms 以上看一次。', fn: function (S, P, F) { if (P.ts <= 2) F.a = 1; if (P.ts >= 30) F.b = 1; return F.a && F.b; } },
    ok: '<p>2 ms 时，200 rpm 每个周期只数到约 10 个脉冲，读数在 192 和 231 之间乱跳；30 ms 时很平滑，但每 30 ms 才更新一次，控制器看到的永远是“过去 30 ms 的平均”。</p><p>电赛小车通常取 <b>5~10 ms</b>。低速时（比如精确停车）脉冲太少，可以改用 <b>T 法</b>（测两个脉冲之间的时间），或者把几次读数做滑动平均。</p>' },
  EX('例题', '例题：算编码器', '<p>队伍买的是 GA25 电机：<b>11 线霍尔编码器、减速比 20、轮子直径 48 mm</b>，单片机用 4 倍频，每 10 ms 读一次计数器。</p>',
    [num('轮子转一圈，计数器增加多少？', 880, 0.5, '个', '11 × 4 × 20 = 880。'),
     num('某次 10 ms 里读到 132 个脉冲，轮子转速是多少 rpm？', 900, 1, 'rpm', '132 ÷ 880 = 0.15 圈；0.15 圈 ÷ 0.01 s = 15 圈/秒 = 900 rpm。', function (v) { return Math.abs(v - 13.5) < 1 ? '你算的是每秒的圈数，还要乘 60 变成每分钟。' : null; }),
     num('那小车速度是多少 m/s？（保留两位小数）', 2.26, 0.02, 'm/s', '15 圈/秒 × π × 0.048 m ≈ 2.26 m/s。'),
     num('测速分辨率（多数 1 个脉冲对应的转速变化）是多少 rpm？（保留一位小数）', 6.8, 0.1, 'rpm', '1 ÷ 880 ÷ 0.01 × 60 ≈ 6.8 rpm。低速段这个误差相对就大了。')],
    '<p>这四个数就是写报告“理论分析与计算”一节时要列的东西，评委会看你是不是真的算过。</p>', CH_ENC, { P: { ts: 10 } }),
  { sec: 'P 控制', title: '最简单的反馈：误差越大，加得越多', stage: 'chart', chart: CH_LOOP1, P: { kp: 0.5, ki: 0, ts: 10 }, reads: function (S, P) { return loopReads(P); },
    body: '<p>现在单片机知道实际转速了。最直接的想法：<b>差多少，就补多少</b>。</p><div class="eq">误差 e = 目标转速 − 测到的转速<br>PWM = K<sub>p</sub> × e</div>' +
      '<p>K<sub>p</sub> 叫<b>比例系数</b>，单位是“每差 1 rpm 给多少 % PWM”。这就是 P 控制。右边上图是转速（虚线是目标 200 rpm），下图是控制器算出来的 PWM。</p><p>拖动 K<sub>p</sub>，让转速在 0.3 秒内达到 180 rpm（目标的 90%）。</p>',
    ctrls: [{ s: 'kp', l: 'K<sub>p</sub>', min: 0.1, max: 6, step: 0.1, v: 0.5, f: function (v) { return v.toFixed(1); } }],
    task: { kind: 'check', goal: '0.3 秒内到达 180 rpm。', fn: function (S, P) { var a = stepInfo(motorRun(pCfg(P)).t, motorRun(pCfg(P)).m, 200, 0.88); return a.tr != null && a.tr < 0.3; } },
    hints: ['K<sub>p</sub> 太小，PWM 给得不够，转速爬不上去。', '试试 3 以上。'],
    ok: '<p>到是到了，但看读数：<b>稳态误差</b>一直有十几 rpm，转速永远差一点到不了 200。而且 K<sub>p</sub> 大了以后，下面的 PWM 曲线开始毛毛躁躁地抖：编码器那 3.85 rpm 的台阶被 K<sub>p</sub> 放大了。</p>' },
  { sec: 'P 控制', title: '先猜：为什么永远差一点', stage: 'chart', chart: CH_LOOP1, P: { kp: 3, ki: 0, ts: 10 }, reads: function (S, P) { return loopReads(P); },
    body: '<p>K<sub>p</sub> = 3 时，转速停在大约 183 rpm。电机稳定在 183 rpm 需要多少 PWM？电机的特性是每 1% PWM 大约 3.5 rpm，所以需要 183 ÷ 3.5 ≈ 52%。</p>',
    task: { kind: 'quiz', q: '控制器为什么不能把转速推到 200？', opts: ['电机最高只能转到 183 rpm', 'P 控制要输出 52% 的 PWM，就必须有误差：52 ÷ 3 ≈ 17 rpm。误差为 0 时 PWM 也是 0', '编码器测不准，实际已经是 200 了', '采样周期太长'], ans: 1,
      why: ['满 PWM 时空载能到 350 rpm。', '', '编码器有台阶，但平均值是准的。', '和采样周期无关，周期再短也一样。'] },
    ok: '<p>这是 P 控制的本质缺陷：<b>它的输出完全靠误差撑着</b>。电机要转，就需要 PWM；P 控制要给出 PWM，就必须有误差。两者一平衡，就停在一个“差一点”的地方。</p>' },
  { sec: 'P 控制', title: '把“差一点”算出来', read: true, stage: 'chart', chart: CH_LOOP1, P: { kp: 3, ki: 0, ts: 10 },
    body: '<p>把电机写成方程（这一章的仿真就用的它）：</p><div class="eq">τ · dω/dt = K · u − ω − d</div><p>ω 是转速，u 是 PWM，K ≈ 3.5 rpm/% 是电机增益，τ ≈ 0.12 s 是机械时间常数（电机转速跟上 PWM 变化所需时间的量级），d 是负载造成的转速损失（上坡）。</p>' +
      '<p>稳定以后转速不变，dω/dt = 0，再代入 u = K<sub>p</sub> · e：</p>' +
      DER(['ω = K · K<sub>p</sub> · (r − ω) − d', 'ω · (1 + K·K<sub>p</sub>) = K·K<sub>p</sub>·r − d', '稳态误差 e = r − ω = <b>(r + d) / (1 + K·K<sub>p</sub>)</b>', '代入 r = 200、d = 0、K = 3.5、K<sub>p</sub> = 3：e = 200 ÷ 11.5 ≈ 17 rpm']) +
      '<p>要让误差变小，只能让 K<sub>p</sub> 变大；但误差只会越来越小，<b>永远不会是 0</b>。而 K<sub>p</sub> 越大，编码器噪声被放大得越厉害，电机嗡嗡响、发热，在飞机上还会引起振荡。</p>' +
      DEF('一阶系统的闭环时间常数', 'P 控制下，转速逼近稳态的快慢是 τ / (1 + K·K<sub>p</sub>)。K<sub>p</sub> = 3 时约 0.01 s，比开环快了 11 倍。这就是反馈的第一个好处：<b>变快</b>。第二个好处是对扰动的影响除以了 (1 + K·K<sub>p</sub>)：<b>变稳</b>。') +
      course('ctl', '自动控制原理：一阶系统的时域分析 · 稳态误差与系统型别') },
  { sec: 'I 控制', title: '加上积分：把过去的误差攒起来', stage: 'chart', chart: CH_LOOP1, P: { kp: 0.8, ki: 0, ts: 10, ld: 1 }, reads: function (S, P) { return loopReads(P); },
    body: '<p>需要一个“误差为 0 时也能输出 52%”的东西。办法是：<b>只要还有误差，就一点一点把 PWM 往上加，加到误差没了为止</b>。数学上就是对误差积分：</p><div class="eq">PWM = K<sub>p</sub>·e + K<sub>i</sub>·∫e dt</div>' +
      '<p>误差为 0 时，积分项不再变化，但它<b>记住了</b>之前攒下的值，正好就是那 52%。</p><p>现在 K<sub>p</sub> 先放小一点（0.8，噪声小），慢慢加大 K<sub>i</sub>。这一页打开了上坡（0.9 秒时），看积分能不能把掉下去的转速拉回来。</p>',
    ctrls: [{ s: 'kp', l: 'K<sub>p</sub>', min: 0.1, max: 4, step: 0.1, v: 0.8, f: function (v) { return v.toFixed(1); } }, { s: 'ki', l: 'K<sub>i</sub>', min: 0, max: 150, step: 1, v: 0, f: function (v) { return v.toFixed(0); } }, { tog: 'ld', l: '0.9 秒时上坡', v: 1 }],
    task: { kind: 'check', goal: '调到：超调 < 10%，稳态误差 < 3 rpm，0.3 秒内到 90%。', fn: function (S, P) { var r = motorRun(pCfg(P)), a = stepInfo(r.t, r.m, 200, 0.88); return a.os < 10 && Math.abs(a.ess) < 3 && a.tr != null && a.tr < .3; } },
    hints: ['K<sub>i</sub> 从 0 开始往上加，到 10 左右就能消掉稳态误差。', 'K<sub>p</sub> 0.8~1.5、K<sub>i</sub> 10~40 都能达标。达标后再试试把 K<sub>p</sub> 降到 0.3、K<sub>i</sub> 拉到 100 以上，看它冲过头。'],
    ok: '<p>稳态误差没了，上坡时转速掉一下，<b>积分在零点几秒内把它补回来</b>。这就是 PI 控制，也是电赛里 90% 的电机速度环用的结构。</p><p>注意 K<sub>i</sub> 加太大也会冲过头：积分攒得太快，到目标时已经攒多了，要再“还回去”。</p>' },
  { sec: 'I 控制', title: '为什么速度环一般不用 D', read: true, stage: 'chart', chart: CH_LOOP1, P: { kp: 1.2, ki: 20, ts: 10, ld: 1 },
    body: '<p>飞控课里 D 项是主角，没有 D 飞机就晃个不停。为什么电机速度环里几乎不用 D？</p>' +
      '<h3>看对象的阶数</h3><p>飞机的角度是“力矩 → 角加速度 → 角速度 → 角度”，积了<b>两次分</b>，是二阶的，天生就会冲过头，需要 D 来“看速度踩刹车”。电机转速是“PWM → 转速”，只有一个时间常数，是<b>一阶</b>的，P 和 I 就能让它不冲过头。</p>' +
      '<h3>看噪声</h3><p>D 是对测量值求导。编码器每 10 ms 跳 3.85 rpm，求导后就是 385 rpm/s 的尖刺，乘上 K<sub>d</sub> 直接打到 PWM 上，电机只会更抖。</p>' +
      ANA('开车', '踩油门让车速保持 60 km/h：看到慢了就多踩一点（P），一直慢就越踩越深（I）。你不会盯着“车速的变化率”去踩油门。而开车转向（控制位置）时，你会提前回方向盘，那就是 D。') +
      '<p>所以记住一个经验：<b>速度环用 PI，位置环、角度环用 PD 或 PID</b>。下一章做位置控制时，D 会回来。</p>' + course('ctl', '自动控制原理：二阶系统的阻尼 · PID 各环节的作用') },
  { sec: '实战的坑', title: '积分饱和：被卡住以后为什么会猛冲', stage: 'chart', chart: CH_WIND, P: { aw: 0 }, reads: function (S, P) { return [['卡住松开后的超调', f0(windOS(P)) + ' %', windOS(P) < 15 ? 'ok' : 'bad']]; },
    body: '<p>比赛时小车撞到边线挡板，或者轮子被线缠住，转速突然变成 0。0.2 到 0.8 秒之间（黄色区域）轮子被卡住，然后松开。</p><p>看下面的 PWM：卡住时误差一直是 200，PWM 很快顶到 100%。但<b>积分还在继续攒</b>，攒到一个很大的数。松开以后，虽然转速已经到了 200，积分还要很久才能“还”完，于是转速冲到 400 rpm。</p>' +
      DEF('积分饱和（windup）', '执行器已经到极限（PWM 100%），积分项却还在累加。等误差反号时，要先把多攒的部分减回来，期间输出一直顶在极限上，造成大超调。') +
      '<p>解决办法叫<b>抗积分饱和</b>，最常用的两种：①输出饱和时不再积分（条件积分）；②给积分项本身加上限幅。打开下面的开关试试。</p>' + NOTE('其实前面几页的仿真里，我们一直悄悄开着这个开关：起步时误差 200、PWM 顶满，不开的话起步也会攒出一大截超调。这一页把它关掉，让你看看没有它会怎样。'),
    ctrls: [{ tog: 'aw', l: '抗积分饱和', v: 0 }],
    task: { kind: 'check', goal: '打开抗积分饱和，让松开后的超调降到 15% 以下。', fn: function (S, P) { return P.aw && windOS(P) < 15; } },
    ok: '<p>同样的 K<sub>p</sub>、K<sub>i</sub>，只是“顶满时别再积分”，松开后的猛冲就没了。<b>每一个带 I 的控制器都要做这一步</b>，否则一次碰撞、一次起步就可能让小车冲出赛道。飞控里起飞前积分要清零，也是同一个道理。</p>' },
  { sec: '实战的坑', title: '采样周期：算得慢会怎样', stage: 'chart', chart: CH_TS, P: { ts: 10 },
    body: '<p>同样的 PI 参数（K<sub>p</sub> = 0.8，K<sub>i</sub> = 20），把控制器每隔多久算一次从 2 ms 改到 50 ms。灰线是 2 ms 的参考。</p>',
    ctrls: [{ s: 'ts', l: '控制周期', min: 2, max: 60, step: 1, v: 10, f: function (v) { return v + ' ms'; } }],
    task: { kind: 'check', goal: '找到转速开始明显冲过头（> 10%）的那个周期。', fn: function (S, P) { if (P.ts >= 25) { var r = motorRun({ kp: 0.8, ki: 20, aw: true, Ts: P.ts / 1000, T: 1.2, ref: function () { return 200; } }), a = stepInfo(r.t, r.m, 200, 1.1); return a.os > 10; } return false; } },
    hints: ['往 40~60 ms 拖。'],
    ok: '<p>周期越长，控制器“看到的”越旧、“改动”越粗，相当于在环里加了延迟，系统就越容易振荡。经验法则：<b>控制周期至少比被控对象的时间常数快 10 倍</b>。电机 τ ≈ 120 ms，所以 10 ms 够用；飞机姿态的时间常数只有几十毫秒，所以飞控要 1~2 ms。</p><p>另外，周期一定要<b>固定</b>：放在定时器中断里，而不是主循环里 delay。周期一变，K<sub>i</sub>、K<sub>d</sub> 的实际效果就跟着变。</p>' },
  { sec: '写成代码', title: '位置式和增量式', read: true, stage: 'chart', chart: CH_LOOP1, P: { kp: 1.2, ki: 20, ts: 10, ld: 1 },
    body: '<p>同一个 PI 控制器有两种写法，电赛资料里两种都很常见，要能看懂。</p>' +
      '<h3>位置式：直接算出 PWM 是多少</h3>' +
      CODE('pid_pos.c', 'typedef struct { float kp, ki, i_sum, i_max, out_max; } PI;\n\nfloat pi_pos(PI *p, float target, float meas, float Ts) {\n    float e = target - meas;\n    float out = p->kp * e + p->i_sum + p->ki * e * Ts;\n    if (out > p->out_max || out < -p->out_max) {   // 顶满了：不积分\n        out = out > 0 ? p->out_max : -p->out_max;\n    } else {\n        p->i_sum += p->ki * e * Ts;\n        if (p->i_sum >  p->i_max) p->i_sum =  p->i_max;\n        if (p->i_sum < -p->i_max) p->i_sum = -p->i_max;\n    }\n    return out;\n}', '输出就是 PWM 本身。i_max 一般取 out_max 的 50%~100%。') +
      '<h3>增量式：算出 PWM 这次要改多少</h3><p>把相邻两次的位置式相减，积分项就变成了“K<sub>i</sub>·T<sub>s</sub>·e”，比例项变成“K<sub>p</sub>·(e − e<sub>上次</sub>)”：</p>' +
      CODE('pid_inc.c', 'typedef struct { float kp, ki, e1, out, out_max; } PIinc;\n\nfloat pi_inc(PIinc *p, float target, float meas, float Ts) {\n    float e  = target - meas;\n    float du = p->kp * (e - p->e1) + p->ki * Ts * e;\n    p->e1 = e;\n    p->out += du;\n    if (p->out >  p->out_max) p->out =  p->out_max;   // 输出限幅就天然抗饱和\n    if (p->out < -p->out_max) p->out = -p->out_max;\n    return p->out;\n}', '增量式没有单独的积分变量，输出限幅就顺带解决了积分饱和。') +
      '<h3>该用哪个</h3><ul><li><b>电机速度环</b>：两种都行，增量式代码更短、天然抗饱和，很多电赛资料用它。</li><li><b>位置环、角度环、需要 D 的环</b>：用位置式，方便单独给积分限幅、做积分分离和微分先行。</li><li><b>执行器本身是“增量”的</b>（步进电机给多少步）：用增量式最自然。</li></ul>' +
      PIT(['增量式里 K<sub>i</sub> 写成了 K<sub>i</sub>·e 而忘了乘 T<sub>s</sub>：换周期时参数全变。建议所有地方都显式乘 T<sub>s</sub>。', '左右轮共用一个 PID 结构体：状态（积分、上次误差）会互相污染。每个轮子一个结构体。', '目标转速突然从 0 跳到 300：再好的参数也会冲。给目标加一个斜坡（每 10 ms 最多加 5 rpm），起步就平稳了。']) +
      course('ctl,emb', '计算机控制系统：数字 PID 的位置式与增量式算法') },
  EX('练习', '本章练习', '<p>5 道小题，覆盖这一章的全部内容。做错的会进错题本。</p>',
    [opt('小车左轮总比右轮慢一点，最根本的解决办法是：', ['给左轮多加 5% PWM', '每个轮子各做一个速度闭环', '换更贵的电机', '降低车速'], 1, '固定补偿只对一种情况有效；闭环才能对付所有变化（电池、坡道、磨损）。', ['电池电压一变、地面一变，固定补偿就不对了。', '', '再贵也有个体差异和负载差异。', '慢了也会偏。']),
     num('P 控制，电机增益 K = 4 rpm/%，K<sub>p</sub> = 2，目标 300 rpm，无负载。稳态误差是多少 rpm？（保留一位小数）', 33.3, 0.2, 'rpm', '300 ÷ (1 + 4×2) = 33.3 rpm。'),
     opt('要把上一题的稳态误差变成 0，应该：', ['把 K<sub>p</sub> 加到 20', '加积分项', '加微分项', '缩短采样周期'], 1, '只有积分能在误差为 0 时仍然输出需要的 PWM。', ['只会变小（约 3.7 rpm），而且噪声放大 10 倍。', '', 'D 管变化率，不管稳态。', '和周期无关。']),
     opt('小车撞墙 2 秒后被拿开，立刻冲出去很远。最可能的原因是：', ['K<sub>p</sub> 太大', '积分饱和', '编码器坏了', '采样周期太短'], 1, '撞墙期间误差一直很大，积分攒满，拿开后要很久才“还”完。', ['K<sub>p</sub> 大只会让它抖，不会“攒”。', '', '编码器坏了会一直乱。', '周期短不会导致这个。']),
     num('飞控的姿态环时间常数约 30 ms，按“控制周期至少快 10 倍”的经验，周期最长是多少 ms？', 3, 0.01, 'ms', '30 ÷ 10 = 3 ms。你的 ESP32 飞控是 2 ms（500 Hz），满足。')],
    '<p>速度环的全部要点：<b>编码器测速 → PI → 抗饱和 → 固定周期</b>。</p>', CH_LOOP1, { P: { kp: 1.2, ki: 20, ts: 10, ld: 1 } }),
  summaryStep(CH_LOOP1, ['同样的 PWM 不等于同样的转速：负载、电压、个体差异都会变。对付变化只能靠反馈。', '编码器每圈脉冲 = 线数 × 4 × 减速比；M 法测速 = 脉冲数 ÷ 每圈脉冲 ÷ T<sub>s</sub> × 60。周期越短越及时，分辨率越差。', 'P 控制：越差补得越多，但稳态误差 = (r + d)/(1 + K·K<sub>p</sub>)，永远不为 0。', 'I 控制：把误差攒起来，误差为 0 时仍能输出需要的量，消除稳态误差。速度环用 PI。', '带 I 的控制器都要抗积分饱和；控制周期要固定，且比对象时间常数快 10 倍以上。', '位置式直接算输出，增量式算输出的变化；目标值加斜坡，起步更平稳。'],
    ['TI MSPM0 SDK 里的 QEI（正交编码器接口）和 Timer 例程：把这一章的测速代码移植到 LP-MSPM0G3507 上。', '《自动控制原理》一阶系统、稳态误差两节。', '电赛真题 2024 年 H 题、2025 年 E 题：小车都要求用 MSPM0 控制电机。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_LOOP1, P: { kp: 1.2, ki: 20, ts: 10, ld: 1 },
    body: '<p>现在两个轮子都能稳稳地按你给的转速转了，小车走直线没问题。</p>' + NEXTQ('<p>但题目要的不是“以 200 rpm 转”，而是“<b>正好走 1 米停下</b>”“<b>云台正好转到靶心</b>”。控制的对象从速度变成了位置。直接用位置误差去算 PWM 行不行？为什么电赛资料里人人都说“串级 PID”？还有，2025E 的小车一转弯，车上的云台就会被带着甩开，怎么提前抵消？</p>') }
]) });
