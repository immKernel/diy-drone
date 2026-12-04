/* ===================== 第 2 章 · PWM 与 H 桥：让轮子转 ===================== */
function openRun(P) {
  var key = 'open' + JSON.stringify(P);
  return memo(key, function () { return carRun({ T: P.T || 3, gR: P.gR, vbat: P.vb / 12, noq: 1, wr: 1 }, function () { return { ul: P.d, ur: P.d + (P.trim || 0) }; }); });
}
function openStat(r) { var n = r.t.length - 1; return { dist: Math.hypot(r.x[n], r.y[n]), dth: deg(r.th[n]), y: r.y[n], v: (r.vL[n] + r.vR[n]) / 2 }; }
var CH_OPEN = function (g, W, H, P) {
  var r = openRun(P), tEnd = r.t[r.t.length - 1], tp = playT('open', JSON.stringify(P), tEnd, 1), n = idxAt(r.t, tp), st = openStat(r);
  var V = fieldView({ x: 10, y: 10, w: W - 20, h: H - 80 }, -20, 330, -110, 110);
  drawFloor(g, V); g.strokeStyle = 'rgba(37,99,235,.35)'; g.setLineDash([6, 5]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(330), V.Y(0)); g.stroke(); g.setLineDash([]);
  for (var x = 0; x <= 300; x += 50) { txt(g, x + ' cm', V.X(x), V.Y(-104), { size: 11, al: 'center', c: col('text-muted') }); g.fillStyle = col('text-muted'); g.fillRect(V.X(x) - .5, V.Y(-96), 1, 6); }
  polyline(g, r.x.slice(0, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[i])]; }), '#f59e0b', 2.5);
  drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: false });
  txt(g, '左轮占空比 ' + Math.round(P.d * 100) + '%，右轮 ' + Math.round((P.d + (P.trim || 0)) * 100) + '%，电池 ' + P.vb.toFixed(1) + ' V。3 秒后：走了 ' + f0(st.dist) + ' cm，车头偏了 ' + f1(st.dth) + '°，横向偏了 ' + f1(st.y) + ' cm', 10, H - 40, { b: 1 });
  txt(g, '虚线：理想的直线。右轮电机比左轮“弱” ' + Math.round((1 - P.gR) * 100) + '%（同样的电压，转得慢一点）', 10, H - 16, { c: col('text-muted') });
};
/* PWM 波形 + 电机端平均电压 */
var CH_PWM = function (g, W, H, P) {
  var T = 4 / P.f, xs = [], v = [], av = [], sp = [], s = 0, tau = 0.3 / P.f * 6;
  for (var i = 0; i <= 1600; i++) { var t = i / 1600 * T, on = (t * P.f) % 1 < P.d; xs.push(t * 1e3); v.push(on ? 12 : 0); av.push(12 * P.d); }
  var h = (H - 50) / 2;
  plot(g, { x: 6, y: 4, w: W - 12, h: h }, [{ x: xs, y: v, c: col('j'), w: 2, lab: '引脚经驱动放大后的电压' }, { x: xs, y: av, c: col('k'), w: 2, dash: [6, 4], lab: '平均值' }], { x0: 0, x1: T * 1e3, y0: -1, y1: 14, xl: '时间 / ms', yl: 'V', title: 'PWM：' + (P.f >= 1000 ? (P.f / 1000) + ' kHz' : P.f + ' Hz') + '，占空比 ' + Math.round(P.d * 100) + '%' });
  /* 转速：对占空比的稳态曲线 */
  var dx = [], dy = []; for (var k = 0; k <= 100; k++) { dx.push(k); dy.push(motorSS(k / 100, 1, CAR.dz)); }
  var Q = plot(g, { x: 6, y: 8 + h, w: W - 12, h: h }, [{ x: dx, y: dy, c: col('accent'), w: 2 }], { x0: 0, x1: 100, y0: 0, y1: 140, xl: '占空比 / %', yl: '轮子线速度 cm/s', title: '电机感受到的是平均电压：占空比越大，转得越快' });
  g.fillStyle = col('j'); g.beginPath(); g.arc(Q.X(P.d * 100), Q.Y(motorSS(P.d, 1, CAR.dz)), 6, 0, 7); g.fill();
  txt(g, '平均电压 = 12 V × ' + Math.round(P.d * 100) + '% = ' + f1(12 * P.d) + ' V', 10, H - 10, { b: 1 });
};
/* 定时器出 PWM */
var CH_TPWM = function (g, W, H, P) {
  var fck = 32e6 / (P.pre + 1), per = (P.load + 1) / fck, T = per * 3, xs = [], cnt = [], out = [], cc = [];
  for (var i = 0; i <= 1500; i++) { var t = i / 1500 * T, ph = (t % per) / per, c = Math.round(P.load * (1 - ph)); xs.push(t * 1e6); cnt.push(c); cc.push(P.cc); var hi = c >= P.cc; if (P.inv) hi = !hi; out.push(hi ? 1 : 0); }
  var duty = P.inv ? P.cc / (P.load + 1) : (P.load + 1 - P.cc) / (P.load + 1); duty = Math.max(0, Math.min(1, duty));
  var h = (H - 60) * 0.6, h2 = (H - 60) * 0.4;
  plot(g, { x: 6, y: 4, w: W - 12, h: h }, [{ x: xs, y: cnt, c: col('accent'), w: 2, lab: '计数值' }, { x: xs, y: cc, c: col('j'), w: 1.5, dash: [6, 4], lab: '比较值 CC' }], { x0: 0, x1: T * 1e6, y0: 0, y1: Math.max(P.load, P.cc) * 1.08 + 1, yl: '计数', title: '定时器向下计数，计数值和 CC 比较决定输出高低' });
  plot(g, { x: 6, y: 8 + h, w: W - 12, h: h2 }, [{ x: xs, y: out, c: col('i'), w: 2 }], { x0: 0, x1: T * 1e6, y0: -.2, y1: 1.3, xl: '时间 / μs', yl: '输出' });
  txt(g, '频率 = 32 MHz ÷ (' + P.pre + '+1) ÷ (' + P.load + '+1) = ' + ((1 / per) >= 1000 ? (1 / per / 1000).toFixed(2) + ' kHz' : (1 / per).toFixed(1) + ' Hz') + '；占空比 = ' + (duty * 100).toFixed(1) + '%', 10, H - 30, { b: 1 });
  txt(g, P.inv ? '输出反相：计数值 < CC 时为高，占空比 = CC ÷ (LOAD+1)' : '默认极性（本页的模型）：计数值 ≥ CC 时为高，占空比 = (LOAD+1−CC) ÷ (LOAD+1)', 10, H - 8, { c: col('text-muted') });
};
/* H 桥 */
var HBM = [['正转', 1, 0, 1, '电流从 AO1 流向 AO2'], ['反转', 0, 1, 1, '电流从 AO2 流向 AO1'], ['短路刹车', 1, 1, 1, '电机两端被短接，反电动势产生制动电流，很快停下'], ['滑行（停止）', 0, 0, 1, '四个管子都关，电机惯性滑行'], ['待机 STBY=0', 1, 0, 0, '整片芯片关闭，什么都不输出']];
var CH_HB = function (g, W, H, P) {
  var m = HBM[P.mode], cx = W * 0.5, top = 50, bot = H - 110, lx = cx - Math.min(170, W * .22), rx = cx + Math.min(170, W * .22), my = (top + bot) / 2, s = 36;
  var on = m[3] ? (P.mode === 0 ? [1, 0, 0, 1] : P.mode === 1 ? [0, 1, 1, 0] : P.mode === 2 ? [0, 0, 1, 1] : [0, 0, 0, 0]) : [0, 0, 0, 0];
  g.strokeStyle = col('text'); g.lineWidth = 2;
  g.beginPath(); g.moveTo(lx, top); g.lineTo(rx, top); g.moveTo(lx, bot); g.lineTo(rx, bot); g.moveTo(lx, top); g.lineTo(lx, bot); g.moveTo(rx, top); g.lineTo(rx, bot); g.stroke();
  txt(g, 'VM（电池 12 V）', cx, top - 12, { al: 'center', b: 1 }); txt(g, 'GND', cx, bot + 22, { al: 'center', b: 1 });
  var sw = [[lx, top + (my - top) / 2, 'Q1'], [rx, top + (my - top) / 2, 'Q2'], [lx, my + (bot - my) / 2, 'Q3'], [rx, my + (bot - my) / 2, 'Q4']];
  sw.forEach(function (q, i) { box(g, q[0] - s / 2, q[1] - s / 2, s, s, on[i] ? col('i') : col('surface-2'), col('text'), q[2], { size: 12, tc: on[i] ? '#fff' : col('text'), r: 4 }); });
  box(g, cx - 34, my - 26, 68, 52, col('surface-2'), col('text'), 'M', { b: 1, size: 18, r: 26 });
  g.strokeStyle = col('text'); g.beginPath(); g.moveTo(lx, my); g.lineTo(cx - 34, my); g.moveTo(cx + 34, my); g.lineTo(rx, my); g.stroke();
  txt(g, 'AO1', lx + 8, my - 8, { size: 12 }); txt(g, 'AO2', rx - 36, my - 8, { size: 12 });
  if (P.mode <= 1 && m[3]) { var c = '#f59e0b', path = P.mode === 0 ? [[lx - 14, top + 8], [lx - 14, my + 14], [rx + 14, my + 14], [rx + 14, bot - 8]] : [[rx + 14, top + 8], [rx + 14, my + 14], [lx - 14, my + 14], [lx - 14, bot - 8]]; polyline(g, path, c, 3, false, [8, 5]); arrow(g, path[2][0] + (P.mode === 0 ? -30 : 30), path[2][1], path[2][0] + (P.mode === 0 ? -10 : 10), path[2][1], c, 2); }
  if (P.mode === 2) { polyline(g, [[lx + 16, bot - 8], [lx + 16, my + 14], [rx - 16, my + 14], [rx - 16, bot - 8]], '#ef4444', 3, false, [4, 4]); }
  txt(g, 'AIN1 = ' + m[1] + '   AIN2 = ' + m[2] + '   PWMA = PWM   STBY = ' + m[3] + '  →  ' + m[0], 10, H - 40, { b: 1 });
  txt(g, m[4], 10, H - 16, { c: col('text-muted') });
};
/* PWM 频率：电流纹波 + 损耗 + 噪声 */
function ripple(f, d) { var R = 4, L = 0.8e-3, tau = L / R, T = 1 / f, a = Math.exp(-d * T / tau), b = Math.exp(-(1 - d) * T / tau); var Imax = (1 - a) / (1 - a * b), Imin = Imax * b; return { pp: (Imax - Imin) / Math.max(d, 1e-3), Imax: Imax, Imin: Imin, tau: tau }; }
var CH_RIPPLE = function (g, W, H, P) {
  var f = P.f, d = 0.5, rp = ripple(f, d), R = 4, V = 12, I0 = V / R, xs = [], ys = [], T = 0.002, tau = rp.tau, i = rp.Imin * I0, dt = T / 3000;
  for (var k = 0; k <= 3000; k++) { var t = k * dt, on = (t * f) % 1 < d; i += ((on ? V : 0) / R - i) * dt / tau; xs.push(t * 1000); ys.push(i * 0.5 / 1.5 + 0); }
  var b = { x: 6, y: 4, w: W - 12, h: H - 100 };
  plot(g, b, [{ x: xs, y: ys, c: col('accent'), w: 1.8 }], { x0: 0, x1: 2, y0: 0, y1: 1.2, xl: '时间 / ms', yl: '电机电流（相对值）', title: '占空比 50% 时电机里的电流（电感把它“抹平”了一部分）' });
  var pp = rp.pp * 100, loss = f / 1000 * 0.12, aud = f < 16000;
  txt(g, '电流纹波：' + f1(pp) + '%   ' + (pp < 10 ? '✓' : '✗ 太大：发热、转矩脉动'), 10, H - 64, { b: 1, c: pp < 10 ? col('i') : col('j') });
  txt(g, '听得见吗：' + (aud ? '✗ 人耳能听到 ' + (f / 1000).toFixed(1) + ' kHz 的啸叫' : '✓ 超过 16 kHz，基本听不到'), 10, H - 40, { b: 1, c: aud ? col('j') : col('i') });
  txt(g, '驱动芯片开关损耗（相对值）：' + f1(loss) + (f > 50000 ? '  ✗ 超过 TB6612 推荐的 PWM 频率范围' : f > 30000 ? '  有点高' : '  ✓'), 10, H - 16, { b: 1, c: f > 50000 ? col('j') : f > 30000 ? col('warn') : col('i') });
};
/* 死区 */
var CH_DZ = function (g, W, H, P) {
  var xs = [], ys = [], yc = []; for (var k = -100; k <= 100; k++) { var u = k / 100; xs.push(k); ys.push(motorSS(u, 1, P.dz / 100)); var uc = u === 0 ? 0 : sgn(u) * (P.dz / 100 + Math.abs(u) * (1 - P.dz / 100)); yc.push(motorSS(uc, 1, P.dz / 100)); }
  var S = [{ x: xs, y: ys, c: col('text-muted'), w: 2, lab: '不补偿' }]; if (P.comp) S.push({ x: xs, y: yc, c: col('accent'), w: 2.5, lab: '死区补偿后' });
  plot(g, { x: 6, y: 4, w: W - 12, h: H - 60 }, S, { x0: -100, x1: 100, y0: -140, y1: 140, xl: '程序给的占空比 / %', yl: '轮速 cm/s', title: '占空比和转速的关系：中间有一段“给了也不转”', hl: [[0, col('border')]] });
  txt(g, '死区 ±' + P.dz + '%：小于这个占空比，电机的力矩还克服不了静摩擦和减速箱的阻力', 10, H - 32, { b: 1 });
  txt(g, P.comp ? '补偿：输出 = 死区 + 指令 ×（1 − 死区）。0 附近不再有一段“没反应”，后面的 PID 好调得多' : '这段死区会让 PID 在低速时“推了半天没反应，一下子又冲过头”', 10, H - 10, { c: col('text-muted') });
};

