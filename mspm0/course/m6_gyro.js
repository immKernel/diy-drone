/* ===================== 第 6 章 · 陀螺仪：守住方向 ===================== */
function drawH24(g, V, o) {
  o = o || {}; drawFloor(g, V, '#f2f1ec');
  g.strokeStyle = 'rgba(100,100,100,.45)'; g.setLineDash([6, 6]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(V.X(0), V.Y(80)); g.lineTo(V.X(100), V.Y(80)); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(100), V.Y(0)); if (o.diag) { g.moveTo(V.X(0), V.Y(80)); g.lineTo(V.X(100), V.Y(0)); g.moveTo(V.X(100), V.Y(80)); g.lineTo(V.X(0), V.Y(0)); } g.stroke(); g.setLineDash([]);
  drawTrack(g, V, H24T);
  ['A', 'B', 'C', 'D'].forEach(function (k) { var p = H24[k]; g.fillStyle = '#f59e0b'; g.beginPath(); g.arc(V.X(p[0]), V.Y(p[1]), 4, 0, 7); g.fill(); txt(g, k, V.X(p[0]) + (k === 'A' || k === 'D' ? 8 : -16), V.Y(p[1]) + (k === 'A' || k === 'B' ? -8 : 18), { b: 1, size: 14 }); });
}
function h24R(P, task) { return memo('h24_' + task + JSON.stringify(P), function () { var r = h24Run(P, task), segs = H24SEG[task], em = 0, bp = r.ev.filter(function (e) { return e[1] === 'beep'; }); r.ev.forEach(function (e, i) { if (e[1] !== 'beep' || !segs[i]) return; var pt = H24[segs[i][2]]; em = Math.max(em, Math.hypot(e[4] - pt[0], e[5] - pt[1])); }); r.M = { ok: bp.length === segs.length, em: em, tEnd: r.ev.length ? r.ev[r.ev.length - 1][0] : NaN, nb: bp.length, segs: segs.length }; return r; }); }
var H6 = { v: 50, kp: 14, kd: 1, khd: 0.1 };
function p6(P) { var q = {}; for (var k in H6) q[k] = H6[k]; for (var j in P) q[j] = P[j]; return q; }
var CH_H1 = function (g, W, H, P) {
  var Q = p6(P), r = h24R(Q, 1), tEnd = r.t[r.t.length - 1], tp = playT('h1', JSON.stringify(Q), tEnd, 1), n = idxAt(r.t, tp);
  var V = fieldView({ x: 10, y: 10, w: W - 20, h: H - 80 }, -50, 150, 30, 115); drawH24(g, V);
  polyline(g, r.x.slice(0, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[i])]; }), 'rgba(245,158,11,.9)', 2.5);
  drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: senseAll({ x: r.x[n], y: r.y[n], th: r.th[n] }, H24T) });
  var done = tp >= tEnd - 1e-6, ev = r.ev[0];
  var s = !done ? '行驶中… ' + f1(tp) + ' s' : ev && ev[1] === 'beep' ? '✓ 在 ' + f2(ev[0]) + ' s 看到 B 点的弧线，停车。离 B 点 ' + f1(r.M.em) + ' cm' : '✗ 错过了 B 点的弧线，没停下来';
  txt(g, s, 10, H - 40, { b: 1, c: done ? (ev && ev[1] === 'beep' && r.M.em < 2 ? col('i') : col('j')) : col('text') });
  txt(g, ['开环：两轮同样的占空比', '只有速度环：两轮设同样的速度', '速度环 + 陀螺仪航向环'][Q.mode + 1] + '。虚线 AB 是“看不见的线”，右边弧线的端点就是 B', 10, H - 16, { c: col('text-muted') });
};
/* 零偏积分 */
function driftRun(b, cal) { return memo('dr' + b + '_' + cal, function () { var rg = rng(3), y = 0, ys = [], xs = [], res = cal ? b * 0.02 + 0.01 : b; for (var k = 0; k <= 6000; k++) { var t = k * 0.01; y += (res + 0.15 * gaussOf(rg)) * 0.01; if (k % 10 === 0) { xs.push(t); ys.push(y); } } return { x: xs, y: ys }; }); }
var CH_DRIFT = function (g, W, H, P) {
  var a = driftRun(P.b, 0), c = driftRun(P.b, 1), S = [{ x: a.x, y: a.y, c: col('j'), w: 2, lab: '直接积分' }]; if (P.cal) S.push({ x: c.x, y: c.y, c: col('i'), w: 2.4, lab: '上电标定零偏后' });
  var lim = Math.max(3, Math.abs(a.y[a.y.length - 1]) * 1.1);
  plot(g, { x: 6, y: 6, w: W - 12, h: H - 64 }, S, { x0: 0, x1: 60, y0: -lim, y1: lim, xl: '时间 / s', yl: '算出的航向角 / °', title: '车一动不动地放了 60 秒，陀螺仪积分出来的角度', hl: [[0, col('border')]] });
  var la = a.y[a.y.length - 1], lc = c.y[c.y.length - 1];
  txt(g, '零偏 ' + P.b.toFixed(2) + ' °/s：60 秒后直接积分漂了 ' + f1(la) + '°' + (P.cal ? '；标定后只漂 ' + f2(lc) + '°' : ''), 10, H - 32, { b: 1, c: P.cal && Math.abs(lc) < 1 ? col('i') : col('text') });
  txt(g, '2024H 任务四跑 4 圈约 30~40 秒，漂 1° 在 1.3 米的斜线末端就差 2 cm', 10, H - 10, { c: col('text-muted') });
};
/* 原地转 90° */
function turnRun(P) { return memo('turn' + JSON.stringify(P), function () { return carRun({ T: 2.5, spd: SPD_OK, gyro: { bias: 0.01, noise: 0.15 } }, function (st, io) { var e = 90 - deg(io.yaw), r = deg((io.mR - io.mL) / CAR.b), w = P.kt * e - P.ktd * r; w = Math.max(-P.wm, Math.min(P.wm, w)); io.e = e; return { vl: -w, vr: w }; }); }); }
function turnM(r) { var mx = 0, ts = 0, n = r.t.length; for (var i = 0; i < n; i++) { var a = deg(r.yaw[i]); if (a > mx) mx = a; } for (var j = n - 1; j >= 0; j--) if (Math.abs(deg(r.yaw[j]) - 90) > 1) { ts = r.t[j]; break; } return { os: Math.max(0, mx - 90), fin: deg(r.yaw[n - 1]) - 90, ts: ts }; }
var CH_TURN = function (g, W, H, P) {
  var r = turnRun(P), m = turnM(r), tp = playT('turn', JSON.stringify(P), 2.5, 0.7), n = idxAt(r.t, tp), sp = splitW(W, H, 0.38);
  var V = fieldView(sp.a, -30, 30, -30, 30); drawFloor(g, V); g.strokeStyle = col('i'); g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(V.X(0), V.Y(0)); g.lineTo(V.X(0), V.Y(28)); g.stroke(); g.setLineDash([]); txt(g, '目标 90°', V.X(0) + 4, V.Y(26), { size: 12, c: col('i') });
  drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: false });
  plot(g, sp.b, [{ x: r.t, y: r.yaw.map(deg), c: col('accent'), w: 2.2, lab: '航向角' }], { x0: 0, x1: 2.5, y0: -5, y1: 115, xl: '时间 / s', yl: '°', hl: [[90, col('i'), '90°']] });
  txt(g, '超调 ' + f1(m.os) + '°    最终误差 ' + f2(m.fin) + '°    进入 ±1° 后不再出来：' + f2(m.ts) + ' s', 10, H - 26, { b: 1, c: m.os < 2 && Math.abs(m.fin) < 1 && m.ts < 1.2 ? col('i') : col('text') });
  txt(g, '左轮 = −w，右轮 = +w，w = Kθ·角度误差 − Kω·角速度（限幅 ±' + P.wm + ' cm/s）', 10, H - 6, { size: 12, c: col('text-muted') });
};
/* 斜线几何 */
var CH_DIAG = function (g, W, H, P) {
  var V = fieldView({ x: 10, y: 10, w: W - 20, h: H - 80 }, -50, 150, -12, 95); drawH24(g, V, { diag: 1 });
  var a = Math.atan2(-80, 100), e = rad(P.err), L = Math.hypot(100, 80), ex = L * Math.cos(a + e), ey = 80 + L * Math.sin(a + e);
  g.strokeStyle = '#ef4444'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(V.X(0), V.Y(80)); g.lineTo(V.X(ex), V.Y(ey)); g.stroke();
  g.strokeStyle = col('accent'); g.lineWidth = 1.5; g.beginPath(); g.arc(V.X(0), V.Y(80), 40, 0, -a); g.stroke(); txt(g, f1(-deg(a)) + '°', V.X(0) + 44, V.Y(80) + 18, { b: 1, c: col('accent') });
  txt(g, 'A→C：长 √(100² + 80²) = ' + f1(L) + ' cm，方向在 AB 右侧 atan(80/100) = ' + f2(-deg(a)) + '°', 10, H - 40, { b: 1 });
  txt(g, '红线：航向差 ' + P.err.toFixed(1) + '° 时的路线，到终点横向偏 ' + f1(L * Math.sin(Math.abs(e))) + ' cm（≈ 长度 × 弧度）', 10, H - 16, { c: Math.abs(L * Math.sin(e)) < 3 ? col('text') : col('j') });
};

