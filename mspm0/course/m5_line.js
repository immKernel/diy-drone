/* ===================== 第 5 章 · 灰度巡线：方向环 ===================== */
function lineR(P) { return memo('ln' + JSON.stringify(P), function () { var r = lineRun(P, P.T || 16); r.S = lineScore(r); return r; }); }
var CH_LINE = function (g, W, H, P) {
  var r = lineR(P), S = r.S, tEnd = r.t[r.t.length - 1], tp = playT('line', JSON.stringify(P), tEnd, P.sp || 1.5), n = idxAt(r.t, tp), wide = W > 760;
  var hA = (H - 50) * 0.66, bA = { x: 6, y: 6, w: W - 12, h: hA };
  var V = fieldView(bA, -25, 265, -25, 175); drawFloor(g, V); drawTrack(g, V, TRK);
  polyline(g, r.x.slice(0, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[i])]; }), 'rgba(245,158,11,.85)', 2);
  var bk = senseAll({ x: r.x[n], y: r.y[n], th: r.th[n] }, TRK); drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: bk });
  var y1 = 12 + hA, h1 = H - 50 - hA - 6, wl = Math.min(240, W * 0.3);
  /* 探头条 */
  var cw = (wl - 20) / 8; for (var i = 0; i < 8; i++) { g.fillStyle = bk[i] > .5 ? '#111' : '#f5f5f4'; g.fillRect(16 + i * cw, y1 + 14, cw - 3, Math.min(34, h1 - 40)); g.strokeStyle = col('border'); g.strokeRect(16 + i * cw, y1 + 14, cw - 3, Math.min(34, h1 - 40)); }
  txt(g, '8 个探头（左 → 右），黑 = 看到线', 16, y1 + Math.min(34, h1 - 40) + 32, { size: 12, c: col('text-muted') });
  var t0 = Math.max(0, tp - 4), i0 = idxAt(r.t, t0);
  plot(g, { x: wl + 10, y: y1, w: W - wl - 16, h: h1 }, [{ x: r.t.slice(i0, n + 1), y: r.e.slice(i0, n + 1), c: col('accent'), w: 1.8, step: true, lab: '偏差 e（cm，线在右为正）' }], { x0: t0, x1: t0 + 4, y0: -7, y1: 7 });
  var done = tp >= tEnd - 1e-6, st;
  if (!S.ok && done) st = '✗ ' + f1(tEnd) + ' s 时丢线冲出赛道';
  else st = (S.lap != null && tp >= S.lap ? '✓ 一圈 ' + f2(S.lap) + ' s' : '跑一圈中… ' + f1(tp) + ' s') + '    最大偏离 ' + f1(S.emax) + ' cm    直道摆动 ' + f2(S.rms) + ' cm';
  txt(g, st, 10, H - 24, { b: 1, c: done ? (S.ok ? col('i') : col('j')) : col('text') });
  txt(g, '方向环：差速 = Kp·e' + (P.kd ? ' + Kd·de/dt' : '') + '；左轮 = v + 差速，右轮 = v − 差速；' + (P.spdOn ? '速度环 PI 跟踪' : '直接换算成占空比（没有速度环）') + '；基础速度 ' + P.v + ' cm/s', 10, H - 4, { size: 12, c: col('text-muted') });
};
/* 灰度探头的物理 */
function grayCurve(h) {
  var rs = 1 + 1.2 * h, amp = h < 3 ? h / 3 : 1 / (1 + Math.pow((h - 3) / 18, 2)), xs = [], ys = [];
  for (var x = -25; x <= 25; x += 0.25) { var s = 0, ws = 0; for (var u = -rs; u <= rs; u += rs / 20) { var w = Math.exp(-2 * u * u / (rs * rs)), on = Math.abs(x + u) < 9; s += w * (on ? 0.08 : 0.92); ws += w; } xs.push(x); ys.push(amp * s / ws); }
  var mx = Math.max.apply(null, ys), mn = Math.min.apply(null, ys); return { x: xs, y: ys, con: (mx - mn) / Math.max(mx, 1e-6), sig: mx };
}
var CH_GRAY = function (g, W, H, P) {
  var c = grayCurve(P.h), thr = 0.5 * (Math.max.apply(null, c.y) + Math.min.apply(null, c.y));
  var Q = plot(g, { x: 6, y: 6, w: W - 12, h: H - 70 }, [{ x: c.x, y: c.y, c: col('accent'), w: 2.4, lab: '接收管的输出（相对值）' }], { x0: -25, x1: 25, y0: 0, y1: 1, xl: '探头相对黑线中心的位置 / mm', title: '一个探头从左到右扫过 18 mm 宽的黑胶带，离地 ' + P.h + ' mm', hl: [[thr, col('j'), '比较器阈值']] });
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(Q.X(-9), Q.T, Q.X(9) - Q.X(-9), Q.B - Q.T);
  var ok = c.con > .6 && c.sig > .5;
  txt(g, '黑白对比度 ' + Math.round(c.con * 100) + '%    白色时的信号强度 ' + Math.round(c.sig * 100) + '%   ' + (ok ? '✓' : c.sig <= .5 ? '✗ 太近或太远，反射回来的光太弱' : '✗ 光斑比线还宽，黑白分不开'), 10, H - 32, { b: 1, c: ok ? col('i') : col('j') });
  txt(g, '灰色带：黑胶带的位置。光斑越大，边缘越“糊”', 10, H - 10, { c: col('text-muted') });
};
/* 偏差计算 */
var CH_ERR = function (g, W, H, P) {
  var st = { x: -CAR.sd, y: -P.off, th: 0 }, T = [{ t: 'L', x1: -50, y1: 0, x2: 50, y2: 0 }], bk = senseAll(st, T), e = lineErr(bk, P.an);
  var cx = W / 2, sc = Math.min(28, (W - 40) / 16), y0 = 70;
  g.fillStyle = '#eceae4'; g.fillRect(20, y0 - 40, W - 40, 90);
  g.fillStyle = '#111'; g.fillRect(cx + P.off * sc - CAR.tape / 2 * sc, y0 - 40, CAR.tape * sc, 90);
  for (var i = 0; i < 8; i++) { var x = cx + (i - 3.5) * CAR.sp * sc; g.fillStyle = P.an ? 'rgb(' + Math.round(255 * (1 - bk[i])) + ',' + Math.round(80 + 120 * (1 - bk[i])) + ',' + Math.round(80 * (1 - bk[i])) + ')' : bk[i] > .5 ? '#ef4444' : '#22c55e'; g.beginPath(); g.arc(x, y0, sc * 0.35, 0, 7); g.fill(); txt(g, P.an ? bk[i].toFixed(2) : (bk[i] > .5 ? '1' : '0'), x, y0 + 36, { al: 'center', size: 12, c: col('text') }); txt(g, ((i - 3.5) * CAR.sp).toFixed(2), x, y0 - 28, { al: 'center', size: 10.5, c: col('text-muted') }); }
  txt(g, '探头位置 / cm', 24, y0 - 46, { size: 11, c: col('text-muted') });
  var xs = [], yd = [], ya = []; for (var o = -7; o <= 7; o += 0.05) { var b2 = senseAll({ x: -CAR.sd, y: -o, th: 0 }, T); xs.push(o); var d1 = lineErr(b2, 0), d2 = lineErr(b2, 1); yd.push(d1 == null ? NaN : d1); ya.push(d2 == null ? NaN : d2); }
  var S = [{ x: xs, y: xs, c: col('text-muted'), w: 1.2, dash: [5, 4], lab: '理想' }, { x: xs, y: yd, c: col('j'), w: 2, lab: '数字（0/1）加权' }]; if (P.an) S.push({ x: xs, y: ya, c: col('accent'), w: 2, lab: '模拟值加权' });
  var Q = plot(g, { x: 6, y: y0 + 60, w: W - 12, h: H - y0 - 100 }, S, { x0: -7, x1: 7, y0: -7, y1: 7, xl: '线的真实位置 / cm', yl: '算出的偏差 e / cm' });
  g.fillStyle = col('j'); g.beginPath(); g.arc(Q.X(P.off), Q.Y(e == null ? 0 : e), 5, 0, 7); g.fill();
  txt(g, '线在 ' + f2(P.off) + ' cm，算出 e = ' + (e == null ? '没看到线' : f2(e) + ' cm'), 10, H - 12, { b: 1 });
};
/* 差速运动学 */
var CH_KIN = function (g, W, H, P) {
  var vL = P.vl, vR = P.vr, v = (vL + vR) / 2, w = (vR - vL) / CAR.b, R = Math.abs(w) < 1e-6 ? Infinity : v / w;
  var V = fieldView({ x: 10, y: 10, w: W - 20, h: H - 80 }, -120, 120, -70, 110); drawFloor(g, V);
  var x = 0, y = 0, th = Math.PI / 2, pts = [[V.X(0), V.Y(0)]]; for (var k = 0; k < 300; k++) { x += v * Math.cos(th) * 0.01; y += v * Math.sin(th) * 0.01; th += w * 0.01; pts.push([V.X(x), V.Y(y)]); }
  polyline(g, pts, '#f59e0b', 2.5);
  if (isFinite(R) && Math.abs(R) < 400) { var icx = -R, icy = 0; g.fillStyle = col('j'); g.beginPath(); g.arc(V.X(icx), V.Y(icy), 5, 0, 7); g.fill(); g.strokeStyle = col('j'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(V.X(icx), V.Y(icy)); g.lineTo(V.X(0), V.Y(0)); g.stroke(); g.setLineDash([]); txt(g, '转弯圆心', V.X(icx) + 6, V.Y(icy) - 8, { size: 12, c: col('j') }); }
  drawCar(g, V, 0, 0, Math.PI / 2, { bk: false });
  /* 轮速箭头 */
  var s = V.s * 0.4; arrow(g, V.X(-CAR.b / 2), V.Y(0), V.X(-CAR.b / 2), V.Y(vL * 0.4), '#2563eb', 3); arrow(g, V.X(CAR.b / 2), V.Y(0), V.X(CAR.b / 2), V.Y(vR * 0.4), '#2563eb', 3);
  txt(g, '前进速度 v = (vL + vR)/2 = ' + f1(v) + ' cm/s    角速度 ω = (vR − vL)/b = ' + f2(w) + ' rad/s（' + f0(deg(w)) + '°/s）    转弯半径 R = v/ω = ' + (isFinite(R) ? f1(R) + ' cm' : '∞（直行）'), 10, H - 40, { b: 1 });
  txt(g, '橙线：照这样开 3 秒的轨迹。轮距 b = 15 cm。ω > 0 是左转（逆时针）', 10, H - 16, { c: col('text-muted') });
};

var C5_LINE = `/* line.c —— 8 路灰度巡线（方向环 PD，输出给速度环） */
#include "ti_msp_dl_config.h"

extern volatile float target_L, target_R;

/* SysConfig：GPIO 组 GRAY，引脚 S0~S7，输入，上拉。看到黑线输出 1（不同模块可能相反，取反即可） */
static const uint32_t GRAY_PIN[8] = { GRAY_S0_PIN, GRAY_S1_PIN, GRAY_S2_PIN, GRAY_S3_PIN,
                                      GRAY_S4_PIN, GRAY_S5_PIN, GRAY_S6_PIN, GRAY_S7_PIN };
static const float POS[8] = { -5.25f, -3.75f, -2.25f, -0.75f, 0.75f, 2.25f, 3.75f, 5.25f };   // 探头横向位置 cm，右为正

typedef struct { float kp, kd, e1, df; } DirPD_t;
DirPD_t dir = { .kp = 14.0f, .kd = 1.0f };    // 单位：(cm/s) / cm
float line_err = 0;      // cm，线在右为正
uint8_t line_seen = 0;   // 这一帧看到几个黑点
uint16_t lost_cnt = 0;   // 连续丢线的周期数

/* 读 8 路，算加权平均偏差。返回 0 表示没看到线 */
static uint8_t Gray_Read(float *err)
{
    float s = 0; uint8_t n = 0;
    for (int i = 0; i < 8; i++) {
        if (DL_GPIO_readPins(GRAY_PORT, GRAY_PIN[i])) { s += POS[i]; n++; }
    }
    if (n == 0) return 0;
    if (n >= 6) return 9;          // 几乎全黑：横线 / 十字 / 终点线，交给任务状态机处理
    *err = s / n;
    return n;
}

/* 每 10 ms 调用：base = 基础速度 cm/s */
void Line_Follow_10ms(float base)
{
    float e;
    line_seen = Gray_Read(&e);
    if (line_seen == 0) {                  // 丢线：沿用上次的方向，再狠一点
        lost_cnt++;
        e = (line_err > 0) ? 6.0f : -6.0f;
    } else if (line_seen == 9) {
        e = 0;                             // 横线上先直走
    } else {
        lost_cnt = 0;
    }
    float de = (e - dir.e1) / 0.01f;       // 偏差的变化率 cm/s
    dir.e1 = e;
    dir.df += 0.25f * (de - dir.df);       // 一阶低通：数字探头的 e 是一格一格跳的，D 项必须滤一下
    float diff = dir.kp * e + dir.kd * dir.df;

    float v = base * (1.0f - 0.08f * fabsf(e));   // 偏得越多越慢（可选）
    if (v < 0.5f * base) v = 0.5f * base;
    target_L = v + diff;                   // 线在右 → e > 0 → 左轮快 → 右转
    target_R = v - diff;
    line_err = e;
}`;

CHAPTERS.push({ id: 'm5', title: '灰度巡线：方向环', tags: 'ctl,mea,emb', sum: '灰度探头怎么分黑白、装多高；8 个 0/1 怎么变成一个偏差；差速运动学；方向环只用 P 为什么左右摆、加 D 为什么稳；方向环套在速度环外面的串级结构；速度、过弯、丢线和十字路口。', steps: [
  { sec: '开篇', title: '8 个小灯，一条黑线', read: true, stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 14, kd: 1, v: 55, spdOn: 1 },
    body: ROAD('m5') + HOOK('<p>上一章的速度环让两个轮子说多快就多快，位置环还能停在指定的距离。</p>', '<p>让车自己沿着地上的黑线走：8 个灰度探头告诉它线在哪边，<b>方向环</b>算出左右轮该差多少，交给速度环去执行。</p>') +
      '<p>右边就是这一章最后要做到的效果：一条 1.8 cm 宽的黑胶带，有直道、大弯和一个急弯鼓包。车头前面一排 8 个探头，红点表示看到了黑线。右侧曲线是程序算出的偏差 e：线在车头右边为正。</p>' +
      '<p>巡线小车的控制分两层：</p><ol><li><b>方向环</b>（外环）：看偏差 e，算出“左轮比右轮快多少”。</li><li><b>速度环</b>（内环）：把左右轮拉到各自的设定速度。</li></ol>' +
      '<p>2024H 的半圆弧段、2021F 送药小车、2022C 跟随小车，都要巡线。这一章是电赛小车的核心。</p>' },
  { sec: '探头', title: '灰度探头怎么分黑白', stage: 'chart', chart: CH_GRAY, P: { h: 25 }, ctrls: [sl('h', '探头离地高度', 1, 40, 1, 25, function (v) { return v + ' mm'; })],
    body: '<p>每个灰度探头是一对<b>红外发射管 + 接收管</b>：发射管往地上打光，接收管收反射回来的光。白色地面反射强，黑胶带吸收大部分光，接收到的就弱。模块上的比较器把它和一个阈值比，输出 0 或 1（有的模块也直接给模拟电压）。</p>' +
      '<p>安装高度很关键：</p><ul><li><b>太高</b>：光斑变大，比黑线还宽时，探头同时看到黑和白，对比度下降；环境光干扰也更大。</li><li><b>太低</b>：发射管的光斜着打出去，反射光进不了接收管；离地太近还容易刮到场地。</li></ul>' +
      '<p>一般在 <b>5~15 mm</b>。装好以后用模块上的电位器调阈值：探头放在白纸上、再放在黑线上，调到两种情况下指示灯都能分清。</p>' +
      PIT(['场地反光（喷绘布、地板胶）：反光时白色比黑色还暗或者亮得饱和。电赛场地常用喷绘布，提前拿同样的材料测试。', '阳光直射：红外接收管被太阳光的红外淹没。比赛场馆一般是室内，但靠窗的位置要注意，可以给探头加遮光罩。', '每个探头的灵敏度不一样：同一块板子 8 个探头的阈值也会差一点，好的模块能单独调或者做软件标定。']),
    task: { kind: 'check', goal: '调高度，让黑白对比度 > 60%，同时信号强度 > 50%。', fn: function (S, P) { var c = grayCurve(P.h); return c.con > .6 && c.sig > .5; } },
    ok: '<p>大约 2~15 mm 都行。还有一个容易忽略的点：车在加速、刹车时会前后点头，探头高度跟着变。所以别装在极限位置，留点余量。</p>' },
  { sec: '偏差', title: '8 个 0/1 怎么变成一个偏差', stage: 'chart', chart: CH_ERR, P: { off: 1.2, an: 0 }, ctrls: [sl('off', '黑线的真实位置', -7, 7, .05, 1.2, function (v) { return v.toFixed(2) + ' cm'; }), tg('an', '用模拟值', 0)],
    body: '<p>8 个探头间隔 1.5 cm，从左到右的横向位置是 −5.25、−3.75 …… 5.25 cm。最常用的算法是<b>加权平均</b>：</p>' +
      '<p style="text-align:center">e = Σ(第 i 个探头的位置 × 它看到黑线没有) ÷ 看到黑线的探头个数</p>' +
      '<p>线宽 1.8 cm 比探头间隔宽一点，所以通常有 1~2 个探头同时看到线。只有 1 个看到时，e 就是它的位置；2 个相邻的都看到，e 是两者中间。拖动线的位置，看看右下的曲线：</p>' +
      '<ul><li><b>数字输出</b>：e 是一级一级的台阶，每级 0.75 cm。线在两个台阶之间移动时，e 不变。</li><li><b>模拟输出</b>：每个探头给出“有多黑”的连续值，加权后 e 几乎是一条直线，分辨率高得多。</li></ul>' +
      '<p>台阶的坏处是：控制器看到的偏差“一跳一跳”，D 项（偏差的变化率）会出现很大的尖刺。所以数字探头的 D 项一定要滤波，模拟探头会舒服很多。</p>' +
      NOTE('线跑出 ±6 cm 以外，8 个探头都看不到了，e 就没有定义——这就是“丢线”，后面专门处理。'),
    task: { kind: 'quiz', q: '探头 3、4、5（位置 −0.75、0.75、2.25）同时看到黑线，加权平均的 e 是：', opts: ['0', '0.75 cm', '2.25 cm', '1.5 cm'], ans: 1, why: ['那是只有 3、4 号看到的情况。', '', '那是只有 5 号看到。', '算一下：(−0.75 + 0.75 + 2.25) ÷ 3。'] },
    ok: '<p>(−0.75 + 0.75 + 2.25) ÷ 3 = 0.75 cm。三个探头同时看到，可能是线斜着经过，也可能是线比较宽。</p>' },
  { sec: '运动学', title: '差速：两个轮子怎么转弯', stage: 'chart', chart: CH_KIN, P: { vl: 60, vr: 40 }, ctrls: [sl('vl', '左轮速度 vL', -80, 100, 1, 60, function (v) { return v + ' cm/s'; }), sl('vr', '右轮速度 vR', -80, 100, 1, 40, function (v) { return v + ' cm/s'; })],
    body: '<p>两轮差速小车没有方向盘，靠左右轮的速度差转弯：</p>' +
      DER(['前进速度：v = (v<sub>L</sub> + v<sub>R</sub>) ÷ 2', '转弯角速度：ω = (v<sub>R</sub> − v<sub>L</sub>) ÷ b，b 是轮距（左右轮之间的距离）', '转弯半径：R = v ÷ ω']) +
      '<p>反过来，想以速度 v、角速度 ω 行驶，就给 v<sub>L</sub> = v − ω·b/2、v<sub>R</sub> = v + ω·b/2。方向环的输出“差速” Δ 就是 ω·b/2：<b>左轮 = v + Δ，右轮 = v − Δ</b>，Δ > 0 右转。</p>' +
      '<p>几个特殊情况拖一拖看：v<sub>L</sub> = v<sub>R</sub> 直行；v<sub>L</sub> = −v<sub>R</sub> 原地转（R = 0）；一个轮子为 0，绕着那个轮子转。</p>',
    task: { kind: 'check', goal: '配出半径 40 cm 的左转弯，前进速度 50 cm/s（误差各 ±2）。', fn: function (S, P) { var v = (P.vl + P.vr) / 2, w = (P.vr - P.vl) / CAR.b, R = v / w; return Math.abs(v - 50) <= 2 && w > 0 && Math.abs(R - 40) <= 2; } },
    hints: ['ω = v ÷ R = 50 ÷ 40 = 1.25 rad/s，左转所以右轮快。', 'Δ = ω·b/2 = 1.25 × 7.5 ≈ 9.4，左轮约 41，右轮约 59。'],
    ok: '<p>vL ≈ 40.6，vR ≈ 59.4。2024H 的半圆半径 40 cm，速度 50 cm/s 过弯时，两个轮子就要差这么多。</p>' },
  { sec: '方向环', title: '动手：只用 P 巡线', stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 4, kd: 0, v: 55, spdOn: 1 }, ctrls: [sl('kp', '方向环 Kp', 0, 50, 1, 4)],
    body: '<p>最简单的方向环：差速 Δ = K<sub>p</sub> × e。线在右边（e > 0），左轮加速、右轮减速，车往右拐回去。</p>' +
      '<p>K<sub>p</sub> 的单位是 (cm/s)/cm：偏 1 cm，两轮各差多少 cm/s。右边的 K<sub>p</sub> = 4 太小，进了急弯拐不过来，冲出去了。慢慢加大，看看会发生什么。</p>',
    task: { kind: 'check', goal: '找一个 Kp 让车跑完一整圈不丢线。', fn: function (S, P) { return P.kd === 0 && lineR(P).S.ok; } },
    ok: '<p>能跑完了，但仔细看偏差曲线和车尾的轨迹：车一直在线两边“扭”，直道上也停不下来。K<sub>p</sub> 再大，扭得更快，过弯更贴线，可直道上更抖。只用 P 好像怎么都差点意思。</p>' },
  { sec: '方向环', title: '为什么会摆：加上 D', stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 14, kd: 0, v: 55, spdOn: 1 }, ctrls: [sl('kp', '方向环 Kp', 0, 50, 1, 14), sl('kd', '方向环 Kd', 0, 3, .1, 0, function (v) { return v.toFixed(1); })],
    body: '<p>为什么只用 P 会左右摆？想一下车偏到线左边以后发生了什么：</p>' +
      DER(['线在右边，e > 0，车开始右转。', '车头转向右边，<b>开始往线靠</b>。偏差在减小，但车头还朝着右边斜着走。', 'e 减到 0 的那一刻，车头还是斜的，于是冲过了线。', '线到了左边，又开始左转……来回摆。']) +
      '<p>问题在于 P 只看“偏了多少”，不看“正在往哪边走”。车的方向要靠速度差慢慢转过来，有<b>惯性</b>，P 总是“晚一步”。</p>' +
      DEF('D（微分）：看趋势', '<p>de/dt：偏差变化的快慢。偏差正在快速减小（车正朝线冲过去），D 项就提前往反方向打一点，<b>在到线之前把车头摆正</b>。像开车时快回到车道中间就提前回方向盘。</p>') +
      '<p>加一点 K<sub>d</sub>，看看直道上的摆动和最大偏离。</p>',
    task: { kind: 'check', goal: '跑完一圈，最大偏离 < 2 cm，直道摆动 < 0.5 cm。', fn: function (S, P) { var s = lineR(P).S; return s.ok && s.emax < 2 && s.rms < 0.5; } },
    hints: ['Kp = 14 不动，Kd 从 0 往上加到 0.8~1.2。'],
    ok: '<p>K<sub>d</sub> 一加，直道立刻稳了，过弯也更贴线。方向环一般是 <b>PD</b>，很少用 I（偏差的积分没有意义：车一直往前跑，线的位置也一直在变）。</p><p>D 也别太大：数字探头的 e 是台阶状的，K<sub>d</sub> 大了每跨一个台阶差速就“抽”一下。代码里对 de/dt 做了一阶低通。</p>' },
  { sec: '串级', title: '方向环 + 速度环：为什么要串起来', stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 14, kd: 1, v: 55, spdOn: 0, vbat: 0.9 }, ctrls: [tg('spdOn', '打开速度环', 0), sl('vbat', '电池电压（相对 12 V）', .85, 1.05, .01, .9, function (v) { return (v * 12).toFixed(1) + ' V'; })],
    body: '<p>方向环算出了“左轮 v + Δ，右轮 v − Δ”。这两个数可以直接换算成占空比给电机（左边没有速度环的版本），也可以交给速度环。</p>' +
      '<p>不用速度环，Δ 就是一个占空比的差，它到底让两个轮子差了多少速度，要看电池电压、电机的个体差异、死区——第 2 章那些毛病全回来了：调好的 K<sub>p</sub>、K<sub>d</sub> 换一块电池就不对了，直道上还被那个弱电机一直往右拽。</p>' +
      '<p>串上速度环以后，方向环说“差 10 cm/s”，两个轮子就真的差 10 cm/s，<b>方向环的参数和电池、电机都无关了</b>。</p>' +
      '<div class="scroll"><table><tr><th>环</th><th>输入</th><th>输出</th><th>周期</th><th>控制器</th></tr><tr><td>方向环（外）</td><td>灰度偏差 e</td><td>差速 Δ</td><td>10 ms</td><td>PD</td></tr><tr><td>速度环（内）</td><td>v ± Δ 和编码器速度</td><td>占空比</td><td>10 ms</td><td>PI</td></tr></table></div>',
    task: { kind: 'check', goal: '在 11 V 以下，打开速度环，跑完一圈且最大偏离 < 2.5 cm。', fn: function (S, P) { var s = lineR(P).S; return P.vbat * 12 <= 11.01 && P.spdOn && s.ok && s.emax < 2.5; } },
    ok: '<p>关掉速度环再比一比：同样的方向环参数，表现完全不同。这就是第 4 章花那么多力气做速度环的原因。</p>' },
  { sec: '速度', title: '跑快一点：速度、前瞻和弯道减速', stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 14, kd: 1, v: 90, spdOn: 1, slow: 0 }, ctrls: [sl('v', '基础速度', 30, 110, 5, 90, function (v) { return v + ' cm/s'; }), sl('kp', '方向环 Kp', 0, 50, 1, 14), sl('kd', '方向环 Kd', 0, 3, .1, 1, function (v) { return v.toFixed(1); }), sl('slow', '弯道减速系数', 0, 1, .05, 0, function (v) { return v.toFixed(2); })],
    body: '<p>速度一高，问题都来了：同样的偏差，车在 10 ms 里走得更远；探头只在车头前 7 cm，等它发现弯道，车已经冲进去了。</p>' +
      '<p>几个常用办法：</p><ul><li><b>加大 K<sub>p</sub>、K<sub>d</sub></b>：速度快了，转向也要更快。很多车用“增益随速度变”。</li><li><b>弯道减速</b>：偏差越大，基础速度越低：v = v<sub>0</sub> × (1 − k·|e|/5)。直道全速，弯道自动慢下来。</li><li><b>探头往前装</b>：探头离后轴越远，“看到”得越早，相当于自带 D 的效果，但车身变长、急弯时探头会扫出线外。</li></ul>' +
      '<p>右边是 90 cm/s。试试让它跑得又快又稳。</p>',
    task: { kind: 'check', goal: '一圈在 10 秒以内，最大偏离 < 3 cm。', fn: function (S, P) { var s = lineR(P).S; return s.ok && s.lap < 10 && s.emax < 3; } },
    hints: ['先把 Kp 加到 20、Kd 加到 1.5 左右。', '还不行就加一点弯道减速（0.3~0.5）。'],
    ok: '<p>比赛里要的往往不是“最快”，而是“每次都稳”。调参时多跑几圈，看最坏的一圈；换个起点、换个电量再跑。</p>' },
  { sec: '丢线', title: '丢线、直角和十字路口', read: true, stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 6, kd: 0, v: 70, spdOn: 1 },
    body: '<p>车总有看不到线的时候：急弯冲出去、线断了、走到了没有线的区域（2024H 的直线段）。程序必须定义好这时候怎么办：</p>' +
      TBL(['情况', '探头看到的', '常见处理'], [['短暂丢线（急弯冲出）', '全白，但上一次 e 很大', '<b>记住上次的方向</b>，按最大偏差继续转，通常几十毫秒就找回来'], ['长时间丢线', '全白超过 0.3~0.5 s', '停车或交给任务状态机（比如 2024H 的直线段改用陀螺仪）'], ['直角弯', '一侧连续 3~4 个探头同时变黑', '降速，原地或小半径转 90°，再接着巡线'], ['十字路口 / 横线', '6 个以上同时变黑', '直行通过（不让它影响 e），同时计数：“第几个路口”'], ['终点线 / 停车线', '全黑', '刹车']]) +
      '<p>右边这辆车 K<sub>p</sub> 太小、速度太快，在鼓包急弯处冲了出去，丢线超过 0.6 秒就停了。</p>' +
      PIT(['丢线时 e = 0：程序以为车正好在线上，直着往前冲，越走越远。一定要沿用上次的方向。', '十字路口时加权平均把 e 拉到 0 附近，看似没问题；但 T 字路口一侧全黑，e 会被拉向一边，车就被“拐”进岔路。要先识别路口，再决定 e 怎么算。']) },
  { sec: '代码', title: '可以直接用的巡线代码', read: true, stage: 'chart', chart: CH_LINE, anim: true, P: { kp: 14, kd: 1, v: 55, spdOn: 1 },
    body: '<p>方向环的输出直接写第 4 章的 <code>target_L</code>、<code>target_R</code>，速度环照旧。10 ms 中断里的顺序是：<b>读灰度 → 方向环 → 速度环 → 电机</b>。</p>' + CODE('line.c', C5_LINE, '8 路灰度如果是 I²C 或串口输出的模块，只需要把 Gray_Read 改成读那 8 个值。') +
      '<h3>真车调参顺序</h3><ol><li>速度环先调好（第 4 章）。</li><li>基础速度 30 cm/s，K<sub>d</sub> = 0，K<sub>p</sub> 从小往大加，直到过弯不丢线、直道开始轻微摆动。</li><li>加 K<sub>d</sub>，直到直道不摆。</li><li>速度每提高 20 cm/s，重复 2、3 步，记下每个速度的参数。</li></ol>' },
  EX('练习', '本章练习', '<p>5 道小题。</p>',
    [num('轮距 15 cm，想以 60 cm/s 前进、角速度 −2 rad/s（右转），左轮速度多少？', 75, 0.1, 'cm/s', 'vL = v − ω·b/2 = 60 − (−2)(7.5) = 75 cm/s。'),
     num('探头 0、1（位置 −5.25、−3.75）看到线，加权平均 e = ？', -4.5, 0.01, 'cm', '(−5.25 − 3.75) ÷ 2 = −4.5 cm，线在左边。'),
     opt('只用 P 巡线，直道上一直左右摆。最好的办法是：', ['减小 Kp', '加 D', '加 I', '降低速度环的 Kp'], 1, 'D 让车提前摆正车头。', ['摆动会小一些，但过弯就不够了。', '', 'I 会让摆动更厉害。', '速度环不是问题所在。']),
     opt('不用速度环、直接把方向环输出换算成占空比，主要问题是：', ['算得太慢', '方向环的效果随电池、电机差异变化', '没法转弯', 'PWM 不够用'], 1, '速度环把“差速”变成真实的速度差。', ['算得很快。', '', '能转弯。', '够用。']),
     opt('8 个探头全白持续了 20 ms，前一次 e = +4.5 cm。应该：', ['e = 0 直走', '按 e = +6 继续右转', '立即停车', '倒车'], 1, '短暂丢线多半是急弯冲出去了。', ['会越走越远。', '', '20 ms 太短，停车太保守。', '没必要。'])],
    '<p>巡线 = 灰度测偏差 + 方向环 PD + 速度环 PI。</p>', CH_ERR, { P: { off: -4.5, an: 0 } }),
  summaryStep(CH_LINE, ['灰度探头：红外反射，黑弱白强；离地 5~15 mm；比较器阈值现场调。', '偏差 = 看到线的探头位置的加权平均；数字输出是台阶，模拟输出更细。', '差速运动学：v = (vL+vR)/2，ω = (vR−vL)/b；左 = v + Δ，右 = v − Δ。', '方向环用 PD：P 拉回来，D 防止冲过头摆动；D 要滤波。', '方向环套在速度环外面：参数与电池、电机无关。', '速度快了要更大增益、弯道减速；丢线沿用上次方向，路口先识别再处理。'],
    ['TI 的 “TI-RSLK MAX” 机器人小车课程：用 MSP432 / MSPM0 讲巡线、编码器和状态机，有完整的实验手册。', '全国大学生智能汽车竞赛的技术报告：电磁、光电组的方向控制写得很细。'], { kp: 14, kd: 1, v: 55, spdOn: 1 },
    '<p>有线的时候车已经走得很好了。可是 2024H 一半的路段<b>地上根本没有线</b>：从 A 到 B 要走一条看不见的 100 cm 直线，从 A 到 C 还要斜着走。只靠编码器，两个轮子差一点点（轮径差、打滑），车头就慢慢偏了。怎么知道车头转了多少度？下一章：<b>陀螺仪</b>。</p>')
] });
