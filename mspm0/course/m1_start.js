/* ===================== 第 1 章 · 认识 MSPM0：选板、环境、点灯 ===================== */
/* 小车结构图：hl 选中第几章的模块 */
var MODS = [
  { k: 'mcu', t: 'MSPM0G3507\n主控', x: .5, y: .5, ch: [1, 2, 3, 4, 5, 6, 7, 8] },
  { k: 'bat', t: '3S 锂电池\n11.1 V', x: .12, y: .14, ch: [2] },
  { k: 'pwr', t: '稳压\n12→5→3.3 V', x: .37, y: .14, ch: [1, 2] },
  { k: 'drv', t: 'TB6612\n电机驱动', x: .2, y: .5, ch: [2] },
  { k: 'mot', t: '左右减速电机\n+ 霍尔编码器', x: .2, y: .86, ch: [2, 3, 4] },
  { k: 'gry', t: '8 路灰度\n传感器', x: .82, y: .14, ch: [5] },
  { k: 'imu', t: '陀螺仪\nMPU6050 / JY61P', x: .85, y: .5, ch: [6] },
  { k: 'cam', t: '摄像头\nOpenMV / K230', x: .8, y: .86, ch: [7] },
  { k: 'ui', t: 'OLED · 按键\n蜂鸣器 · LED', x: .5, y: .88, ch: [1, 8] }
];
var LINKS = [['bat', 'pwr', '电源'], ['pwr', 'mcu', '3.3 V'], ['bat', 'drv', 'VM 电机电源'], ['mcu', 'drv', 'PWM ×2 + 方向 ×4'], ['drv', 'mot', '电机线'], ['mot', 'mcu', '编码器 A/B ×2'], ['gry', 'mcu', '8 根 GPIO（或 I²C）'], ['imu', 'mcu', 'I²C / UART'], ['cam', 'mcu', 'UART'], ['ui', 'mcu', 'I²C · GPIO']];
var CH_CARMAP = function (g, W, H, P) {
  var pos = {}, bw = Math.min(150, W * 0.2), bh = 50;
  MODS.forEach(function (m) { pos[m.k] = [20 + m.x * (W - 40), 20 + m.y * (H - 70)]; });
  LINKS.forEach(function (l) { var a = pos[l[0]], b = pos[l[1]], on = P.hl === 0 || MODS.filter(function (m) { return m.k === l[0] || m.k === l[1]; }).every(function (m) { return m.ch.indexOf(P.hl) >= 0; }); g.globalAlpha = on ? 1 : .25; g.strokeStyle = on ? col('accent') : col('border'); g.lineWidth = on ? 2.5 : 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); if (on && P.hl) txt(g, l[2], (a[0] + b[0]) / 2 + 4, (a[1] + b[1]) / 2 - 4, { size: 11, c: col('text-muted') }); g.globalAlpha = 1; });
  MODS.forEach(function (m) { var p = pos[m.k], on = P.hl === 0 || m.ch.indexOf(P.hl) >= 0; g.globalAlpha = on ? 1 : .3; box(g, p[0] - bw / 2, p[1] - bh / 2, bw, bh, m.k === 'mcu' ? col('accent') : col('surface-2'), on ? col('accent') : col('border'), m.t, { tc: m.k === 'mcu' ? '#fff' : col('text'), size: 12.5, b: m.k === 'mcu' }); g.globalAlpha = 1; });
  txt(g, P.hl ? '高亮：第 ' + P.hl + ' 章「' + ACTS[P.hl - 1].t + '」用到的模块和连线' : '一辆电赛小车的组成。用下面的选项看每一章会用到哪些模块', 10, H - 12, { c: col('text-muted') });
};
/* 运算开销（量级） */
var CYC = [['int32 加减', 1, 1], ['int32 乘', 1, 1], ['int32 除', 40, 8], ['float 加', 60, 60], ['float 乘', 50, 50], ['float 除', 120, 120], ['sqrtf', 400, 30], ['sinf', 900, 60]];
var CH_CYC = function (g, W, H, P) {
  var L = 110, R = W - 70, T = 24, rowh = Math.min(56, (H - 80) / CYC.length), mx = Math.log10(1000);
  txt(g, '一次运算大约要多少个时钟周期（Cortex-M0+，对数坐标，量级参考）', 10, 16, { b: 1 });
  CYC.forEach(function (c, i) {
    var v = P.acc ? c[2] : c[1], y = T + 10 + i * rowh, w = Math.max(2, Math.log10(Math.max(1, v)) / mx * (R - L));
    txt(g, c[0], L - 8, y + rowh * .55, { al: 'right' });
    g.fillStyle = v <= 2 ? col('i') : v < 100 ? col('v') : col('j'); g.fillRect(L, y + 4, Math.max(w, 3), rowh - 10);
    txt(g, '~' + v, L + Math.max(w, 3) + 6, y + rowh * .55, { c: col('text-muted') });
  });
  var us = function (cy) { return (cy / 80).toFixed(cy < 80 ? 2 : 1); };
  txt(g, P.acc ? '打开了 MATHACL 数学加速器 / 换成定点数：除法、开方、三角函数便宜了很多' : '80 MHz 下，一次 float 除法约 ' + us(120) + ' μs，sinf 约 ' + us(900) + ' μs。10 ms 的控制周期里，算几百次都不是问题', 10, H - 12, { c: col('text-muted') });
};
/* 预算 */
var BUD = {
  board: [['LP-MSPM0G3507 LaunchPad', 110], ['立创·地猛星 MSPM0G3507 核心板 + DAPLink', 70], ['LaunchPad 学 + 核心板上车', 180]],
  gyro: [['MPU6050 模块（自己积分）', 10], ['JY61P 串口姿态模块（自带解算）', 55], ['不装（只巡线）', 0]],
  frame: [['亚克力底盘 + 2 个 JGB37-520 编码器电机', 120], ['铝合金底盘 + MG513 编码器电机', 230]]
};
var BUD_FIX = [['TB6612 驱动模块', 12], ['8 路灰度传感器', 60], ['3S 锂电池 + 充电器', 90], ['降压模块 ×2', 20], ['OLED · 蜂鸣器 · 按键 · 杜邦线', 30]];
function budItems(P) { return [BUD.board[P.board], BUD.frame[P.frame], BUD.gyro[P.gyro]].concat(BUD_FIX); }
var CH_BUDGET = function (g, W, H, P) {
  var it = budItems(P), tot = it.reduce(function (a, b) { return a + b[1]; }, 0), L = Math.min(300, W * 0.45), R = W - 70, rh = Math.min(50, (H - 70) / it.length), mx = 250;
  txt(g, '一辆入门小车的大致花费（元，淘宝价量级，2025 年前后）', 10, 18, { b: 1 });
  it.forEach(function (x, i) { var y = 30 + i * rh, w = x[1] / mx * (R - L); txt(g, x[0], L - 8, y + rh * .6, { al: 'right', size: 12.5 }); g.fillStyle = i < 3 ? col('accent') : col('text-muted'); g.globalAlpha = i < 3 ? 1 : .5; g.fillRect(L, y + 5, Math.max(2, w), rh - 10); g.globalAlpha = 1; txt(g, x[1] + '', L + w + 6, y + rh * .6, { c: col('text-muted') }); });
  txt(g, '合计约 ' + tot + ' 元' + (P.gyro === 2 ? '（2024H 的直线段没有线，不装陀螺仪做不了）' : ''), 10, H - 12, { b: 1, c: tot <= 500 ? col('i') : col('warn') });
};
/* 开发流程 */
var FLOW = [['SysConfig', '图形界面里选引脚、\n配时钟、定时器、串口'], ['生成代码', 'ti_msp_dl_config.c/.h\n（别手改）'], ['main.c 等', '你写的逻辑\n调用 DriverLib'], ['编译', 'TI Arm Clang\n或 Keil ArmClang'], ['.out / .hex', '可执行文件'], ['下载调试', 'XDS110（LaunchPad 自带）\n或 DAPLink / J-Link（SWD）'], ['MSPM0', '芯片跑起来']];
var CH_FLOW = function (g, W, H, P) {
  var n = FLOW.length, wide = W > 760, bw = wide ? (W - 30) / n - 12 : Math.min(260, W - 40), bh = wide ? 90 : (H - 50) / n - 12;
  FLOW.forEach(function (f, i) {
    var x = wide ? 15 + i * (bw + 12) : (W - bw) / 2, y = wide ? H / 2 - 60 : 10 + i * (bh + 12), on = P.st === 0 || P.st === i + 1;
    g.globalAlpha = on ? 1 : .35; box(g, x, y, bw, bh, i === 0 || i === 1 ? 'rgba(14,116,144,.14)' : col('surface-2'), on ? col('accent') : col('border'), '', {});
    txt(g, f[0], x + bw / 2, y + (wide ? 24 : bh * .35), { al: 'center', b: 1 }); f[1].split('\n').forEach(function (l, k) { txt(g, l, x + bw / 2, y + (wide ? 46 : bh * .35 + 18) + k * 15, { al: 'center', size: 11.5, c: col('text-muted') }); });
    g.globalAlpha = 1;
    if (i < n - 1) { if (wide) arrow(g, x + bw + 1, y + bh / 2, x + bw + 11, y + bh / 2, col('text-muted'), 1.5); else arrow(g, x + bw / 2, y + bh + 1, x + bw / 2, y + bh + 11, col('text-muted'), 1.5); }
  });
  if (wide) txt(g, 'SysConfig 改了配置要重新生成，生成的文件会被覆盖：所以只在 main.c 和自己的 .c 文件里写代码', 15, H / 2 + 60, { c: col('text-muted') });
};
/* 点灯 */
var CH_BLINK = function (g, W, H, P) {
  var f = P.mclk * 1e6, half = P.dly / f, per = 2 * half, t = (performance.now() / 1000) % 1e4, on = Math.floor(t / half) % 2 === 0;
  var cx = W * 0.22, cy = H * 0.38, r = Math.min(60, W * 0.08);
  g.fillStyle = on ? '#ef4444' : '#5b1d1d'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); if (on) { g.fillStyle = 'rgba(239,68,68,.25)'; g.beginPath(); g.arc(cx, cy, r * 1.7, 0, 7); g.fill(); }
  txt(g, 'LED1', cx, cy + r + 24, { al: 'center', c: col('text-muted') });
  var b = { x: W * 0.42, y: 20, w: W * 0.56, h: H * 0.6 }, xs = [], ys = [], T = 2;
  for (var i = 0; i <= 800; i++) { var tt = i / 800 * T; xs.push(tt); ys.push(Math.floor(tt / half) % 2 === 0 ? 3.3 : 0); }
  plot(g, b, [{ x: xs, y: ys, c: col('j'), w: 2 }], { x0: 0, x1: T, y0: -0.4, y1: 4, xl: '时间 / s', yl: '引脚电压 / V', title: '引脚波形（2 秒）' });
  txt(g, 'delay_cycles(' + P.dly.toLocaleString() + ') 在 ' + P.mclk + ' MHz 下 = ' + (half * 1000).toFixed(0) + ' ms', 10, H - 56, { b: 1 });
  txt(g, '每次翻转等 ' + (half * 1000).toFixed(0) + ' ms → 亮灭一个周期 ' + (per * 1000).toFixed(0) + ' ms → 闪烁频率 ' + (1 / per).toFixed(2) + ' Hz', 10, H - 32);
  txt(g, '（delay_cycles 是空转：等的时候 CPU 什么都干不了）', 10, H - 10, { c: col('text-muted') });
};
/* 时钟树 */
var CH_CLK = function (g, W, H, P) {
  var src = [['SYSOSC', '内部 32 MHz', 32], ['SYSPLL', '倍频到 80 MHz', 80], ['HFXT', '外部晶振 4–48 MHz', 40]], s = src[P.src];
  var x0 = 20, bw = Math.min(180, W * 0.22), bh = 64, y0 = Math.max(30, H * 0.22);
  src.forEach(function (q, i) { box(g, x0, y0 + i * (bh + 14), bw, bh, i === P.src ? col('accent') : col('surface-2'), col('border'), q[0] + '\n' + q[1], { tc: i === P.src ? '#fff' : col('text'), size: 12 }); });
  var mx = x0 + bw + 50, my = y0 + bh + 7;
  arrow(g, x0 + bw + 4, y0 + P.src * (bh + 14) + bh / 2, mx - 4, my + bh / 2, col('accent'), 2);
  box(g, mx, my, bw, bh, col('surface-2'), col('accent'), 'MCLK\n' + s[2] + ' MHz（CPU）', { size: 12.5, b: 1 });
  var ul = Math.min(40, s[2]), outs = [['CPU · 内存', 'MCLK ' + s[2] + ' MHz'], ['BUSCLK（PD1 外设：TIMA、SPI、UART0…）', s[2] + ' MHz'], ['ULPCLK（PD0 外设：TIMG0/G8、UART1…）', ul + ' MHz（最高 40）'], ['LFCLK', '32.768 kHz（低功耗计时）']];
  var ox = mx + bw + 50; outs.forEach(function (o, i) { var y = y0 - 10 + i * 62; arrow(g, mx + bw + 4, my + bh / 2, ox - 4, y + 16, col('text-muted'), 1.3); txt(g, o[0], ox, y + 12, { size: 12.5 }); txt(g, o[1], ox, y + 28, { size: 12, c: col('accent'), b: 1 }); });
  txt(g, P.src === 1 ? '用 PLL 跑 80 MHz：算得快，但要注意 Flash 等待周期（SysConfig 会自动配）' : P.src === 0 ? '上电默认：SYSOSC 32 MHz，精度约 ±1%，做小车完全够用' : '外部晶振：精度高（ppm 级），做 CAN、精确计时才需要', 10, H - 12, { c: col('text-muted') });
  txt(g, '名字和分组以 G3507 数据手册的时钟章节为准；SysConfig 的 SYSCTL 页会把这些频率算好显示出来', 10, H - 32, { size: 11.5, c: col('text-muted') });
};
/* 按键抖动 */
var BOUNCE = (function () { var r = rng(5), ev = []; function b(t0, to) { var t = t0, s = to; for (var k = 0; k < 7; k++) { ev.push([t, s]); t += 0.3 + r() * 2.6; s = 1 - s; } ev.push([t, to]); } b(40, 0); b(150, 1); b(230, 0); b(330, 1); ev.sort(function (a, c) { return a[0] - c[0]; }); return ev; })();
function rawAt(t) { var v = 1; for (var i = 0; i < BOUNCE.length; i++) { if (BOUNCE[i][0] <= t) v = BOUNCE[i][1]; else break; } return v; }
function debounce(T) { var st = 1, cnt = 0, same = 0, prev = 1, out = [], n = 0; for (var t = 0; t <= 400; t += 1) { var r = rawAt(t); if (r === prev) same++; else same = 0; prev = r; if (T === 0) { if (r !== st) { st = r; if (!st) n++; } } else if (same >= T && r !== st) { st = r; if (!st) n++; } out.push(st); } return { out: out, n: n }; }
var CH_BOUNCE = function (g, W, H, P) {
  var xs = [], raw = [], d = debounce(P.db); for (var t = 0; t <= 400; t += 0.1) { xs.push(t); raw.push(rawAt(t) * 3.3); }
  var xs2 = []; for (var k = 0; k <= 400; k++) xs2.push(k);
  var h = (H - 60) / 2;
  plot(g, { x: 6, y: 4, w: W - 12, h: h }, [{ x: xs, y: raw, c: col('j'), w: 1.5 }], { x0: 0, x1: 400, y0: -.4, y1: 4, yl: 'V', title: '引脚上真实的电平（按了 2 次，每次按下、松开都抖几下）' });
  plot(g, { x: 6, y: 8 + h, w: W - 12, h: h }, [{ x: xs2, y: d.out.map(function (v) { return v * 3.3; }), c: col('k'), w: 2, step: true }], { x0: 0, x1: 400, y0: -.4, y1: 4, xl: '时间 / ms', yl: 'V', title: '消抖后（电平稳定 ' + P.db + ' ms 才承认）' });
  txt(g, '程序数到的按下次数：' + d.n + (d.n === 2 ? '  ✓ 正好 2 次' : d.n > 2 ? '  ✗ 抖动被当成了好几次按下' : '  ✗ 漏了'), 10, H - 12, { b: 1, c: d.n === 2 ? col('i') : col('j') });
};
/* 定时器 */
var CH_TIMER = function (g, W, H, P) {
  var fck = 32e6 / (P.div) / (P.pre + 1), per = (P.load + 1) / fck, xs = [], ys = [], T = 0.03;
  for (var i = 0; i <= 1200; i++) { var t = i / 1200 * T, ph = (t % per) / per; xs.push(t * 1000); ys.push(P.load * (1 - ph)); }
  var b = { x: 6, y: 4, w: W - 12, h: H - 64 }, Q = plot(g, b, [{ x: xs, y: ys, c: col('accent'), w: 2 }], { x0: 0, x1: T * 1000, y0: 0, y1: Math.max(P.load * 1.1, 10), xl: '时间 / ms', yl: '计数值', title: '向下计数：从 LOAD 数到 0，到 0 就进一次中断、重装 LOAD' });
  for (var k = per; k < T; k += per) { var px = Q.X(k * 1000); g.fillStyle = col('j'); g.beginPath(); g.arc(px, Q.B - 4, 4, 0, 7); g.fill(); }
  txt(g, '计数时钟 = 32 MHz ÷ ' + P.div + ' ÷ (' + P.pre + '+1) = ' + (fck >= 1e6 ? (fck / 1e6).toFixed(3) + ' MHz' : (fck / 1e3).toFixed(2) + ' kHz') + '；周期 = (' + P.load + '+1) ÷ 计数时钟 = ' + (per * 1000).toFixed(3) + ' ms', 10, H - 34, { b: 1 });
  txt(g, '红点：每次进中断的时刻（控制程序就在这里跑一遍）。TIMG 是 16 位计数器，LOAD 最大 65535', 10, H - 12, { c: col('text-muted') });
};

