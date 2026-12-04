/* ===================== 第 3 章 · 编码器：量出轮速 ===================== */
var ENC_N = 11; /* 磁环 11 对极 */
function encAB(th) { var p = ENC_N * th; return [Math.sin(p) >= 0 ? 1 : 0, Math.sin(p - Math.PI / 2) >= 0 ? 1 : 0]; }
var CH_ENC = function (g, W, H, P) {
  var now = performance.now() / 1000, th = (P.dir ? -1 : 1) * P.rps * 2 * Math.PI * now, R = Math.min(W * 0.17, H * 0.28), cx = R + 30, cy = H * 0.42;
  /* 磁环 */
  for (var k = 0; k < 2 * ENC_N; k++) { var a0 = th + k * Math.PI / ENC_N, a1 = a0 + Math.PI / ENC_N; g.fillStyle = k % 2 ? '#dc2626' : '#2563eb'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, -a1, -a0); g.closePath(); g.fill(); }
  g.fillStyle = col('surface'); g.beginPath(); g.arc(cx, cy, R * 0.55, 0, 7); g.fill(); txt(g, '电机轴', cx, cy + 5, { al: 'center', size: 12, c: col('text-muted') });
  var hs = [[0, 'A'], [Math.PI / 2 / ENC_N, 'B']], ab = encAB(th);
  hs.forEach(function (h, i) { var a = -Math.PI / 2 - h[0], x = cx + (R + 14) * Math.cos(a), y = cy + (R + 14) * Math.sin(a); g.fillStyle = ab[i] ? col('i') : col('text-muted'); g.fillRect(x - 9, y - 9, 18, 18); txt(g, h[1], x, y - 14, { al: 'center', b: 1 }); });
  txt(g, '两个霍尔传感器错开 1/4 个磁极', cx, cy + R + 34, { al: 'center', size: 12, c: col('text-muted') });
  /* 波形：最近 0.6 圈 */
  var bx = 2 * R + 70, b = { x: bx, y: 10, w: W - bx - 10, h: H * 0.62 }, xs = [], A = [], B = [], span = 1.2 / Math.max(.2, P.rps);
  for (var i = 0; i <= 600; i++) { var t = now - span + i / 600 * span, q = encAB((P.dir ? -1 : 1) * P.rps * 2 * Math.PI * t); xs.push(t - now); A.push(q[0] + 1.5); B.push(q[1]); }
  plot(g, b, [{ x: xs, y: A, c: col('j'), w: 2, lab: 'A 相', step: true }, { x: xs, y: B, c: col('k'), w: 2, lab: 'B 相', step: true }], { x0: -span, x1: 0, y0: -.3, y1: 2.9, xl: '时间 / s（右边是现在）', title: P.dir ? '反转：B 相的边沿先到' : '正转：A 相的边沿先到' });
  var cnt = Math.floor(4 * ENC_N * th / (2 * Math.PI));
  txt(g, '四倍频计数值：' + cnt + '    电机轴每圈 ' + (4 * ENC_N) + ' 个计数，经过 1:30 减速，轮子每圈 ' + (4 * ENC_N * 30) + ' 个', 10, H - 14, { b: 1 });
};
/* 计数模式 */
var CH_QUAD = function (g, W, H, P) {
  var xs = [], A = [], B = [], T = 2.25, N = 900, ev = [];
  for (var i = 0; i <= N; i++) { var t = i / N * T, ph = (P.dir ? -1 : 1) * t * 2 * Math.PI; xs.push(t); A.push((Math.sin(ph) >= 0 ? 1 : 0) + 1.6); B.push(Math.sin(ph - Math.PI / 2) >= 0 ? 1 : 0); }
  for (var j = 1; j <= N; j++) { var ae = A[j] !== A[j - 1], be = B[j] !== B[j - 1], ar = ae && A[j] > A[j - 1]; if ((P.mode === 1 && ar) || (P.mode === 2 && ae) || (P.mode === 4 && (ae || be))) ev.push(xs[j]); }
  var Q = plot(g, { x: 6, y: 6, w: W - 12, h: H - 70 }, [{ x: xs, y: A, c: col('j'), w: 2, lab: 'A', step: true }, { x: xs, y: B, c: col('k'), w: 2, lab: 'B', step: true }], { x0: 0, x1: T, y0: -.3, y1: 3.1, xl: '电机轴转过的磁极周期数', title: '×' + P.mode + ' 计数：竖线是计数的时刻' });
  ev.forEach(function (t) { g.strokeStyle = col('v'); g.lineWidth = 2; g.beginPath(); g.moveTo(Q.X(t), Q.T); g.lineTo(Q.X(t), Q.B); g.stroke(); });
  txt(g, '2.25 个周期里数到 ' + ev.length + ' 次 → 每个周期 ' + P.mode + ' 次。方向：在 A 的边沿看 B 的电平' + (P.dir ? '（A 上升时 B = 1 → 反转，减 1）' : '（A 上升时 B = 0 → 正转，加 1）'), 10, H - 14, { b: 1 });
};
/* M 法：窗口长度 vs 误差 */
function vTrue(t) { return 45 + 25 * Math.sin(2 * Math.PI * 0.8 * t) + (t > 1.2 ? 15 : 0); }
function mRun(Tw, filt) {
  return memo('m' + Tw + '_' + filt, function () {
    var dt = 0.0002, p = 0, ts = [], vt = [], vm = [], vf = [], lastC = 0, lastT = 0, y = null, buf = [], e2 = 0, n = 0;
    for (var k = 0; k * dt <= 2.5; k++) {
      var t = k * dt; p += vTrue(t) * dt;
      if (t - lastT >= Tw - 1e-9) {
        var c = Math.floor(p / CAR.cpc), v = (c - lastC) * CAR.cpc / (t - lastT); lastC = c; lastT = t;
        if (filt === 1) { buf.push(v); if (buf.length > 4) buf.shift(); y = buf.reduce(function (a, b) { return a + b; }, 0) / buf.length; } else if (filt === 2) { y = y == null ? v : y + 0.3 * (v - y); } else y = v;
        ts.push(t); vm.push(v); vf.push(y); vt.push(vTrue(t)); if (t > 0.3) { e2 += (y - vTrue(t)) * (y - vTrue(t)); n++; }
      }
    }
    return { t: ts, vm: vm, vf: vf, vt: vt, rms: Math.sqrt(e2 / n) };
  });
}
var CH_MT = function (g, W, H, P) {
  var Tw = P.tw / 1000, r = mRun(Tw, P.filt), xs = [], ys = []; for (var i = 0; i <= 500; i++) { xs.push(i / 500 * 2.5); ys.push(vTrue(xs[i])); }
  var S = [{ x: xs, y: ys, c: col('text-muted'), w: 3, lab: '真实速度' }, { x: r.t, y: r.vf, c: col('accent'), w: 1.6, lab: P.filt ? '滤波后' : '测得的速度', step: true }];
  plot(g, { x: 6, y: 6, w: W - 12, h: H - 80 }, S, { x0: 0, x1: 2.5, y0: 0, y1: 110, xl: '时间 / s', yl: 'cm/s', title: '每 ' + P.tw + ' ms 读一次计数，算一次速度' });
  var q = CAR.cpc / Tw;
  txt(g, '分辨率：一个计数 = ' + f2(q) + ' cm/s（读得越勤，这一格越粗）；延迟约 ' + f1(P.tw / 2 + (P.filt === 1 ? P.tw * 1.5 : P.filt === 2 ? P.tw * 2.3 : 0)) + ' ms', 10, H - 40, { b: 1 });
  txt(g, '和真实速度的均方根误差：' + f2(r.rms) + ' cm/s  ' + (r.rms < 1.5 ? '✓' : ''), 10, H - 16, { b: 1, c: r.rms < 1.5 ? col('i') : col('j') });
};
/* T 法：低速 */
var CH_TM = function (g, W, H, P) {
  var v0 = P.v, dt = 0.0002, p = 0, lastC = 0, ts = [], vm = [], vtm = [], lastEdge = null, curT = v0, ct = 0, xs = [], vt = [];
  for (var k = 0; k * dt <= 1.0; k++) {
    var t = k * dt, v = v0 * (1 + 0.3 * Math.sin(2 * Math.PI * 1.2 * t)); p += v * dt; var c = Math.floor(p / CAR.cpc);
    if (c !== ct) { if (lastEdge != null) curT = CAR.cpc / (Math.round((t - lastEdge) * 1e6) / 1e6); lastEdge = t; ct = c; }
    if (k % 50 === 0) { ts.push(t); var cc = Math.floor(p / CAR.cpc); vm.push((cc - lastC) * CAR.cpc / 0.01); lastC = cc; vtm.push(lastEdge != null && t - lastEdge > 0.1 ? 0 : curT); xs.push(t); vt.push(v); }
  }
  var S = [{ x: xs, y: vt, c: col('text-muted'), w: 3, lab: '真实' }]; if (P.m !== 2) S.push({ x: ts, y: vm, c: col('j'), w: 1.5, lab: 'M 法（10 ms 数个数）', step: true }); if (P.m !== 1) S.push({ x: ts, y: vtm, c: col('accent'), w: 2, lab: 'T 法（量两个边沿的间隔）', step: true });
  plot(g, { x: 6, y: 6, w: W - 12, h: H - 56 }, S, { x0: 0, x1: 1, y0: 0, y1: v0 * 1.6 + 2, xl: '时间 / s', yl: 'cm/s', title: '低速 ' + v0 + ' cm/s：10 ms 里只有 ' + f1(v0 * 0.01 / CAR.cpc) + ' 个计数' });
  txt(g, 'M 法在低速时只能是 0、' + f2(CAR.cpc / 0.01) + '、' + f2(2 * CAR.cpc / 0.01) + '……这几个值；T 法用 1 MHz 定时器量边沿间隔，低速反而准', 10, H - 14, { c: col('text-muted') });
};
/* 轮径标定 */
var CAL_D = 6.38;
var CH_CAL = function (g, W, H, P) {
  var cnt = Math.round(100 / (Math.PI * CAL_D) * CAR.cpr), dist = cnt * Math.PI * P.dw / CAR.cpr;
  var V = fieldView({ x: 10, y: 20, w: W - 20, h: H * 0.45 }, -15, 125, -25, 30);
  drawFloor(g, V); g.fillStyle = '#facc15'; g.fillRect(V.X(0), V.Y(-12), V.s * 100, 10 * V.s * 0.4);
  for (var x = 0; x <= 100; x += 10) { g.fillStyle = '#111'; g.fillRect(V.X(x) - 1, V.Y(-12), 2, x % 50 === 0 ? 10 : 6); txt(g, x + '', V.X(x), V.Y(-12) + 24, { al: 'center', size: 11, c: col('text-muted') }); }
  drawCar(g, V, 100 - CAR.sd, 8, 0, { bk: false }); g.globalAlpha = .3; drawCar(g, V, -CAR.sd, 8, 0, { bk: false }); g.globalAlpha = 1;
  txt(g, '用卷尺量：车（探头）从 0 推到 100 cm', V.X(0), V.Y(26), { size: 12.5, c: col('text-muted') });
  var y = H * 0.6;
  txt(g, '编码器数到：' + cnt + ' 个计数（两轮平均）', 10, y, { b: 1 });
  txt(g, '程序算出的距离 = 计数 × π × 轮径 ÷ 1320 = ' + cnt + ' × π × ' + P.dw.toFixed(2) + ' ÷ 1320 = ' + dist.toFixed(1) + ' cm', 10, y + 26, { b: 1, c: Math.abs(dist - 100) < .3 ? col('i') : col('j') });
  txt(g, '标称轮径 6.5 cm，但橡胶轮胎被车重压扁一点，实际滚动半径更小。差 2%，跑 3 米就差 6 cm', 10, y + 56, { c: col('text-muted') });
};