var C6_MPU = `/* gyro.c —— MPU6050 读 Z 轴角速度，积分出航向角
 * SysConfig：I2C 模块 I2C_IMU，Controller 模式，400 kHz，SDA/SCL 选好引脚（模块一般自带上拉）
 * 读写写法参照 SDK 例程 i2c_controller_rw_multibyte_fifo_poll
 */
#include "ti_msp_dl_config.h"
#define MPU_ADDR 0x68

static void i2c_wait_idle(void)
{
    while (DL_I2C_getControllerStatus(I2C_IMU_INST) & DL_I2C_CONTROLLER_STATUS_BUSY_BUS);
    while (!(DL_I2C_getControllerStatus(I2C_IMU_INST) & DL_I2C_CONTROLLER_STATUS_IDLE));
}
static void mpu_write(uint8_t reg, uint8_t val)
{
    uint8_t buf[2] = { reg, val };
    DL_I2C_fillControllerTXFIFO(I2C_IMU_INST, buf, 2);
    DL_I2C_startControllerTransfer(I2C_IMU_INST, MPU_ADDR, DL_I2C_CONTROLLER_DIRECTION_TX, 2);
    i2c_wait_idle();
}
static void mpu_read(uint8_t reg, uint8_t *buf, uint8_t n)
{
    DL_I2C_fillControllerTXFIFO(I2C_IMU_INST, &reg, 1);
    DL_I2C_startControllerTransfer(I2C_IMU_INST, MPU_ADDR, DL_I2C_CONTROLLER_DIRECTION_TX, 1);
    i2c_wait_idle();
    DL_I2C_startControllerTransfer(I2C_IMU_INST, MPU_ADDR, DL_I2C_CONTROLLER_DIRECTION_RX, n);
    for (uint8_t i = 0; i < n; i++) {
        while (DL_I2C_isControllerRXFIFOEmpty(I2C_IMU_INST));
        buf[i] = DL_I2C_receiveControllerData(I2C_IMU_INST);
    }
    i2c_wait_idle();
}

#define LSB_PER_DPS 65.5f          // 量程 ±500 °/s
static float gz_bias = 0;           // 零偏 °/s
float yaw = 0;                      // 航向角 °，逆时针为正
float gz = 0;                       // 角速度 °/s

static float read_gz(void)
{
    uint8_t b[2];
    mpu_read(0x47, b, 2);           // GYRO_ZOUT_H、GYRO_ZOUT_L
    return (int16_t)((b[0] << 8) | b[1]) / LSB_PER_DPS;
}

void Gyro_Init(void)
{
    mpu_write(0x6B, 0x00);          // PWR_MGMT_1：唤醒
    delay_cycles(3200000);
    mpu_write(0x1A, 0x03);          // CONFIG：数字低通约 44 Hz
    mpu_write(0x1B, 0x08);          // GYRO_CONFIG：±500 °/s
    /* 标定零偏：车静止，平均 500 次（约 1 s）。上电后别碰车！ */
    float s = 0;
    for (int i = 0; i < 500; i++) { s += read_gz(); delay_cycles(64000); }   // 32 MHz 下 2 ms
    gz_bias = s / 500;
    yaw = 0;
}

/* 每 10 ms 调用 */
void Gyro_10ms(void)
{
    gz = read_gz() - gz_bias;
    if (gz > -0.3f && gz < 0.3f) gz = 0;    // 小死区：静止时不让噪声慢慢积分（可选）
    yaw += gz * 0.01f;
}`;
var C6_HEAD = `/* heading.c —— 航向环：沿指定方向直行、原地转到指定角度 */
extern float yaw, gz;
extern volatile float target_L, target_R;

/* 沿 yaw_goal 方向以 v 直行（每 10 ms 调用） */
void Go_Straight_10ms(float yaw_goal, float v)
{
    float e = yaw - yaw_goal;                 // 车头往左偏了 → e > 0 → 要右转
    while (e > 180) e -= 360;  while (e < -180) e += 360;
    float diff = 3.0f * e + 0.1f * gz;        // Kh = 3 (cm/s)/°，阻尼用陀螺仪角速度
    if (diff >  0.9f * v) diff =  0.9f * v;
    if (diff < -0.9f * v) diff = -0.9f * v;
    target_L = v + diff;
    target_R = v - diff;
}

/* 原地转到 yaw_goal，到了返回 1 */
uint8_t Turn_To_10ms(float yaw_goal)
{
    static uint8_t ok_cnt = 0;
    float e = yaw_goal - yaw;
    while (e > 180) e -= 360;  while (e < -180) e += 360;
    float w = 3.0f * e - 0.5f * gz;           // Kθ = 3，Kω = 0.5
    if (w >  60) w =  60;
    if (w < -60) w = -60;
    target_L = -w;  target_R = w;             // 逆时针为正：右轮正转、左轮反转
    ok_cnt = (e > -1 && e < 1 && gz > -10 && gz < 10) ? ok_cnt + 1 : 0;
    return ok_cnt >= 10;                      // 连续 100 ms 稳在 ±1° 以内才算到
}`;
var C6_JY = `/* 维特 JY61P 等串口姿态模块：0x55 0x53 开头的“角度包”，共 11 字节
 * 0x55 0x53 RollL RollH PitchL PitchH YawL YawH VL VH SUM
 * 角度 = (int16)(H<<8 | L) / 32768 × 180（°）。波特率、Z 轴归零指令以模块手册为准 */
static uint8_t jy_buf[11], jy_n = 0;
volatile float jy_yaw = 0;
void JY_RxByte(uint8_t c)               // 在串口接收中断里调用
{
    if (jy_n == 0 && c != 0x55) return;
    if (jy_n == 1 && c != 0x53) { jy_n = 0; return; }
    jy_buf[jy_n++] = c;
    if (jy_n == 11) {
        uint8_t sum = 0;
        for (int i = 0; i < 10; i++) sum += jy_buf[i];
        if (sum == jy_buf[10]) jy_yaw = (int16_t)((jy_buf[7] << 8) | jy_buf[6]) / 32768.0f * 180.0f;
        jy_n = 0;
    }
}`;

