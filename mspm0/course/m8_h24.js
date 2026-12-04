/* ===================== 第 8 章 · 实战：2024 年 H 题 ===================== */
var H8 = { v: 50, kp: 14, kd: 1, kh: 3, khd: 0.1, mode: 1, cal: 1 };
function p8(P) { var q = {}; for (var k in H8) q[k] = H8[k]; for (var j in P) q[j] = P[j]; if (!q.vf) q.vf = q.v; return q; }
var CH_H24 = function (g, W, H, P) {
  var Q = p8(P), task = P.task || 2, r = h24R(Q, task), M = r.M, tEnd = r.t[r.t.length - 1], tp = playT('h24', JSON.stringify(Q) + task, tEnd, task === 4 ? 4 : 1.5), n = idxAt(r.t, tp), wide = W > 760;
  var hA = (H - 56) * 0.7, bA = { x: 6, y: 6, w: W - 12, h: hA };
  var V = fieldView(bA, -55, 155, -15, 95); drawH24(g, V, { diag: task >= 3 });
  var a = task === 4 ? Math.max(0, n - 900) : 0; polyline(g, r.x.slice(a, n + 1).map(function (v, i) { return [V.X(v), V.Y(r.y[a + i])]; }), 'rgba(245,158,11,.9)', 2.2);
  r.ev.forEach(function (e) { if (e[0] > tp) return; g.strokeStyle = e[1] === 'beep' ? '#16a34a' : '#ef4444'; g.lineWidth = 2; g.beginPath(); g.arc(V.X(e[4]), V.Y(e[5]), 6, 0, 7); g.stroke(); });
  drawCar(g, V, r.x[n], r.y[n], r.th[n], { bk: senseAll({ x: r.x[n], y: r.y[n], th: r.th[n] }, H24T) });
  /* 下方：每个点的误差（最近几条，两列） */
  var segs = H24SEG[task], y1 = hA + 14, h1 = H - 56 - hA - 4;
  txt(g, '任务' + '一二三四'[task - 1] + '到点记录（探头中心离标准点的距离）', 10, y1 + 6, { b: 1, size: 12.5 });
  var shown = r.ev.filter(function (e) { return e[0] <= tp; }), rows = Math.max(1, Math.floor((h1 - 16) / 17)), ncol = W > 640 ? 3 : 2, cap = rows * ncol, st = Math.max(0, shown.length - cap), cwid = (W - 20) / ncol;
  shown.slice(st).forEach(function (e, k) { var i = st + k, sg = segs[i], pt = sg ? H24[sg[2]] : null, d = pt ? Math.hypot(e[4] - pt[0], e[5] - pt[1]) : NaN, cx = 10 + Math.floor(k / rows) * cwid, cy = y1 + 24 + (k % rows) * 17; txt(g, (e[1] === 'beep' ? '♪ ' : '✗ ') + f2(e[0]) + ' s  ' + (sg ? sg[1] + '→' + sg[2] : '') + (e[1] === 'beep' ? '  偏 ' + f1(d) + ' cm' : e[1] === 'miss' ? '  没找到弧线' : '  弧线上丢线'), cx, cy, { size: 12, c: e[1] === 'beep' ? (d < 4 ? col('text') : col('warn')) : col('j') }); });
  var done = tp >= tEnd - 1e-6;
  txt(g, done ? (M.ok ? '✓ 完成，用时 ' + f2(M.tEnd) + ' s，最大到点误差 ' + f1(M.em) + ' cm' : '✗ 没完成（第 ' + (M.nb + 1) + ' 段出了问题）') : '行驶中… ' + f1(tp) + ' s', 10, H - 26, { b: 1, c: done ? (M.ok ? col('i') : col('j')) : col('text') });
  txt(g, '直线 ' + Q.v + ' cm/s（航向环 Kh=' + Q.kh + '），弧线 ' + Q.vf + ' cm/s（方向环 ' + Q.kp + '/' + Q.kd + '），' + (Q.cal ? '上电标定了陀螺仪' : '没标定陀螺仪（零偏 0.8 °/s）'), 10, H - 6, { size: 12, c: col('text-muted') });
};
/* 状态机图 */
var FSM = [['上电', '标定陀螺仪\n（静止 1 s）'], ['选任务', '按键 1~4 次\nOLED 显示'], ['直行', '航向环\n目标 = 这一段的方向'], ['到点', '看到弧线 且\n走够 80%：声光'], ['巡线', '方向环 PD\n沿弧线走'], ['到点', '连续 3 次全白 且\n走够 75%：声光'], ['结束', '最后一段完成\n停车、长鸣']];
var CH_FSM = function (g, W, H, P) {
  var n = FSM.length, cx = W / 2, cy = H / 2 - 10, rx = Math.min(W * 0.36, 380), ry = Math.min(H * 0.33, 200), bw = Math.min(170, W * 0.22), bh = 58, pos = [];
  for (var i = 0; i < n; i++) { var a = Math.PI + i / n * 2 * Math.PI; pos.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  for (var j = 0; j < n; j++) { var p = pos[j], q = pos[(j + 1) % n]; if (j === n - 1) continue; var dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L; arrow(g, p[0] + ux * bw * .5, p[1] + uy * bh * .5, q[0] - ux * bw * .5, q[1] - uy * bh * .5, col('text-muted'), 1.5); }
  /* 循环箭头：到点（巡线结束）回到直行 */
  g.strokeStyle = col('accent'); g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(pos[5][0], pos[5][1] - bh / 2); g.quadraticCurveTo(cx, cy, pos[2][0], pos[2][1] + bh / 2); g.stroke(); g.setLineDash([]);
  txt(g, '还有下一段 → 回到直行', cx, cy + 4, { al: 'center', size: 12, c: col('accent') });
  FSM.forEach(function (f, i) { var p = pos[i], hl = P.st === i; box(g, p[0] - bw / 2, p[1] - bh / 2, bw, bh, hl ? col('accent') : col('surface-2'), hl ? col('accent') : col('border'), '', {}); txt(g, f[0], p[0], p[1] - 10, { al: 'center', b: 1, c: hl ? '#fff' : col('text') }); f[1].split('\n').forEach(function (l, k) { txt(g, l, p[0], p[1] + 8 + k * 14, { al: 'center', size: 11, c: hl ? '#fff' : col('text-muted') }); }); });
  txt(g, '每 10 ms 根据当前状态决定用哪个环、检查一次“该不该换状态”', 10, H - 10, { c: col('text-muted') });
};

var C8_MAIN = `/* main.c —— 2024H 任务状态机（骨架）
 * 依赖前几章：Motor_*、Encoder_10ms、Control_10ms（速度环）、Line_Follow_10ms（方向环）、
 *            Go_Straight_10ms（航向环）、Gyro_10ms、按键、蜂鸣器、OLED */
#include "ti_msp_dl_config.h"
#include <math.h>

typedef enum { SEG_STRAIGHT, SEG_LINE } SegType;
typedef struct { SegType type; float x0, y0, x1, y1; } Seg;
/* 点的坐标：A(0,80) B(100,80) C(100,0) D(0,0)，单位 cm，x 轴是 A→B 方向 */
#define A 0, 80
#define B 100, 80
#define C 100, 0
#define D 0, 0
static const Seg TASK1[] = { {SEG_STRAIGHT, A, B} };
static const Seg TASK2[] = { {SEG_STRAIGHT, A, B}, {SEG_LINE, B, C}, {SEG_STRAIGHT, C, D}, {SEG_LINE, D, A} };
static const Seg TASK3[] = { {SEG_STRAIGHT, A, C}, {SEG_LINE, C, B}, {SEG_STRAIGHT, B, D}, {SEG_LINE, D, A} };

static const Seg *segs; static uint8_t seg_n, seg_i, laps, lap_i;
static float seg_d0;                 // 这一段开始时的里程
static uint8_t white_cnt;
volatile uint8_t running = 0;

extern float distance, yaw;          // 编码器里程、陀螺仪航向
extern uint8_t line_seen;            // 灰度：这一帧看到几个黑点
void Beep_Flash(uint16_t ms);        // 蜂鸣器 + LED 提示（非阻塞）

void Task_Start(uint8_t task)
{
    if (task == 1) { segs = TASK1; seg_n = 1; laps = 1; }
    if (task == 2) { segs = TASK2; seg_n = 4; laps = 1; }
    if (task >= 3) { segs = TASK3; seg_n = 4; laps = (task == 4) ? 4 : 1; }
    seg_i = 0; lap_i = 0; seg_d0 = distance; white_cnt = 0; running = 1;
}

static void next_seg(void)
{
    Beep_Flash(200);                                  // 到点：声光提示
    seg_d0 = distance; white_cnt = 0;
    if (++seg_i >= seg_n) { seg_i = 0; if (++lap_i >= laps) running = 0; }
}

/* 每 10 ms：在速度环之前调用，负责写 target_L / target_R */
void Task_10ms(void)
{
    if (!running) { target_L = target_R = 0; return; }
    const Seg *s = &segs[seg_i];
    float len = sqrtf((s->x1 - s->x0) * (s->x1 - s->x0) + (s->y1 - s->y0) * (s->y1 - s->y0));
    float done = distance - seg_d0;
    if (s->type == SEG_STRAIGHT) {
        float goal = atan2f(s->y1 - s->y0, s->x1 - s->x0) * 57.2958f;   // 这一段的航向（°）
        Go_Straight_10ms(goal, V_STRAIGHT);
        if (done > 0.8f * len && line_seen) next_seg();                 // 看到弧线 = 到点
        if (done > len + 30) { running = 0; Beep_Flash(1000); }         // 走过头还没线：出错停车
    } else {
        Line_Follow_10ms(V_ARC);
        white_cnt = line_seen ? 0 : white_cnt + 1;
        if (done > 0.75f * 3.1416f * 40 && white_cnt >= 3) next_seg(); // 弧线走完 = 到点
    }
}`;

CHAPTERS.push({ id: 'm8', title: '实战：2024 年 H 题', tags: 'ctl,emb', sum: '把前七章的模块按任务状态机串起来：直行段用陀螺仪、弧线段巡线、看到线和丢线就是到点；完整跑任务一到四，4 圈不出错；按键选任务、声光提示；其他小车真题、6 周训练计划和赛前检查单。', steps: [
  { sec: '题目', title: '2024 年 H 题：自动行驶小车', read: true, stage: 'chart', chart: CH_H24, anim: true, P: { task: 2 }, ctrls: [{ sel: 'task', l: '看哪个任务', v: 2, opts: [[1, '任务一 A→B'], [2, '任务二 A→B→C→D→A'], [3, '任务三 A→C→B→D→A'], [4, '任务四 任务三跑 4 圈']] }],
    body: ROAD('m8') + HOOK('<p>前七章做好了所有零件：速度环、灰度巡线、陀螺仪航向环、原地转向、串口。</p>', '<p>用一个<b>任务状态机</b>把它们按顺序组织起来，完整跑一遍 2024 年 H 题的四个任务，再看看怎么准备下一届比赛。</p>') +
      '<p>2024 年电赛 H 题“自动行驶小车”（要求用 TI MSPM0 做主控）的场地：两段半径 40 cm 的黑色半圆弧（BC、DA），两段 100 cm 的直线（AB、CD）<b>地上没有线</b>。四个任务大致是：</p>' +
      TBL(['任务', '路线', '考什么'], [['一', 'A → B，停车，声光提示', '没有线的直线'], ['二', 'A → B → C → D → A，每个点声光提示', '直线 + 巡线 + 切换'], ['三', 'A → C → B → D → A（两条斜线 + 两段弧）', '斜线航向 + 弧线入线角度'], ['四', '按任务三的路线连跑 4 圈，越快越好', '稳定性、误差累积、速度']]) +
      '<p>每个任务有时间上限，到点要有声光提示，车出了场地就算失败。场地尺寸、时限和评分细节请以当年官方题面为准，这里用的是常见的复刻尺寸。切换右边的任务，看看完整的路线。</p>' },
  { sec: '状态机', title: '任务状态机：按顺序换控制器', stage: 'chart', chart: CH_FSM, P: { st: 2 }, ctrls: [{ s: 'st', l: '高亮状态', min: 0, max: 6, step: 1, v: 2, f: function (v) { return FSM[v][0]; } }],
    body: '<p>每个任务都可以拆成一串“段”：直行段、巡线段交替出现。车在每一段用不同的控制器，到了段的终点就切到下一段。这就是<b>状态机</b>：</p>' +
      TBL(['段', '用什么控制', '怎么判断走完了'], [['直行（A→B、C→D、斜线）', '陀螺仪航向环，目标 = 这一段的方向', '已经走了 80% 以上，<b>且灰度看到了黑线</b>（到了弧线的起点）'], ['巡线（弧线）', '灰度方向环 PD', '已经走了 75% 以上，<b>且连续 3 次全白</b>（弧线的终点）']]) +
      '<p>为什么“到点”不只看里程？里程有 1~2% 的误差（轮径、打滑），斜线 128 cm 就差 2~3 cm，4 圈累积更多。<b>场地上的黑线是绝对的参照物</b>，看到它就是真到了。里程只用来防误判（刚出发时探头还压着 A 点的线，不能马上算到点）和兜底（走过头还没看到线，说明出错了，停车）。</p>' +
      CODE('main.c（状态机部分）', C8_MAIN, '把 Task_10ms() 放进 10 ms 中断，在速度环之前。V_STRAIGHT、V_ARC 是两段的速度，自己定义。'),
    task: { kind: 'quiz', q: '任务三从 A 出发去 C。出发时探头正压在 A 点的弧线端头上，line_seen = 1。为什么车没有立刻判定“到了 C”？', opts: ['因为 A 点的线是灰色的', '因为还要满足“已经走了 80% 以上”', '因为航向不对', '因为蜂鸣器没响'], ans: 1, why: ['线是黑的。', '', '到点判断不看航向。', '蜂鸣器是结果不是条件。'] },
    ok: '<p>两个条件“与”起来：里程防止过早判定，黑线保证判定准确。这种“传感器 + 里程兜底”的组合在电赛里非常通用。</p>' },
  { sec: '任务二', title: '动手：跑任务二', stage: 'chart', chart: CH_H24, anim: true, P: { task: 2, v: 50, vf: 50, kp: 2, kd: 0, kh: 3, cal: 1 },
    ctrls: [sl('v', '直线速度', 30, 120, 5, 50, function (v) { return v + ' cm/s'; }), sl('vf', '弧线速度', 30, 120, 5, 50, function (v) { return v + ' cm/s'; }), sl('kp', '方向环 Kp', 0, 40, 1, 2), sl('kd', '方向环 Kd', 0, 3, .1, 0, function (v) { return v.toFixed(1); })],
    body: '<p>任务二：A → B（直行）→ C（右半圆）→ D（直行）→ A（左半圆）。右边的方向环 Kp 只有 2，太软了：进了弧线拐不过来。</p>' +
      '<p>弧线半径 40 cm，比第 5 章练习赛道的弯大，但车是从直线段“撞”进弧线的：到 B 点时车头朝正东，弧线的切线也朝正东，问题不大；到 D 点时也一样。任务三就没这么友好了。</p>' +
      '<p>每到一个点，绿圈标出“声光提示”时探头的位置。下方列表是每个点离标准点的距离。</p>',
    task: { kind: 'check', goal: '完成任务二，每个点的误差 < 4 cm。', fn: function (S, P) { var M = h24R(p8(P), 2).M; return M.ok && M.em < 4; } },
    hints: ['用第 5 章调好的方向环：Kp = 14、Kd = 1。'],
    ok: '<p>任务二通常 10 秒左右就能跑完。注意直线段和弧线段可以用不同的速度：直线有陀螺仪护着可以快一点，弧线速度决定方向环的难度。</p>' },
  { sec: '任务三', title: '动手：斜线和入线角度', stage: 'chart', chart: CH_H24, anim: true, P: { task: 3, v: 60, vf: 50, kp: 14, kd: 1, kh: 3, cal: 0 },
    ctrls: [tg('cal', '上电标定陀螺仪', 0), sl('kh', '航向环 Kh', .5, 10, .5, 3, function (v) { return v.toFixed(1); }), sl('v', '直线速度', 30, 120, 5, 60, function (v) { return v + ' cm/s'; }), sl('vf', '弧线速度', 30, 120, 5, 50, function (v) { return v + ' cm/s'; })],
    body: '<p>任务三：A → C（斜线）→ B（沿右半圆回到上面）→ D（斜线）→ A（左半圆）。两个新难点：</p>' +
      '<ol><li><b>斜线</b>：目标航向 −38.66°（A→C）和 218.66°（B→D），第 6 章算过。航向差 1° 终点就偏 2.2 cm。</li><li><b>斜着入线</b>：车以 38.66° 的夹角冲到弧线上，方向环要一下子把车头掰过来。弧线速度太快或者方向环太软，车会冲出弧线外面。</li></ol>' +
      '<p>右边陀螺仪没标定（零偏 0.8 °/s）：每跑一秒航向就歪 0.8°，第二条斜线明显偏了。</p>' +
      NOTE('出弧线时车头方向并不正好是切线方向：探头在车头前 7 cm，探头离开弧线时，车身还在弧线上转弯，车头比切线落后几度。所以下一段直行开始时会先有一个小转向。如果想“用弧线终点校准陀螺仪”，要考虑这个滞后，否则反而越校越歪。'),
    task: { kind: 'check', goal: '完成任务三，每个点误差 < 4 cm。', fn: function (S, P) { var M = h24R(p8(P), 3).M; return M.ok && M.em < 4; } },
    hints: ['先打开陀螺仪标定。'],
    ok: '<p>标定以后斜线终点误差在 2~3 cm。真车上还有两个影响很大的因素：<b>车放在 A 点时的初始朝向</b>（做一个靠边的摆放夹具或在车头画对准线）和<b>陀螺仪安装是否水平</b>。</p>' },
  { sec: '任务四', title: '动手：4 圈，越快越好', stage: 'chart', chart: CH_H24, anim: true, P: { task: 4, v: 60, vf: 60, kp: 14, kd: 1, kh: 3, cal: 1 },
    ctrls: [sl('v', '直线速度', 30, 140, 5, 60, function (v) { return v + ' cm/s'; }), sl('vf', '弧线速度', 30, 140, 5, 60, function (v) { return v + ' cm/s'; }), sl('kp', '方向环 Kp', 0, 40, 1, 14), sl('kd', '方向环 Kd', 0, 3, .1, 1, function (v) { return v.toFixed(1); }), sl('kh', '航向环 Kh', .5, 10, .5, 3, function (v) { return v.toFixed(1); })],
    body: '<p>任务四：任务三的路线连跑 4 圈，16 个点，越快越好。这是对整套系统的考验：</p><ul><li>每圈的误差会不会累积？（陀螺仪零偏、入线后车身位置）</li><li>速度提上去，斜着入弧线时方向环还接得住吗？</li><li>直线速度和弧线速度要不要不一样？</li></ul>' +
      '<p>右边默认 60 cm/s，大约 35 秒。试着在不出错的前提下把时间压到 30 秒以内。注意下方列表里黄色的点（误差 ≥ 4 cm）。</p>',
    task: { kind: 'check', goal: '4 圈全部完成，用时 < 30 s，每个点误差 < 5 cm。', fn: function (S, P) { var M = h24R(p8(P), 4).M; return M.ok && M.tEnd < 30 && M.em < 5; } },
    hints: ['直线和弧线都提到 80 cm/s 左右。', '再快的话，弧线入线时误差会变大，可以把方向环加强（Kp 20、Kd 1.5），但要看误差列表。'],
    ok: '<p>比赛时的策略：先用一组<b>保守参数</b>保证 4 圈稳定完成（拿到基本分），再用一组快的参数冲时间。两组参数都存在程序里，用按键选。永远别在比赛现场第一次试新参数。</p>' },
  { sec: '交互', title: '按键选任务、声光提示、OLED', read: true, stage: 'chart', chart: CH_FSM, P: { st: 1 },
    body: '<p>评委测试时，你要在车上选任务、启动，车要在每个点给出提示。这些“小功能”常常被忽略，现场却最容易出状况：</p>' +
      TBL(['功能', '做法', '注意'], [['选任务', '按键 K1 每按一次任务号 +1，OLED 显示；K2 确认', '第 1 章的消抖；显示要大字，评委要看得清'], ['启动', '按 K2 后：标定陀螺仪 1 秒 → 蜂鸣一声 → 出发', '标定期间别碰车'], ['到点提示', '蜂鸣器 + LED 亮 200 ms', '<b>非阻塞</b>：在 10 ms 中断里倒计时关掉，不能用 delay'], ['结束', '停车、长鸣', '用短路刹车（第 2 章），别滑出去'], ['急停', '任何时候按 K1 立即停车', '保护车和场地']]) +
      '<p>OLED（SSD1306，I²C）刷新整屏要 20~40 ms，<b>只在主循环里刷</b>，而且行驶中尽量少刷。第 7 章的环形缓冲区就是为这种阻塞准备的。</p>' +
      PIT(['提示用 delay_cycles 做：蜂鸣 200 ms 期间控制程序停了，车直接冲出去。', '按键和蜂鸣器、电机共用电源地线太细：蜂鸣器一响电压一跳，单片机复位。', '程序上电自动开跑：检录、摆车时车突然冲出去。一定要按键启动。']) },
  { sec: '真题', title: '其他小车真题：同一套零件', read: true, stage: 'chart', chart: CH_CARMAP, P: { hl: 0 },
    body: '<p>近几届的小车题，用到的都是这门课的零件，只是组合方式不同：</p>' +
      TBL(['年份 · 题目', '要点', '本课对应'], [['2021 F 智能送药小车', '识别病房号数字，沿红线送药到指定病房再返回；发挥部分两车协同', '巡线（红线用灰度或摄像头）、视觉 + 串口、路口计数、状态机'], ['2022 C 小车跟随行驶系统', '领头车沿路线行驶，跟随车保持固定距离；停车、超车等', '巡线、位置环/距离环（测距：超声、激光或视觉）、两车无线通信'], ['2024 H 自动行驶小车', '没有线的直线 + 弧线，斜线，4 圈', '本章'], ['2025 小车类题目（如 E 题）', '小车沿场地黑线行驶，车上的云台带激光笔瞄准目标', '巡线 + 视觉 + 串口 + 云台（舵机或步进电机）控制']]) +
      '<p>2021、2022 年的题目当时没有限定 MSPM0，但拿来做训练正合适。题目的完整要求和评分标准请找当年的官方题面。</p>' +
      '<p>本项目里的<b>电赛基本功课</b>讲了 PID、视觉、定位、通信、电源、结构、状态机和设计报告的通用方法；<b>飞行器视觉课</b>讲了色块、巡线、AprilTag 的识别；都可以和这门课配合着看。</p>' },
  { sec: '训练', title: '6 周训练计划', read: true, stage: 'chart', chart: CH_CARMAP, P: { hl: 0 },
    body: '<p>假设三人一队，每周能投入 10~15 小时。每周结束时要有一个<b>能演示的成果</b>：</p>' +
      TBL(['周', '内容', '周末验收'], [['1', '装 CCS + SDK；点灯、按键、10 ms 定时中断、OLED、串口打印（第 1 章）', 'OLED 上显示一个每秒加 1 的计数，按键能清零'], ['2', 'PWM + TB6612、编码器、速度环；VOFA+ 画曲线调参（第 2~4 章）', '车架空，两个轮子分别跟踪 30/60/90 cm/s，曲线截图'], ['3', '灰度巡线、方向环；自己贴一条带急弯的练习赛道（第 5 章）', '60 cm/s 跑完一圈不丢线，录视频'], ['4', '陀螺仪：标定、直线、原地转、斜线；按 2024H 尺寸贴场地（第 6 章）', '任务一、二稳定完成；任务三能完成'], ['5', '视觉模块 + 串口协议（第 7 章）；做 2021F 或 2022C 的一个子任务', '摄像头识别目标，车原地转过去对准'], ['6', '整题模拟：4 天时间独立完成一道往届题（2024H 或 2021F），写设计报告', '按评分表打分，记录每个任务的成功率']]) +
      '<p>分工建议：一人负责硬件和接线（电源、驱动、传感器安装、出问题时查线），一人负责底层（外设驱动、速度环、通信协议），一人负责上层（巡线、航向、状态机、视觉），设计报告大家一起写。</p>' +
      NOTE('最重要的习惯：每次调好一个功能，就把代码提交到 Git（或者至少拷一份带日期的备份）。比赛第三天晚上“改坏了回不去”是最常见的悲剧。') },
  { sec: '赛前', title: '赛前检查单', read: true, stage: 'chart', chart: CH_H24, anim: true, P: { task: 4, v: 80, vf: 80 },
    body: '<h3>硬件</h3><ul><li>电池：两块以上，都充满；测一下满电和低电时车的表现（速度环应该让它们差不多）。</li><li>所有螺丝、轮子顶丝拧紧，加螺丝胶；线束用扎带固定，不能碰到轮子。</li><li>灰度探头高度用垫片固定好，不会因为碰撞改变。</li><li>陀螺仪固定牢、水平。</li><li>备件：TB6612 模块、一套杜邦线、一块烧好程序的备用核心板。</li></ul>' +
      '<h3>软件</h3><ul><li>参数分档存好（保守档、快速档），按键能选。</li><li>每个任务出发前自动标定陀螺仪。</li><li>所有“意外”都有处理：丢线超时停车、走过头停车、视觉超时、急停按键。</li><li>代码有备份，知道哪个版本是“能用的”。</li></ul>' +
      '<h3>现场</h3><ul><li>到场先在比赛场地上测灰度阈值（场地材质、灯光和你练习的不一样）。</li><li>用夹具或画线保证车在起点的朝向一致。</li><li>每个任务先跑保守档，确认完成后再跑快速档。</li></ul>' +
      PIT(['在宿舍的瓷砖地上调好，比赛场地是喷绘布：灰度阈值、轮子摩擦全变了。尽量用和比赛一样的材料练习。', '只测过满电：电池掉到 11 V 时车开始丢线。速度环要留出电压余量（第 4 章）。', '最后一晚加新功能：没有充分测试的改动，宁可不加。']) },
  EX('练习', '本章练习', '<p>5 道小题，也是整门课的复习。</p>',
    [opt('2024H 直线段走完的判断，最可靠的是：', ['编码器里程到 100 cm', '定时 2 秒', '灰度看到弧线，且里程已过 80%', '陀螺仪角度变化'], 2, '场地特征 + 里程兜底。', ['里程有误差，会累积。', '速度一变就错。', '', '直线段航向不变。']),
     num('任务三 A→C 斜线的目标航向（以 A→B 为 0°，逆时针为正），保留两位小数：', -38.66, 0.02, '°', 'atan2(−80, 100) = −38.66°。'),
     opt('10 ms 中断里各模块正确的调用顺序是：', ['电机 → 速度环 → 方向环 → 读传感器', '读传感器（灰度、陀螺仪、编码器）→ 任务状态机/方向环/航向环 → 速度环 → 电机', '速度环 → 读传感器 → 电机 → 方向环', '顺序无所谓'], 1, '先测量，再决策，最后执行。', ['反了。', '', '速度环要用这一周期的编码器读数和设定。', '顺序错了会多一个周期的延迟，甚至用到旧数据。']),
     opt('到点声光提示用 delay_cycles 做 200 ms 的蜂鸣，会：', ['没问题', '控制程序停 200 ms，车失控', '蜂鸣器不响', '编码器丢数'], 1, '提示必须非阻塞。', ['有大问题。', '', '会响。', '编码器在中断里，不丢；但车已经冲出去了。']),
     opt('比赛时最稳妥的参数策略是：', ['只用最快的参数', '保守档先保证完成，再用快速档冲时间', '现场根据感觉调', '每次都用新参数'], 1, '先拿到分，再追求更好。', ['一旦失败就没分了。', '', '现场没时间也没条件调参。', '没测过的参数风险最大。'])],
    '<p>整门课的结构：<b>芯片和外设 → 执行（PWM、H 桥）→ 测量（编码器、灰度、陀螺仪、视觉）→ 控制（速度环、方向环、航向环）→ 组织（状态机）</b>。</p>', CH_H24, { P: { task: 3, v: 60, vf: 50 } }),
  summaryStep(CH_H24, ['任务拆成段：直行段用陀螺仪航向环，巡线段用灰度方向环，速度环始终在最里面。', '到点判断：场地特征（看到线、丢线）为主，里程防误判和兜底。', '任务三的难点是斜线航向和斜着入线；任务四考稳定性和误差累积。', '按键选任务、非阻塞声光提示、按键启动、急停。', '其他真题（2021F、2022C、2025）都是同一套零件的不同组合。', '训练：每周一个能演示的成果；比赛：保守档先保底，快速档冲分。'],
    ['2024 年全国大学生电子设计竞赛 H 题官方题面及评分表（以官方发布为准）。', 'TI MSPM0 官方资源：MSPM0 SDK、SysConfig、MSPM0 Academy。', '本项目的电赛基本功课、飞行器视觉课、飞控课。'], { task: 4, v: 80, vf: 80 },
    '<p>这门课到这里就结束了。下一步建议：按 6 周计划把车做出来，用 2021F、2022C 练两道整题；对 PID 和状态机想再深入，去看项目里的<b>电赛基本功</b>课；想让车“看懂”更多东西，去看<b>飞行器视觉</b>课，里面的识别算法搬到小车上同样适用。</p>')
] });
