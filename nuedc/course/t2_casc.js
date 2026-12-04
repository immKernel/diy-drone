/* ===================== 专题一 · 第 2 章：串级 ===================== */
function posCfg(P) { return P.mode === 'single' ? { mode: 'single', kp: P.kp, kd: P.kd || 0, dz: 15, Kmul: P.bat ? 0.75 : 1, T: 3 } : { mode: 'casc', kpp: P.kpp, ikp: P.ikp || 1.2, iki: P.iki || 20, vmax: P.vmax || 300, dz: 15, Kmul: P.bat ? 0.75 : 1, T: 3 }; }
function posInfo(r) { var mx = 0, t95 = null; r.x.forEach(function (v, i) { mx = Math.max(mx, v); if (t95 === null && v >= 95) t95 = r.t[i]; }); return { os: Math.max(0, mx - 100), fin: 100 - r.x[r.x.length - 1], t95: t95 }; }
function posReads(P) { var a = posInfo(posRun(posCfg(P))); return [['停车误差', f1(Math.abs(a.fin)) + ' cm', Math.abs(a.fin) < 0.3 ? 'ok' : 'bad'], ['冲过头', f1(a.os) + ' cm', a.os < 1 ? 'ok' : 'bad'], ['到 95 cm 用时', a.t95 == null ? '没到' : f2(a.t95) + ' s', '']]; }
var CH_POS = function (g, W, H, P) {
  var r = posRun(posCfg(P));
  twoPlots(g, W, H, { x0: 0, x1: 3, y0: 0, y1: 115, yl: '走过的距离 cm（目标 100 cm）', series: [{ x: r.t, y: r.x, c: col('k') }], hl: [{ y: 100, c: col('text-muted') }] },
    P.mode === 'single' ? { x0: 0, x1: 3, y0: -110, y1: 110, yl: 'PWM %（±15% 以内电机不转）', xl: '时间 s', series: [{ x: r.t, y: r.u, c: col('result') }], bands: [{ x0: 0, x1: 3, c: 'transparent' }], hl: [{ y: 15, c: col('warn') }, { y: -15, c: col('warn') }] }
      : { x0: 0, x1: 3, y0: -50, y1: 350, yl: '外环给的目标转速（虚线）和实际转速 rpm', xl: '时间 s', series: [{ x: r.t, y: r.sp, c: col('text-muted'), dash: [6, 5] }, { x: r.t, y: r.w, c: col('i') }] });
};
var CH_BLOCK = function (g, W, H, P) {
  var bx = [['位置目标', 'text-muted'], ['位置环 P', 'k'], ['速度环 PI', 'i'], ['电机 + 轮子', 'result']], n = bx.length, y = H * 0.34, bw = Math.min(140, (W - 40) / n - 22), gap = (W - 20 - n * bw) / (n - 1);
  g.font = '600 14px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  bx.forEach(function (b, i) { var x = 10 + i * (bw + gap); g.fillStyle = col(b[1]); roundRect(g, x, y - 24, bw, 48, 10); g.fill(); g.fillStyle = col('surface'); g.fillText(b[0], x + bw / 2, y); if (i < n - 1) { g.strokeStyle = col('text'); g.lineWidth = 2; g.beginPath(); g.moveTo(x + bw, y); g.lineTo(x + bw + gap - 6, y); g.stroke(); g.beginPath(); g.moveTo(x + bw + gap - 6, y - 5); g.lineTo(x + bw + gap, y); g.lineTo(x + bw + gap - 6, y + 5); g.fill(); } });
  var xL = 10 + 3 * (bw + gap) + bw / 2, xS = 10 + 2 * (bw + gap) + bw / 2, xP = 10 + 1 * (bw + gap) + bw / 2;
  g.strokeStyle = col('i'); g.lineWidth = 2; g.beginPath(); g.moveTo(xL, y + 24); g.lineTo(xL, y + 70); g.lineTo(xS, y + 70); g.lineTo(xS, y + 24); g.stroke();
  g.strokeStyle = col('k'); g.beginPath(); g.moveTo(xL + 10, y + 24); g.lineTo(xL + 10, y + 120); g.lineTo(xP, y + 120); g.lineTo(xP, y + 24); g.stroke();
  g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted');
  g.fillText('编码器测速：每 10 ms', (xL + xS) / 2, y + 84); g.fillText('编码器累计脉冲 = 走过的距离：每 20 ms', (xL + xP) / 2, y + 134);
  g.fillText('目标转速', xP + bw / 2 + gap / 2, y - 38); g.fillText('PWM', xS + bw / 2 + gap / 2, y - 38);
  g.textAlign = 'left'; g.fillStyle = col('text'); g.font = '600 15px system-ui,sans-serif';
  g.fillText('外环慢、内环快：外环每 20 ms 改一次目标转速，内环每 10 ms 追一次。', 12, H - 50);
  g.font = '14px system-ui,sans-serif'; g.fillStyle = col('text-muted');
  g.fillText('同一个编码器，既当速度传感器，也当位置传感器。', 12, H - 26);
};
var CH_RES = function (g, W, H, P) {
  var res = P.res, d = P.dist || 100, mm = Math.tan(res * Math.PI / 180) * d * 10, cx = W / 2, cy = H * 0.45, sc = Math.min(W, H) * 0.35 / 40;
  g.strokeStyle = col('border'); g.lineWidth = 1; for (var k = -40; k <= 40; k += 10) { g.beginPath(); g.moveTo(cx + k * sc, cy - 40 * sc); g.lineTo(cx + k * sc, cy + 40 * sc); g.stroke(); g.beginPath(); g.moveTo(cx - 40 * sc, cy + k * sc); g.lineTo(cx + 40 * sc, cy + k * sc); g.stroke(); }
  g.strokeStyle = col('j'); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 20 * sc, 0, 7); g.stroke();
  g.fillStyle = ca('j', .35); for (var i = -3; i <= 3; i++) for (var j = -3; j <= 3; j++) { var x = cx + i * mm * sc, y = cy + j * mm * sc; if (Math.abs(i * mm) <= 40 && Math.abs(j * mm) <= 40) { g.beginPath(); g.arc(x, y, Math.max(2.5, 2.5 * sc), 0, 7); g.fill(); } }
  g.fillStyle = col('j'); g.beginPath(); g.arc(cx, cy, Math.max(3, 2.5 * sc), 0, 7); g.fill();
  g.font = '14px system-ui,sans-serif'; g.fillStyle = col('text'); g.textAlign = 'left';
  g.fillText('屏上 8 cm × 8 cm 的区域（每格 1 cm），红圈是 2 cm 误差线', 12, 20);
  g.fillText('淡红点：激光能落到的位置，相邻两点相距 ' + (mm >= 10 ? (mm / 10).toFixed(1) + ' cm' : mm.toFixed(1) + ' mm'), 12, H - 34);
  g.fillStyle = col('text-muted'); g.fillText('云台最小步进 ' + res + '°，屏幕距离 ' + d + ' cm', 12, H - 12);
};
var CH_GIM = function (g, W, H, P) {
  var r = gimbalRun({ kv: P.kv, ff: P.ff ? 1 : 0 }), r0 = P.ff ? gimbalRun({ kv: P.kv, ff: 0 }) : null;
  twoPlots(g, W, H, { x0: 0, x1: 4, y0: -45, y1: 45, yl: '光斑离靶心多远 cm（靶距 50 cm）', series: (r0 ? [{ x: r0.t, y: r0.e, c: col('text-muted'), a: .5 }] : []).concat([{ x: r.t, y: r.e, c: col('j') }]), bands: [{ x0: 1, x1: 1.6, c: ca('warn', .12) }, { x0: 2.6, x1: 3.2, c: ca('warn', .12) }], hl: [{ y: 2, c: col('i') }, { y: -2, c: col('i') }] },
    { x0: 0, x1: 4, y0: 0, y1: 190, yl: '车身朝向 °（黄色区域在转弯）', xl: '时间 s', series: [{ x: r.t, y: r.psi, c: col('result') }] }, 0.66);
  if (r0) legend(g, 60, Math.round(H * .66) - 6, [['不加前馈', col('text-muted')], ['加陀螺仪前馈', col('j')]]);
};

