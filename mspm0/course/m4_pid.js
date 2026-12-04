/* ===================== 第 4 章 · PID 速度环与位置环 ===================== */
/* 增益用代码里的单位：占空比 ‰（−1000~1000），速度 cm/s，Ki 是“每个 10 ms 周期”的增量系数 */
function spdCfg(P) { return { kp: P.kp / 10, ki: P.ki * 10, kd: (P.kd || 0) / 10 * 0.01, inc: P.form !== 1, aw: !!P.aw }; }
var SP_V = 60;
function spdRun(P) {
  return memo('spd' + JSON.stringify(P), function () {
    var r = carRun({ T: 2.2, gR: P.gR == null ? 0.94 : P.gR, vbat: (P.vb || 12) / 12, spd: spdCfg(P), stall: P.stall ? [0.6, 1.2] : null, load: P.load ? function (t) { return t > 1.3 ? 25 : 0; } : null }, function (st, io) { var sp = io.t < 0.1 ? 0 : SP_V; return { vl: sp, vr: sp }; });
    /* 指标：用右轮（弱的那个） */
    var n = r.t.length, ss = 0, sn = 0, peak = 0, t10 = null, t90 = null, jit = 0, jn = 0;
    for (var i = 0; i < n; i++) {
      var t = r.t[i], v = r.mR[i];
      if (t > 0.1 && t10 == null && r.vR[i] >= 0.1 * SP_V) t10 = t; if (t > 0.1 && t90 == null && r.vR[i] >= 0.9 * SP_V) t90 = t;
      if (t > 0.1 && t < (P.stall ? 0.6 : 1.25) && r.vR[i] > peak) peak = r.vR[i];
      if (t > 0.95 && t < 1.25) { ss += r.vR[i]; sn++; if (i > 0) { jit += Math.abs(r.uR[i] - r.uR[i - 1]); jn++; } }
    }
    var post = 0; if (P.stall) for (var k = 0; k < n; k++) if (r.t[k] > 1.2 && r.vR[k] > post) post = r.vR[k];
    var ld = 0; if (P.load) { var a = 0, m = 0; for (var j = 0; j < n; j++) if (r.t[j] > 1.9) { a += r.vR[j]; m++; } ld = a / m; }
    r.M = { ss: ss / sn, err: SP_V - ss / sn, os: Math.max(0, (peak - SP_V) / SP_V * 100), tr: t90 != null ? t90 - 0.1 : NaN, jit: jit / Math.max(1, jn) * 100, post: post, ldv: ld };
    return r;
  });
}
var CH_SPD = function (g, W, H, P) {
  var r = spdRun(P), M = r.M, h1 = (H - 60) * 0.62, h2 = (H - 60) * 0.38, sp = r.t.map(function (t) { return t < 0.1 ? 0 : SP_V; });
  var S = [{ x: r.t, y: sp, c: col('text-muted'), w: 1.5, dash: [6, 4], lab: '设定 60' }, { x: r.t, y: r.mR, c: 'rgba(37,99,235,.35)', w: 1, lab: '编码器读数', step: true }, { x: r.t, y: r.vR, c: col('accent'), w: 2.2, lab: '右轮真实速度' }];
  plot(g, { x: 6, y: 4, w: W - 12, h: h1 }, S, { x0: 0, x1: 2.2, y0: -5, y1: 105, yl: 'cm/s', title: '速度阶跃响应（右轮，比左轮弱 6%）', vl: P.stall ? [[0.6, col('j'), '按住轮子'], [1.2, col('i'), '松手']] : P.load ? [[1.3, col('j'), '上坡/地毯']] : [] });
  plot(g, { x: 6, y: 8 + h1, w: W - 12, h: h2 }, [{ x: r.t, y: r.uR.map(function (u) { return u * 100; }), c: col('result'), w: 1.5, step: true }], { x0: 0, x1: 2.2, y0: -5, y1: 105, xl: '时间 / s', yl: '占空比 %' });
  var s1 = '稳态 ' + f1(M.ss) + ' cm/s（差 ' + f1(M.err) + '）   超调 ' + f0(M.os) + '%   上升时间 ' + (isFinite(M.tr) ? f0(M.tr * 1000) + ' ms' : '—') + '   占空比抖动 ' + f1(M.jit) + '%';
  txt(g, P.stall ? '松手后最高冲到 ' + f0(M.post) + ' cm/s（设定 60）' : P.load ? '加负载后稳定在 ' + f1(M.ldv) + ' cm/s' : s1, 10, H - 30, { b: 1 });
  txt(g, P.stall || P.load ? s1 : '浅蓝阶梯：编码器每 10 ms 算出的速度（带量化噪声），控制器看到的就是它', 10, H - 8, { c: col('text-muted') });
};
/* 开环 vs 速度环 走直线 */
function strRun(P, closed) { return memo('str' + closed + JSON.stringify(P), function () { var sp = 50; return carRun({ T: 3, gR: 0.94, vbat: P.vb / 12, spd: SPD_OK }, function () { return closed ? { vl: sp, vr: sp } : { ul: 0.47, ur: 0.47 + 0.0275 }; }); }); }
var CH_STR = function (g, W, H, P) {
  var a = strRun(P, 0), b = strRun(P, 1), tEnd = 3, tp = playT('str', JSON.stringify(P), tEnd, 1), V = fieldView({ x: 10, y: 10, w: W - 20, h: H - 80 }, -20, 190, -45, 45);
  drawFloor(g, V); g.strokeStyle = 'rgba(37,99,235,.35)'; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(190), V.Y(0)); g.stroke(); g.setLineDash([]);
  [[a, '#ef4444', '开环（12 V 下调好的补偿）'], [b, '#16a34a', '速度环（两轮都设 50 cm/s）']].forEach(function (q, k) { var r = q[0], n = idxAt(r.t, tp); polyline(g, r.x.slice(0, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[i])]; }), q[1], 2.5); drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: false, body: k ? 'rgba(22,163,74,.85)' : 'rgba(239,68,68,.85)' }); });
  var na = a.t.length - 1, nb = b.t.length - 1;
  txt(g, '电池 ' + P.vb.toFixed(1) + ' V。3 秒后  开环：走了 ' + f0(a.x[na]) + ' cm，偏 ' + f1(a.y[na]) + ' cm    速度环：走了 ' + f0(b.x[nb]) + ' cm，偏 ' + f1(b.y[nb]) + ' cm', 10, H - 40, { b: 1 });
  txt(g, '红：开环，绿：速度环。速度环剩下的那点偏差来自左右轮径差 1.2%：编码器转速一样，地面速度不一样', 10, H - 16, { c: col('text-muted') });
};
/* 位置环 */
function posRun(P) {
  return memo('pos' + JSON.stringify(P), function () {
    return carRun({ T: 3, gR: 0.94, spd: SPD_OK }, function (st, io) { var e = 100 - io.d, v = Math.max(-P.vm, Math.min(P.vm, P.kx * e)); if (P.ramp) { var ve = Math.sqrt(2 * (P.acc || 100) * Math.max(0, Math.abs(e))) * sgn(e); if (Math.abs(ve) < Math.abs(v)) v = ve; } return { vl: v, vr: v }; });
  });
}
function posM(r) { var mx = 0, t1 = null, n = r.t.length; for (var i = 0; i < n; i++) { if (r.d[i] > mx) mx = r.d[i]; if (t1 == null && Math.abs(r.d[i] - 100) < 1) t1 = r.t[i]; } return { os: Math.max(0, mx - 100), fin: r.d[n - 1] - 100, t1: t1 }; }
var CH_POS = function (g, W, H, P) {
  var r = posRun(P), m = posM(r), h1 = (H - 70) * 0.55, tp = playT('pos', JSON.stringify(P), 3, 1), n = idxAt(r.t, tp);
  var V = fieldView({ x: 10, y: 6, w: W - 20, h: (H - 70) * 0.4 }, -25, 125, -14, 18);
  drawFloor(g, V); g.strokeStyle = col('j'); g.lineWidth = 2; g.beginPath(); g.moveTo(V.X(100), V.Y(-14)); g.lineTo(V.X(100), V.Y(18)); g.stroke(); txt(g, '100 cm', V.X(100) + 4, V.Y(14), { size: 12, c: col('j') });
  for (var x = 0; x <= 120; x += 20) txt(g, x + '', V.X(x), V.Y(-12), { al: 'center', size: 11, c: col('text-muted') });
  drawCar(g, V, r.d[n] - CAR.sd, 2, 0, { bk: false });
  plot(g, { x: 6, y: 12 + (H - 70) * 0.4, w: W - 12, h: h1 }, [{ x: r.t, y: r.d, c: col('accent'), w: 2.2, lab: '里程' }], { x0: 0, x1: 3, y0: 0, y1: 115, xl: '时间 / s', yl: 'cm', hl: [[100, col('j'), '目标']] });
  txt(g, '超过目标 ' + f1(m.os) + ' cm    最终误差 ' + f2(m.fin) + ' cm    到达 ±1 cm 用时 ' + (m.t1 == null ? '—' : f2(m.t1) + ' s'), 10, H - 32, { b: 1, c: m.os < 1 && Math.abs(m.fin) < .5 ? col('i') : col('text') });
  txt(g, '外环：速度设定 = Kx × 剩余距离（限幅 ±' + P.vm + ' cm/s）' + (P.ramp ? '，再加“按减速度 100 cm/s² 刹得住”的限制' : '') + '；内环：两个速度环', 10, H - 10, { c: col('text-muted') });
};