CHAPTERS.push({ id: 'm6', title: '陀螺仪：没有线也走得直', tags: 'mea,ctl,emb', sum: '速度环让两轮一样快，车还是会慢慢偏；陀螺仪测角速度、积分得航向；零偏怎么标定；MPU6050 和串口姿态模块怎么选；航向环走直线、原地转 90°、按算好的角度斜着走。', steps: [
  { sec: '开篇', title: '一条看不见的线', read: true, stage: 'chart', chart: CH_H1, anim: true, P: { mode: -1, kh: 3, cal: 1 }, ctrls: [{ sel: 'mode', l: '控制方式', v: -1, opts: [[-1, '开环'], [0, '只有速度环'], [1, '速度环 + 陀螺仪']] }],
    body: ROAD('m6') + HOOK('<p>上一章用 8 路灰度 + 方向环 PD 让车沿着黑线走，速度环在里面兜底。</p>', '<p>在<b>没有线</b>的地方守住方向：用陀螺仪测出车头转了多少度，做一个<b>航向环</b>，走直线、原地转弯、按指定角度斜着走。</p>') +
      '<p>2024H 的场地：A、B、C、D 四个点，BC 和 DA 是两段半径 40 cm 的黑色半圆弧，<b>AB 和 CD 两段 100 cm 的直线地上没有线</b>（右边的虚线只是画给你看的）。任务一就是从 A 直行到 B 停车。</p>' +
      '<p>切换右边三种控制方式。开环会偏得离谱（第 2 章）；速度环好得多，但还偏了两三厘米——两个轮胎直径差 1.2%，编码器以为一样快，地面上不一样；加了陀螺仪，车头稍微一歪就被拉回来。</p>' +
      NOTE('这里偏 2 厘米看起来不多。但任务三要斜着走 128 cm，任务四要连跑 4 圈，误差会累积；而且真车的轮胎、地面打滑比仿真更糟。') },
  { sec: '原理', title: '陀螺仪测的是什么', stage: 'chart', chart: CH_DRIFT, P: { b: 0, cal: 0 },
    body: '<p>MEMS 陀螺仪芯片里有一个微小的振动质量块。芯片一转，科里奥利力让它往侧面偏一点点，电路测出这个偏移，就得到<b>角速度</b>（°/s）。注意：陀螺仪直接给的是“转得多快”，不是“转到了多少度”。</p>' +
      '<p>要得到航向角，就把角速度<b>积分</b>：每 10 ms，yaw += ω × 0.01。车往左转了 2 秒、每秒 45°，yaw 就加了 90°。</p>' +
      DEF('航向角 yaw', '<p>车头在水平面上的方向。小车只关心绕竖直轴（Z 轴）的转动，所以只读陀螺仪的 Z 轴。俯仰、横滚对平地上的小车没有意义。</p>') +
      '<p>右边是一个理想陀螺仪（零偏为 0），车静止 60 秒。曲线在 0 附近随机地抖一点：这是噪声积分出来的“随机游走”，量级很小。下一步把零偏加上，看看真实的芯片是什么样。</p>',
    task: { kind: 'quiz', q: '陀螺仪 Z 轴读数一直是 +30 °/s，持续了 3 秒。车头转了多少？', opts: ['30°，逆时针', '90°，逆时针', '90°，顺时针', '没转，30 °/s 是噪声'], ans: 1, why: ['30 °/s 是速度，要乘时间。', '', '一般约定逆时针为正（右手定则，Z 轴朝上）。具体看芯片的安装方向。', '30 °/s 远大于噪声。'] },
    ok: '<p>30 × 3 = 90°。约定 Z 轴朝上、逆时针为正（右手定则）。陀螺仪装反了（芯片朝下），符号就反过来，上电先用手转一下车确认。</p>' },
  { sec: '零偏', title: '动手：零偏和上电标定', stage: 'chart', chart: CH_DRIFT, P: { b: 0.8, cal: 0 }, ctrls: [sl('b', '零偏', 0, 3, .05, .8, function (v) { return v.toFixed(2) + ' °/s'; }), tg('cal', '上电标定零偏', 0)],
    body: DEF('零偏（bias）', '<p>车完全不动，陀螺仪的读数也不是 0，而是一个小的固定值，比如 0.8 °/s。MPU6050 出厂零偏可达几 °/s，还会随温度变。积分以后，它会让航向角<b>每秒多漂 0.8°</b>，一分钟就是 48°。</p>') +
      '<p>好在零偏在短时间内基本不变，可以<b>上电时测出来减掉</b>：</p>' +
      DER(['上电后车静止，读 500 次 Z 轴角速度（约 1 秒），取平均值，就是零偏。', '以后每次读数都先减去它，再积分。', '剩下的“残余零偏”通常在 0.01~0.05 °/s 量级。']) +
      PIT(['标定时车在动（刚放下、手还扶着、电机在转）：零偏测错了，比不标定还糟。上电后等 1~2 秒再开始，或者按键触发标定。', '只在第一次上电标定，跑了 10 分钟芯片热了，零偏变了。比赛时每跑一个任务前重新标定一次（按键 → 等 1 秒 → 出发）。', '静止时也在积分噪声：可以加一个很小的死区（|ω| < 0.3 °/s 当 0），但别太大，否则慢转时会漏掉。']),
    task: { kind: 'check', goal: '打开上电标定，让 60 秒的漂移小于 1°（零偏随便设）。', fn: function (S, P) { return P.cal && Math.abs(driftRun(P.b, 1).y.slice(-1)[0]) < 1; } },
    ok: '<p>标定后 60 秒只漂零点几度。把零偏拉到 3 °/s 试试：不标定一分钟漂 180°，标定后照样很小。</p>' },
  { sec: '选型', title: 'MPU6050 还是串口姿态模块', read: true, stage: 'chart', chart: CH_DRIFT, P: { b: 1.5, cal: 1 },
    body: TBL(['', 'MPU6050（或 ICM-42688 等）', 'JY61P / JY901 类串口模块'], [['接口', 'I²C，读原始寄存器', 'UART（也有 I²C 版本），模块定时发数据包'], ['输出', '原始角速度、加速度，要自己标定、积分', '已经算好的角度（内部有 MCU 做融合解算）'], ['价格', '约 10 元', '约 40~80 元'], ['优点', '便宜，延迟小，自己全掌控', '省事；有的带温度补偿，零偏更小'], ['缺点', '自己写驱动和标定', '只能信它算的结果；6 轴模块的 yaw 也会漂（没有磁力计能校正），也要归零']]) +
      '<p>两种都有队伍用。<b>入门建议串口模块先跑起来</b>，把精力放在控制上；时间充裕或者想多学一点，就用 MPU6050 自己积分，这一章的代码两种都给了。</p>' +
      '<p>安装注意：</p><ul><li>尽量装在<b>车的转动中心</b>（两轮轴线中点）附近，远离电机（电机振动会让噪声变大）。</li><li>芯片要<b>水平</b>放置，Z 轴朝上。歪了一点，Z 轴读到的就不完全是航向角速度。</li><li>用泡棉胶或减震垫固定，别用硬胶把它和电机架死在一起。</li></ul>' +
      NOTE('有的同学想用加速度计“修正”航向：做不到。加速度计测的是重力方向，只能校正俯仰和横滚；航向角只有磁力计能校正，而小车上电机的磁场会严重干扰磁力计。所以小车的航向基本只靠陀螺仪积分 + 上电标定 + 场地特征校正。') },
  { sec: '航向环', title: '动手：用陀螺仪走直线', stage: 'chart', chart: CH_H1, anim: true, P: { mode: 1, kh: 0.5, cal: 1, gbias: 1.5 }, ctrls: [sl('kh', '航向环 Kh', 0, 10, .25, .5, function (v) { return v.toFixed(2); }), tg('cal', '上电标定零偏', 1), sl('gbias', '陀螺仪零偏', 0, 3, .1, 1.5, function (v) { return v.toFixed(1) + ' °/s'; })],
    body: '<p>航向环和第 5 章的方向环结构一样，只是偏差换了来源：</p>' +
      DER(['偏差 e = 当前航向 yaw − 目标航向（单位：度）。车头往左偏（逆时针）了，e > 0。', '差速 Δ = K<sub>h</sub> × e + K<sub>ω</sub> × ω。ω 是陀螺仪读到的角速度，起阻尼作用（就是 D 项，而且比对 e 差分干净得多）。', '左轮 = v + Δ，右轮 = v − Δ，交给速度环。']) +
      '<p>K<sub>h</sub> 的单位是 (cm/s)/°：车头每偏 1°，两轮差多少速度。右边 K<sub>h</sub> 很小，修正得慢；零偏没标定时，陀螺仪自己就在“骗”航向环，车会被它带偏。</p>',
    task: { kind: 'check', goal: '在零偏 ≥ 1 °/s 的情况下，让车停在离 B 点 1 cm 以内。', fn: function (S, P) { var r = h24R(p6(P), 1); return P.gbias >= 1 && r.M.ok && r.M.em < 1; } },
    hints: ['先打开标定，再把 Kh 加到 2~5。'],
    ok: '<p>这就是 2024H 任务一的做法：<b>标定 → 航向环直行 → 灰度看到弧线就停</b>。有了陀螺仪，“到 B 点”的判断也不用靠里程，而是看到 B 点处弧线的端点。</p>' },
  { sec: '转向', title: '动手：原地转 90°', stage: 'chart', chart: CH_TURN, anim: true, P: { kt: 2, ktd: 0, wm: 60 }, ctrls: [sl('kt', 'Kθ（角度）', .5, 6, .25, 2, function (v) { return v.toFixed(2); }), sl('ktd', 'Kω（角速度阻尼）', 0, 1, .05, 0, function (v) { return v.toFixed(2); }), sl('wm', '轮速限幅', 20, 100, 5, 60, function (v) { return v + ' cm/s'; })],
    body: '<p>很多题目要求“在某个点转向某个方向”：2024H 任务三，在 C 点、B 点、D 点都要换方向；直角弯、掉头也是。最稳的做法是<b>原地转</b>：左轮反转、右轮正转，车绕自己的中心转，位置不变。</p>' +
      '<p>控制律：w = K<sub>θ</sub> × 角度误差 − K<sub>ω</sub> × 角速度，左轮 = −w，右轮 = +w。</p>' +
      '<p>只有 K<sub>θ</sub> 会怎样？车转起来有惯性，速度环也要时间反应，到 90° 时车还在转，冲过头 20°，再转回来。加 K<sub>ω</sub>：转得越快，越早减速。和方向环的 D 是一回事，只不过角速度直接由陀螺仪测出来，又干净又准。</p>',
    task: { kind: 'check', goal: '超调 < 2°，最终误差 < 1°，1.2 秒内稳定在 ±1° 以内。', fn: function (S, P) { var m = turnM(turnRun(P)); return m.os < 2 && Math.abs(m.fin) < 1 && m.ts < 1.2; } },
    hints: ['Kθ = 3，Kω 加到 0.3~0.5。'],
    ok: '<p>代码里还加了一个“到位判定”：误差在 ±1° 以内、角速度也很小，连续保持 100 ms 才算转完，再进入下一段。</p>' },
  { sec: '斜线', title: '斜着走：角度怎么算', stage: 'chart', chart: CH_DIAG, P: { err: 2 }, ctrls: [sl('err', '航向误差', -6, 6, .1, 2, function (v) { return v.toFixed(1) + '°'; })],
    body: '<p>2024H 任务三要从 A 斜着走到 C。A 在左上，C 在右下：横向 100 cm，纵向 80 cm。</p>' +
      DER(['方向：以 AB 方向为 0°，A→C 是顺时针 atan(80/100) = 38.66°，即目标航向 −38.66°。', '距离：√(100² + 80²) = 128.06 cm。', 'B→D 也是一条斜线：从 B 往左下，航向 180° + 38.66° = 218.66°（或写成 −141.34°）。']) +
      '<p>航向差一点会怎样？终点的横向误差 ≈ 距离 × sin(航向误差)。128 cm 的斜线，差 1° 就偏 2.2 cm，差 3° 偏 6.7 cm。</p>' +
      '<p>所以斜线对陀螺仪的要求更高：<b>零偏标定</b>、<b>陀螺仪装水平</b>、<b>到弧线时车头方向要对</b>（下一章的弧线巡线结束时，车头并不正好是弧线切线方向，第 8 章会处理）。</p>' +
      NOTE('目标航向全部相对于“出发时车头的方向”。比赛时车放在 A 点，车头对准 B，上电标定，这时 yaw = 0 就是 AB 方向。放车时歪了 2°，后面所有斜线都歪 2°，所以要有一个靠边或靠线的摆放方法。'),
    task: { kind: 'check', goal: '找出终点横向误差刚好 5 cm 时，航向误差大约是多少（拖到 ±0.1° 以内）。', fn: function (S, P) { return Math.abs(Math.abs(Math.hypot(100, 80) * Math.sin(rad(P.err))) - 5) < 0.25; } },
    ok: '<p>约 2.2°。陀螺仪的残余零偏 0.03 °/s，跑 40 秒才累积 1.2°，问题不大；更大的误差来源往往是放车的初始角度和过弯后的车头方向。</p>' },
  { sec: '代码', title: '可以直接用的陀螺仪代码', read: true, stage: 'chart', chart: CH_TURN, anim: true, P: { kt: 3, ktd: .5, wm: 60 },
    body: '<p>三段：MPU6050 驱动 + 标定 + 积分；航向环（直行、原地转）；串口姿态模块的解析。10 ms 中断里的顺序：<b>读陀螺仪 → 读编码器 → 航向环或方向环 → 速度环 → 电机</b>。</p>' +
      CODE('gyro.c', C6_MPU, 'I²C 读两个字节大约 100 μs（400 kHz），放在 10 ms 中断里没问题。DriverLib 的 I²C 函数在不同 SDK 版本里可能略有差异，以你安装的 SDK 例程为准。') +
      CODE('heading.c', C6_HEAD) + CODE('jy61p.c', C6_JY, '用串口模块时，Gyro_10ms 换成直接读 jy_yaw，gz 可以用相邻两次 jy_yaw 的差值 ÷ 周期估算，或者解析模块的角速度包（0x55 0x52）。') },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('陀螺仪零偏 0.6 °/s，不标定，20 秒后航向漂多少度？', 12, 0.1, '°', '0.6 × 20 = 12°。'),
     num('从 B(100, 80) 走到 D(0, 0)，路线长度多少 cm？（保留一位小数）', 128.1, 0.1, 'cm', '√(100² + 80²) ≈ 128.1 cm。'),
     num('走 128 cm 的斜线，航向差 1.5°，终点横向偏多少 cm？（保留一位小数）', 3.4, 0.1, 'cm', '128 × sin(1.5°) ≈ 3.35 cm。'),
     opt('只用速度环（两轮设同样速度）走 1 米，车还是偏了 2 cm，主要原因是：', ['速度环没调好', '左右轮实际直径不同、地面打滑，编码器看不出来', '陀螺仪零偏', 'PWM 频率'], 1, '编码器测的是轮子转了多少，不是地面走了多少。', ['速度环调得再好也看不到这个误差。', '', '这时还没用陀螺仪。', '无关。']),
     opt('原地转 90° 总是冲过头 15° 再回来，应该：', ['减小 Kθ 到很小', '加角速度阻尼 Kω', '加积分', '提高速度限幅'], 1, '阻尼让车提前减速。', ['Kθ 太小会转得很慢，最后还磨蹭。', '', '积分会让超调更大。', '更快更容易冲过头。'])],
    '<p>到这里，车能沿线走、能在没线的地方走直线和斜线、能原地转向。2024H 需要的运动能力全有了。</p>', CH_DIAG, { P: { err: 1.5 } }),
  summaryStep(CH_H1, ['速度环让两轮“编码器上”一样快；轮径差、打滑让车仍会慢慢偏，要靠陀螺仪。', '陀螺仪测角速度，积分得航向；只关心 Z 轴，逆时针为正。', '零偏会被积分放大：上电静止 1 秒取平均减掉，每个任务前重新标定。', 'MPU6050 便宜可控、串口姿态模块省事；装水平、靠近转动中心、远离电机。', '航向环：Δ = Kh·(yaw − 目标) + Kω·ω；原地转：w = Kθ·误差 − Kω·ω，加到位判定。', '斜线航向 = atan2(Δy, Δx)；终点误差 ≈ 距离 × 航向误差（弧度）。'],
    ['InvenSense MPU-6000/6050 寄存器手册：0x1A、0x1B、0x43~0x48。', '维特智能 JY61P 使用说明书：数据包格式、波特率、归零指令。', '《惯性导航》（秦永元）：陀螺仪误差模型、零偏、随机游走。'], { mode: 1, kh: 3, cal: 1 },
    '<p>小车现在能“看”线、能“感觉”方向了。可很多题还要它<b>认东西</b>：2021F 的病房号数字、2025E 的靶心、跟随小车的前车。这些交给摄像头模块（OpenMV、K230、MaixCam），它认出来以后，结果怎么可靠地传给 MSPM0？波特率、数据包、校验、丢包怎么办？下一章：<b>串口</b>。</p>')
] });