CHAPTERS.push({ id: 'p2', title: '串级：从转速到位置，再到云台', tags: 'ctl,emb', sum: '让小车正好停在 1 米、让云台在车转弯时也指着靶心。单环位置控制的局限、串级的道理、内外环带宽、舵机分辨率，以及 2025E 用到的陀螺仪前馈。', steps: [
  { sec: '开篇', title: '正好走 1 米', read: true, stage: 'chart', chart: CH_POS, P: { mode: 'single', kp: 10, kd: 0.6 },
    body: ROAD('p2') + HOOK('<p>两个轮子现在都能按给定的转速转了。但题目里的要求几乎都是<b>位置</b>：走 1 米停下（2021F 送药小车停在病房门口）、绕一圈回到起点（2025E 圈数）、云台转到靶心（2023E、2025E）。</p>', '<p>先试最直接的办法：用“还差多少厘米”直接算 PWM，看它的毛病在哪。再引出电赛里人人都在说的“串级 PID”，弄清楚它为什么好用、内外环怎么分工、参数怎么调。最后把同样的思路用到云台上，解决 2025E 里“车一转弯，激光就甩出靶”的问题。</p>') +
      '<h3>一个新的麻烦：死区</h3><p>上一章的仿真电机很“理想”：给 1% PWM 就转一点点。真实的减速电机有<b>死区</b>：齿轮箱和轴承的静摩擦要先被克服，PWM 低于 10%~20% 时轮子根本不动。电池电压越低，死区越大。这一章的仿真电机加上了 15% 的死区（下图的黄线之间）。</p>' +
      NOTE('距离怎么测？还是那个编码器：上一章用“每 10 ms 新增多少脉冲”算转速，这里用“从起点开始一共数了多少脉冲”算距离。轮子直径 65 mm，转一圈 1560 个脉冲，每个脉冲 0.13 mm，比赛够用了。') },
  { sec: '单环', title: '动手：用位置误差直接算 PWM', stage: 'chart', chart: CH_POS, P: { mode: 'single', kp: 2, kd: 0 }, reads: function (S, P) { return posReads(P); },
    body: '<p>PWM = K<sub>p</sub> × (100 cm − 已走距离) + K<sub>d</sub> × (−速度)。位置是转速的积分，对象变成“二阶”的了，所以 D 又回来了（上一章说过：位置环用 PD）。</p><p>试着让停车误差小于 0.3 cm、而且不冲过头（冲过头也要小于 1 cm）。</p>',
    ctrls: [{ s: 'kp', l: 'K<sub>p</sub>（% / cm）', min: 1, max: 40, step: 1, v: 2, f: function (v) { return v.toFixed(0); } }, { s: 'kd', l: 'K<sub>d</sub>', min: 0, max: 1.5, step: 0.05, v: 0, f: function (v) { return v.toFixed(2); } }],
    task: { kind: 'check', goal: '多试几组参数（至少拖动 K<sub>p</sub> 和 K<sub>d</sub> 各一次），看停车误差能做到多小。', fn: function (S, P, F) { return F.moved_kp && F.moved_kd; } },
    hints: ['K<sub>p</sub> 小：停在离终点几厘米的地方不动了。', 'K<sub>p</sub> 大：冲过头，回来时又停在另一侧。加 K<sub>d</sub> 能减小冲过头，但停车误差还在。'],
    ok: '<p>你会发现停车误差总在 0.5~2 cm 之间晃，很难稳定地做到 0.3 cm 以下。原因就在死区：快到终点时误差很小，K<sub>p</sub> × 误差 < 15%，电机就不动了。停车误差大约是 <b>死区 ÷ K<sub>p</sub></b>。K<sub>p</sub> 加大能减小它，但会冲过头、来回“找”位置。</p><p>加积分行不行？积分会慢慢攒到 15% 让轮子动一下，但一动就过了，又要反向攒，结果是在终点附近来回蹭，这叫<b>极限环</b>，在死区和齿隙面前积分经常这样。</p>' },
  { sec: '单环', title: '先猜：电池没电了会怎样', stage: 'chart', chart: CH_POS, P: { mode: 'single', kp: 10, kd: 0.6, bat: 0 }, reads: function (S, P) { return posReads(P); },
    body: '<p>假设你在满电时把单环参数调好了（K<sub>p</sub> = 10，K<sub>d</sub> = 0.6）。测试到第二项时电池从 8.4 V 掉到 6.3 V，同样的 PWM，电机只有原来 75% 的劲。</p>',
    ctrls: [{ tog: 'bat', l: '电池没电（电机变弱 25%）', v: 0 }],
    task: { kind: 'quiz', q: '先猜，再打开开关验证：单环位置控制会怎样？', opts: ['完全不受影响', '变慢，停车误差和冲过头都变了：满电时调好的参数不再是最好的', '一定会发散翻车', '会更准'], ans: 1,
      why: ['电机变弱，同样的 PWM 走得更慢，响应当然变。', '', '一般不会发散，但参数不再合适。', '不会更准。'] },
    ok: '<p>到 95 cm 的时间从约 1.1 s 变成 1.4 s，停车误差也变了。单环把“电机有多大劲”直接包含在参数里：<b>电机一变，参数就不对了</b>。比赛 4 天要换好几次电池，两次测试之间还可能换电机，这很要命。</p>' },
  { sec: '串级', title: '串级：让外环只管“该多快”', read: true, stage: 'chart', chart: CH_BLOCK, P: {},
    body: '<p>换个思路。上一章我们已经有一个很能干的<b>速度环</b>：你说多少 rpm，它就转多少 rpm，不管死区、电压、坡道，积分都会替你补上。那位置控制就不该再去碰 PWM，而是<b>告诉速度环该转多快</b>：</p>' +
      '<div class="eq">外环（位置环）：目标转速 = K<sub>pp</sub> × (目标位置 − 当前位置)<br>内环（速度环）：PWM = PI(目标转速 − 当前转速)</div>' +
      '<p>这就是<b>串级控制</b>：一个控制器的输出，作为另一个控制器的目标。右图是它的结构。</p>' +
      '<h3>为什么好用</h3><ol><li><b>内环把电机“包”起来了</b>。死区、电池电压、两个电机的差别、坡道，全由内环的积分吃掉。外环看到的是一个“听话的速度执行器”，所以外环通常只要一个 P。</li><li><b>好限速</b>。外环输出的是转速，直接给它加上限（比如最多 300 rpm），小车就不会全速冲；加速度也可以限（每 20 ms 目标转速最多变 20 rpm）。直接限 PWM 做不到这一点，因为同样的 PWM 在不同电压、负载下速度不一样。</li><li><b>好调</b>。先单独把内环调好（上一章），再调外环，一次只调一两个参数。</li></ol>' +
      DEF('串级的两条规矩', '① <b>先内后外</b>：内环没调好，外环永远调不好。② <b>内环要比外环快</b>：一般快 3~10 倍。外环 20 ms 改一次目标，内环 10 ms 甚至更快地追上它。') +
      ANA('经理和司机', '外环是经理：只说“还剩 30 米，开快点”“快到了，慢下来”。内环是司机：负责把车速稳在经理说的数上，上坡加油、下坡收油。经理不需要知道油门踩多深。司机反应慢，经理的指令就会“过时”，车就开得一顿一顿。') +
      '<p>你的飞控也是串级：<b>角度环（外）→ 角速度环（内）→ 电机</b>。陀螺仪测角速度给内环，姿态解算出的角度给外环。电赛飞行器再往外套：<b>位置环 → 速度环 → 角度环 → 角速度环</b>，一共四层。</p>' + course('ctl', '自动控制原理：串级控制系统 · 过程控制中的副回路设计') },
  { sec: '串级', title: '动手：调外环', stage: 'chart', chart: CH_POS, P: { mode: 'casc', kpp: 3, bat: 0 }, reads: function (S, P) { return posReads(P); },
    body: '<p>内环用上一章调好的 PI（K<sub>p</sub> = 1.2，K<sub>i</sub> = 20），外环只有一个 K<sub>pp</sub>（每差 1 cm 要多少 rpm），最大转速限在 300 rpm。下图虚线是外环给的目标转速，绿线是实际转速。</p><p>调 K<sub>pp</sub>，让停车误差 < 0.3 cm、冲过头 < 1 cm。然后打开“电池没电”，看还准不准。</p>',
    ctrls: [{ s: 'kpp', l: 'K<sub>pp</sub>（rpm / cm）', min: 1, max: 40, step: 1, v: 3, f: function (v) { return v.toFixed(0); } }, { tog: 'bat', l: '电池没电（电机变弱 25%）', v: 0 }],
    task: { kind: 'check', goal: '调好 K<sub>pp</sub>，并在“电池没电”时也满足：停车误差 < 0.3 cm，冲过头 < 1 cm。', fn: function (S, P) { if (!P.bat) return false; var a = posInfo(posRun(posCfg(P))); return Math.abs(a.fin) < 0.3 && a.os < 1; } },
    hints: ['K<sub>pp</sub> 太小：快到终点时目标转速太低，内环要很久才能把轮子推过死区。', 'K<sub>pp</sub> 取 8~20。然后点“电池没电”。'],
    ok: '<p>满电和没电都能停在 0.3 cm 以内，冲过头几乎为 0，<b>参数一个都没改</b>。这就是串级的价值：电机变了，内环自己消化，外环毫不知情。看下图：起步时目标转速被限在 300 rpm，小车先匀速跑，快到终点时目标转速线性降下来，像一个老司机在刹车。</p>' },
  { sec: '串级', title: '内环太慢会怎样', stage: 'chart', chart: CH_POS, P: { mode: 'casc', kpp: 20, ikp: 1.2, iki: 20 }, reads: function (S, P) { return posReads(P); },
    body: '<p>外环固定为 K<sub>pp</sub> = 20。把内环调“懒”：K<sub>p</sub>、K<sub>i</sub> 一起变小，内环追目标转速就慢了。</p>',
    ctrls: [{ sel: 'inner', l: '内环', v: 0, opts: [[0, '快：K<sub>p</sub>=1.2，K<sub>i</sub>=20'.replace(/<[^>]+>/g, '')], [1, '中：Kp=0.4，Ki=5'], [2, '慢：Kp=0.2，Ki=2'], [3, '很慢：Kp=0.1，Ki=1']] }],
    onInput: function (k, P) { var g = [[1.2, 20], [0.4, 5], [0.2, 2], [0.1, 1]][P.inner]; P.ikp = g[0]; P.iki = g[1]; },
    task: { kind: 'check', goal: '依次换到“很慢”，看冲过头怎么变化。', fn: function (S, P) { return P.inner === 3; } },
    ok: '<p>内环越慢，冲过头越多：外环在 20 ms 前就说“该减速了”，内环还没执行完，车已经冲过去了。这就是“内环要比外环快 3~10 倍”的原因。</p><p>实战里如果发现串级怎么调外环都晃，<b>先回头看内环</b>：打开串口绘图，把目标转速和实际转速画在一起，内环跟不上，外环就别动。</p>' },
  { sec: '云台', title: '舵机云台：你只能给角度', read: true, stage: 'chart', chart: CH_RES, P: { res: 0.3, dist: 100 },
    body: '<p>同样的串级思路，换到激光云台上（2019H、2023E、2025E 都是“视觉 + 二维云台 + 激光”）。先认识执行器。</p>' +
      '<h3>舵机：自带位置环的电机</h3><p>舵机里面就是一个小直流电机、一组齿轮、一个电位器和一块控制板。你用 50 Hz 的 PWM 告诉它角度（脉宽 0.5~2.5 ms 对应 0~180° 或 0~270°），它内部自己做位置闭环。所以对你来说，舵机是一个“<b>给角度、就去那个角度</b>”的执行器，<b>你写的控制器是它外面的那一环</b>。</p>' +
      '<h3>分辨率：激光在 1 米外会跳多少</h3><p>舵机的脉宽分辨率有限。普通舵机死区约 3~5 µs，对应约 0.3°~0.5°；单片机定时器的脉宽分辨率也要算进去。右边的图里，每个淡红点是激光能停下的位置。1 米外：</p><div class="eq">光斑最小步距 = 1000 mm × tan(0.3°) ≈ 5.2 mm</div>' +
      '<p>2023E 要求光斑在 2 cm 以内，0.3° 勉强够；但追踪时光斑会在相邻两个点之间来回跳，看起来“抖”。所以那年很多队用了<b>步进电机</b>：42 步进 1.8°/步，16 细分后 0.1125°，再加同步带减速就更细；或者用高精度的<b>总线舵机</b>。</p>' +
      PIT(['用 8 位定时器产生舵机 PWM：20 ms 周期分成 256 份，每份 78 µs，分辨率只有 7° 左右。要用 16 位定时器。', '舵机和单片机共用 5 V：舵机启动电流 1 A 以上，会把单片机拉复位。第 5 段（电源）专门讲。', '以为步进电机不会出错：加速太猛会丢步，丢了单片机也不知道。要加减速曲线，或用闭环步进。']) +
      course('mech,emb', '机电传动控制：伺服舵机与步进电机 · 单片机：PWM 输出') },
  { sec: '云台', title: '动手：分辨率够不够', stage: 'chart', chart: CH_RES, P: { res: 0.3, dist: 100 },
    body: '<p>拖动分辨率和距离，看激光能落的点有多密。</p>',
    ctrls: [{ s: 'res', l: '云台最小步进', min: 0.02, max: 1, step: 0.01, v: 0.3, f: function (v) { return v.toFixed(2) + '°'; } }, { s: 'dist', l: '到屏幕的距离', min: 30, max: 300, step: 10, v: 100, f: function (v) { return v + ' cm'; } }],
    task: { kind: 'check', goal: '找到：屏幕 1 米远时，要让光斑步距小于 2 mm，云台最小步进要小于多少度？（拖到满足就行）', fn: function (S, P) { return P.dist === 100 && Math.tan(P.res * Math.PI / 180) * 1000 < 2; } },
    ok: '<p>大约 0.11° 以下。这就是“1.8° 步进 + 16 细分”（0.1125°）在 2023E 里流行的原因。2025E 的靶只有 50 cm 远，同样的步距要求宽松一倍。算这个数是报告里“理论分析与计算”的标准内容。</p>' },
  { sec: '前馈', title: '车一转弯，激光就甩出去', stage: 'chart', chart: CH_GIM, P: { kv: 0.3, ff: 0 }, reads: function (S, P) { return [['最大偏差', f1(gimbalRun({ kv: P.kv, ff: P.ff ? 1 : 0 }).max) + ' cm', '']]; },
    body: '<p>现在到 2025E 的核心难点。小车沿正方形跑，每到一个角，车身在 0.6 秒内转 90°（下图）。车上的云台要让激光一直指着 50 cm 外的靶心。</p><p>云台用摄像头看靶：每秒 30 帧，算完还要 40 ms 延迟。控制器每来一帧，就按偏差把云台往回转一点（K<sub>v</sub> 越大转得越多）。</p><p>拖动 K<sub>v</sub>，看光斑在车转弯时离靶心最远有多远。</p>',
    ctrls: [{ s: 'kv', l: '视觉回正系数 K<sub>v</sub>', min: 0.05, max: 0.8, step: 0.05, v: 0.3, f: function (v) { return v.toFixed(2); } }],
    task: { kind: 'check', goal: '把 K<sub>v</sub> 调到 0.8 和 0.1 各看一次。', fn: function (S, P, F) { if (P.kv >= .8) F.a = 1; if (P.kv <= .1) F.b = 1; return F.a && F.b; } },
    ok: '<p>K<sub>v</sub> 小，转弯时光斑甩出去几十厘米甚至一米多；K<sub>v</sub> 拉到 0.8，也还要甩出十几厘米，而且直道上开始来回晃。原因是<b>视觉太慢了</b>：车身已经转了 10°，摄像头 40 ms 后才“看到”，再等下一帧才改，永远在追。</p><p>反馈的本质是“出了错再改”。如果错误是<b>可以预先知道的</b>，就不该等它发生。</p>' },
  { sec: '前馈', title: '前馈：车转多少，云台就反着转多少', stage: 'chart', chart: CH_GIM, P: { kv: 0.3, ff: 0 }, reads: function (S, P) { return [['最大偏差', f1(gimbalRun({ kv: P.kv, ff: P.ff ? 1 : 0 }).max) + ' cm', gimbalRun({ kv: P.kv, ff: P.ff ? 1 : 0 }).max < 10 ? 'ok' : 'bad']]; },
    body: '<p>车身转了多少角度，是可以直接测的：在车上（或者云台底座上）装一个陀螺仪（MPU6050、JY61P 之类），每 5 ms 读一次 z 轴角速度，积分就是车身转过的角度。</p><p>于是云台指令 = 视觉反馈的修正 <b>−</b> 车身这 5 ms 转过的角度。车往左转 1°，云台立刻往右转 1°，不等摄像头。这叫<b>前馈</b>：根据已知的扰动直接给补偿，再让反馈收拾剩下的残差。</p>',
    ctrls: [{ s: 'kv', l: '视觉回正系数 K<sub>v</sub>', min: 0.05, max: 0.8, step: 0.05, v: 0.3, f: function (v) { return v.toFixed(2); } }, { tog: 'ff', l: '陀螺仪前馈', v: 0 }],
    task: { kind: 'check', goal: '打开前馈，把最大偏差降到 10 cm 以下。', fn: function (S, P) { return P.ff && gimbalRun({ kv: P.kv, ff: 1 }).max < 10; } },
    ok: '<p>同样的 K<sub>v</sub>，最大偏差降到原来的五分之一左右（K<sub>v</sub> = 0.3 时从约 38 cm 降到约 7 cm），直道上基本在 2 cm 以内。剩下的误差来自<b>云台舵机本身的延迟</b>（40 ms 才转到位）：车身最快每秒转 300°，40 ms 就是 12°。</p><h3>还能怎么做</h3><ul><li>换更快的执行器：数字舵机、步进电机，延迟从 40 ms 降到 10~15 ms。</li><li>前馈里再加“超前”：按角速度 × 执行器延迟，多转一点。</li><li><b>让小车转弯慢一点</b>：评分只要求 20 s 跑一圈，转角处减速，误差立刻减半。这是比赛里最便宜的办法。</li></ul>' + EXAM('2025 年 E 题', '<p>发挥部分 (1)(2)：小车跑 1 圈、2 圈，全程激光要在靶心 2 cm 内，各 15 分。题目明确说“运动期间激光笔必须连续发光”，所以转角那一下不能关激光躲过去。前馈 + 转角减速是最常见的组合。</p>') },
  { sec: '实战', title: '两个常用小技巧：积分分离与微分先行', read: true, stage: 'chart', chart: CH_POS, P: { mode: 'casc', kpp: 12 },
    body: '<p>位置环、角度环这类“目标会突然跳”的环，有两个几乎必加的技巧。</p>' +
      DEF('积分分离', '误差大的时候不积分，只在误差进入一个小范围（比如 5° 或 5 cm）后才开始积分。<br>原因：误差大时 P 已经在全力工作，积分只会白白攒出超调；快到目标时，正好需要积分来消掉最后那一点。') +
      DEF('微分先行', 'D 项对<b>测量值</b>求导，而不是对<b>误差</b>求导。<br>原因：目标从 0 跳到 20° 的那一瞬间，误差的导数是无穷大，D 项会输出一个巨大的尖峰（“微分冲击”）。测量值是连续变化的，没有这个问题。') +
      CODE('pid_pos.c', 'float pid(PID *p, float target, float meas, float Ts) {\n    float e = target - meas;\n    if (fabsf(e) < p->sep)              // 积分分离\n        p->i_sum += p->ki * e * Ts;\n    p->i_sum = clamp(p->i_sum, -p->i_max, p->i_max);\n    float d = -(meas - p->last) / Ts;   // 微分先行：对测量值求导\n    p->last = meas;\n    p->d_f += 0.3f * (d - p->d_f);      // D 项一阶低通\n    return clamp(p->kp * e + p->i_sum + p->kd * p->d_f, -p->out_max, p->out_max);\n}', '这是一个“电赛够用”的完整位置式 PID：抗饱和、积分分离、微分先行、D 滤波都在里面。') +
      '<p>你的飞控代码 <code>pid.h</code> 里用的也是微分先行（对陀螺仪测到的角速度取负），可以对照着看。</p>' + course('ctl', '计算机控制系统：改进的数字 PID 算法') },
  { sec: '实战', title: '比赛现场的调参流程', read: true, stage: 'chart', chart: CH_BLOCK, P: {},
    body: '<p>4 天的比赛里，调参是最耗时间的事。下面是一个经过很多队验证的流程，赛前就要练熟。</p>' +
      DER(['<b>先让数据看得见</b>：串口每 10 ms 发一行“目标, 实际, 输出”，用串口绘图软件（VOFA+、SerialPlot、Arduino 串口绘图器都行）实时画曲线。看不见曲线的调参等于蒙。', '<b>先开环，确认方向和量级</b>：给固定 PWM，确认轮子方向对、编码器正负对、转速和你算的差不多。方向反了，闭环会直接冲到底。', '<b>调最内环</b>：只给 P，从小往大加，到开始抖再退回 60%；再加 I 消稳态误差；位置/角度环需要时加 D。', '<b>调外环</b>：内环达标（阶跃 0.2 s 内跟上、无明显超调）后再调外环，通常只要 P。', '<b>换电池、换场地复测</b>：满电、半电各测一次；在比赛同款的哑光喷绘布上测。', '<b>参数写进代码并备份</b>：调好的参数立刻写成常量提交，别只存在调参界面里。']) +
      PIT(['同时改好几个参数：效果变了也不知道是谁的功劳。一次只动一个。', '只看“看起来稳了”：不画曲线，就不知道有没有 5% 的超调、是不是 0.5 秒才稳住，而评分标准正是按这些算的。', '离开地面空转调参：轮子悬空和落地负载完全不同，参数要在地上调。']) +
      EXAM('2019 年 B 题、2021 年 G 题', '<p>这两年飞行器题都有“<b>现场抽一个飞行动作，30 分钟内编程调试完成</b>”，分别占 20 分和 15 分。30 分钟里没时间从头调参，只能靠赛前把每一层环都调好、做成可复用的动作函数。第 7 段（状态机）会专门讲。</p>') },
  EX('例题', '例题：2023E 云台的数', '<p>2023 年 E 题：屏幕离云台 1 m，红色光斑要沿 50 cm 见方的正方形边线移动一周，30 s 内完成，偏离不超过 2 cm。</p>',
    [num('光斑在屏幕边缘时（离中心 25 cm），云台要偏转多少度？（保留一位小数）', 14.0, 0.15, '°', 'atan(25/100) ≈ 14.0°。'),
     num('2 cm 误差对应多少度？（保留两位小数）', 1.15, 0.03, '°', 'atan(2/100) ≈ 1.15°。所以 0.3° 的舵机分辨率还有余量，但抖动会让光斑在 ±0.5 cm 跳。'),
     num('正方形周长 200 cm，30 s 走完，光斑平均速度是多少 cm/s？（保留一位小数）', 6.7, 0.05, 'cm/s', '200 ÷ 30 ≈ 6.7 cm/s。很慢，所以 2023E 基本要求主要考精度而不是速度。'),
     opt('绿色光斑要追踪红色光斑，两个系统不能通信。绿色云台最合适的控制方式是：', ['事先算好红光斑的轨迹，开环播放', '摄像头同时看到红、绿两个光斑，用两者的像素差做反馈', '用陀螺仪前馈', '让绿色云台不动'], 1, '“两光斑像素差”直接就是要消除的误差，不需要知道屏幕在哪、云台角度是多少。', ['红光斑走哪条路（A4 纸位置、角度）测试时才定，事先算不出来。', '', '云台底座不动，没有需要补偿的扰动。', '那就追不上。'])],
    '<p>2023E 的高分做法：红色云台用矩形四角点插值出路径，开环 + 视觉修正；绿色云台直接用两光斑的像素差做 PI 反馈。</p>', CH_RES, { P: { res: 0.3, dist: 100 } }),
  EX('练习', '本章练习', '<p>5 道小题，覆盖这一章。</p>',
    [opt('小车位置控制用串级，内环和外环分别管：', ['内环位置、外环速度', '内环速度、外环位置', '都管位置', '内环 PWM、外环电流'], 1, '外环慢、管最终目标（位置）；内环快、管中间量（速度）。', ['反了。', '', '那就不是串级了。', '电流环在更里面，电赛小车一般不做。']),
     opt('串级调了半天外环还是晃，第一步应该：', ['加大外环 K<sub>d</sub>', '检查内环有没有跟上外环给的目标', '换电机', '把外环频率提高'], 1, '内环跟不上，外环怎么调都晃。', ['可能掩盖问题，但根源在内环。', '', '不一定是硬件问题。', '外环更快只会更晃。']),
     num('42 步进电机 1.8°/步，驱动器 32 细分，再经过 1:3 的同步带减速，云台每步转多少度？（保留四位小数）', 0.0188, 0.0002, '°', '1.8 ÷ 32 ÷ 3 = 0.01875°。'),
     opt('2025E 小车转弯时激光甩出靶，最有效的改进是：', ['加大视觉 K<sub>v</sub>', '加陀螺仪前馈，并在转角减速', '把摄像头帧率降低', '去掉积分'], 1, '扰动可以测，就用前馈直接补；再降低扰动本身。', ['视觉延迟限制了 K<sub>v</sub>，加大只会晃。', '', '帧率低更糟。', '和积分无关。']),
     opt('目标从 0 跳到 20° 的瞬间，PID 输出出现巨大尖峰。应该：', ['积分分离', '微分先行（对测量值求导）', '增大 K<sub>p</sub>', '缩短周期'], 1, '尖峰来自对误差求导，改成对测量值求导就没了。', ['积分分离管的是积分。', '', '更糟。', '周期短尖峰更大。'])],
    '<p>串级的要点：<b>先内后外、内快外慢、外环多半只要 P、能测的扰动用前馈</b>。</p>', CH_GIM, { P: { kv: 0.3, ff: 1 } }),
  summaryStep(CH_POS, ['位置是速度的积分，位置环一般用 PD；直接用位置误差算 PWM，会被死区卡住，参数还随电压变。', '串级：外环（位置）输出目标转速，内环（速度 PI）去追。内环吃掉死区、电压、负载，外环通常只要 P，还能方便地限速、限加速度。', '先调内环再调外环；内环要比外环快 3~10 倍。', '舵机是自带位置环的执行器，你写的是它外面的环；分辨率按 距离 × tan(步进角) 算。', '能测到的扰动（车身转角）用前馈直接补，反馈只修残差；执行器延迟决定剩下的误差。', '位置/角度环必加：抗饱和、积分分离、微分先行、D 项滤波。调参先让曲线看得见。'],
    ['你的飞控课第 4~6 章：同一套 P、D、I、串级在飞机上的样子。', '2023E、2025E 原题（电赛官网 nuedc.org）。', 'VOFA+ 等串口绘图工具的使用说明：赛前把“发三列数据、实时画曲线”练熟。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_GIM, P: { kv: 0.3, ff: 1 },
    body: '<p>现在电机听话了，小车能准确停车，云台能在车身转动时稳住。</p>' + NEXTQ('<p>但这一章一直假设“摄像头告诉我偏差是多少”。<b>摄像头到底怎么在一幅画面里找到靶心、找到激光点？</b>开灯关灯、喷绘布反光、换个场地，为什么同一套程序就认不出来了？下一段：让它看见。</p>') }
]) });