var C4_PID = `/* pid.c —— 增量式 PI（速度环）和位置式 PD（方向环、位置环用） */
typedef struct {
    float kp, ki, kd;
    float e1, e2;        // 上一次、上上次的误差
    float out;           // 增量式：输出本身就是“状态”
    float out_max;
} PID_t;

/* 增量式：Δu = Kp·(e − e1) + Ki·e + Kd·(e − 2e1 + e2)
 * 输出限幅天然防积分饱和：输出顶在上限时，再大的误差也只是让它待在上限 */
float PID_Inc(PID_t *p, float target, float meas)
{
    float e = target - meas;
    p->out += p->kp * (e - p->e1) + p->ki * e + p->kd * (e - 2 * p->e1 + p->e2);
    if (p->out >  p->out_max) p->out =  p->out_max;
    if (p->out < -p->out_max) p->out = -p->out_max;
    p->e2 = p->e1;  p->e1 = e;
    return p->out;
}

/* 位置式（带积分限幅）：u = Kp·e + Σ Ki·e + Kd·(e − e1) */
typedef struct { float kp, ki, kd, i, i_max, e1, out_max; } PIDp_t;
float PID_Pos(PIDp_t *p, float e)
{
    p->i += p->ki * e;
    if (p->i >  p->i_max) p->i =  p->i_max;          // 积分限幅：防饱和
    if (p->i < -p->i_max) p->i = -p->i_max;
    float u = p->kp * e + p->i + p->kd * (e - p->e1);
    p->e1 = e;
    if (u >  p->out_max) u =  p->out_max;
    if (u < -p->out_max) u = -p->out_max;
    return u;
}`;
var C4_CTRL = `/* control.c —— 每 10 ms 跑一次（在 TIMER_0 中断里调用） */
#include "pid.h"
#include "motor.h"
#include "encoder.h"

PID_t spdL = { .kp = 9, .ki = 0.9, .kd = 0, .out_max = 1000 };   // 单位：‰ 占空比 / (cm/s)
PID_t spdR = { .kp = 9, .ki = 0.9, .kd = 0, .out_max = 1000 };
volatile float target_L = 0, target_R = 0;    // 上层（方向环、任务）写这两个数

void Control_10ms(void)
{
    Encoder_10ms();                               // 更新 speedL / speedR / distance
    int16_t uL = (int16_t)PID_Inc(&spdL, target_L, speedL);
    int16_t uR = (int16_t)PID_Inc(&spdR, target_R, speedR);
    Motor_Set(uL, uR);
}

/* 位置环：开到 dist_goal 停下（外环 P + 速度限幅 + 减速限制） */
float Pos_Speed(float dist_goal, float v_max)
{
    float e = dist_goal - distance;
    float v = 2.0f * e;                           // Kx = 2 /s
    float v_brake = sqrtf(2 * 100.0f * fabsf(e));   // 以 100 cm/s² 减速能刹住的最高速度
    if (v >  v_brake) v =  v_brake;
    if (v < -v_brake) v = -v_brake;
    if (v >  v_max) v =  v_max;
    if (v < -v_max) v = -v_max;
    return v;
}`;