var C3_ENC = `/* encoder.c —— 两个霍尔编码器，GPIO 双边沿中断 + 查表四倍频
 * SysConfig：GPIO 组 ENCODER，引脚 LA LB RA RB（同一个端口，比如 GPIOB），
 *   方向 Input，内部上拉，Interrupt 选 Rising and Falling edge
 */
#include "ti_msp_dl_config.h"

#define ENC_PINS (ENCODER_LA_PIN | ENCODER_LB_PIN | ENCODER_RA_PIN | ENCODER_RB_PIN)
#define CM_PER_COUNT (3.14159f * 6.38f / 1320.0f)   // 实测轮径，见“标定”一节

/* 旧状态(AB) × 4 + 新状态(AB) → +1 / -1 / 0（非法跳变当 0） */
static const int8_t QDEC[16] = { 0,-1, 1, 0,  1, 0, 0,-1,  -1, 0, 0, 1,  0, 1,-1, 0 };
static volatile int32_t encL = 0, encR = 0;
static uint8_t stL = 0, stR = 0;

void Encoder_Init(void)
{
    uint32_t in = DL_GPIO_readPins(ENCODER_PORT, ENC_PINS);
    stL = ((in & ENCODER_LA_PIN) ? 2 : 0) | ((in & ENCODER_LB_PIN) ? 1 : 0);
    stR = ((in & ENCODER_RA_PIN) ? 2 : 0) | ((in & ENCODER_RB_PIN) ? 1 : 0);
    NVIC_EnableIRQ(ENCODER_INT_IRQN);
}

/* GPIOA、GPIOB 的中断都汇总在 GROUP1 里 */
void GROUP1_IRQHandler(void)
{
    uint32_t st = DL_GPIO_getEnabledInterruptStatus(ENCODER_PORT, ENC_PINS);
    uint32_t in = DL_GPIO_readPins(ENCODER_PORT, ENC_PINS);
    if (st & (ENCODER_LA_PIN | ENCODER_LB_PIN)) {
        uint8_t now = ((in & ENCODER_LA_PIN) ? 2 : 0) | ((in & ENCODER_LB_PIN) ? 1 : 0);
        encL += QDEC[(stL << 2) | now];  stL = now;
    }
    if (st & (ENCODER_RA_PIN | ENCODER_RB_PIN)) {
        uint8_t now = ((in & ENCODER_RA_PIN) ? 2 : 0) | ((in & ENCODER_RB_PIN) ? 1 : 0);
        encR -= QDEC[(stR << 2) | now];  stR = now;      // 右电机是镜像安装的，取反
    }
    DL_GPIO_clearInterruptStatus(ENCODER_PORT, st);
}

/* 每 10 ms 在定时中断里调用一次 */
float speedL = 0, speedR = 0;      // cm/s
float distance = 0;                // 累计里程 cm（两轮平均）
void Encoder_10ms(void)
{
    static int32_t lastL = 0, lastR = 0;
    int32_t l = encL, r = encR;            // 32 位读写在 M0+ 上是一条指令，不会被打断一半
    int32_t dl = l - lastL, dr = r - lastR;
    lastL = l; lastR = r;
    speedL = dl * CM_PER_COUNT / 0.01f;
    speedR = dr * CM_PER_COUNT / 0.01f;
    distance += (dl + dr) * 0.5f * CM_PER_COUNT;
}`;