var C2_MOTOR = `/* motor.c —— TB6612 驱动两个电机
 * SysConfig：
 *   PWM_MOTOR：TIMG（或 TIMA），Edge-aligned PWM，20 kHz，两个通道 CC0→PWMA、CC1→PWMB
 *   GPIO_MOTOR：AIN1 AIN2 BIN1 BIN2 STBY 五个输出引脚
 */
#include "ti_msp_dl_config.h"
#include "motor.h"

#define PWM_PERIOD   1600      // 32 MHz / 20 kHz = 1600，和 SysConfig 里的 LOAD+1 一致
#define DEAD_ZONE    110       // 死区（‰ 换算到计数）：约 7%，自己用 duty 从 0 往上加测出来

/* 把“占空比计数值 0~PWM_PERIOD”写进比较寄存器。
 * 默认的向下计数边沿对齐 PWM，很多板子上是“CC 越大高电平越短”，所以这里换算一下；
 * 如果你在 SysConfig 里勾了输出反相，把 PWM_INVERT 改成 0。上电后用万用表量一下平均电压确认。 */
#define PWM_INVERT 1
static void pwm_write(uint32_t ch, uint32_t cnt)
{
    if (cnt > PWM_PERIOD) cnt = PWM_PERIOD;
    DL_Timer_setCaptureCompareValue(PWM_MOTOR_INST, PWM_INVERT ? (PWM_PERIOD - cnt) : cnt, ch);
}

void Motor_Init(void)
{
    DL_GPIO_setPins(GPIO_MOTOR_PORT, GPIO_MOTOR_STBY_PIN);   // 退出待机
    DL_Timer_startCounter(PWM_MOTOR_INST);
    Motor_Set(0, 0);
}

/* left、right：-1000 ~ 1000（千分比），正数前进 */
static void one(int16_t v, uint32_t in1, uint32_t in2, uint32_t ch)
{
    if (v > 0)      { DL_GPIO_setPins(GPIO_MOTOR_PORT, in1);  DL_GPIO_clearPins(GPIO_MOTOR_PORT, in2); }
    else if (v < 0) { DL_GPIO_clearPins(GPIO_MOTOR_PORT, in1); DL_GPIO_setPins(GPIO_MOTOR_PORT, in2); v = -v; }
    else            { DL_GPIO_setPins(GPIO_MOTOR_PORT, in1 | in2); }      // 0：短路刹车
    if (v > 1000) v = 1000;
    uint32_t cnt = (v == 0) ? 0 : DEAD_ZONE + (uint32_t)v * (PWM_PERIOD - DEAD_ZONE) / 1000;   // 死区补偿
    pwm_write(ch, cnt);
}

void Motor_Set(int16_t left, int16_t right)
{
    one(left,  GPIO_MOTOR_AIN1_PIN, GPIO_MOTOR_AIN2_PIN, DL_TIMER_CC_0_INDEX);
    one(right, GPIO_MOTOR_BIN1_PIN, GPIO_MOTOR_BIN2_PIN, DL_TIMER_CC_1_INDEX);
}`;