var C1_BLINK = `#include "ti_msp_dl_config.h"   // SysConfig 生成的头文件

int main(void)
{
    SYSCFG_DL_init();              // 按 SysConfig 的配置初始化时钟、引脚、外设

    while (1) {
        DL_GPIO_togglePins(GPIO_LEDS_PORT, GPIO_LEDS_USER_LED_1_PIN);
        delay_cycles(8000000);     // 32 MHz 下等 0.25 s
    }
}`;
var C1_KEY = `#include "ti_msp_dl_config.h"

volatile uint8_t  key_raw_last = 1;   // 按键接地，按下为 0
volatile uint8_t  key_state    = 1;   // 消抖后的状态
volatile uint8_t  key_same     = 0;   // 已经稳定了多少个 1 ms
volatile uint32_t key_presses  = 0;

/* 每 1 ms 调用一次（放在定时器中断里） */
void key_scan_1ms(void)
{
    uint8_t raw = DL_GPIO_readPins(GPIO_KEYS_PORT, GPIO_KEYS_K1_PIN) ? 1 : 0;
    if (raw == key_raw_last) { if (key_same < 255) key_same++; }
    else                     { key_same = 0; key_raw_last = raw; }

    if (key_same >= 10 && raw != key_state) {   // 稳定 10 ms 才承认
        key_state = raw;
        if (key_state == 0) key_presses++;       // 承认一次“按下”
    }
}`;
var C1_TIMER = `#include "ti_msp_dl_config.h"

volatile uint32_t tick_ms = 0;
volatile uint8_t  ctrl_flag = 0;

int main(void)
{
    SYSCFG_DL_init();
    NVIC_EnableIRQ(TIMER_0_INST_INT_IRQN);   // 打开这个定时器的中断
    DL_TimerG_startCounter(TIMER_0_INST);    // 开始计数

    while (1) {
        if (ctrl_flag) {          // 10 ms 到了
            ctrl_flag = 0;
            // control_10ms();    // 读编码器、算 PID、改 PWM……后面几章往这里加
        }
        // 不急的事放这里：刷新 OLED、处理串口命令
    }
}

/* SysConfig：TIMER_0 选 TIMG0，周期模式 Periodic，周期 1 ms，打开 Zero 事件中断 */
void TIMER_0_INST_IRQHandler(void)
{
    switch (DL_TimerG_getPendingInterrupt(TIMER_0_INST)) {
        case DL_TIMER_IIDX_ZERO:
            tick_ms++;
            // key_scan_1ms();
            if (tick_ms % 10 == 0) ctrl_flag = 1;
            break;
        default:
            break;
    }
}`;

