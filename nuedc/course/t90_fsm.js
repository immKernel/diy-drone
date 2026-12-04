/* ===================== 专题七：一键跑完全程 ===================== */
/* 调度：0 超级循环 + delay()；1 超级循环，不阻塞（看时间戳）；2 控制放在定时器中断里。chunk：OLED 分块刷新 */
function schedRun(P) {
  return memo('sc' + JSON.stringify(P), function () {
    var mode = P.mode || 0, T = 300, rows = { c: [], v: [], o: [], l: [] }, cs = [], t = 0, lastC = -10, lastV = -33, lastO = -100, done = false, chunk = 0;
    var nextIrq = 0;
    function run(row, dur) { /* 主循环里执行一段代码，模式 2 时会被控制中断打断 */
      var s = t;
      if (mode === 2) { while (dur > 1e-9) { if (t + dur > nextIrq - 1e-9 && nextIrq < T) { var part = Math.max(0, nextIrq - t); if (part > 0) rows[row].push([t, t + part]); dur -= part; t = nextIrq; rows.c.push([t, t + 1]); cs.push(t); t += 1; nextIrq += 10; } else { rows[row].push([t, t + dur]); t += dur; dur = 0; } } }
      else { rows[row].push([t, t + dur]); t += dur; }
      return s;
    }
    var guard = 0;
    while (t < T && guard++ < 20000) {
      if (mode !== 2 && t - lastC >= 10) { lastC = t; cs.push(t); rows.c.push([t, t + 1]); t += 1; }
      if (mode === 2 && t >= nextIrq - 1e-9) { rows.c.push([nextIrq, nextIrq + 1]); cs.push(nextIrq); t = Math.max(t, nextIrq + 1); nextIrq += 10; continue; }
      if (t - lastV >= 33) { lastV = t; run('v', 2); }
      if (P.chunk) { if (t - lastO >= 12.5) { lastO = t; run('o', 2); } }
      else if (t - lastO >= 100) { lastO = t; run('o', 15); }
      if (mode === 0 && t >= 50 && !done) { done = true; run('l', 150); }
      else run('l', 0.05);
    }
    var mx = 0; for (var i = 1; i < cs.length; i++) if (cs[i] < T) mx = Math.max(mx, cs[i] - cs[i - 1]);
    return { rows: rows, max: mx, n: cs.filter(function (x) { return x < T; }).length };
  });
}
/* 任务状态机：起飞 → 飞往 A → 识别 → 投放 → 返航 → 降落。fault：0 无；1 识别一直失败；2 识别中丢目标；3 视觉模块断线
   to：每个状态有超时；rs：丢目标后回到搜索；fs：数据超时检测（视觉失联保护） */