CHAPTERS.push({ id: 'm2', title: 'PWM 与 H 桥：让轮子转', tags: 'emb,ana,dig', sum: '单片机引脚驱动不了电机：PWM 调平均电压，H 桥换方向；用定时器配出 20 kHz 的 PWM；TB6612 的真值表；PWM 频率为什么选 10~20 kHz；电机死区和补偿；最后发现：同样的占空比，车走不直，电池一换轨迹又变了。', steps: [
  { sec: '开篇', title: '同样的占空比，车为什么走不直', read: true, stage: 'chart', chart: CH_OPEN, anim: true, P: { d: 0.5, gR: 0.94, vb: 12, trim: 0 },
    body: ROAD('m2') + HOOK('<p>上一章让芯片跑了起来：点灯、读按键、有了每 10 ms 一次的定时中断。</p>', '<p>让两个电机转起来：PWM 控制快慢，H 桥控制方向。然后做一个实验：给两个轮子<b>一样的占空比</b>，车能不能走直线？</p>') +
      '<p>右边就是这个实验。两个电机型号一样，左右轮都给 50% 的占空比，跑 3 秒。结果车往右拐了。</p>' +
      '<p>原因很平常：两个电机的线圈电阻、磁铁强弱、减速箱摩擦都有几个百分点的差别。同样的电压，一个转得快一点，一个慢一点，车就画弧线。这一章先学怎么让轮子转、怎么调速；最后回到这个问题，看看“手动补一点”能不能解决。</p>' +
      NOTE('仿真里右电机比左电机弱 6%，这在便宜的减速电机里很常见，甚至更大。新买的电机可以先单独测一下：给同样的占空比，用编码器（下一章）数一下转速。') },
  { sec: 'PWM', title: 'PWM：用开关调电压', stage: 'chart', chart: CH_PWM, P: { d: 0.3, f: 20000 },
    ctrls: [sl('d', '占空比', 0, 1, .01, .3, function (v) { return Math.round(v * 100) + '%'; }), { sel: 'f', l: '频率', v: 20000, opts: [[1000, '1 kHz'], [5000, '5 kHz'], [20000, '20 kHz']] }],
    body: '<p>单片机的引脚只有两种状态：0 V 和 3.3 V，电流也只有几毫安。电机要的是“5 V”“8 V”这样连续可调的电压，电流要上安培。</p>' +
      DEF('PWM（脉冲宽度调制）', '<p>用一个开关飞快地开、关：开的时候电机接满电压，关的时候断开。一个周期里“开”的时间占的比例叫<b>占空比</b>。只要开关得足够快（每秒上万次），电机的惯性和线圈电感来不及反应，它感受到的就是<b>平均电压</b> = 电源电压 × 占空比。</p>') +
      '<p>“开关”由驱动芯片里的功率管来做，单片机只负责给出 PWM 信号。下面的曲线是轮子速度和占空比的关系：大体成正比，但 0 附近有一段“死区”，后面专门讲。</p>' +
      ANA('水龙头', '<p>你想让盆里的水以每秒 0.3 升的速度流进去，但水龙头只有“全开 1 升/秒”和“全关”。办法是：每秒开 0.3 秒、关 0.7 秒。只要盆够大（电机惯性），水面就是平稳上升的。</p>'),
    task: { kind: 'check', goal: '让电机两端的平均电压是 6 V（12 V 电池）。', fn: function (S, P) { return Math.abs(P.d - 0.5) < 0.005; } },
    ok: '<p>6 ÷ 12 = 50%。注意平均电压只取决于占空比，和频率无关；频率影响的是“够不够平滑”，后面会讲。</p>' },
  { sec: 'PWM', title: '动手：用定时器配出 PWM', stage: 'chart', chart: CH_TPWM, P: { pre: 0, load: 3199, cc: 1600, inv: 0 },
    ctrls: [sl('pre', '预分频 PRESCALE', 0, 31, 1, 0), sl('load', '周期 LOAD', 99, 9999, 1, 3199), sl('cc', '比较值 CC', 0, 9999, 1, 1600), tg('inv', '输出反相', 0)],
    body: '<p>PWM 由定时器硬件产生，不占 CPU。它和上一章的定时中断是同一个计数器，多了一个<b>比较值 CC</b>：</p>' +
      DER(['计数器从 LOAD 往下数到 0，再重装，周而复始：<b>频率 = 计数时钟 ÷ (LOAD + 1)</b>。', '每数一个数，硬件把计数值和 CC 比较，决定引脚输出高还是低。', '改 CC 就改占空比。程序运行中调用 <code>DL_Timer_setCaptureCompareValue()</code> 改它，下个周期生效。']) +
      '<p>MSPM0 的边沿对齐 PWM 默认向下计数。按本页的模型（计数值 ≥ CC 时输出高），<b>CC 越大，高电平越短</b>，占空比 = (LOAD+1−CC) ÷ (LOAD+1)。这和很多人的直觉相反。</p>' +
      PIT(['想当然地认为“CC 越大占空比越大”：结果上电电机全速冲出去。不同的计数方式、输出反相设置会让关系反过来，<b>写一个 setDuty() 封装好，上电前用万用表量一下平均电压</b>。', '占空比分辨率：LOAD = 1599 时有 1600 级，足够了；如果 LOAD 只有 99，占空比只能 1% 一档，低速控制会很粗。']) +
      SYSCFG('<p>加 PWM 模块 → 选一个 TIMG（如 TIMG7）或 TIMA → PWM Mode 选 Edge-aligned → Desired PWM Frequency 填 20 kHz → 打开两个通道（CC0、CC1），各自选输出引脚 → Initial Duty Cycle 填 0%。</p>'),
    task: { kind: 'check', goal: '配出 20 kHz、占空比 30% 的 PWM（频率误差 < 1%，占空比误差 < 0.5%）。', fn: function (S, P) { var fck = 32e6 / (P.pre + 1), f = fck / (P.load + 1), d = P.inv ? P.cc / (P.load + 1) : (P.load + 1 - P.cc) / (P.load + 1); return Math.abs(f - 20000) < 200 && Math.abs(d - 0.3) < 0.005; } },
    hints: ['不预分频，32 MHz ÷ 20 kHz = 1600，LOAD = 1599。', '默认极性下，30% 占空比要 CC = 1600 × 0.7 = 1120。打开“输出反相”的话 CC = 480。'],
    ok: '<p>LOAD = 1599，CC = 1120（或反相时 480）。以后程序里都用“0~1600 的计数值”或“0~1000 的千分比”来表示占空比，在 setDuty() 里统一换算。</p>' },
  { sec: 'H 桥', title: 'H 桥和 TB6612：正转、反转、刹车', stage: 'chart', chart: CH_HB, P: { mode: 0 }, ctrls: [{ sel: 'mode', l: '状态', v: 0, opts: HBM.map(function (m, i) { return [i, m[0]]; }) }],
    body: '<p>PWM 只能调“多快”，换方向要靠 <b>H 桥</b>：四个开关管围着电机排成字母 H。对角的两个管子导通，电流从左往右流，电机正转；换另一对角，电流反过来，电机反转。</p>' +
      '<p><b>TB6612FNG</b> 是一片双 H 桥芯片，一片驱动两个电机，电机电压最高 15 V，每路连续电流约 1.2 A（峰值 3.2 A），PWM 最高 100 kHz。每个电机用三根线控制：</p>' +
      TBL(['AIN1', 'AIN2', 'PWMA', '结果'], [['1', '0', 'PWM', '正转，速度由占空比决定'], ['0', '1', 'PWM', '反转'], ['1', '1', '任意', '短路刹车：很快停下'], ['0', '0', 'PWM', '停止（滑行）'], ['STBY = 0', '', '', '整片待机，全部关闭']]) +
      '<p>所以一个电机要占 2 个普通 GPIO（方向）+ 1 个 PWM 通道。两个电机一共 4 个 GPIO + 2 路 PWM + 1 个 STBY。</p>' +
      PIT(['电机线接反了：一个轮子往前、一个往后，车原地打转。不用改线，在程序里把那个电机的方向取反就行。', 'TB6612 的 VM（电机电源）和 VCC（逻辑电源 3.3 V）是两个脚，别把 12 V 接到 VCC 上。', '电机电流超过 TB6612 的能力（大电机堵转能到 3 A 以上）会过热保护。用大电机就换 DRV8870、AT8236 这类大电流驱动。']),
    task: { kind: 'quiz', q: '小车到了终点要立刻停住，不要往前滑。AIN1、AIN2 应该给：', opts: ['0、0', '1、1', '1、0，PWM 给 0', '把 STBY 拉低'], ans: 1, why: ['那是滑行，车会靠惯性往前溜一段。', '', 'PWM 为 0 时等于断开，也是滑行。', '待机也是全部关断，和滑行一样。'] },
    ok: '<p>短路刹车：电机两端被下面两个管子接在一起，转动产生的反电动势形成很大的电流，产生制动力矩。电赛里“在 B 点停车”就用它。</p>' },
  { sec: 'PWM', title: 'PWM 频率选多少', stage: 'chart', chart: CH_RIPPLE, P: { f: 1000 }, ctrls: [{ s: 'f', l: 'PWM 频率', min: 500, max: 80000, step: 500, v: 1000, f: function (v) { return (v / 1000).toFixed(1) + ' kHz'; } }],
    body: '<p>占空比决定平均电压，那频率随便选吗？右边看看电机线圈里的电流。电机线圈是电感，电流不能突变：开的时候慢慢涨，关的时候慢慢落。</p>' +
      '<ul><li><b>频率太低</b>（1 kHz）：每次“开”的时间太长，电流涨落很大（纹波大），电机发热、转矩一抖一抖；而且 1~15 kHz 在人耳听得见的范围，电机会“吱吱”叫。</li><li><b>频率太高</b>（> 50 kHz）：每次开关管子都要损耗一点能量，开关越频繁越热；TB6612 这类驱动也有频率上限。</li></ul>' +
      '<p>所以小车常用 <b>10~20 kHz</b>。线圈的电感 L 和电阻 R 决定了电流的“反应时间” τ = L/R（这里约 0.2 ms），PWM 周期要比它短得多，电流才平滑。</p>',
    task: { kind: 'check', goal: '选一个频率：电流纹波 < 10%、听不到啸叫、开关损耗不过高（≤ 30 kHz）。', fn: function (S, P) { return ripple(P.f, .5).pp < 0.1 && P.f >= 16000 && P.f <= 30000; } },
    ok: '<p>16~30 kHz 都合适，20 kHz 是最常见的选择。</p>' },
  { sec: '死区', title: '死区：给了油门却不动', stage: 'chart', chart: CH_DZ, P: { dz: 7, comp: 0 }, ctrls: [sl('dz', '死区大小', 0, 20, 1, 7, function (v) { return v + '%'; }), tg('comp', '死区补偿', 0)],
    body: '<p>把占空比从 0 慢慢往上加，电机并不是马上转：要到 5~10% 左右才突然开始转。这是因为减速箱和轴承有<b>静摩擦</b>，力矩小于它就转不动。这段“给了也不动”的区间叫<b>死区</b>。</p>' +
      '<p>死区对后面的 PID 很不友好：低速时 PID 输出慢慢涨，涨到死区之前轮子一直不动，积分越攒越多；一越过死区，轮子猛地一冲。</p>' +
      DEF('死区补偿', '<p>测出死区大小 D<sub>z</sub>，输出时把指令“挪”过去：实际占空比 = D<sub>z</sub> + 指令 × (1 − D<sub>z</sub>)（指令为 0 时就给 0）。这样指令一离开 0，电机就刚好开始转，指令和转速成正比。</p>') +
      '<p>怎么测 D<sub>z</sub>：把车架空，占空比从 0 每次加 0.5%，看轮子什么时候开始连续转。左右轮分别测，一般会差一两个百分点。</p>',
    task: { kind: 'check', goal: '打开死区补偿，看看曲线变成什么样。', fn: function (S, P) { return !!P.comp; } },
    ok: '<p>补偿后曲线过原点、几乎是直线。注意死区会随电池电压、地面、负载变化，补偿不必追求精确，补掉大部分就够了，剩下的交给 PID 的积分。</p>' },
  { sec: '跑偏', title: '动手：手动补偿能让车走直吗', stage: 'chart', chart: CH_OPEN, anim: true, P: { d: 0.5, gR: 0.94, vb: 12, trim: 0 },
    ctrls: [sl('trim', '右轮多给的占空比', -0.1, 0.1, .001, 0, function (v) { return (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%'; }), sl('d', '左轮占空比', .2, .9, .05, .5, function (v) { return Math.round(v * 100) + '%'; }), sl('vb', '电池电压', 10.5, 12.6, .1, 12, function (v) { return v.toFixed(1) + ' V'; })],
    body: '<p>回到开篇的问题。右轮弱，那就给右轮多一点占空比，叫<b>开环补偿</b>。</p>' +
      '<p>转弯半径可以这样算：两轮速度 v<sub>L</sub>、v<sub>R</sub>，轮距 b，车绕一个圆心转，<b>R = (b/2) × (v<sub>L</sub> + v<sub>R</sub>) / (v<sub>L</sub> − v<sub>R</sub>)</b>。速度差 6%，轮距 15 cm，转弯半径约 2.4 米——跑 3 米就偏出去几十厘米。</p>' +
      '<p>先在 50% 占空比、12 V 下调好补偿，让车走直。然后<b>改一下电池电压或速度</b>，看看补偿还管不管用。</p>',
    task: { kind: 'check', goal: '调右轮补偿，让车 3 秒后车头偏差 < 1°（保持左轮 50%、电池 12 V）。', fn: function (S, P) { return Math.abs(P.d - .5) < .01 && Math.abs(P.vb - 12) < .05 && Math.abs(openStat(openRun(P)).dth) < 1; } },
    hints: ['右轮弱 6%：电机速度 ∝（占空比 − 死区），所以要补的不止 6% × 50%。试试 +3% 附近。'],
    ok: '<p>调好了。现在把电池拉到 11.0 V，或者把速度改成 80%：车又偏了。死区补偿和比例补偿在不同电压、不同速度下需要的量不一样，地面一变也会变。</p><p><b>开环补偿只能在一个工况下凑准</b>。要在所有情况下都让两个轮子一样快，得知道它们实际转多快，然后自动纠正——这就需要测速。</p>' },
  { sec: '代码', title: '可以直接用的电机驱动代码', read: true, stage: 'chart', chart: CH_HB, P: { mode: 0 },
    body: '<p>把这一章的东西封装成两个函数：<code>Motor_Init()</code> 和 <code>Motor_Set(left, right)</code>。上层（PID）只管给 −1000 ~ 1000 的数，方向、死区、PWM 换算全在这里处理。</p>' + CODE('motor.c', C2_MOTOR, '第一次上电请把车架空（轮子离地），先 Motor_Set(200, 200) 看两个轮子是不是都往前转、平均电压对不对，再落地。') +
      '<h3>接线速查</h3>' + TBL(['TB6612', '接到', '说明'], [['VM', '电池 + （经开关）', '电机电源，7~12 V'], ['VCC', '3.3 V', '逻辑电源'], ['GND', '电池 −、单片机 GND', '<b>一定要共地</b>'], ['PWMA / PWMB', 'PWM 输出引脚', '20 kHz'], ['AIN1/AIN2/BIN1/BIN2', '4 个 GPIO', '方向'], ['STBY', '1 个 GPIO 或直接接 3.3 V', '高电平工作'], ['AO1/AO2、BO1/BO2', '左、右电机', '电机线，接反了在程序里取反']]) },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('12 V 电池，占空比 35%，电机两端平均电压多少伏？', 4.2, 0.05, 'V', '12 × 0.35 = 4.2 V。'),
     num('计数时钟 32 MHz，要 16 kHz 的 PWM，LOAD 填多少？', 1999, 0.5, '', '32,000,000 ÷ 16,000 = 2000，LOAD = 1999。'),
     opt('TB6612 的 AIN1 = 0、AIN2 = 1，PWMA = 60%，电机：', ['正转 60%', '反转 60%', '刹车', '停止'], 1, '方向由 AIN1、AIN2 决定，速度由 PWMA 决定。', ['方向反了。', '', '刹车要 1、1。', '停止要 0、0。']),
     num('轮距 15 cm，左轮 50 cm/s、右轮 47 cm/s，转弯半径多少 cm？（保留整数）', 243, 3, 'cm', 'R = 7.5 × 97 ÷ 3 ≈ 243 cm。'),
     opt('PWM 频率选 2 kHz 会怎样？', ['电机不转', '能转，但电机啸叫、电流纹波大、发热', '烧坏 TB6612', '和 20 kHz 没区别'], 1, '低频 PWM 能工作，但体验很差。', ['能转。', '', '不会烧。', '有区别。'])],
    '<p>到这里，你能让小车前进、后退、转弯、刹车，也知道了开环控制的极限。</p>', CH_DZ, { P: { dz: 7, comp: 1 } }),
  summaryStep(CH_OPEN, ['PWM：开关飞快地开合，电机感受到平均电压 = 电源 × 占空比。', '定时器出 PWM：频率 = 计数时钟 ÷ (LOAD+1)，改 CC 改占空比；注意 CC 和占空比的方向，封装后上电先量。', 'H 桥换方向；TB6612：IN1/IN2 定方向（1/1 刹车，0/0 滑行），PWM 定速度，STBY 使能。', 'PWM 频率 10~20 kHz：太低啸叫、纹波大，太高开关损耗大。', '电机有死区（5~10%），做死区补偿让指令和转速成正比。', '同样的占空比两轮转速不同，开环补偿只在一个工况下准；要靠测速闭环。'],
    ['TB6612FNG 数据手册（东芝）：真值表、最大额定值。', 'MSPM0 SDK 例程：timx_timer_mode_pwm_edge_sleep、timx_timer_mode_pwm_dual_edge。', 'TI 应用笔记 “Brushed DC Motor Control” 系列：H 桥、电流纹波和 PWM 频率的权衡。'], { d: .5, gR: .94, vb: 11, trim: 0.03 },
    '<p>要自动纠正，先得知道轮子转多快。电机尾部的霍尔编码器每转一圈输出几百个脉冲，单片机怎么数它、怎么判断正反转？数出来的数怎么变成 cm/s？更关键的是：<b>每隔多久数一次</b>——数得太勤，速度一跳一跳；数得太慢，又反应迟钝。</p>')
] });