CHAPTERS.push({ id: 'm1', title: '认识 MSPM0：选板、环境、点灯', tags: 'emb,dig', sum: '电赛小车由哪些模块组成；MSPM0G3507 的本事和短板；买哪块板、预算多少；CCS Theia / SysConfig / Keil 三件套；点灯、时钟、按键消抖、定时中断——后面每一章的控制程序都跑在这个 10 ms 的心跳里。', steps: [
  { sec: '开篇', title: '一辆电赛小车由什么组成', read: true, stage: 'chart', chart: CH_CARMAP, P: { hl: 0 },
    ctrls: [{ sel: 'hl', l: '高亮', v: 0, opts: [[0, '全部']].concat(ACTS.map(function (a, i) { return [i + 1, '第 ' + (i + 1) + ' 章 · ' + a.t]; })) }],
    body: ROAD('m1') +
      '<p>2024 年电赛 H 题“自动行驶小车”和 2025 年的小车类题目，都规定<b>主控必须用 TI 的 MSPM0 系列单片机</b>。这对很多队伍是个新情况：以前大家熟悉 STM32，网上的教程也大都是 STM32 的。好消息是，小车要用到的东西和单片机型号关系不大：PWM、编码器、定时中断、串口、I²C，换一颗芯片只是换一套函数名。</p>' +
      '<p>右边是一辆典型的电赛小车。它的工作可以分成三层：</p>' +
      '<ul><li><b>执行</b>：电池 → 电机驱动 → 两个带编码器的减速电机。左右轮转速不同，车就转弯（这叫<b>差速</b>）。</li><li><b>感知</b>：编码器知道轮子转了多少；灰度传感器知道黑线在车头哪边；陀螺仪知道车头转了多少度；摄像头认出目标。</li><li><b>决策</b>：MSPM0 每 10 毫秒读一遍所有传感器，算出两个轮子该转多快，再改 PWM。</li></ul>' +
      '<p>这门课按“缺什么学什么”的顺序走：先让芯片跑起来，再让轮子转，再量出转速、控住转速，然后沿线走、守住方向、接上摄像头，最后跑完一整道真题。用上面的选项看看每一章会用到哪些模块。</p>' +
      NOTE('课程假设你会一点 C 语言（变量、函数、数组、结构体），不需要用过单片机。用过 STM32 或 Arduino 的同学可以快速翻过第 1 章的概念部分，重点看 SysConfig 和 DriverLib 的写法。') },
  { sec: '芯片', title: 'MSPM0G3507 是颗什么芯片', stage: 'chart', chart: CH_CYC, P: { acc: 0 }, ctrls: [tg('acc', '用 MATHACL / 定点数', 0)],
    body: '<p>MSPM0 是 TI 在 2023 年推出的 Arm Cortex-M0+ 单片机家族，主打便宜、模拟外设丰富。电赛小车最常用的是 <b>MSPM0G3507</b>（G 系列里资源最多的一颗）：</p>' +
      TBL(['项目', 'MSPM0G3507', '对比：STM32F103C8'], [['内核', 'Cortex-M0+，最高 80 MHz', 'Cortex-M3，72 MHz'], ['Flash / RAM', '128 KB / 32 KB', '64 KB / 20 KB'], ['硬件浮点', '<b>没有</b>（有 MATHACL 数学加速器）', '没有'], ['ADC', '2 个 12 位，最快 4 Msps', '2 个 12 位，1 Msps'], ['定时器', 'TIMA ×2（高级）、TIMG ×5 左右（通用）', 'TIM1 + TIM2~4'], ['串口 / I²C / SPI', 'UART ×4、I²C ×2、SPI ×2', 'USART ×3、I²C ×2、SPI ×2'], ['特色', '片上运放、比较器、DAC、CAN-FD', '—'], ['电压', '1.62–3.6 V', '2.0–3.6 V']]) +
      '<p>具体数量以数据手册为准（不同封装引出的外设不一样）。对小车来说，这些资源绰绰有余：两路 PWM、两个编码器、一个陀螺仪、一个摄像头串口，用不到它的一半。</p>' +
      DEF('Cortex-M0+ 的短板', '<p>M0+ 是 Arm 最精简的内核：<b>没有硬件除法指令，没有浮点单元</b>。整数除法和所有 float 运算都由编译器用一串指令“模拟”出来。右边是大致的代价：整数加乘 1 个周期，float 运算几十个周期，sinf 上千个周期。</p>') +
      '<p>听起来很慢？算一下：80 MHz 下 1000 个周期才 12.5 μs。一个控制周期 10 ms 里，就算算 200 次 sinf 也只占 25%。所以<b>小车上放心用 float</b>，只要别在 1 kHz 以上的中断里做大量三角函数就行。</p>' +
      NOTE('打开右边的开关看看：G3507 带的 MATHACL 数学加速器能硬件算除法、开方、三角函数（要通过 DriverLib 的 DL_MathACL 函数调用），用 IQmath 定点库也能快很多。入门阶段不需要它们。'),
    task: { kind: 'quiz', q: '在 MSPM0G3507 上写 PID，下面哪种做法最合理？', opts: ['必须全部改成整数运算，否则跑不动', '直接用 float，在 10 ms 的定时中断里算，没问题', '用 double 更精确', '把 PID 放到 while(1) 里尽量快地算'], ans: 1, why: ['10 ms 里算几个 PID 只要几十微秒，没必要。', '', 'double 在 M0+ 上比 float 还慢一倍多，精度也用不上。', '控制周期必须固定，PID 的 I、D 项都依赖固定的 dt。'] },
    ok: '<p>对。一个双轮小车每 10 ms 要算 2 个速度环 + 1 个方向环，总共不到 100 次 float 运算，几微秒就完了。<b>控制周期固定</b>比算得快重要得多，这是本章最后一步要讲的定时中断。</p>' },
  { sec: '选板', title: '买哪块板，预算多少', stage: 'chart', chart: CH_BUDGET, P: { board: 2, gyro: 1, frame: 0 },
    ctrls: [{ sel: 'board', l: '开发板', v: 2, opts: BUD.board.map(function (b, i) { return [i, b[0]]; }) }, { sel: 'frame', l: '底盘电机', v: 0, opts: BUD.frame.map(function (b, i) { return [i, b[0]]; }) }, { sel: 'gyro', l: '陀螺仪', v: 1, opts: BUD.gyro.map(function (b, i) { return [i, b[0]]; }) }],
    body: '<h3>开发板</h3>' +
      TBL(['板子', '优点', '缺点'], [['<b>LP-MSPM0G3507</b>（TI 官方 LaunchPad）', '板载 XDS110 调试器，插 USB 就能下载、单步调试、串口打印；SDK 例程直接对应它的引脚', '个头大，不适合直接装在小车上'], ['<b>立创·地猛星 MSPM0G3507</b> 等国产核心板', '小、便宜，引脚全部引出，有配套中文教程', '要另买 DAPLink 或 J-Link 下载器（SWD 接口）'], ['电赛小车套件里的主控板', '和底盘、驱动板配好了，接线少', '原理图、例程质量参差不齐，买之前看清楚资料']]) +
      '<p>推荐组合：<b>LaunchPad 用来学和调外设，核心板装车</b>。两块板芯片一样，代码几乎不用改，只改 SysConfig 里的引脚。</p>' +
      '<h3>底盘和传感器</h3><ul><li><b>电机</b>：带霍尔编码器的直流减速电机，例如 JGB37-520（12 V，减速比 1:30 左右）或 MG513。<b>一定要带编码器</b>，没有编码器就做不了速度环。</li><li><b>驱动</b>：TB6612FNG 模块，一片驱动两个电机，简单够用。</li><li><b>灰度</b>：8 路数字/模拟灰度传感器，比 5 路的分辨率高、过弯更稳。</li><li><b>陀螺仪</b>：MPU6050 便宜但要自己读原始数据、积分；JY61P 这类串口模块自带解算，直接输出角度，省事。</li><li><b>电池</b>：3S（11.1 V）或 2S（7.4 V）锂电池，加降压模块给单片机和传感器供 5 V / 3.3 V。</li></ul>' +
      PIT(['只买芯片最小系统板不买下载器：核心板一般没有板载调试器，没有 SWD 下载器就烧不进程序。', '电机不带编码器：开环小车每次电池电压不一样，跑出来的轨迹都不一样，调好的参数第二天就不能用了。', '电机电源和单片机共用一根细线到电池：电机启动瞬间电压掉下去，单片机复位。电机走粗线，单片机用独立降压模块，<b>两边共地</b>。']),
    task: { kind: 'quiz', q: '你要做 2024 年 H 题（场地上一半路段没有黑线）。右边哪个选项绝对不能选？', opts: ['开发板选 LaunchPad', '底盘选亚克力', '陀螺仪选“不装”', '电机选 MG513'], ans: 2, why: ['可以，只是装车不方便。', '亚克力底盘够用。', '', 'MG513 没问题。'] },
    ok: '<p>没有线的直线段，只能靠陀螺仪知道车头歪了没有。第 6 章专门讲这件事。</p>' },
  { sec: '环境', title: '开发环境三件套', stage: 'chart', chart: CH_FLOW, P: { st: 0 }, ctrls: [{ s: 'st', l: '看第几步', min: 0, max: 7, step: 1, v: 0, f: function (v) { return v ? FLOW[v - 1][0] : '全部'; } }],
    body: '<p>MSPM0 的开发工具由 TI 免费提供，有三样东西：</p>' +
      DEF('MSPM0 SDK', '<p>软件开发包。里面有 <b>DriverLib</b>（操作外设的函数库，函数名都是 <code>DL_</code> 开头）、几百个例程、各种中间件。装好以后例程在 <code>mspm0_sdk_x_xx/examples/nortos/LP_MSPM0G3507/</code> 下面。</p>') +
      DEF('SysConfig', '<p>图形化配置工具。在界面里选“我要一个 PWM，用 PB2 输出，频率 20 kHz”，它自动算好寄存器的值，生成 <code>ti_msp_dl_config.c</code> 和 <code>ti_msp_dl_config.h</code>。你在代码里用它生成的宏名字，比如 <code>PWM_0_INST</code>、<code>GPIO_LEDS_PORT</code>。</p>') +
      DEF('IDE：CCS Theia 或 Keil', '<p><b>CCS（Code Composer Studio）Theia</b> 是 TI 自己的 IDE，免费，内置 SysConfig，LaunchPad 插上就能调试，<b>推荐新手用</b>。<b>Keil MDK</b> 也支持 MSPM0（要装 MSPM0 的 DFP 包，SysConfig 作为外部工具调用），适合习惯 Keil 的同学。</p>') +
      '<p>右边是从配置到芯片跑起来的流程。最重要的规矩：<b>SysConfig 生成的文件不要手改</b>，下次重新生成会被覆盖。想改配置就回 SysConfig 里改。</p>' +
      ANA('点菜和做菜', '<p>SysConfig 是点菜单：你勾“要一个 10 ms 定时器”，后厨（生成的代码）就把寄存器配好。main.c 是你自己的灶台：拿着做好的菜（外设）做你的逻辑。你在菜单上划了一道菜，后厨会重做一份新的，你偷偷改过的那份就没了。</p>'),
    task: { kind: 'quiz', q: '你想把 PWM 频率从 20 kHz 改到 10 kHz，应该：', opts: ['打开 ti_msp_dl_config.c，把 LOAD 的数值改一下', '在 SysConfig 里改 PWM 频率，保存后重新编译', '在 main.c 里用 DL_Timer_setLoadValue 每次上电改一次', '换一个定时器'], ans: 1, why: ['能用，但下次 SysConfig 重新生成就被改回去了。', '', '能用，但配置分散在两个地方，以后谁也找不到。', '没必要。'] },
    ok: '<p>配置的事归 SysConfig，逻辑的事归你自己的代码。运行中需要动态改的（比如占空比）才在代码里调 DriverLib 函数。</p>' },
  { sec: '环境', title: '装环境、建第一个工程', read: true, stage: 'chart', chart: CH_FLOW, P: { st: 1 },
    body: '<h3>CCS Theia（推荐）</h3><ol><li>在 TI 官网下载 <b>Code Composer Studio</b>（20.x 版本就是 Theia 界面），安装时勾选 MSPM0 支持。</li><li>下载安装 <b>MSPM0 SDK</b>（安装 CCS 时也可以一起装）。</li><li>CCS 里 File → Import Project，选 SDK 里的 <code>examples/nortos/LP_MSPM0G3507/driverlib/empty</code>（空工程）或 <code>gpio_toggle_output</code>（点灯例程）。</li><li>双击工程里的 <code>.syscfg</code> 文件打开 SysConfig，配好外设，保存。</li><li>点锤子编译，点虫子下载调试。LaunchPad 通过板载 XDS110 自动识别。</li></ol>' +
      '<h3>Keil MDK</h3><ol><li>Pack Installer 里装 <b>MSPM0G1X0X_G3X0X_DFP</b>。</li><li>单独装 SysConfig，在 Keil 的 Tools 菜单里把它配成外部工具。</li><li>从 SDK 里打开 <code>keil</code> 子目录下的例程工程（SDK 例程同时提供 CCS、Keil、IAR、GCC 的工程）。</li><li>下载器选 CMSIS-DAP（DAPLink）或 J-Link。</li></ol>' +
      PIT(['工程路径里有中文或空格：编译器和 SysConfig 有时会报莫名其妙的错。放在 <code>D:\\mspm0\\car</code> 这样的纯英文路径下。', '核心板第一次下载失败：检查 SWDIO、SWCLK、GND、3.3V 四根线；有的板子需要按住复位再点下载。', 'SysConfig 版本和 SDK 版本不匹配：用 CCS 自带的就不会出问题；Keil 用户注意两者版本要对应。']) +
      NOTE('第一次建议直接导入 SDK 例程，而不是从零建工程：例程里的链接脚本、启动文件、编译选项都是配好的。改名字、加文件都比从零开始省事。') },
  { sec: '点灯', title: '动手：让 LED 2 Hz 闪烁', stage: 'chart', chart: CH_BLINK, anim: true, P: { dly: 16000000, mclk: 32 },
    ctrls: [sl('dly', 'delay_cycles 的参数', 1000000, 32000000, 1000000, 16000000, function (v) { return (v / 1e6) + ' M'; }), { sel: 'mclk', l: 'CPU 时钟 MCLK', v: 32, opts: [[32, '32 MHz（默认 SYSOSC）'], [80, '80 MHz（开 PLL）']] }],
    body: '<p>LaunchPad 上的 LED1 接在 PA0（具体以板子丝印和用户手册为准）。在 SysConfig 里加一个 GPIO 模块：组名 <code>GPIO_LEDS</code>，引脚名 <code>USER_LED_1</code>，方向 Output，引脚选 PA0。生成的宏名字是“组名_引脚名_PIN”：</p>' + CODE('main.c', C1_BLINK, '<code>DL_GPIO_togglePins</code> 把引脚翻转一下；<code>delay_cycles(n)</code> 空转 n 个 CPU 时钟。所以等待时间 = n ÷ MCLK。') +
      '<p>右边是这段程序的效果。LED 亮一次再灭一次是一个周期，要<b>翻转两次</b>。</p>',
    task: { kind: 'check', goal: '在 32 MHz 下，让 LED 以 2 Hz 闪烁（每秒亮灭 2 次）。', fn: function (S, P) { return Math.abs(P.mclk * 1e6 / P.dly / 2 - 2) < 0.01; } },
    hints: ['2 Hz → 周期 0.5 s → 每次翻转等 0.25 s。', '0.25 s × 32,000,000 = 8,000,000 个周期。'],
    ok: '<p>周期 = 2 × delay ÷ MCLK。再试试切到 80 MHz：同一个 delay_cycles 参数，灯会快 2.5 倍。<b>用延时数周期来计时，换了时钟就全错</b>——这也是为什么控制程序要用定时器中断，而不是 delay。</p>' },
  { sec: '时钟', title: '32 MHz 还是 80 MHz', stage: 'chart', chart: CH_CLK, P: { src: 0 }, ctrls: [{ sel: 'src', l: '时钟来源', v: 0, opts: [[0, 'SYSOSC 32 MHz'], [1, 'SYSPLL 80 MHz'], [2, 'HFXT 外部晶振']] }],
    body: '<p>单片机里每个部件都靠时钟“打拍子”。MSPM0 上电默认用内部振荡器 <b>SYSOSC（32 MHz）</b>，想跑满 80 MHz 就要打开<b>锁相环 SYSPLL</b> 把频率倍上去。</p>' +
      '<p>时钟分成几路：<b>MCLK</b> 给 CPU；外设按电源域分组，一部分跟着总线时钟走，一部分（低功耗域 PD0 里的外设）用 <b>ULPCLK</b>，最高 40 MHz。所以同一个定时器的计数时钟，可能和 CPU 时钟不一样。SysConfig 的 SYSCTL 页面会把每一路的实际频率算好显示给你，<b>配定时器、串口之前先看一眼</b>。</p>' +
      '<p>小车该用多少？32 MHz 已经够算所有控制；开到 80 MHz 的好处是摄像头数据处理、OLED 刷屏更快。SysConfig 的 SYSCTL 里勾选 “Use SYSPLL”，把 MCLK 源改成 SYSPLL 就行。</p>' +
      PIT(['改了 CPU 时钟，以为定时器周期会自动变：SysConfig 里定时器写的是“周期 10 ms”，它会按新时钟重新算 LOAD；但你手写的 <code>delay_cycles</code> 不会自动变。', '串口波特率在 80 MHz 和 32 MHz 下分频系数不同：一样交给 SysConfig 算，别手抄别人工程里的寄存器值。']),
    task: { kind: 'quiz', q: '开了 PLL，MCLK = 80 MHz。原来写的 delay_cycles(32000000) 现在等多久？', opts: ['1 s', '0.4 s', '2.5 s', '不变，SysConfig 会自动改'], ans: 1, why: ['那是 32 MHz 下的结果。', '', '反了：时钟快了，数同样的周期用的时间短。', 'delay_cycles 是数 CPU 周期的。'] },
    ok: '<p>32,000,000 ÷ 80,000,000 = 0.4 s。</p>' },
  { sec: '按键', title: '动手：按键消抖', stage: 'chart', chart: CH_BOUNCE, P: { db: 0 }, ctrls: [sl('db', '要求稳定多久', 0, 120, 1, 0, function (v) { return v + ' ms'; })],
    body: '<p>小车上要有按键选任务（第 8 章：按 1 次跑任务一，按 2 次跑任务二）。按键是两片金属碰在一起，碰上的那几毫秒会弹几下，引脚电平在 0 和 1 之间乱跳，这叫<b>抖动</b>。</p>' +
      '<p>右上是示波器看到的真实波形：按了 2 次，每次按下和松开都抖了几毫秒。如果程序“看到电平变成 0 就算按了一次”，会数出好多次。</p>' +
      DEF('消抖：稳定够久才承认', '<p>每 1 ms 看一次引脚。只有电平<b>连续保持了 T 毫秒</b>没变，才承认它的新状态。抖动的时候电平一直在变，计时器不停清零，自然不会被承认。</p>') +
      CODE('key.c', C1_KEY, '按键一端接引脚、一端接地，SysConfig 里引脚配成输入 + 内部上拉（Pull-Up），没按时读到 1，按下读到 0。') +
      NOTE('也可以用 GPIO 下降沿中断：按下瞬间触发，响应最快。但抖动会让中断连着进好几次，中断里还是要做时间判断。小车按键对响应速度没要求，定时扫描最省心。'),
    task: { kind: 'check', goal: '调“要求稳定多久”，让程序正好数出 2 次按下，同时稳定时间不超过 50 ms（太长了按键会感觉迟钝）。', fn: function (S, P) { return debounce(P.db).n === 2 && P.db <= 50; } },
    hints: ['抖动的间隔大约 0.3~3 ms。只要 T 比最长的一次抖动间隔还长，就不会被骗。'],
    ok: '<p>5~20 ms 是常用值。T 太大也不行：拉到 120 ms 试试，第一次按下只按了 110 ms，就被当成抖动吞掉了。</p>' },
  { sec: '定时', title: '动手：10 ms 的心跳', stage: 'chart', chart: CH_TIMER, P: { div: 1, pre: 0, load: 31999 },
    ctrls: [{ sel: 'div', l: '时钟分频', v: 1, opts: [[1, '÷1'], [2, '÷2'], [4, '÷4'], [8, '÷8']] }, sl('pre', '预分频 PRESCALE', 0, 255, 1, 0), sl('load', '装载值 LOAD', 99, 65535, 1, 31999, function (v) { return v; })],
    body: '<p>后面每一章的控制程序都要<b>每隔固定时间跑一次</b>：读编码器、算 PID、改 PWM。PID 的积分和微分都假设 dt 是固定的，用 delay 凑时间是做不到的。正确做法是用<b>定时器中断</b>。</p>' +
      DEF('定时器', '<p>一个会自己数数的硬件计数器。MSPM0 的定时器默认<b>向下计数</b>：从 LOAD 数到 0，到 0 时产生“Zero 事件”（可以触发中断），然后重新装入 LOAD 再数。数一次的时间 = (LOAD + 1) ÷ 计数时钟。</p>') +
      '<p>计数时钟 = 源时钟 ÷ 分频 ÷ (PRESCALE + 1)。TIMG 是 16 位的，LOAD 最大 65535。32 MHz 不分频时，最长只能数 65536 ÷ 32 MHz ≈ 2 ms，所以要 10 ms 就得先分频。</p>' +
      CODE('main.c', C1_TIMER, '中断函数要短：只做计数、置标志。真正的控制计算可以放在中断里（简单可靠），也可以像这样置标志后在主循环里做（中断更短）。小车上两种都常见，<b>关键是一个周期内一定算得完</b>。') +
      SYSCFG('<p>加一个 TIMER 模块 → 选 TIMG0 → Timer Mode 选 Periodic Down Counting → Desired Timer Period 填 1 ms（或 10 ms）→ Interrupt Configuration 勾 Zero event。SysConfig 会自己选分频和 LOAD，并在下面显示实际周期。</p>'),
    task: { kind: 'check', goal: '手动配出 10.000 ms 的中断周期（误差小于 0.1%）。', fn: function (S, P) { var per = (P.load + 1) * P.div * (P.pre + 1) / 32e6; return Math.abs(per - 0.01) < 1e-5; } },
    hints: ['先把计数时钟降到 1 MHz：分频 ÷1，PRESCALE = 31。', '1 MHz 下 10 ms = 10000 个数，LOAD = 9999。'],
    ok: '<p>32 MHz ÷ 32 = 1 MHz，(9999 + 1) ÷ 1 MHz = 10 ms。还有很多组合也行，比如 ÷8、PRESCALE = 3、LOAD = 9999。平时让 SysConfig 算就好，但看到它给的数字，你要能看懂。</p>' },
  EX('练习', '本章练习', '<p>5 道小题，检查一下这一章的要点。</p>',
    [opt('SysConfig 生成的 ti_msp_dl_config.c 里有个参数配错了，正确的改法是：', ['直接改这个文件', '回 SysConfig 里改，重新生成', '在 main.c 开头再初始化一遍', '删掉这个文件'], 1, '生成的文件每次都会被覆盖。', ['下次生成就没了。', '', '能用但很乱。', '工程就编译不过了。']),
     num('MCLK = 32 MHz，delay_cycles(4000000) 等多少毫秒？', 125, 0.5, 'ms', '4,000,000 ÷ 32,000,000 = 0.125 s。'),
     num('计数时钟 1 MHz，要 5 ms 中断一次，LOAD 填多少？', 4999, 0.5, '', '(LOAD + 1) ÷ 1 MHz = 5 ms → LOAD = 4999。'),
     opt('Cortex-M0+ 没有硬件浮点单元，这意味着：', ['不能用 float', 'float 运算由软件模拟，慢几十倍，但小车的控制计算完全够用', 'float 运算结果不准', '必须用 MATHACL'], 1, '慢，但够用。', ['可以用。', '', '结果是准确的（IEEE 754）。', '不是必须。']),
     opt('按键消抖最主要是为了解决：', ['按键太灵敏', '机械触点接触时电平来回跳几毫秒', '单片机读引脚太慢', '按键漏电'], 1, '抖动是机械触点的本性。', ['不是灵敏度问题。', '', '读得很快，所以才会读到抖动。', '和漏电无关。'])],
    '<p>这一章的东西会在每一章反复出现：<b>SysConfig 配外设 → 生成的宏名字 → DriverLib 函数 → 定时中断里跑控制</b>。</p>', CH_TIMER, { P: { div: 1, pre: 31, load: 9999 } }),
  summaryStep(CH_CARMAP, ['电赛 2024 年起小车题要求 MSPM0 主控；常用 MSPM0G3507：Cortex-M0+ 80 MHz、128 KB Flash、32 KB RAM。', 'M0+ 没有硬件浮点和除法指令，float 慢但小车完全够用；控制周期固定比算得快重要。', 'LaunchPad 学、核心板装车；电机一定要带编码器；做 2024H 一定要陀螺仪。', 'SDK（DriverLib + 例程）+ SysConfig（图形化配置、生成代码）+ CCS Theia 或 Keil。生成的文件不要手改。', '时钟：默认 SYSOSC 32 MHz，可开 PLL 到 80 MHz；外设时钟可能和 CPU 不同，看 SysConfig 显示的实际频率。', '按键消抖：电平稳定 T 毫秒才承认；定时中断给控制程序一个固定的心跳。'],
    ['TI《MSPM0 G 系列 80MHz 微控制器技术参考手册》（TRM）：时钟、定时器、GPIO 章节。', 'MSPM0G3507 数据手册：引脚复用表、外设数量。', 'MSPM0 SDK 例程：gpio_toggle_output、timx_timer_mode_periodic_sleep、gpio_input_capture。', 'TI 官网 “MSPM0 Academy” 在线培训（有中文版）。'], { hl: 1 },
    '<p>芯片跑起来了，有了 10 ms 的心跳。下一步让轮子转起来：单片机引脚只能输出 3.3 V、几毫安，怎么驱动 12 V、上安培的电机？怎么调速、怎么倒转？还有一个怪现象等着你：<b>两个一模一样的电机给一样的占空比，车却走不直</b>。</p>')
] });