var FSM_COL = { '起飞': 'k', '飞往 A': 'i', '识别': 'result', '搜索': 'warn', '投放': 'j', '返航': 'i', '降落': 'k', '卡住': 'j', '视觉故障': 'warn' };
function fsmRun(P) {
  var f = P.fault || 0, seg = [], log = [], t = 0, res = 'ok';
  function go(s, d, msg) { seg.push([s, t, t + d]); if (msg) log.push([t, msg]); t += d; }
  go('起飞', 4, '起飞，定高 1.2 m'); go('飞往 A', 8, '到达 A 点上空');
  if (f === 0) { go('识别', 2, '识别到目标'); go('投放', 2, '投放完成'); }
  else if (f === 1) {
    if (P.to) { go('识别', 6, '识别超时（6 s），放弃这个目标，记为未找到'); res = 'part'; }
    else { go('卡住', 60 - t, '一直在等识别结果……'); res = 'stuck'; }
  } else if (f === 2) {
    go('识别', 1, '看到目标，正在确认');
    if (P.rs) { go('搜索', 3, '目标丢失：按小方框航线重新搜索'); go('识别', 2, '重新识别到目标'); go('投放', 2, '投放完成'); }
    else if (P.to) { go('识别', 5, '目标丢失，识别超时，放弃'); res = 'part'; }
    else { go('卡住', 60 - t, '目标丢了，一直停在原地等它出现……'); res = 'stuck'; }
  } else if (f === 3) {
    log.push([t, '视觉模块串口断了，主控收不到新数据']);
    if (P.fs) { go('视觉故障', 1, '0.5 s 没有新数据：判定视觉失联，放弃识别'); res = 'part'; }
    else { go('识别', 1, '用上一帧的旧数据，“识别到目标”'); go('投放', 2, '在错误的位置投放了'); res = 'wrong'; }
  }
  if (res !== 'stuck') { go('返航', 8, '回到起点上空'); go('降落', 3, '降落，电机停转'); }
  return { seg: seg, log: log, res: res, T: t };
}
var CH_SCHED = function (g, W, H, P) {
  var q = schedRun(P), x0 = 92, X = function (v) { return x0 + v / 300 * (W - x0 - 14); }, names = [['c', '控制 100 Hz', 'k'], ['v', '视觉解析', 'i'], ['o', 'OLED 刷新', 'warn'], ['l', '任务逻辑', 'result']], rh = Math.min(46, (H - 120) / 4);
  g.font = '13px system-ui,sans-serif'; g.textBaseline = 'middle';
  names.forEach(function (n, i) { var y = 30 + i * (rh + 10); g.fillStyle = col('text'); g.textAlign = 'left'; g.fillText(n[1], 8, y + rh / 2); g.fillStyle = col('surface-2'); g.fillRect(X(0), y, X(300) - X(0), rh); g.fillStyle = col(n[2]); q.rows[n[0]].forEach(function (b) { if (b[0] < 300 && b[1] - b[0] > 0.1) g.fillRect(X(b[0]), y + 3, Math.max(1.5, X(Math.min(300, b[1])) - X(b[0])), rh - 6); }); });
  var yb = 30 + 4 * (rh + 10); g.fillStyle = col('text-muted'); g.textAlign = 'center'; for (var v = 0; v <= 300; v += 50) g.fillText(v + ' ms', X(v), yb + 6);
  g.textAlign = 'left'; g.font = '14px system-ui,sans-serif'; g.fillStyle = q.max <= 11 ? col('result') : col('j');
  g.fillText('300 ms 里控制执行了 ' + q.n + ' 次（应该 30 次），两次之间最长隔了 ' + q.max.toFixed(1) + ' ms', 8, yb + 34);
  g.fillStyle = col('text-muted'); g.fillText('控制周期一乱，PID 的 I 和 D 就算错了；隔了 150 ms，飞机早就歪了', 8, yb + 58);
};
var CH_FSM = function (g, W, H, P) {
  var q = fsmRun(P), x0 = 12, X = function (v) { return x0 + v / 60 * (W - 24); }, y = 40, h = 44;
  g.font = '13px system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = col('surface-2'); g.fillRect(X(0), y, X(60) - X(0), h);
  q.seg.forEach(function (s) { g.fillStyle = col(FSM_COL[s[0]] || 'k'); g.globalAlpha = s[0] === '卡住' ? .35 : .85; g.fillRect(X(s[1]), y, X(s[2]) - X(s[1]) - 1, h); g.globalAlpha = 1; if (X(s[2]) - X(s[1]) > 30) { g.fillStyle = col('surface'); g.textAlign = 'center'; g.fillText(s[0], (X(s[1]) + X(s[2])) / 2, y + h / 2); } });
  g.fillStyle = col('text-muted'); g.textAlign = 'center'; for (var v = 0; v <= 60; v += 10) g.fillText(v + ' s', X(v), y + h + 14);
  g.fillText('题目限时 60 s', X(55), y - 14);
  g.textAlign = 'left'; g.font = '14px system-ui,sans-serif';
  q.log.forEach(function (l, i) { g.fillStyle = col('text-muted'); g.fillText(l[0].toFixed(0).padStart(2, ' ') + ' s', 14, y + h + 50 + i * 26); g.fillStyle = col('text'); g.fillText(l[1], 64, y + h + 50 + i * 26); });
  var ry = y + h + 50 + q.log.length * 26 + 16, msg = { ok: ['全部完成，安全降落', 'result'], part: ['少做了一项，但安全降落，其余的分拿到了', 'warn'], stuck: ['卡死：60 s 到了飞机还悬在空中，后面的分全丢', 'j'], wrong: ['投错位置：程序以为自己成功了', 'j'] }[q.res];
  g.font = '600 15px system-ui,sans-serif'; g.fillStyle = col(msg[1]); g.fillText(msg[0], 14, ry);
};