CHAPTERS.push({ id: 'm4', title: 'PID 速度环与位置环', tags: 'ctl,emb', sum: '有了速度测量，用反馈让两个轮子不管电压、负载都一样快。P 为什么总差一截，I 怎么补上；位置式和增量式；按住轮子再松手为什么会冲；Kp 太大时编码器噪声被放大；速度环让车走直了多少；最后套一个位置环，停在 100 cm。', steps: [
  { sec: '开篇', title: '开环和闭环，换块电池比一比', read: true, stage: 'chart', chart: CH_STR, anim: true, P: { vb: 12 }, ctrls: [sl('vb', '电池电压', 10.5, 12.6, .1, 12, function (v) { return v.toFixed(1) + ' V'; })],
    body: ROAD('m4') + HOOK('<p>上一章给每个轮子装上了速度表：每 10 ms 知道左右轮各转多快（cm/s），还知道走了多远。</p>', '<p>用测到的速度自动调占空比，让轮子转到设定的速度，叫<b>速度闭环</b>（速度环）。再在外面套一层，让车停在指定的距离，叫<b>位置环</b>。</p>') +
      '<p>右边两辆车同时出发。红车是第 2 章那种“开环补偿”：在 12 V 下把右轮补偿调好了。绿车用速度环：两个轮子都设成 50 cm/s，程序自己去调占空比。</p>' +
      '<p>把电池电压拖到 11 V（跑了一会儿电池就会掉到这里），再看看两辆车。</p>' +
      NOTE('绿车也不是完全笔直：两个轮胎直径差 1.2%，编码器以为两轮一样快，地面上其实一快一慢。这个误差速度环看不见，要等第 6 章的陀螺仪。') },
  { sec: 'P', title: '只用 P：为什么总差一截', stage: 'chart', chart: CH_SPD, P: { kp: 5, ki: 0, form: 1, aw: 1 }, ctrls: [sl('kp', 'Kp', 0, 40, 1, 5)],
    body: '<p>最朴素的反馈：误差 e = 设定 − 测量，占空比 u = K<sub>p</sub> × e。慢了就加，快了就减，加多少和差多少成正比。这叫<b>比例控制</b>（P）。</p>' +
      '<p>右边设定 60 cm/s。试着加大 K<sub>p</sub>，看稳态速度能不能到 60。</p>' +
      DEF('稳态误差', '<p>P 控制有一个躲不开的问题：轮子要以 60 cm/s 转，需要大约 50% 的占空比。可是 u = K<sub>p</sub> × e，<b>要有占空比，就必须有误差</b>。误差变成 0，占空比也变成 0，轮子就慢下来了。最后停在“误差刚好产生足够占空比”的地方，永远差一截。</p>') +
      '<p>K<sub>p</sub> 越大，需要的误差越小，但永远不为 0。而且 K<sub>p</sub> 大了，编码器的量化噪声（每格 1.55 cm/s）也被放大成占空比的抖动——看下面那条占空比曲线。</p>',
    task: { kind: 'check', goal: '把 Kp 拉到 30 以上，看看稳态误差还剩多少、占空比抖成什么样。', fn: function (S, P) { return P.kp >= 30; } },
    ok: '<p>Kp = 30 时还差 14 cm/s，占空比已经在抖了；拉到 40 也还差 11。只靠 P，误差和噪声两头顾不过来。需要一个能“记住”误差、慢慢把它攒成占空比的东西。</p>' },
  { sec: 'I', title: '加上 I：把误差攒起来', stage: 'chart', chart: CH_SPD, P: { kp: 5, ki: 0, form: 1, aw: 1 }, ctrls: [sl('kp', 'Kp', 0, 40, 1, 5), sl('ki', 'Ki', 0, 3, .05, 0, function (v) { return v.toFixed(2); })],
    body: DEF('积分（I）', '<p>每个周期把误差加到一个累加器里：Σe。只要还有误差，累加器就一直涨，占空比就一直加，直到误差真的变成 0 才停下来。这时占空比由积分项“撑着”，不再需要误差。</p>') +
      '<p>PI 控制：u = K<sub>p</sub>·e + K<sub>i</sub>·Σe。K<sub>p</sub> 负责“反应快”，K<sub>i</sub> 负责“最后对准”。</p>' +
      '<p>K<sub>i</sub> 也不是越大越好：积分是“攒”出来的，攒得太快，到了目标还收不住，就会冲过头（超调），再慢慢回来。</p>' +
      ANA('推箱子', '<p>P 像是“看到箱子离目标还有多远，就用多大力推”——快到了力就小，摩擦一挡就停在半路。I 像是“推了半天还没到，就越来越使劲”——迟早推到，但用力过猛也会推过头。</p>'),
    task: { kind: 'check', goal: '稳态误差 < 1 cm/s、超调 < 10%、上升时间 < 250 ms、占空比抖动 < 2%。', fn: function (S, P) { var M = spdRun(P).M; return Math.abs(M.err) < 1 && M.os < 10 && M.tr < 0.25 && M.jit < 2; } },
    hints: ['先定 Kp = 8~12，再从 0 慢慢加 Ki。', 'Kp = 9、Ki = 0.9 附近就很好。'],
    ok: '<p>这组参数是后面所有章节的速度环：<b>Kp = 9，Ki = 0.9</b>（单位：‰ 占空比每 cm/s；Ki 是每 10 ms 一次的系数）。你的车电机、减速比、轮子不同，数会不一样，但调法一样：先 P 后 I，看稳态误差、超调、抖动三样。</p>' },
  { sec: '形式', title: '位置式和增量式', read: true, stage: 'chart', chart: CH_SPD, P: { kp: 9, ki: 0.9, form: 0 },
    body: '<p>同一个 PI，在单片机里有两种写法：</p>' +
      DEF('位置式', '<p>u<sub>k</sub> = K<sub>p</sub>·e<sub>k</sub> + K<sub>i</sub>·Σe + K<sub>d</sub>·(e<sub>k</sub> − e<sub>k−1</sub>)。直接算出这一刻的输出。要单独保存积分和。</p>') +
      DEF('增量式', '<p>两次输出相减：Δu = K<sub>p</sub>·(e<sub>k</sub> − e<sub>k−1</sub>) + K<sub>i</sub>·e<sub>k</sub> + K<sub>d</sub>·(e<sub>k</sub> − 2e<sub>k−1</sub> + e<sub>k−2</sub>)，然后 u<sub>k</sub> = u<sub>k−1</sub> + Δu。输出本身就是“积分器”。</p>') +
      '<p>数学上两者完全一样（把增量式一项项加起来就是位置式）。区别在工程上：</p>' +
      TBL(['', '位置式', '增量式'], [['积分饱和', '要自己做积分限幅', '输出限幅就够了（下一步会看到）'], ['改参数', 'Ki 突变会让输出跳一下', '平滑'], ['适合', '方向环、位置环（输出是“偏多少”）', '速度环（输出是占空比，本来就是累积量）']]) +
      '<p>电赛小车的通行做法：<b>速度环用增量式 PI，方向环和位置环用位置式 PD</b>。</p>' + CODE('pid.c', C4_PID) },
  { sec: '饱和', title: '动手：按住轮子再松手', stage: 'chart', chart: CH_SPD, P: { kp: 9, ki: 0.9, form: 1, aw: 0, stall: 1 },
    ctrls: [{ sel: 'form', l: '写法', v: 1, opts: [[1, '位置式'], [0, '增量式']] }, tg('aw', '位置式加积分限幅', 0)],
    body: '<p>比赛时常有这种情况：车被挡了一下、轮子卡在场地缝里、或者起步时被手按着。右边模拟在 0.6~1.2 秒按住右轮，然后松手。</p>' +
      '<p>按住的时候误差一直是 60，位置式的积分 Σe 一直涨；占空比早就到 100% 了，可积分还在往上攒。松手时积分攒了一大堆，要靠很长时间的“负误差”才能消回来，轮子就冲得飞快——这叫<b>积分饱和</b>（windup）。</p>' +
      '<p>两种解决办法：位置式加<b>积分限幅</b>（积分项不超过输出上限）；或者用<b>增量式</b>，输出到了 100% 就被限幅截住，不会再往上“欠账”。</p>',
    task: { kind: 'check', goal: '让松手后的最高速度不超过 70 cm/s。', fn: function (S, P) { return spdRun(P).M.post <= 70; } },
    ok: '<p>两种办法都行。真车上撞墙、卡轮的情况比你想的多，速度环一定要有防饱和。同样的道理也适用于方向环、位置环的积分项。</p>' },
  { sec: '噪声', title: 'Kp 越大越好吗', stage: 'chart', chart: CH_SPD, P: { kp: 40, ki: 1, form: 0 }, ctrls: [sl('kp', 'Kp', 0, 40, 1, 40), sl('ki', 'Ki', 0, 3, .05, 1, function (v) { return v.toFixed(2); })],
    body: '<p>Kp 大，反应快；Ki 大，误差消得快。那 Kp 拉满会怎样？右边是 Kp = 40、Ki = 1（增量式）：占空比在不停地抖，而且<b>上升反而变慢了</b>。</p><p>慢的原因：起步时误差 60，Kp·e 远超 100%，输出被限幅截在 100%；等速度上来、误差开始减小，Kp·(e − e<sub>1</sub>) 是一个很大的负数，把输出从 100% 一下拽到很低，后面只能靠 Ki 慢慢爬。这是增量式在大增益下的特点：<b>限幅让它“忘了”多出来的那部分</b>。</p>' +
      '<p>抖动的来源是编码器的量化：10 ms 内多数一个、少数一个，速度就差 1.55 cm/s，乘上 Kp = 30 就是 4.6% 的占空比跳变。电机会“嗡嗡”响，发热也更大。真车上还有更多延迟（PWM 更新、电机电感、齿轮间隙），增益太大会真的振荡起来。</p>' +
      '<p>所以调速度环是一个折中：<b>够快（上升时间）、够准（稳态误差、超调）、够安静（抖动）</b>。</p>',
    task: { kind: 'check', goal: '上升时间 < 150 ms，同时超调 < 10%、抖动 < 2.5%。', fn: function (S, P) { var M = spdRun(P).M; return M.tr < 0.15 && M.os < 10 && M.jit < 2.5; } },
    hints: ['Kp 降到 15 左右，Ki 加到 1.5~2。'],
    ok: '<p>上升时间 150 ms 已经很快了：车从静止到 60 cm/s 只走了 5 cm。再快的话，轮子容易打滑，也没有意义。</p>' },
  { sec: 'D', title: '速度环要不要 D', stage: 'chart', chart: CH_SPD, P: { kp: 12, ki: 1.2, form: 0 },
    body: '<p>D（微分）项看的是误差变化的快慢，提前刹车，能减小超调。但对速度环来说：</p><ul><li>速度本身已经是位置的微分，速度误差再微分就是加速度，噪声被放大得很厉害。编码器每格 1.55 cm/s 的跳动，差分以后变成每秒 155 cm/s² 的尖刺。</li><li>电机是一阶惯性对象，PI 已经能调得很好，D 带来的好处很小。</li></ul>' +
      '<p>所以<b>速度环一般只用 PI</b>。D 项在下一章的方向环里大有用处：那里被控对象有“惯性 + 惯性”，不加 D 就会左右摇摆。</p>',
    task: { kind: 'quiz', q: '速度环加了 Kd 以后电机开始高频尖叫，最可能是因为：', opts: ['Kd 让电机变快了', '编码器量化噪声被微分放大了', 'PWM 频率太低', '积分饱和'], ans: 1, why: ['D 不改变稳态速度。', '', 'PWM 频率没变。', '和积分无关。'] },
    ok: '<p>对。真要用 D，必须先对速度做低通滤波，或者只对测量值求导（不对设定值求导）。</p>' },
  { sec: '抗扰', title: '上坡、换电池，速度环都不怕', stage: 'chart', chart: CH_SPD, P: { kp: 9, ki: 0.9, form: 0, load: 1, vb: 12 }, ctrls: [tg('load', '1.3 s 时上坡（加负载）', 1), sl('vb', '电池电压', 10.5, 12.6, .1, 12, function (v) { return v.toFixed(1) + ' V'; })],
    body: '<p>闭环最大的好处，是对“意外”不敏感：</p><ul><li><b>负载</b>：上坡、地毯、车上多装了东西，同样的占空比转得慢了。速度环发现慢了，积分项自动把占空比加上去。</li><li><b>电池电压</b>：从 12.6 V 用到 11 V，同样的占空比少了 13% 的电压。速度环同样自动补偿。</li></ul>' +
      '<p>右边 1.3 秒时加了一个负载，速度先掉下去，然后被拉回 60。拖动电池电压，稳态速度也几乎不变，只是占空比变了。</p>' +
      NOTE('有一种情况速度环也救不了：占空比已经顶到 100% 还不够（电池太低、坡太陡、设定速度太高）。所以设定速度要留余量：满电空载最高 130 cm/s 的车，比赛速度别超过 90~100 cm/s。'),
    task: { kind: 'check', goal: '把电池调到 11 V 以下，确认加负载后速度仍能回到 60 ± 1 cm/s。', fn: function (S, P) { return P.vb <= 11 && P.load && Math.abs(spdRun(P).M.ldv - 60) < 1; } },
    ok: '<p>同一组参数，在不同电压、不同负载下都能用。这正是第 2 章开环补偿做不到的。</p>' },
  { sec: '位置', title: '动手：开 100 cm 停下', stage: 'chart', chart: CH_POS, anim: true, P: { kx: 8, vm: 80, ramp: 0 }, ctrls: [sl('kx', '位置环 Kx', 0.5, 12, .5, 8, function (v) { return v + ' /s'; }), sl('vm', '最高速度', 20, 100, 5, 80, function (v) { return v + ' cm/s'; }), tg('ramp', '按减速度限速', 0)],
    body: '<p>2024H 任务一：从 A 点开到 B 点停下，B 点附近要停准。光有速度环还不够，要在外面再套一层<b>位置环</b>：</p>' +
      DER(['外环：速度设定 = K<sub>x</sub> × (目标距离 − 已走距离)，并限幅到最高速度。', '内环：左右两个速度环把轮子拉到这个速度。', '离目标远时速度设定被限幅（全速前进）；越近越慢，到了就停。']) +
      '<p>这种“外环的输出是内环的设定”的结构叫<b>串级控制</b>。内环要比外环快得多（这里速度环 ~0.1 s，位置环 ~0.5 s），外环才好调。</p>' +
      '<p>试试右边：K<sub>x</sub> 太大，到了还刹不住，冲过头再倒回来；太小，最后几厘米磨磨蹭蹭。打开“按减速度限速”：速度设定不超过 √(2·a·剩余距离)，保证以 100 cm/s² 的减速度一定刹得住，就可以放心用大一点的 K<sub>x</sub>。</p>',
    task: { kind: 'check', goal: '超过目标 < 1 cm，最终误差 < 0.5 cm，2 秒内到达 ±1 cm。', fn: function (S, P) { var m = posM(posRun(P)); return m.os < 1 && Math.abs(m.fin) < .5 && m.t1 != null && m.t1 < 2; } },
    hints: ['不开减速限速时，Kx 在 2.5~3 附近。', '打开减速限速以后，Kx = 4~5 就能更快到达。'],
    ok: '<p>真车上还要考虑：编码器里程有标定误差（第 3 章），轮子打滑会让里程偏大。所以 2024H 这类题，到点的判断最好用<b>场地特征</b>（看到黑线）+ 里程兜底，第 8 章再讲。</p>' },
  { sec: '代码', title: '可以直接用的控制代码', read: true, stage: 'chart', chart: CH_SPD, P: { kp: 9, ki: 0.9, form: 0 },
    body: '<p>把速度环接到第 1 章的 10 ms 定时中断上。上层只需要写 <code>target_L</code>、<code>target_R</code> 两个数（cm/s）。</p>' + CODE('control.c', C4_CTRL, 'sqrtf、fabsf 要 #include &lt;math.h&gt;。Pos_Speed() 返回的是速度设定，给 target_L、target_R 用。') +
      '<h3>调参步骤（真车）</h3><ol><li>车架空，只调一个轮子。Ki = 0，Kp 从小往大加，看速度波形（串口打印到电脑，用 VOFA+ 之类的工具画曲线，第 7 章讲）。</li><li>Kp 加到占空比开始明显抖，退回一半。</li><li>加 Ki，直到稳态误差在 1 秒内消掉、超调不超过 10%。</li><li>另一个轮子用同样的参数，检查一下就行。</li><li>落地再试一次：落地后负载变大，可能要稍微加大 Ki。</li></ol>' },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [opt('只用 P 控制速度，稳态误差的根本原因是：', ['Kp 太小', '要产生维持转速的占空比，必须有误差', '编码器不准', '电机有死区'], 1, 'Kp 再大也只能把误差变小，不能变成 0。', ['加大 Kp 只能减小，不能消除。', '', '和测量精度无关。', '死区会加大误差，但不是根本原因。']),
     num('增量式 PI：Kp = 10，Ki = 1。上次误差 5，这次误差 3，本次输出增量 Δu 是多少？', -17, 0.01, '', 'Δu = 10 × (3 − 5) + 1 × 3 = −17。'),
     opt('按住轮子 2 秒后松手，轮子猛冲，最可能是：', ['Kp 太大', '积分饱和', '编码器丢步', 'PWM 频率太低'], 1, '按住时积分一直在攒。', ['Kp 大只会抖，不会在松手时猛冲。', '', '丢步会让速度测量偏小，但不是这个现象。', '无关。']),
     opt('速度环和位置环组成串级，正确的是：', ['位置环在内，速度环在外', '速度环在内，要比位置环快', '两个环一样快最好', '只要一个就行'], 1, '内环快、外环慢。', ['反了。', '', '一样快会互相打架。', '位置环直接输出占空比，就绕开了速度环的好处。']),
     num('剩余 9 cm，想用 150 cm/s² 的减速度刹住，现在的速度最多多少 cm/s？（保留整数）', 52, 1, 'cm/s', '√(2 × 150 × 9) = √2700 ≈ 52 cm/s。')],
    '<p>速度环是整辆车的地基：后面方向环、陀螺仪、任务状态机，最后都是在改 target_L、target_R。</p>', CH_POS, { P: { kx: 8, vm: 90, ramp: 1 } }),
  summaryStep(CH_SPD, ['闭环：测量 → 和设定比 → 自动修正。对电压、负载变化不敏感。', 'P：反应快，但有稳态误差；Kp 太大放大编码器噪声。', 'I：攒误差，消除稳态误差；太大会超调。积分饱和要防：积分限幅或增量式。', '速度环用增量式 PI，一般不用 D。', '串级：外环（位置、方向）的输出是内环（速度）的设定；内环要快。', '位置环：速度设定 = Kx × 剩余距离，加速度限幅和减速限制。'],
    ['《自动控制原理》（胡寿松）：PID、稳态误差、串级控制。', 'Brett Beauregard，“Improving the Beginner\'s PID” 系列博文：积分饱和、微分冲击、参数突变。', '飞控课第 3 章：同一套 PID 在四旋翼角速度环上的样子。'], { kp: 9, ki: 0.9, form: 0 },
    '<p>两个轮子现在听话了：说多快就多快。可是车怎么知道该往左还是往右？地上有一条黑线，车头下面装了 8 个灰度探头。8 个 0/1 怎么变成“偏了多少”？偏了多少又怎么变成“左轮快一点、右轮慢一点”？下一章：<b>巡线</b>。</p>')
] });