CHAPTERS.push({ id: 'm3', title: '编码器：量出轮速', tags: 'emb,dig,mea', sum: '霍尔编码器的 A、B 两相怎么判断方向；×1、×2、×4 计数；GPIO 中断查表解码；M 法测速的窗口长度怎么选；低速用 T 法；滤波的代价是延迟；最后用卷尺标定轮径。', steps: [
  { sec: '开篇', title: '电机尾巴上的那个小圆盘', read: true, stage: 'chart', chart: CH_ENC, anim: true, P: { rps: 0.4, dir: 0 }, ctrls: [sl('rps', '电机轴转速（慢放）', .1, 1.5, .05, .4, function (v) { return v.toFixed(2) + ' 圈/s'; }), tg('dir', '反转', 0)],
    body: ROAD('m3') + HOOK('<p>上一章让轮子转了起来，也看到了开环的极限：同样的占空比，两轮转速不同；电池一换，补偿又不准了。</p>', '<p>给每个轮子装上“速度表”：读懂霍尔编码器的两路脉冲，数出轮子转了多少、往哪转，换算成 cm/s。下一章的速度环就靠它。</p>') +
      '<p>带编码器的减速电机，尾部有一个小圆盘：一圈 22 块交替的 N、S 极（11 对），旁边两个霍尔传感器。磁极转过传感器，输出就在 0 和 1 之间翻转，形成方波。</p>' +
      '<p>为什么要<b>两个</b>传感器？一路方波只能数“转了多少格”，分不出正反转。两个传感器错开 1/4 个磁极，它们的方波就错开 90°：正转时 A 先跳，反转时 B 先跳。打开“反转”看看右边的波形。</p>' +
      DEF('增量式正交编码器', '<p>输出两路相差 90° 的方波（A 相、B 相），每转一格变一下。只告诉你“动了多少”，不告诉你“现在在哪”，所以叫<b>增量式</b>；两路正交（相差 90°）所以叫<b>正交编码器</b>。上电时计数从 0 开始。</p>') },
  { sec: '方向', title: 'A、B 两相怎么看方向', stage: 'chart', chart: CH_QUAD, P: { mode: 1, dir: 0 }, ctrls: [{ sel: 'mode', l: '计数方式', v: 1, opts: [[1, '×1：只数 A 的上升沿'], [2, '×2：A 的两个边沿'], [4, '×4：A、B 的所有边沿']] }, tg('dir', '反转', 0)],
    body: '<p>判断方向的规则很简单：<b>在 A 的上升沿，看 B 是几</b>。</p><ul><li>B = 0：A 领先 B，正转，计数 +1。</li><li>B = 1：B 领先 A，反转，计数 −1。</li></ul>' +
      '<p>这样每个磁极周期只数 1 次（×1）。其实一个周期里 A、B 一共有 4 个边沿，每个边沿都能判断方向，全数上就是 <b>×4 计数（四倍频）</b>，分辨率翻 4 倍。切换右边的计数方式看看。</p>' +
      '<p>×4 的判断规则可以写成一张表：把“上一次的 AB”和“这一次的 AB”拼成 4 位二进制，查表得到 +1、−1 或 0。正转时 AB 按 00 → 10 → 11 → 01 → 00 变化，反转时倒过来；不可能一步跳两位（00 → 11），出现了说明漏了中断，当 0 处理。</p>',
    task: { kind: 'quiz', q: '在 A 的下降沿，B = 0。小车在：', opts: ['正转', '反转', '停止', '看不出来'], ans: 1, why: ['正转时 A 下降那一刻 B 是 1（B 还没跟着降）。', '', '有边沿就在动。', '看得出来。'] },
    ok: '<p>正转：A 先变、B 后跟。A 下降时 B 还是 1；B = 0 说明 B 已经先降了，B 领先，是反转。</p>' },
  { sec: '分辨率', title: '一个计数是多少厘米', read: true, stage: 'chart', chart: CH_QUAD, P: { mode: 4, dir: 0 },
    body: '<p>算一下这辆车的编码器分辨率（JGB37-520 类电机）：</p>' +
      DER(['电机轴每圈：11 对极 × 4 倍频 = <b>44</b> 个计数。', '减速比 1:30，轮子每圈：44 × 30 = <b>1320</b> 个计数。', '轮子直径 6.5 cm，周长 π × 6.5 ≈ <b>20.42 cm</b>。', '每个计数：20.42 ÷ 1320 ≈ <b>0.0155 cm</b>，也就是 0.155 毫米。']) +
      '<p>精度很高：车走 1 米，编码器数 6400 多个数。这个数在课程里会一直用：<code>CM_PER_COUNT = 0.0155</code>。</p>' +
      '<p>反过来算中断有多频繁：车速 1 m/s 时，每个轮子每秒 6460 个计数，用 ×4 的 GPIO 中断就是每秒 6460 次中断，两个轮子约 1.3 万次。MSPM0 跑 32 MHz，每次中断处理约 1~2 μs，占 CPU 不到 3%，没问题。</p>' +
      NOTE('电机型号不同，线数和减速比都不一样（13 线、500 线光电编码器，1:20、1:48 减速……）。买电机时记下这两个参数，或者直接用手把轮子转 10 圈，看计数器数了多少。') },
  { sec: '计数', title: '怎么数：GPIO 中断还是 QEI', read: true, stage: 'chart', chart: CH_ENC, anim: true, P: { rps: 0.25, dir: 0 },
    body: '<p>MSPM0 上数编码器有两种办法：</p>' +
      TBL(['方法', '怎么做', '优缺点'], [['<b>GPIO 双边沿中断</b>', 'A、B 四根线都配成上升 + 下降沿中断，中断里查表加减', '任意引脚都能用，两个轮子没问题；每个边沿进一次中断，占一点 CPU'], ['<b>定时器 QEI 模式</b>', '部分定时器（如 G3507 的 TIMG8）支持正交编码器接口，硬件自动加减计数', '不占 CPU；但支持 QEI 的定时器很少，通常只够一个轮子']]) +
      '<p>入门推荐 GPIO 中断：两个轮子写法完全一样，也容易调试。SDK 里 <code>timx_timer_mode_qei</code> 例程演示了 QEI 模式，想省 CPU 时可以一个轮子用 QEI、一个用中断。</p>' +
      '<p>GPIO 中断在 MSPM0 上的结构：GPIOA、GPIOB 的中断汇总到 <b>GROUP1</b> 中断里，进了 <code>GROUP1_IRQHandler</code> 再看是哪个引脚触发的。</p>' +
      PIT(['编码器的 5 V 和 3.3 V：很多电机的霍尔编码器要 5 V 供电，输出是开漏或 5 V 推挽。MSPM0 的普通 IO 不耐 5 V（数据手册里只有少数引脚标了 5 V 容忍）。用 3.3 V 给编码器供电（多数霍尔芯片 3.3 V 也能工作），或者加电阻分压。', '中断里做太多事：中断里只做计数，速度换算放到 10 ms 的定时中断里。', '只数 A 相的边沿：分辨率少一半，而且电机在 A 的边沿附近抖动时会数错。']) },
  { sec: '测速', title: '动手：多久读一次计数', stage: 'chart', chart: CH_MT, P: { tw: 2, filt: 0 }, ctrls: [{ s: 'tw', l: '读计数的间隔', min: 1, max: 100, step: 1, v: 2, f: function (v) { return v + ' ms'; } }],
    body: '<p>速度 = 这段时间里的计数差 × 每计数的距离 ÷ 这段时间。这叫 <b>M 法</b>（数个数）：每隔 T 读一次计数器，和上次的值相减。</p>' +
      '<p>T 取多少？有两个相反的要求：</p><ul><li><b>T 太短</b>：每次只数到几个计数，速度只能是“一格”的整数倍。1 个计数在 2 ms 里就是 7.7 cm/s 的跳动。</li><li><b>T 太长</b>：算出来的是过去 T 时间的平均速度，相当于延迟了 T/2，速度变了要很久才看得出来。</li></ul>' +
      '<p>右边的真实速度有缓慢的起伏，1.2 秒时还突然加了一下速。拖动间隔，看看误差什么时候最小。</p>',
    task: { kind: 'check', goal: '让测得的速度和真实速度的均方根误差 < 1.5 cm/s。', fn: function (S, P) { return mRun(P.tw / 1000, 0).rms < 1.5; } },
    ok: '<p>5~30 ms 都能达标，10~15 ms 附近误差最小。<b>10 ms</b> 正好落在里面，而且和控制周期一致：每个控制周期读一次编码器，算一次速度。拉到 100 ms 看看突然加速时测得的速度要“慢半拍”多久才跟上。</p>' },
  { sec: '测速', title: '滤波：平滑的代价', stage: 'chart', chart: CH_MT, P: { tw: 10, filt: 0 }, ctrls: [{ s: 'tw', l: '读计数的间隔', min: 1, max: 50, step: 1, v: 10, f: function (v) { return v + ' ms'; } }, { sel: 'filt', l: '滤波', v: 0, opts: [[0, '不滤波'], [1, '最近 4 次平均'], [2, '一阶低通 α = 0.3']] }],
    body: '<p>10 ms 的读数还是有一格一格的跳动（1.55 cm/s）。加个滤波能让曲线更平滑：</p>' +
      '<ul><li><b>滑动平均</b>：最近 N 次取平均。等效于把窗口拉长到 N × T。</li><li><b>一阶低通</b>：y = y + α(x − y)。α 越小越平滑。</li></ul>' +
      '<p>但滤波不是免费的：<b>平滑度和延迟是一回事的两面</b>。滤得越狠，速度变化后测量值跟上得越慢。速度环是一个反馈回路，测量的延迟会直接变成回路的延迟，延迟大了 PID 就容易振荡（下一章会看到）。</p>' +
      '<p>试试 2 ms 间隔 + 4 次平均：它和 8 ms 间隔不滤波几乎一样。所以与其高速读再滤波，不如直接把读数间隔选对。</p>',
    task: { kind: 'quiz', q: '速度环的 Kp 调大以后电机开始“嗡嗡”抖，查看波形发现测得的速度一格一格地跳。最合理的第一步是：', opts: ['把测速改成每 1 ms 读一次', '加一个很强的低通（α = 0.05）', '轻度滤波（如 2~4 次平均），或者减小 Kp', '换更贵的编码器'], ans: 2, why: ['读得更勤，每格跳得更大，更糟。', '太强的低通延迟很大，速度环反而更容易振荡。', '', '编码器分辨率已经够了，问题在量化噪声被 Kp 放大。'] },
    ok: '<p>速度的量化噪声 × Kp = 占空比的抖动。噪声和 Kp 两头一起看，轻度滤波 + 合适的 Kp 就够了。</p>' },
  { sec: '低速', title: '低速时数不过来：T 法', stage: 'chart', chart: CH_TM, P: { v: 3, m: 0 }, ctrls: [sl('v', '平均速度', 1, 30, 1, 3, function (v) { return v + ' cm/s'; }), { sel: 'm', l: '显示', v: 0, opts: [[0, '两种都看'], [1, '只看 M 法'], [2, '只看 T 法']] }],
    body: '<p>M 法的分辨率是“1 个计数 ÷ T”。车速只有 3 cm/s 时，10 ms 里平均只有 2 个计数，测出的速度就在 0、1.55、3.1、4.6 之间跳。</p>' +
      DEF('T 法（测周期）', '<p>反过来，量<b>两个相邻边沿之间隔了多久</b>：用一个 1 MHz 的定时器计时，间隔 Δt，速度 = 每计数距离 ÷ Δt。低速时间隔长、计时精确；高速时间隔只有几十微秒，计时分辨率反而不够了。</p>') +
      '<p>所以：<b>高速用 M 法，低速用 T 法</b>，两者结合叫 M/T 法。电赛小车大部分时间跑 30~100 cm/s，M 法就够了；只有要求“极慢速匀速行驶”或者位置精确停车时才考虑 T 法。</p>' +
      NOTE('T 法在 MSPM0 上可以用定时器的“捕获”（Capture）功能：边沿到来时硬件把当前计数值锁存下来，比在中断里读计时器更准。SDK 有 timx_timer_mode_capture_edge_capture 例程。'),
    task: { kind: 'quiz', q: '车速 2 cm/s，用 10 ms 的 M 法，测出的速度会是：', opts: ['稳定的 2.0 cm/s', '在 0 和 1.55、3.1 之间跳', '一直是 0', '负数'], ans: 1, why: ['分辨率只有 1.55 cm/s，测不出 2.0。', '', '平均每 10 ms 有 1.3 个计数，会有非零值。', '方向没变。'] },
    ok: '<p>平均下来是对的，但每一次的读数误差有 ±75%。这时 T 法或者把窗口拉长都可以。</p>' },
  { sec: '标定', title: '动手：用卷尺标定轮径', stage: 'chart', chart: CH_CAL, P: { dw: 6.5 }, ctrls: [sl('dw', '程序里的轮径', 6.0, 7.0, .01, 6.5, function (v) { return v.toFixed(2) + ' cm'; })],
    body: '<p>算距离用到了轮子周长。标称 65 mm 的轮子，装上车、压着地，滚动半径往往小一两个百分点。第 6、8 章要靠里程判断“走到了没有”，这点误差就会变成几厘米的停车误差。</p>' +
      '<p><b>标定方法</b>：地上贴一段卷尺，把车从 0 推到 100 cm（或者让它慢慢开过去），读两个编码器的计数，取平均。然后反算轮径：</p>' +
      DER(['实测：推了 100 cm，编码器数到 N 个。', '每计数距离 = 100 ÷ N。', '等效轮径 = 100 ÷ N × 1320 ÷ π。']) +
      '<p>右边的车已经推过了 100 cm，调程序里的轮径，让算出的距离等于 100 cm。</p>',
    task: { kind: 'check', goal: '让程序算出的距离和卷尺一致（误差 < 0.3 cm）。', fn: function (S, P) { var cnt = Math.round(100 / (Math.PI * CAL_D) * CAR.cpr); return Math.abs(cnt * Math.PI * P.dw / CAR.cpr - 100) < .3; } },
    ok: '<p>轮径 6.38 cm，比标称小 2%。最好多推几次取平均，左右轮也分别标定（两个轮胎可能不一样）。<b>左右轮径不同</b>还有一个后果：两个轮子编码器转速相同，实际地速却不同，车还是会慢慢偏——这一点第 6 章靠陀螺仪解决。</p>' },
  { sec: '代码', title: '可以直接用的编码器代码', read: true, stage: 'chart', chart: CH_QUAD, P: { mode: 4, dir: 0 },
    body: '<p>两个函数：<code>Encoder_Init()</code> 在上电时调一次；<code>Encoder_10ms()</code> 放进上一章那个 10 ms 定时中断里，更新速度和里程。</p>' + CODE('encoder.c', C3_ENC, '右电机和左电机镜像安装，往前走时它的计数是负的，所以右边取反。上电后用手往前推车，打印 encL、encR，两个都应该增加。') +
      PIT(['中断优先级：编码器中断要比 10 ms 控制中断<b>优先级高</b>（数字小）或者至少不被长时间阻塞，否则高速时会漏计数。', '在主循环里读 encL 并清零：读和清零之间如果来了中断，那个计数就丢了。用“读当前值、和上次相减”的方式，永远不清零（int32 要跑几十公里才溢出）。']) },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('13 线霍尔编码器、减速比 1:20、四倍频，轮子每圈多少个计数？', 1040, 0.5, '', '13 × 4 × 20 = 1040。'),
     num('每计数 0.0155 cm，10 ms 里数到 42 个计数，速度多少 cm/s？（保留一位小数）', 65.1, 0.2, 'cm/s', '42 × 0.0155 ÷ 0.01 = 65.1 cm/s。'),
     opt('M 法测速的读数间隔从 10 ms 改成 2 ms，会：', ['更准', '分辨率变粗 5 倍，读数跳动更大', '没变化', '延迟变大'], 1, '分辨率 = 每计数距离 ÷ T。', ['延迟小了，但噪声大了 5 倍。', '', '有变化。', '延迟反而变小。']),
     opt('正转时 AB 的变化顺序是 00 → 10 → 11 → 01。某次中断读到从 11 变成 10，这是：', ['正转一步', '反转一步', '非法跳变', '没动'], 1, '10 → 11 是正转，反过来就是反转。', ['方向反了。', '', '只变了一位，是合法的。', '变了就是动了。']),
     num('车推了 100 cm，编码器数了 6700 个（每圈 1320），等效轮径多少 cm？（两位小数）', 6.27, 0.02, 'cm', '100 ÷ 6700 × 1320 ÷ π ≈ 6.27 cm。')],
    '<p>编码器给了速度，也给了里程。下一章用它们做速度闭环和位置闭环。</p>', CH_MT, { P: { tw: 10, filt: 0 } }),
  summaryStep(CH_ENC, ['增量式正交编码器：A、B 两相差 90°，A 先跳是正转、B 先跳是反转。', '×4 计数：A、B 所有边沿都数，“旧 AB × 4 + 新 AB”查表得 +1/−1/0。', '分辨率 = 周长 ÷（线数 × 4 × 减速比），本车 0.0155 cm/计数。', 'MSPM0：GPIO 双边沿中断（GROUP1_IRQHandler）最通用；部分定时器有 QEI 模式。', 'M 法测速：间隔太短噪声大，太长延迟大；10 ms 正合适，和控制周期一致。低速用 T 法。', '滤波 = 平滑 + 延迟；装车后用卷尺标定轮径。'],
    ['TI MSPM0 SDK 例程：gpio_input_capture、timx_timer_mode_qei、timx_timer_mode_capture_edge_capture。', '“M 法、T 法、M/T 法测速”是电机控制教材（如《电力拖动自动控制系统》）里的经典内容。'], { rps: 0.3, dir: 0 },
    '<p>现在每 10 ms 都知道两个轮子的真实速度了。怎么用它？最朴素的想法：速度慢了就加点油门，快了就减点。但“加多少”是个大学问：加少了总比目标慢一截，加多了来回振荡。下一章：<b>PID 速度环</b>。</p>')
] });
