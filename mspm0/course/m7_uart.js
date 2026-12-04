/* ===================== 第 7 章 · 串口：接上摄像头 ===================== */
/* 摄像头对准目标：原地转，角度测量有延迟、按帧更新 */
function camRun(P) {
  return memo('cam' + JSON.stringify(P), function () {
    var hist = [], meas = null, nextF = 0.05, lastT = -1;
    var r = carRun({ T: 3, spd: SPD_OK, gyro: { bias: 0, noise: 0 } }, function (st, io) {
      hist.push([io.t, deg(io.yaw)]);
      if (io.t >= nextF - 1e-9) { nextF += 1 / P.fps; var tt = io.t - P.lat / 1000, k = hist.length - 1; while (k > 0 && hist[k][0] > tt) k--; meas = 40 - hist[k][1]; lastT = io.t; }
      var e = meas == null ? 0 : meas; io.e = e;
      var w = Math.max(-30, Math.min(30, P.k * e)); return { vl: -w, vr: w };
    });
    var mx = 0, ts = 0, n = r.t.length; for (var i = 0; i < n; i++) { var a = deg(r.yaw[i]); if (a > mx) mx = a; } for (var j = n - 1; j >= 0; j--) if (Math.abs(deg(r.yaw[j]) - 40) > 1) { ts = r.t[j]; break; }
    r.M = { os: Math.max(0, mx - 40), ts: ts, fin: deg(r.yaw[n - 1]) - 40 }; return r;
  });
}
var CH_CAM = function (g, W, H, P) {
  var r = camRun(P), M = r.M, tp = playT('cam', JSON.stringify(P), 3, 0.8), n = idxAt(r.t, tp), sp = splitW(W, H, 0.36);
  var V = fieldView(sp.a, -40, 60, -20, 80); drawFloor(g, V);
  var tx = 70 * Math.cos(rad(40)), ty = 70 * Math.sin(rad(40)); g.fillStyle = '#ef4444'; g.beginPath(); g.arc(V.X(tx), V.Y(ty), 7, 0, 7); g.fill(); g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.beginPath(); g.arc(V.X(tx), V.Y(ty), 12, 0, 7); g.stroke(); txt(g, '目标', V.X(tx) + 14, V.Y(ty) + 4, { size: 12, c: '#ef4444' });
  var th = r.th[n]; g.strokeStyle = 'rgba(37,99,235,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(90 * Math.cos(th + rad(25))), V.Y(90 * Math.sin(th + rad(25)))); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(90 * Math.cos(th - rad(25))), V.Y(90 * Math.sin(th - rad(25)))); g.stroke();
  drawCar(g, V, r.x[n], r.y[n], th, { bk: false });
  var ys = r.yaw.map(deg); plot(g, sp.b, [{ x: r.t, y: ys, c: col('accent'), w: 2.2, lab: '车头方向' }, { x: r.t, y: r.e.map(function (e, i) { return 40 - e; }), c: col('result'), w: 1.4, step: true, lab: '摄像头“以为”的车头方向' }], { x0: 0, x1: 3, y0: -5, y1: 70, xl: '时间 / s', yl: '°', hl: [[40, '#ef4444', '目标 40°']] });
  txt(g, '超调 ' + f1(M.os) + '°   稳定在 ±1° 内用时 ' + f2(M.ts) + ' s   （' + P.fps + ' 帧/秒，延迟 ' + P.lat + ' ms，K = ' + P.k + '）', 10, H - 24, { b: 1, c: M.os < 5 && M.ts < 1.5 ? col('i') : col('text') });
  txt(g, '橙色阶梯：每来一帧才更新一次，而且是 ' + P.lat + ' ms 以前的画面', 10, H - 4, { size: 12, c: col('text-muted') });
};
/* UART 波形 */
var CH_UART = function (g, W, H, P) {
  var bt = 1e6 / P.baud, bits = [1, 1, 0]; for (var i = 0; i < 8; i++) bits.push((P.byte >> i) & 1); bits.push(1, 1, 1);
  var xs = [], ys = []; bits.forEach(function (b, k) { xs.push(k * bt, (k + 1) * bt - 1e-6); ys.push(b, b); });
  var Q = plot(g, { x: 6, y: 6, w: W - 12, h: H - 80 }, [{ x: xs, y: ys.map(function (v) { return v * 3.3; }), c: col('accent'), w: 2.4 }], { x0: 0, x1: bits.length * bt, y0: -.8, y1: 4.4, xl: '时间 / μs', yl: 'V', title: '发送一个字节 0x' + P.byte.toString(16).toUpperCase().padStart(2, '0') + '（' + P.baud + ' 波特，8N1）' });
  var lab = ['空闲', '空闲', '起始位'].concat([0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return 'D' + k; })).concat(['停止位', '空闲', '空闲']);
  lab.forEach(function (l, k) { txt(g, l, Q.X((k + .5) * bt), Q.T + 14, { al: 'center', size: 11, c: k >= 3 && k <= 10 ? col('text') : col('text-muted') }); if (k >= 3 && k <= 10) txt(g, bits[k] + '', Q.X((k + .5) * bt), Q.B - 8, { al: 'center', b: 1, size: 13 }); });
  txt(g, '每位 ' + bt.toFixed(2) + ' μs，一个字节 10 位 = ' + (10 * bt).toFixed(1) + ' μs → 每秒最多 ' + Math.floor(P.baud / 10) + ' 字节', 10, H - 38, { b: 1 });
  txt(g, '数据位从最低位 D0 开始发。两边的波特率、数据位、校验、停止位必须完全一致', 10, H - 14, { c: col('text-muted') });
};
/* 协议解析仿真 */
function protoRun(p, chk) {
  return memo('pr' + p + '_' + chk, function () {
    var rg = rng(17), bytes = [], truth = [];
    for (var f = 0; f < 400; f++) { var x = Math.floor(rg() * 640) - 320, y = Math.floor(rg() * 480) - 240, pl = [1, x & 255, (x >> 8) & 255, y & 255, (y >> 8) & 255], body = [0x01, pl.length].concat(pl), s = body.reduce(function (a, b) { return a + b; }, 0) & 255; truth.push([x, y]); bytes = bytes.concat([0xAA, 0x55], body, [s]); }
    var bad = 0; for (var i = 0; i < bytes.length; i++) if (rg() < p / 100) { bytes[i] ^= 1 << Math.floor(rg() * 8); bad++; }
    var st = 0, buf = [], len = 0, ok = 0, wrong = 0, rej = 0, got = [], states = [];
    for (var k = 0; k < bytes.length; k++) {
      var c = bytes[k]; states.push(st);
      if (st === 0) { if (c === 0xAA) st = 1; }
      else if (st === 1) { st = c === 0x55 ? 2 : (c === 0xAA ? 1 : 0); }
      else if (st === 2) { buf = [c]; st = 3; }
      else if (st === 3) { len = c; buf.push(c); if (len > 16) { st = 0; rej++; } else st = 4; }
      else if (st === 4) { buf.push(c); if (buf.length === len + 2) st = 5; }
      else if (st === 5) { var sum = buf.reduce(function (a, b) { return a + b; }, 0) & 255; if (!chk || sum === c) { if (buf[0] === 1 && len === 5) { var px = (buf[3] | (buf[4] << 8)) << 16 >> 16, py = (buf[5] | (buf[6] << 8)) << 16 >> 16; got.push([px, py]); var hit = truth.some(function (t) { return t[0] === px && t[1] === py; }); if (hit) ok++; else wrong++; } } else rej++; st = 0; }
    }
    return { bytes: bytes, states: states, ok: ok, wrong: wrong, rej: rej, flips: bad, N: 400 };
  });
}
var CH_PROTO = function (g, W, H, P) {
  var r = protoRun(P.p, P.chk), k0 = 9 * 12 + 3, nb = Math.min(36, Math.floor((W - 20) / 34)), cw = (W - 20) / nb, names = ['等帧头 AA', '等 55', '类型', '长度', '数据', '校验'], cols = ['#9ca3af', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#f87171'];
  txt(g, '收到的字节流（颜色 = 解析器读到这个字节时所处的状态）', 10, 18, { b: 1 });
  for (var i = 0; i < nb; i++) { var k = k0 + i, x = 10 + i * cw; g.fillStyle = cols[r.states[k]]; g.globalAlpha = .35; g.fillRect(x, 28, cw - 3, 34); g.globalAlpha = 1; txt(g, r.bytes[k].toString(16).toUpperCase().padStart(2, '0'), x + cw / 2 - 1, 50, { al: 'center', size: 13, b: 1 }); }
  names.forEach(function (n, i) { var x = 10 + i * Math.min(120, (W - 20) / 6); g.fillStyle = cols[i]; g.globalAlpha = .5; g.fillRect(x, 72, 12, 12); g.globalAlpha = 1; txt(g, n, x + 16, 82, { size: 12, c: col('text-muted') }); });
  /* 统计 */
  var L = 160, R = W - 80, y0 = 120, rh = Math.min(46, (H - 200) / 3), mx = 400;
  [['正确收到', r.ok, col('i')], ['错的被当成对的', r.wrong, col('j')], ['发现有错、丢掉', r.rej, col('text-muted')]].forEach(function (q, i) { var y = y0 + i * rh; txt(g, q[0], L - 10, y + rh * .6, { al: 'right' }); g.fillStyle = q[2]; g.fillRect(L, y + 6, Math.max(2, q[1] / mx * (R - L)), rh - 14); txt(g, q[1] + ' 帧', L + q[1] / mx * (R - L) + 6, y + rh * .6, { b: 1 }); });
  txt(g, '一共发了 400 帧（每帧 10 字节），线路上翻转了 ' + r.flips + ' 个比特。' + (P.chk ? '打开了校验和' : '没有校验：只看帧头和长度'), 10, H - 34, { b: 1 });
  txt(g, '“错的被当成对的”最危险：车会按一个错误的坐标去转向，而程序完全不知道', 10, H - 12, { c: r.wrong ? col('j') : col('text-muted') });
};
/* 环形缓冲 */
function ringRun(size, block) {
  return memo('rg' + size + '_' + block, function () {
    var fill = 0, xs = [], ys = [], ov = 0, mx = 0;
    for (var t = 0; t < 400; t += 0.1) {
      var ph = t % (1000 / 60); if (ph < 40 / 11.52) { var inc = 11.52 * 0.1; if (fill + inc > size) { ov += fill + inc - size; fill = size; } else fill += inc; } /* 每帧 40 字节，以线速率到来 */
      var blocked = (t % 100) < block; if (!blocked) fill = Math.max(0, fill - 50 * 0.1); /* 主循环空闲时很快读走 */
      if (fill > mx) mx = fill; xs.push(t); ys.push(fill);
    }
    return { x: xs, y: ys, ov: Math.round(ov), mx: mx };
  });
}
var CH_RING = function (g, W, H, P) {
  var r = ringRun(P.size, P.block), vl = []; for (var t = 0; t < 400; t += 100) vl.push([t, col('result'), t === 0 ? '主循环被阻塞' : '']);
  var Q = plot(g, { x: 6, y: 6, w: W - 12, h: H - 64 }, [{ x: r.x, y: r.y, c: col('accent'), w: 2, lab: '缓冲区里待处理的字节' }], { x0: 0, x1: 400, y0: 0, y1: Math.max(P.size, r.mx) * 1.15 + 5, xl: '时间 / ms', yl: '字节', hl: [[P.size, col('j'), '缓冲区容量 ' + P.size]] });
  g.fillStyle = 'rgba(234,88,12,.1)'; for (var s = 0; s < 400; s += 100) g.fillRect(Q.X(s), Q.T, Q.X(s + P.block) - Q.X(s), Q.B - Q.T);
  txt(g, r.ov ? '✗ 溢出：丢了 ' + r.ov + ' 个字节（丢一个字节，那一帧就废了）' : '✓ 没有溢出，最多积压 ' + f0(r.mx) + ' 字节', 10, H - 34, { b: 1, c: r.ov ? col('j') : col('i') });
  txt(g, '摄像头每秒 60 帧、每帧 40 字节（115200 波特）。橙色：主循环在刷 OLED，' + P.block + ' ms 没空读串口', 10, H - 12, { c: col('text-muted') });
};

var C7_UART = `/* uart_vision.c —— 中断收字节进环形缓冲，主循环里按状态机解析
 * SysConfig：UART 模块 UART_VISION，115200 8N1，打开 RX 中断（可开 FIFO）
 * 帧格式：AA 55 | 类型 | 长度 N | 数据 N 字节 | 校验（类型+长度+数据 求和取低 8 位）
 */
#include "ti_msp_dl_config.h"

#define RB_SIZE 256                         // 2 的幂，取余可以换成 & (RB_SIZE-1)
static volatile uint8_t  rb[RB_SIZE];
static volatile uint16_t rb_w = 0, rb_r = 0;
volatile uint32_t rb_overflow = 0;

void Vision_Init(void)
{
    NVIC_ClearPendingIRQ(UART_VISION_INST_INT_IRQN);
    NVIC_EnableIRQ(UART_VISION_INST_INT_IRQN);
}

void UART_VISION_INST_IRQHandler(void)
{
    switch (DL_UART_Main_getPendingInterrupt(UART_VISION_INST)) {
        case DL_UART_MAIN_IIDX_RX:
            while (!DL_UART_Main_isRXFIFOEmpty(UART_VISION_INST)) {
                uint8_t c = DL_UART_Main_receiveData(UART_VISION_INST);
                uint16_t n = (rb_w + 1) & (RB_SIZE - 1);
                if (n != rb_r) { rb[rb_w] = c; rb_w = n; }
                else rb_overflow++;          // 满了：丢掉新字节，计数，方便调试
            }
            break;
        default:
            break;
    }
}

/* ---------- 解析 ---------- */
typedef struct { uint8_t found; int16_t x, y; uint32_t t_ms; } Target_t;
volatile Target_t target = { 0 };
extern volatile uint32_t tick_ms;

static void on_frame(uint8_t type, const uint8_t *d, uint8_t n)
{
    if (type == 0x01 && n == 5) {
        target.found = d[0];
        target.x = (int16_t)(d[1] | (d[2] << 8));     // 小端
        target.y = (int16_t)(d[3] | (d[4] << 8));
        target.t_ms = tick_ms;                        // 记下收到的时间，判断是否过期
    }
}

void Vision_Poll(void)                      // 主循环里尽量常调用
{
    static uint8_t st = 0, type, len, idx, sum, buf[16];
    while (rb_r != rb_w) {
        uint8_t c = rb[rb_r];  rb_r = (rb_r + 1) & (RB_SIZE - 1);
        switch (st) {
            case 0: if (c == 0xAA) st = 1; break;
            case 1: st = (c == 0x55) ? 2 : (c == 0xAA ? 1 : 0); break;
            case 2: type = c; sum = c; st = 3; break;
            case 3: len = c; sum += c; idx = 0;
                    st = (len > sizeof(buf)) ? 0 : (len ? 4 : 5); break;   // 长度不合理：丢掉重来
            case 4: buf[idx++] = c; sum += c; if (idx >= len) st = 5; break;
            case 5: if (c == sum) on_frame(type, buf, len);           // 校验通过才用
                    st = 0; break;
        }
    }
}

/* 用的时候：超过 200 ms 没更新就当没看到 */
uint8_t Vision_Target(int16_t *x)
{
    if (!target.found || tick_ms - target.t_ms > 200) return 0;
    *x = target.x;
    return 1;
}`;
var C7_OMV = `# OpenMV / K230（CanMV）/ MaixCam 端：找红色色块，把中心坐标打包发给 MSPM0
import struct
# OpenMV：from pyb import UART; uart = UART(3, 115200)
# K230 / MaixCam 的串口初始化写法不同，以各自文档为准

def send_target(uart, found, x, y):
    payload = struct.pack('<Bhh', found, x, y)          # 1 + 2 + 2 = 5 字节，小端
    body = bytes([0x01, len(payload)]) + payload        # 类型 0x01、长度 5
    uart.write(b'\\xAA\\x55' + body + bytes([sum(body) & 0xFF]))

# 主循环：
# blobs = img.find_blobs([RED], pixels_threshold=50, merge=True)
# if blobs:
#     b = max(blobs, key=lambda b: b.pixels())
#     send_target(uart, 1, b.cx() - img.width() // 2, b.cy() - img.height() // 2)   # 以画面中心为原点
# else:
#     send_target(uart, 0, 0, 0)`;
var C7_VOFA = `/* 调试串口：把变量按 VOFA+ 的 FireWater 格式发给电脑，实时画曲线
 * 格式就是一行逗号分隔的数字，以 \\n 结尾："60.00,58.31,512\\n"
 * SysConfig：UART_DEBUG，115200（LaunchPad 上 UART0 通过 XDS110 变成电脑上的虚拟串口） */
#include <stdio.h>
#include <stdarg.h>
void dbg_printf(const char *fmt, ...)
{
    char s[96];
    va_list ap; va_start(ap, fmt);
    int n = vsnprintf(s, sizeof(s), fmt, ap);
    va_end(ap);
    for (int i = 0; i < n; i++) DL_UART_Main_transmitDataBlocking(UART_DEBUG_INST, (uint8_t)s[i]);
}

/* 主循环里每 20 ms 发一次，别放在中断里（发 30 个字节要 2.6 ms） */
// dbg_printf("%.2f,%.2f,%d\\n", target_R, speedR, (int)uR);`;

CHAPTERS.push({ id: 'm7', title: '串口：接上摄像头', tags: 'com,emb,cv', sum: 'UART 的波形和波特率；文本还是二进制协议；帧头、长度、校验和状态机解析；中断收、环形缓冲、主循环解析；识别结果的延迟和过期；用串口画曲线调 PID。', steps: [
  { sec: '开篇', title: '摄像头看到了，车怎么知道', read: true, stage: 'chart', chart: CH_CAM, anim: true, P: { k: 0.5, lat: 60, fps: 30 },
    body: ROAD('m7') + HOOK('<p>前面几章，传感器都直接接在 MSPM0 的引脚上：灰度是 GPIO，编码器是中断，陀螺仪是 I²C。</p>', '<p>接一个“会思考”的传感器：摄像头模块（OpenMV、K230、MaixCam）自己跑识别算法，把结果（目标在画面哪里）通过<b>串口</b>发给 MSPM0。要解决三件事：数据怎么打包、怎么收不丢不错、过时的数据怎么办。</p>') +
      '<p>为什么不让 MSPM0 自己处理图像？一帧 320×240 的灰度图就有 76 KB，MSPM0 只有 32 KB 内存，也没有算力。电赛的通行做法是<b>“视觉模块 + 主控”</b>：视觉模块专门看，主控专门控制，中间一根串口线。</p>' +
      '<p>右边是一个典型场景：目标在车头左边 40°，摄像头每秒 30 帧，每帧告诉主控“目标偏了多少度”，车原地转过去对准。注意那条橙色的阶梯线：主控拿到的不是“现在”，而是<b>几十毫秒以前</b>的画面。这一章最后会回到它。</p>' +
      EXAM('哪些题会用到', '<p>2021F 送药小车（识别病房号数字）、2022C 跟随小车（识别前车）、2025E 小车上的瞄准装置（识别靶心），以及大量飞行器题。这些题的主控只负责控制，识别全在视觉模块里。</p>') },
  { sec: 'UART', title: 'UART：一根线怎么传一个字节', stage: 'chart', chart: CH_UART, P: { byte: 0x55, baud: 115200 }, ctrls: [{ sel: 'byte', l: '字节', v: 0x55, opts: [[0x55, '0x55'], [0xAA, '0xAA'], [0x41, "0x41 'A'"], [0x0A, '0x0A 换行']] }, { sel: 'baud', l: '波特率', v: 115200, opts: [[9600, '9600'], [115200, '115200'], [921600, '921600']] }],
    body: '<p>UART（通用异步收发器）是最简单的串行通信：发送端 TX 接接收端 RX，加一根地线。没有时钟线，双方事先约好速度（<b>波特率</b>，每秒多少位）。</p>' +
      DER(['空闲时线上是高电平。', '起始位：拉低一位的时间，告诉对方“要发了”。', '8 个数据位，<b>从最低位开始</b>。', '停止位：拉高一位，回到空闲。']) +
      '<p>所以一个字节要 10 位（叫 <b>8N1</b>：8 数据位、无校验、1 停止位）。115200 波特时每秒最多 11520 字节。</p>' +
      PIT(['TX 接 TX：两边的 TX 要交叉接到对方的 RX。', '没共地：两块板子各自供电时，GND 一定要连起来，否则电平没有参考。', '电平不匹配：MSPM0 是 3.3 V；OpenMV、K230、MaixCam 也是 3.3 V，可以直接连。5 V 的模块（老式 USB 转串口）不能直接接 MSPM0。', '波特率不准：MSPM0 用内部 32 MHz 振荡器（±1% 左右），115200 没问题；921600 以上要看 SysConfig 算出的实际误差。']),
    task: { kind: 'quiz', q: '摄像头每秒发 30 帧，每帧 10 字节。至少要多少波特率才发得完？', opts: ['300', '2400', '3000', '9600'], ans: 2, why: ['300 字节/秒，还要乘每字节 10 位。', '那是字节数 × 8，忘了起始位和停止位。', '', '够用，但不是“至少”。'] },
    ok: '<p>30 × 10 × 10 = 3000 位/秒。实际用 115200，留足余量，传一帧只要不到 1 ms，延迟也小。</p>' },
  { sec: '协议', title: '文本还是二进制', read: true, stage: 'chart', chart: CH_PROTO, P: { p: 0, chk: 1 },
    body: '<p>字节能传了，可是“目标在 (−35, 12)”这个信息怎么变成字节？两种常见做法：</p>' +
      TBL(['', '文本：<code>T,-35,12\\n</code>', '二进制：<code>AA 55 01 05 01 DD FF 0C 00 校验</code>'], [['可读性', '串口助手直接看得懂', '要对着协议表看'], ['长度', '不定长，数越大越长', '固定 10 字节'], ['解析', '找换行、按逗号切、atoi', '按位置取，拼成 int16'], ['出错', '换行符丢了，两帧粘在一起', '帧头 + 长度 + 校验，能发现错误'], ['适合', '调试、数据量小', '比赛正式通信']]) +
      '<p>入门时用文本完全可以；正式比赛建议二进制 + 校验。这门课用的二进制帧格式：</p>' +
      TBL(['字节', '内容', '说明'], [['0', '0xAA', '帧头 1'], ['1', '0x55', '帧头 2：两个字节同时匹配才算帧开始，降低误判'], ['2', '类型', '0x01 = 目标坐标，0x02 = 数字识别结果……'], ['3', '长度 N', '后面数据的字节数'], ['4 ~ 3+N', '数据', '多字节整数统一用小端（低字节在前）'], ['4+N', '校验', '类型 + 长度 + 数据，求和取低 8 位']]) +
      NOTE('数据里也可能出现 0xAA 0x55（比如 x = 21930）。没关系：解析器在“等帧头”状态才认帧头，读数据时不管它是什么。万一从数据中间开始同步，校验和会把这一帧刷掉，下一帧就同步回来了。') },
  { sec: '协议', title: '动手：线路有干扰时，校验救了谁', stage: 'chart', chart: CH_PROTO, P: { p: 0, chk: 0 }, ctrls: [sl('p', '每个字节出错的概率', 0, 3, .1, 0, function (v) { return v.toFixed(1) + '%'; }), tg('chk', '校验和', 0)],
    body: '<p>串口线和电机线绑在一起、杜邦线接触不良、两块板子没共好地，都会让个别比特翻转。右边模拟了这种情况：调大出错概率，看看没有校验时会发生什么。</p>' +
      '<p>解析器是一个<b>状态机</b>：等 AA → 等 55 → 读类型 → 读长度 → 读 N 个数据 → 读校验。每收到一个字节，按当前状态处理，然后跳到下一个状态。任何一步不对（帧头不匹配、长度不合理、校验不对），回到“等帧头”。</p>' +
      '<p>没有校验时，帧头、长度碰巧没坏、只坏了数据的帧，会被当成正确的数据用掉。车会按一个错误的坐标转向。</p>',
    task: { kind: 'check', goal: '在出错概率 ≥ 1% 时，让“错的被当成对的”变成 0。', fn: function (S, P) { return P.p >= 1 && protoRun(P.p, P.chk).wrong === 0; } },
    ok: '<p>8 位求和校验能发现绝大多数单比特、多比特错误（两个错误正好互相抵消的情况极少）。要更可靠可以用 CRC-8 或 CRC-16，代码多几行。被丢掉的帧不用管：下一帧 33 ms 后就到了。</p>' },
  { sec: '接收', title: '动手：中断收、缓冲、主循环解析', stage: 'chart', chart: CH_RING, P: { size: 32, block: 50 }, ctrls: [{ sel: 'size', l: '环形缓冲区大小', v: 32, opts: [[16, '16 字节'], [32, '32'], [64, '64'], [128, '128'], [256, '256']] }, sl('block', '主循环每 100 ms 被阻塞', 0, 90, 5, 50, function (v) { return v + ' ms'; })],
    body: '<p>串口每收到一个字节，就会产生一次 RX 中断。处理方式有两种：</p><ul><li><b>在中断里直接解析</b>：最简单，第 6 章 JY61P 的解析就是这样。适合帧短、解析快的情况。</li><li><b>中断只存、主循环解析</b>：中断里只把字节放进一个<b>环形缓冲区</b>，主循环有空时一次性取出来解析。中断短，解析可以复杂（比如还要回复、打印）。</li></ul>' +
      DEF('环形缓冲区', '<p>一个数组加两个下标：写指针（中断往里写）、读指针（主循环往外读）。到数组末尾就绕回开头。写指针追上读指针就是“满了”，新来的字节只能丢掉。</p>') +
      '<p>主循环里还有别的事：刷新 OLED（I²C 刷整屏要几十毫秒）、打印调试信息。这段时间没人读缓冲区，字节就在里面堆着。缓冲区要能装下“最长阻塞时间里收到的所有字节”。</p>',
    task: { kind: 'check', goal: '主循环阻塞 50 ms 以上时，不发生溢出。', fn: function (S, P) { return P.block >= 50 && ringRun(P.size, P.block).ov === 0; } },
    ok: '<p>也可以从另一头解决：别让主循环阻塞那么久（OLED 分几次刷、只刷变了的部分）。还有一个更彻底的办法是用 DMA 收串口，MSPM0 的 UART 支持 DMA，适合数据量大的场合。</p>' },
  { sec: '延迟', title: '动手：识别结果是“过去”的', stage: 'chart', chart: CH_CAM, anim: true, P: { k: 0.6, lat: 120, fps: 30 }, ctrls: [sl('k', '转向增益 K', .1, 1.5, .05, .6, function (v) { return v.toFixed(2); }), sl('lat', '延迟', 0, 200, 10, 120, function (v) { return v + ' ms'; }), { sel: 'fps', l: '帧率', v: 30, opts: [[15, '15 帧/秒'], [30, '30'], [60, '60']] }],
    body: '<p>摄像头结果到达主控时，描述的是多久以前的世界？</p>' +
      TBL(['环节', '大约'], [['曝光（一帧的一半）', '5~15 ms'], ['传图、处理、识别', '20~80 ms（看算法和模块）'], ['串口发送 10 字节（115200）', '< 1 ms'], ['等主控下一个控制周期', '0~10 ms'], ['合计', '<b>40~120 ms</b>']]) +
      '<p>车以 60 cm/s 跑，100 ms 就走了 6 cm。（这里 K 的单位是“每度误差给几 cm/s 的轮速”，原地转时轮速限幅 30 cm/s。）更要命的是在闭环里：车按 100 ms 前的画面转向，转过头了，画面还没反映出来，于是继续转……这和第 4 章说的“延迟让 PID 振荡”是一回事。</p>' +
      '<p>右边延迟 120 ms、K = 0.6：车冲过目标再晃回来。试试降低 K，或者把延迟调小、帧率调高看看。</p>',
    task: { kind: 'check', goal: '在延迟 ≥ 100 ms、30 帧/秒下，超调 < 5° 且 1.5 秒内稳定。', fn: function (S, P) { var M = camRun(P).M; return P.lat >= 100 && P.fps === 30 && M.os < 5 && M.ts < 1.5; } },
    hints: ['延迟大时，增益要小一点：K = 0.25~0.35。'],
    ok: '<p>对付延迟的几个办法：<b>降增益</b>（最简单）；<b>减延迟</b>（降分辨率、简化算法、提高帧率）；<b>内外环分工</b>——摄像头只给一个“目标角度”，由陀螺仪的航向环（10 ms、几乎无延迟）去跟踪，摄像头更新时只改目标。第三种在比赛里最常用。</p>' },
  { sec: '超时', title: '掉线、看丢和过期', read: true, stage: 'chart', chart: CH_PROTO, P: { p: 1, chk: 1 },
    body: '<p>串口通信要考虑“什么都没收到”的情况：</p><ul><li><b>视觉模块重启 / 线松了</b>：一直收不到数据。target 里留着最后一次的值，车会按它一直转下去。</li><li><b>目标出画面</b>：视觉模块应该发 found = 0，而不是不发。</li></ul>' +
      '<p>所以每帧数据都要记下<b>收到的时间</b>，用的时候先判断“是不是太旧了”：超过 200 ms（6 帧）没更新，就当没看到，交给上层处理（停车、原地搜索、按陀螺仪继续走）。代码里的 <code>Vision_Target()</code> 就是这么做的。</p>' +
      PIT(['上电时序：MSPM0 上电很快，视觉模块（尤其是跑 Linux 的 K230、MaixCam）要几秒才启动。主控启动后先等视觉模块发来第一帧“我好了”，再开始任务。', '两边的坐标约定不一致：画面坐标 y 向下、x 向右；车的 e 是“线在右为正”。约定好以后写在协议表里，上车前用手拿着目标在镜头前晃一晃，确认方向。']),
    task: { kind: 'quiz', q: '车在跟踪目标，突然视觉模块的线被扯掉了。代码里有 200 ms 超时判断。车会：', opts: ['一直按最后的方向转', '200 ms 后发现“没看到目标”，按程序设定的方式处理', '立刻停车', '复位'], ans: 1, why: ['没有超时判断才会这样。', '', '要 200 ms 后才知道。', '不会复位。'] },
    ok: '<p>超时时间按帧率定：30 帧/秒，连续丢 5~6 帧（约 200 ms）才判定，避免偶尔丢一帧就误判。</p>' },
  { sec: '调试', title: '串口的另一个用处：画曲线调参', read: true, stage: 'chart', chart: CH_SPD, P: { kp: 9, ki: .9, form: 0 },
    body: '<p>调 PID 最怕“盲调”：只看车跑得好不好，不知道里面发生了什么。把速度设定、实际速度、占空比每 20 ms 通过串口发到电脑上，用 <b>VOFA+</b>、串口示波器之类的工具实时画成曲线，就像右边这张图——超调多少、有没有抖、稳态误差多大，一目了然。</p>' +
      CODE('debug.c', C7_VOFA, 'VOFA+ 的 FireWater 协议：一行文本、逗号分隔、换行结尾，每个数是一个通道。也可以用 JustFloat（二进制）协议，更快。') +
      '<p>LaunchPad 的好处又体现出来了：板载 XDS110 把 UART0 变成电脑上的一个 COM 口，不用另接 USB 转串口。核心板就要接一个 CH340 之类的模块。</p>' +
      NOTE('还可以反过来：电脑通过串口发 “kp=12\\n”，单片机收到后改参数，不用每次改了重新编译下载。调参效率能提高好几倍。也可以用蓝牙串口模块，让车在地上跑的时候也能看曲线。') },
  { sec: '代码', title: '可以直接用的串口代码', read: true, stage: 'chart', chart: CH_PROTO, P: { p: 1, chk: 1 },
    body: CODE('uart_vision.c', C7_UART, '多字节整数两边都用小端；Python 的 struct.pack 用 \'<\' 表示小端。') + CODE('vision_side.py', C7_OMV, '视觉模块那边的识别部分，参考本项目的视觉课（飞行器视觉）里色块、巡线、AprilTag 的章节。') },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('115200 波特、8N1，发一帧 10 字节要多少毫秒？（保留两位小数）', 0.87, 0.01, 'ms', '10 × 10 ÷ 115200 ≈ 0.87 ms。'),
     num('帧：AA 55 01 05 01 DD FF 0C 00。校验和（十进制）是多少？', 239, 0.5, '', '1 + 5 + 1 + 221 + 255 + 12 + 0 = 495，495 & 255 = 239（0xEF）。'),
     num('数据字节 DD FF 按小端拼成 int16，是多少？', -35, 0.5, '', '0xFFDD = 65501，作为有符号数是 65501 − 65536 = −35。'),
     opt('主循环刷新 OLED 要 40 ms，期间串口来了 300 字节，缓冲区 256 字节，会：', ['没事', '溢出，丢字节，有几帧废掉', 'MSPM0 复位', '串口自动降速'], 1, '缓冲区要能装下阻塞期间的所有数据。', ['装不下。', '', '不会复位。', '没有这个功能。']),
     opt('摄像头延迟 100 ms，跟踪目标时车左右晃。首选办法：', ['提高转向增益', '降低转向增益，或者让摄像头给目标角度、陀螺仪航向环去跟', '把串口波特率提高到 921600', '去掉校验'], 1, '延迟让高增益的闭环振荡。', ['会晃得更厉害。', '', '串口只占不到 1 ms，瓶颈不在这。', '和延迟无关。'])],
    '<p>串口通了，小车的“眼睛”接上了。最后一章把所有模块拼起来。</p>', CH_PROTO, { P: { p: 2, chk: 1 } }),
  summaryStep(CH_CAM, ['视觉模块做识别，MSPM0 做控制，中间用 UART。TX、RX 交叉，共地，3.3 V 电平。', '8N1：每字节 10 位；115200 波特每秒约 11520 字节。', '二进制帧：帧头 AA 55 + 类型 + 长度 + 数据 + 校验；状态机逐字节解析，任何一步不对就回到等帧头。', '中断只存进环形缓冲区，主循环解析；缓冲区要装得下主循环最长阻塞期间的数据。', '识别结果有 40~120 ms 延迟：降增益、减延迟、或让陀螺仪航向环做内环。', '每帧记时间，超过 200 ms 没更新就当丢失；串口还能画曲线、在线改参数。'],
    ['MSPM0 SDK 例程：uart_echo_interrupts_standby、uart_rw_multibyte_fifo_poll、uart_tx_dma。', 'VOFA+ 官方文档：FireWater / JustFloat 协议。', '本项目视觉课：色块、巡线、AprilTag 的识别代码和串口协议。'], { k: 0.3, lat: 120, fps: 30 },
    '<p>现在所有零件都齐了：PWM、编码器、速度环、灰度巡线、陀螺仪、串口。最后一个问题是怎么把它们<b>按顺序</b>组织起来：先直行，看到线就巡线，线没了就转向、再直行……还要按键选任务、到点声光提示、4 圈不出错。下一章用 2024H 完整跑一遍。</p>')
] });