CHAPTERS.push({ id: 'f1', title: '一键跑完全程：任务调度与状态机', tags: 'emb,dig', sum: '把所有能力串成一次自动完成的任务：为什么不能用 delay()，超级循环、定时器中断和 RTOS 怎么分工，用状态机写任务流程，每个状态都要有超时和失败出口，用动作表应对现场指定，以及中断共享数据、自检和日志。', steps: [
  { sec: '开篇', title: '它卡在了第三步', read: true, stage: 'chart', chart: CH_FSM, P: { fault: 1, to: 0, rs: 0, fs: 0 },
    body: ROAD('f1') + HOOK('<p>前面六段，每一项能力都单独练过了：电机听话、看得见、知道自己在哪、话说得清楚、电稳、结构不拖后腿。</p>', '<p>比赛时这些要<b>按顺序、自动地</b>串起来，按一个键就跑完全程。这一章讲两件事：<b>调度</b>（控制、视觉、显示、任务逻辑同时跑，谁也不耽误谁）和<b>状态机</b>（把任务流程写清楚，每一步失败了怎么办）。最后是应对“现场指定”的动作表、中断里的共享数据、自检和日志。</p>') +
      '<p>右边是一架飞机的任务：起飞 → 飞到 A 点 → 识别目标 → 投放 → 返航 → 降落，限时 60 s。今天现场的光线不好，识别一直没成功。</p><p>程序在“识别”这一步写的是“等到识别成功再往下走”，于是飞机就一直悬在 A 点上空。返航、降落的分全丢了，最后只能手动接管。</p>' + course('emb', '嵌入式系统：有限状态机与任务调度') },
  { sec: '调度', title: '先猜：delay(2000) 的时候飞机在干什么', stage: 'chart', chart: CH_SCHED, P: { mode: 0, chunk: 0 },
    body: '<p>最直观的写法：</p>' + CODE('main.c', 'while (1) {\n    attitude_control();          /* 姿态 PID，应该每 10 ms 一次 */\n    if (arrived_A()) {\n        servo_release();\n        delay(2000);             /* 等 2 s，让物块落稳 */\n        state = RETURN;\n    }\n}', '右边的时间轴把 delay 缩短成 150 ms 方便看。'),
    task: { kind: 'quiz', q: 'delay(2000) 那 2 秒里，飞机的姿态控制：', opts: ['照常运行，delay 只是让任务逻辑等一下', '完全停了：CPU 在 delay 里空转，姿态 PID 2 秒没有执行，电机保持着最后一次的输出', '会自动降低频率运行', '由电调接管'], ans: 1,
      why: ['delay() 是忙等，什么别的都不做（除非控制放在中断里）。', '', '没有这种机制。', '电调只管转速，不管姿态。'] },
    ok: '<p>四旋翼开环不稳定，200 ms 不控制就会明显倾斜，2 s 足够翻过去。小车会以最后的 PWM 一直冲出去。这是电赛程序里最常见、最致命的 bug。</p><p><b>原则：主循环里不能有任何长时间的阻塞</b>，包括 delay、while 等待某个条件、一次刷新整块 OLED、等串口发完一大串 printf。</p>' },
  { sec: '调度', title: '动手：让控制准时', stage: 'chart', chart: CH_SCHED, P: { mode: 0, chunk: 0 },
    body: '<p>四个任务：控制（每 10 ms，耗时 1 ms）、视觉数据解析（每 33 ms，2 ms）、OLED 刷新（每 100 ms，整屏 I²C 刷新要 15 ms）、任务逻辑。三种写法：</p><ul><li><b>超级循环 + delay</b>：上一页的写法。</li><li><b>超级循环，不阻塞</b>：每个任务看时间戳，到点了才执行；任务逻辑里“等 2 s”改成“记下开始时间，每圈看看到了没有”。</li><li><b>控制放进定时器中断</b>：定时器每 10 ms 打断主循环，执行控制；其它任务留在主循环。</li></ul>',
    ctrls: [{ sel: 'mode', l: '写法', v: 0, opts: [[0, '超级循环 + delay'], [1, '超级循环，不阻塞'], [2, '控制放进定时器中断']] }, { tog: 'chunk', l: 'OLED 分块刷新（每次 2 ms）', v: 0 }],
    task: { kind: 'check', goal: '控制两次执行之间的最大间隔不超过 11 ms。', fn: function (S, P) { return schedRun(P).max <= 11; } },
    hints: ['先去掉 delay：间隔从 150 ms 降到二十毫秒左右，但 OLED 那 15 ms 还会挡住控制。', '两条路：OLED 改成分块刷新，让主循环每圈都很短；或者干脆把控制放进定时器中断，中断能打断任何主循环里的代码。'],
    ok: '<p>经验做法：</p><ul><li><b>对时间敏感的（姿态、速度环）放在定时器中断里</b>，周期绝对准确。中断里只做读传感器、算 PID、写 PWM，<b>不要</b>在中断里 printf、刷屏、等待。</li><li><b>其它的放在主循环里</b>，全部写成不阻塞的：看时间戳、分块执行、用 DMA 发串口和刷屏。</li><li>OLED 分块刷新、串口 DMA 发送，能让主循环每一圈都很短，任务逻辑反应更快。</li></ul>' + CODE('main.c', 'void TIM6_IRQHandler(void)        /* 10 ms 一次 */\n{\n    imu_read(); attitude_pid(); motor_output();\n    tick_10ms++;\n}\nint main(void)\n{\n    uint32_t t_oled = 0;\n    while (1) {\n        vision_parse();                         /* 有数据就解析，没有就立刻返回 */\n        if (millis() - t_oled >= 12) { t_oled = millis(); oled_refresh_chunk(); }\n        mission_step();                         /* 状态机，每圈走一步，绝不阻塞 */\n    }\n}', '这就是“前后台系统”：中断是前台，主循环是后台。电赛的大部分程序这样写就够了。') + course('emb', '嵌入式系统：前后台系统与中断') },
  EX('调度', '例题：CPU 忙得过来吗', '<p>某飞控在定时器中断里每 2 ms 执行一次姿态控制，每次 0.3 ms；主循环里：视觉解析每 33 ms 一次、每次 2 ms；OLED 每 100 ms 刷新、每次 15 ms；任务状态机每圈 0.05 ms。</p>',
    [num('姿态控制占 CPU 的百分之几？', 15, 0.1, '%', '0.3 ÷ 2 = 15%。'),
     num('视觉解析占百分之几？（保留一位小数）', 6.1, 0.06, '%', '2 ÷ 33 ≈ 6.1%。'),
     num('OLED 占百分之几？', 15, 0.1, '%', '15 ÷ 100 = 15%。'),
     opt('总共约 36%，还剩六成多。如果再加一个每 10 ms 执行、每次 5 ms 的路径规划，会怎样？', ['没问题，加上去 86%，还没到 100%', '平均占用 86% 理论上够，但余量太小：一旦几个任务碰在一起，主循环就会拖延，任务逻辑反应变慢。应该优化路径规划，或者降低它的频率', '中断会丢', '控制会变慢'], 1, '平均负载要留余量，一般不超过 60%~70%。', ['理论平均够，实际会有排队。', '', '中断优先级最高，不会丢。', '控制在中断里，不受影响。'])],
    '<p>测量每个任务的执行时间：进入时把一个 GPIO 拉高，退出时拉低，用示波器或逻辑分析仪看。比估算准得多，还能看到偶尔超时的情况。</p>', CH_SCHED, { P: { mode: 2, chunk: 1 } }),
  { sec: '状态机', title: '用状态机写任务流程', read: true, stage: 'chart', chart: CH_FSM, P: { fault: 0, to: 1, rs: 1, fs: 1 },
    body: DEF('有限状态机', '<b>状态</b>：系统现在在做什么（起飞、飞往 A、识别……）。任何时刻只处于一个状态。<br><b>事件</b>：让状态改变的条件（到达了、识别到了、超时了、电量低）。<br><b>转移</b>：在某个状态下发生某个事件，就进入另一个状态。<br><b>动作</b>：进入状态时做一次的事（记下开始时间、发命令），以及在状态里每圈都做的事。') +
      '<p>把“等待”变成“状态”，主循环每一圈只走一步，就不会阻塞了：</p>' +
      CODE('mission.c', 'typedef enum { TAKEOFF, GOTO_A, RECOG, DROP, RETURN, LAND, DONE } State;\nState st = TAKEOFF;  uint32_t t_enter;\n\nstatic void enter(State s) { st = s; t_enter = millis(); log_state(s); }\n#define IN_STATE_MS  (millis() - t_enter)\n\nvoid mission_step(void)\n{\n    switch (st) {\n    case TAKEOFF: set_alt(1.2f);\n                  if (alt_ok())             enter(GOTO_A);\n                  else if (IN_STATE_MS > 8000) enter(LAND);      /* 起不来就降落 */\n                  break;\n    case GOTO_A:  set_target(A);\n                  if (arrived(A))           enter(RECOG);\n                  else if (IN_STATE_MS > 20000) enter(RETURN);\n                  break;\n    case RECOG:   if (target_confirmed())   enter(DROP);\n                  else if (IN_STATE_MS > 6000) { mark_not_found(); enter(RETURN); }\n                  break;\n    case DROP:    if (IN_STATE_MS == 0)     servo_release();\n                  if (IN_STATE_MS > 1500)   enter(RETURN);           /* 原来的 delay(1500) */\n                  break;\n    case RETURN:  set_target(HOME); if (arrived(HOME)) enter(LAND); break;\n    case LAND:    set_alt(0); if (landed()) { motors_off(); enter(DONE); } break;\n    case DONE:    break;\n    }\n    if (battery_low() && st < RETURN) enter(RETURN);   /* 任何状态下的全局事件 */\n}', 'enter() 统一处理进入状态的动作：记时间、写日志。IN_STATE_MS 用来做超时和“等待”。') +
      PIT(['只写了“成功”的转移，没写“超时”和“失败”的转移：一个状态出不去，整个任务就卡死。', '状态之间靠全局变量偷偷传递条件，读的时候分不清是哪一帧的数据：用明确的事件和时间戳。', '状态写得太细（每个电机动作一个状态），或者太粗（一个状态里塞一大段 if-else）：一个状态对应题目里的一个“动作”比较合适。']) },
  { sec: '状态机', title: '动手：给每个状态一个出口', stage: 'chart', chart: CH_FSM, P: { fault: 1, to: 0, rs: 0, fs: 0 },
    body: '<p>比赛现场可能遇到的三种意外，以及三种保护：</p><ul><li><b>超时</b>：每个状态都有一个最长时间，到了就走“失败”分支（放弃这一项、继续后面的）。</li><li><b>丢目标重搜</b>：识别时目标丢了，不是原地傻等，而是按一个小范围的航线重新找。</li><li><b>数据超时检测</b>：每条外部数据（视觉、测距、通信）都记下最后更新的时间，太久没更新就判定失联。</li></ul>',
    ctrls: [{ sel: 'fault', l: '现场意外', v: 1, opts: [[0, '一切正常'], [1, '识别一直失败（光线差）'], [2, '识别时目标丢了'], [3, '视觉模块串口断了']] }, { tog: 'to', l: '状态超时', v: 0 }, { tog: 'rs', l: '丢目标后重新搜索', v: 0 }, { tog: 'fs', l: '数据超时检测', v: 0 }],
    task: { kind: 'check', goal: '打开足够的保护，让三种意外（任选一种在显示）都能安全降落，而且没有“投错位置”。', fn: function (S, P) { if (!P.fault) return false; for (var f = 1; f <= 3; f++) { var r = fsmRun(Object.assign({}, P, { fault: f })).res; if (r === 'stuck' || r === 'wrong') return false; } return true; } },
    hints: ['三种意外各需要一种保护。逐个切换“现场意外”看看。', '视觉断线最危险：程序不知道数据是旧的，还以为成功了。'],
    ok: '<p>三种保护的共同点：<b>不相信“一定会发生”的事</b>。到达、识别、收到数据都可能永远不发生，每一个等待都要有时间上限和失败去向。</p><p>评分时，“放弃一项、安全完成其余项”比“卡死在中间”多拿很多分。很多题的评分细则里，最后的返航、降落、声光提示都是单独计分的。</p>' + CODE('fresh.c', 'typedef struct { float x, y; uint32_t t; } VisionMsg;\nvolatile VisionMsg vis;                 /* 串口中断解析完一帧就更新，并写 vis.t = millis() */\n\nbool vision_fresh(void) { return millis() - vis.t < 500; }\n\n/* 状态机里：*/\ncase RECOG:\n    if (!vision_fresh())          { log_evt(\"vision lost\"); enter(RETURN); }\n    else if (target_confirmed())  enter(DROP);\n    else if (IN_STATE_MS > 6000)  enter(RETURN);\n    break;', '凡是外部来的数据都带时间戳。用之前先问一句：它新鲜吗？') },
  { sec: '状态机', title: '先猜：现场给了一条新路线', stage: 'chart', chart: CH_FSM, P: { fault: 0, to: 1, rs: 1, fs: 1 },
    body: '<p>很多题的发挥部分写着“由测试专家现场指定”：2021F 的病房号、2023G 的火源位置、各种“现场给出航点顺序”。拿到题目到开始测试，一般只有几分钟，不允许再烧录程序（或者烧录要扣时间）。</p><p>你的程序里，航点是这样写的：<code>goto(1.0, 0.5); goto(2.0, 1.5); goto(0.5, 2.0);</code></p>',
    task: { kind: 'quiz', q: '怎样最稳妥？', opts: ['现场改代码、重新编译烧录', '把路线写成一张“动作表”（数组），用按键/拨码/地面站在现场选择或输入，程序按表执行', '把所有可能的路线组合都写成 if-else', '让评委按你的固定路线测'], ans: 1,
      why: ['时间紧、容易出错，很多题也不允许。', '', '组合太多，而且每种都要测。', '不行。'] },
    ok: '<p>把“做什么”和“怎么做”分开：状态机负责“怎么做”（怎么飞到一个点、怎么识别、怎么投放），<b>动作表</b>负责“做什么、按什么顺序”。现场只改表，不改程序。</p>' + CODE('plan.c', 'typedef enum { A_TAKEOFF, A_GOTO, A_RECOG, A_DROP, A_LAND } Act;\ntypedef struct { Act act; float x, y, arg; } Step;\n\nStep plan[16] = {                           /* 默认路线，现场可整表替换 */\n    {A_TAKEOFF, 0, 0, 1.2f},\n    {A_GOTO,  1.0f, 0.5f, 0}, {A_RECOG, 0, 0, 6000}, {A_DROP, 0, 0, 0},\n    {A_GOTO,  0,    0,    0}, {A_LAND,  0, 0, 0},\n};\nint pc = 0;                                  /* 现在执行到第几步 */\n\n/* 地面站发 CMD=5：第 i 步改成 (act, x, y, arg)；或者按键选择预存的 3 条路线 */', '按键 + OLED 做一个简单菜单：上下选路线编号、确认后显示整张表让你核对，再按“开始”。现场几十秒就能改完。') },
  EX('状态机', '例题：给超时定个数', '<p>某题限时 60 s。任务：起飞 5 s；依次飞过 4 个航点识别目标，航点之间的路程加起来 6 m，飞行速度 0.4 m/s；每个航点识别平均 3 s；其中 2 个要投放，每次 2 s；返航和降落 8 s。</p>',
    [num('不出意外的总时间是多少 s？', 44, 0.1, 's', '5 + 6 ÷ 0.4 + 4 × 3 + 2 × 2 + 8 = 5 + 15 + 12 + 4 + 8 = 44 s。'),
     num('除去识别以外，其它动作一共多少 s？', 32, 0.1, 's', '44 − 12 = 32 s。'),
     num('要保证最坏情况（4 个航点识别都失败、都等到超时）也不超过 60 s，每个识别超时最多设多少 s？', 7, 0.1, 's', '(60 − 32) ÷ 4 = 7 s。'),
     opt('实际设成多少比较好？', ['7 s，正好用满', '5~6 s，给定位误差、悬停稳定留一点余量', '30 s，尽量多给识别时间', '1 s'], 1, '超时既不能太短（平均 3 s，太短会误放弃），也不能用满（其它动作也会有波动）。', ['没有余量。', '', '会超时。', '比平均识别时间还短，会频繁误放弃。'])],
    '<p>每个状态的超时都应该从<b>题目的总时间</b>倒推出来，写进报告的“软件设计”部分。</p>', CH_FSM, { P: { fault: 1, to: 1, rs: 1, fs: 1 } }),
  { sec: '中断', title: '中断和主循环之间的数据', read: true, stage: 'chart', chart: CH_SCHED, P: { mode: 2, chunk: 1 },
    body: '<p>控制放进中断以后，中断和主循环会同时用到一些变量（目标值、传感器数据、状态标志）。这里有三个坑：</p>' +
      '<h3>1. 编译器优化掉了</h3><p>主循环里 <code>while (!flag);</code> 等中断把 flag 置 1，开了优化以后永远出不来：编译器认为循环里没人改 flag，只读一次。被中断修改的变量要加 <code>volatile</code>。</p>' +
      '<h3>2. 读到一半</h3><p>主循环读一个结构体（x、y 两个 float）读到一半，中断来了把它更新了：x 是新的、y 是旧的。读多个相关的变量时，<b>关中断再读</b>（临界区），或者用双缓冲：中断写 B，写完交换指针。</p>' +
      '<h3>3. 中断里做了太多事</h3><p>串口中断里直接解析整帧、调用 printf、甚至跑状态机，会让其它中断（包括控制）被推迟。串口中断只负责把字节放进<b>环形缓冲区</b>，解析放在主循环里。</p>' +
      CODE('ring.c', '#define N 256\nstatic volatile uint8_t buf[N];\nstatic volatile uint16_t head, tail;        /* 中断写 head，主循环读 tail */\n\nvoid USART1_IRQHandler(void) {               /* 只做一件事：存起来 */\n    uint8_t b = USART1->DR;\n    uint16_t h = (head + 1) % N;\n    if (h != tail) { buf[head] = b; head = h; }   /* 满了就丢，不阻塞 */\n}\nint ring_get(uint8_t *b) {                   /* 主循环里调用，取出交给帧解析状态机 */\n    if (tail == head) return 0;\n    *b = buf[tail]; tail = (tail + 1) % N; return 1;\n}', '一个写、一个读，各自只改自己的指针，不需要关中断。这是上一章帧解析状态机的“上游”。') + course('emb,dig', '嵌入式系统：中断与共享资源 · 环形缓冲区') },
  { sec: '调度', title: '裸机还是 RTOS', read: true, stage: 'chart', chart: CH_SCHED, P: { mode: 1, chunk: 1 },
    body: '<table><tr><th></th><th>前后台（裸机）</th><th>RTOS（FreeRTOS 等）</th></tr>' +
      '<tr><td>结构</td><td>中断做实时的事，主循环轮流做其它事</td><td>多个任务，各有优先级，系统负责切换</td></tr>' +
      '<tr><td>“等待”怎么写</td><td>状态机 + 时间戳</td><td>vTaskDelay、等队列/信号量，等的时候让出 CPU</td></tr>' +
      '<tr><td>优点</td><td>简单、好调试、时序完全可控</td><td>任务之间解耦，长耗时任务（路径规划、复杂显示）不影响其它</td></tr>' +
      '<tr><td>坑</td><td>主循环里的任何阻塞都会拖累所有人</td><td>栈溢出、优先级反转、共享数据要用互斥量；调试难一些</td></tr>' +
      '<tr><td>适合</td><td>STM32/MSPM0 小车、云台，大多数电赛题</td><td>ESP32（本来就跑着 FreeRTOS）、任务多又杂的系统</td></tr></table>' +
      NOTE('<b>你的 ESP32 无人机</b>本来就跑在 FreeRTOS 上（Arduino 的 loop() 也是一个任务）。飞控的姿态环最好单独建一个高优先级任务，用 vTaskDelayUntil 固定周期运行，或者用硬件定时器；ESP-NOW 的回调运行在 WiFi 任务里，回调里只把数据放进队列，不要直接改控制变量。ESP32 是双核：可以把姿态控制固定在一个核（xTaskCreatePinnedToCore），WiFi 在另一个核。') +
      PIT(['RTOS 里也用 delay() 忙等（比如 Arduino 的 delayMicroseconds 长时间调用）：它不让出 CPU，同核的低优先级任务全部饿死，看门狗复位。', '看门狗只在主循环里喂：主循环卡住了，看门狗复位，飞机在空中重启。看门狗要配合“复位后安全处理”（比如飞机复位后直接停转，而不是重新起飞）。']) },
  { sec: '测试', title: '自检、日志和一键测试', read: true, stage: 'chart', chart: CH_FSM, P: { fault: 3, to: 1, rs: 1, fs: 1 },
    body: '<h3>上电自检</h3><p>按“开始”之前，程序自己检查一遍，OLED 上逐项打勾：IMU 读数正常（静止时加速度约 1 g）、陀螺零偏标定完成、视觉模块在发数据（最近 0.5 s 有新帧）、测距有读数、电池电压够、无线链路通。任何一项不过，<b>不允许启动</b>，并显示是哪一项。比赛时紧张，这能防住“忘了插摄像头线”这类低级错误。</p>' +
      '<h3>日志（黑匣子）</h3><p>每次进入新状态、每个重要事件（识别结果、超时、失联），记下时间戳和数据，存在 RAM 的环形缓冲里，任务结束后通过串口或地面站导出；有 SD 卡或 Flash 就存下来。测试时出了问题，回来看日志就知道卡在哪一步、为什么。</p>' +
      CODE('log.c', 'typedef struct { uint32_t t; uint8_t ev; int16_t a, b; } Log;\nLog lg[512]; uint16_t ln;\nvoid log_evt(uint8_t ev, int16_t a, int16_t b) {\n    if (ln < 512) lg[ln++] = (Log){ millis(), ev, a, b };\n}\n/* 降落后按键：逐条发给地面站显示 */', '每条 12 字节，512 条才 6 KB。比 printf 省带宽，也不影响实时性。') +
      '<h3>分段测试</h3><p>状态机写好后，给每个状态留一个“单独运行”的入口（按键菜单里选），比如只测“识别 + 投放”、只测“返航 + 降落”。完整跑一遍要一分钟，单测一个状态只要几秒，调试效率高得多。</p>' +
      EXAM('设计报告里的软件部分', '<p>报告的“软件设计”部分最好画出：<b>任务状态图</b>（每个状态、成功和失败的转移、超时时间）和<b>程序结构图</b>（哪些在中断、哪些在主循环、周期各多少）。评委一眼就能看出你的系统是不是考虑了异常情况。</p>') },
  EX('练习', '本章练习', '<p>6 道小题，覆盖这一章。做错的会进错题本。</p>',
    [opt('飞控的姿态 PID 应该放在哪里？', ['主循环里，越快越好', '定时器中断（或高优先级的周期任务）里，周期固定', 'OLED 刷新函数里', '串口中断里'], 1, '控制要周期准确。', ['主循环周期不稳。', '', '不相关。', '串口中断只收数据。']),
     opt('主循环里要“投放后等 1.5 s 再返航”，正确的写法是：', ['delay(1500)', '进入投放状态时记下时间，状态里每圈检查是否过了 1.5 s', 'for 循环空转', '关中断等待'], 1, '把等待变成状态 + 时间戳。', ['阻塞。', '', '还是阻塞。', '更糟：控制中断也停了。']),
     opt('识别状态里只写了 if (found) 进入投放。缺了什么？', ['什么都不缺', '超时和失败的出口', '更多的 printf', '更高的帧率'], 1, '每个等待都要有时间上限。', ['会卡死。', '', '没用。', '解决不了识别失败。']),
     opt('视觉模块断线后，主控还在用最后一帧数据。怎么发现？', ['看 OLED', '每条数据带接收时间戳，超过 0.5 s 没更新就判定失联', '重启视觉模块', '提高波特率'], 1, '数据要检查新鲜度。', ['程序不看屏幕。', '', '发现之后才谈得上处理。', '无关。']),
     opt('串口中断里应该做什么？', ['解析整帧并执行命令', '只把字节放进环形缓冲区，解析放到主循环', 'printf 回显', '跑状态机'], 1, '中断要短。', ['太长，会推迟其它中断。', '', '更糟。', '不该在中断里。']),
     num('控制中断每 1 ms 一次，每次 0.25 ms。它占 CPU 百分之几？', 25, 0.1, '%', '0.25 ÷ 1 = 25%。')],
    '<p>一键跑完全程的清单：<b>控制在中断里、主循环不阻塞、任务写成状态机、每个状态有超时和失败出口、外部数据查新鲜度、路线写成动作表、上电自检、日志</b>。</p>', CH_FSM, { P: { fault: 2, to: 1, rs: 1, fs: 1 } }),
  summaryStep(CH_SCHED, ['主循环里不能阻塞：delay、while 等待、整屏刷新、长 printf 都会让其它任务停摆。', '前后台结构：对时间敏感的控制放在定时器中断里（周期固定），其它的在主循环里用时间戳轮流执行。', '任务流程写成状态机：状态、事件、转移、动作；把“等待”变成“状态 + 进入时间”。', '每个状态都要有超时和失败出口；外部数据都带时间戳检查新鲜度；超时从题目总时间倒推。', '“现场指定”的内容写成动作表，用按键菜单或地面站修改，不改程序。', '中断共享变量加 volatile、成组读写用临界区；串口中断只存环形缓冲。加上电自检、日志和分段测试。'],
    ['Miro Samek，《Practical UML Statecharts in C/C++》（嵌入式状态机的经典）。', 'FreeRTOS 官方文档：任务、队列与 vTaskDelayUntil。', 'Espressif 文档：ESP32 的任务看门狗（Task Watchdog）与双核任务分配。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_FSM, P: { fault: 0, to: 1, rs: 1, fs: 1 },
    body: '<p>到这里，作品能按一个键自动跑完全程，遇到意外也能安全收尾了。</p>' + NEXTQ('<p>还剩最后一件事：四天三夜的最后几个小时，要交一份<b>设计报告</b>。很多队把作品做得很好，报告却只写了“系统框图 + 程序流程图 + 测试结果”，被扣了不少分。报告的分数虽然不多，但几乎是“只要写对就能拿到”的分。评委到底看什么？前面七段里算过的那些数字，怎么放进报告里？下一段：写给评委看。</p>') }
]) });
