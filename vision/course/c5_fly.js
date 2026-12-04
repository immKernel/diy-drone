/* ===================== 第 5 章 · 接进飞行任务 ===================== */
/* 整条链路示意图 */
var CH_PIPE = function (g, W, H, P) {
  var boxes = [['下视相机', '曝光 3~6 ms\n320×240', '#8b5cf6'], ['识别', 'find_apriltags\nfind_blobs\nget_regression', '#f59e0b'], ['串口', '二进制帧\n帧头·长度·校验', '#10b981'], ['任务机', '坐标换算\n延迟补偿\n多帧确认', '#0ea5e9'], ['位置环 / 状态机', '对准、巡线\n上报、降落', '#ef4444']];
  var narrow = W < 640, n = boxes.length, bw = narrow ? Math.min(W - 60, 260) : (W - 40 - (n - 1) * 26) / n, bh = narrow ? (H - 70) / n - 18 : 120;
  boxes.forEach(function (b, i) {
    var x = narrow ? (W - bw) / 2 : 20 + i * (bw + 26), y = narrow ? 14 + i * (bh + 18) : H / 2 - bh / 2 - 20;
    g.fillStyle = b[2]; g.globalAlpha = .12; g.fillRect(x, y, bw, bh); g.globalAlpha = 1; g.strokeStyle = b[2]; g.lineWidth = 2; g.strokeRect(x, y, bw, bh);
    txt(g, b[0], x + 10, y + 24, { b: 1, c: b[2] });
    b[1].split('\n').forEach(function (l, k) { txt(g, l, x + 10, y + 46 + k * 18, { c: col('text'), size: 12 }); });
    if (i < n - 1) { g.strokeStyle = col('text-muted'); g.fillStyle = col('text-muted'); g.lineWidth = 2; g.beginPath(); if (narrow) { g.moveTo(W / 2, y + bh + 2); g.lineTo(W / 2, y + bh + 14); g.stroke(); g.beginPath(); g.moveTo(W / 2 - 5, y + bh + 9); g.lineTo(W / 2, y + bh + 16); g.lineTo(W / 2 + 5, y + bh + 9); g.fill(); } else { g.moveTo(x + bw + 3, y + bh / 2); g.lineTo(x + bw + 20, y + bh / 2); g.stroke(); g.beginPath(); g.moveTo(x + bw + 15, y + bh / 2 - 5); g.lineTo(x + bw + 22, y + bh / 2); g.lineTo(x + bw + 15, y + bh / 2 + 5); g.fill(); } }
  });
  if (!narrow) { txt(g, '相机上跑的', 20, H / 2 + bh / 2 + 10, { c: col('text-muted') }); txt(g, '飞控 / 任务机上跑的', 20 + 3 * (bw + 26), H / 2 + bh / 2 + 10, { c: col('text-muted') }); txt(g, '← 姿态、高度、时间戳也要回传给相机（或者由飞控来做换算）', 20, H - 18, { c: col('text-muted') }); }
};
/* 完整坐标换算 */
var SC5 = fieldScene({ pad: false, tags: [[6, 0, 0, 15, 0.5]] });
function coordRes(P) {
  return memo('crd' + JSON.stringify(P), function () {
    var C = cam({ x: -P.tx, y: -P.ty, h: 100, roll: P.roll, pitch: P.pitch, yaw: P.yaw }), im = VIS.render(SC5, C, 160, 120, { noise: 3, soft: 0.7 }), t = VIS.findTags(im).tags[0];
    if (!t) return { im: im };
    var full = VIS.fromPix(C, 160, 120, t.cx, t.cy), lev = VIS.fromPix(cam({ x: C.x, y: C.y, h: 100, yaw: P.yaw }), 160, 120, t.cx, t.cy);
    return { im: im, t: t, full: [full[0] - C.x, full[1] - C.y], lev: [lev[0] - C.x, lev[1] - C.y] };
  });
}
var CH_COORD = function (g, W, H, P) {
  var r = coordRes(P), bx = panels(W, H, 1, 78, 0.75)[0], B = putImg(g, memo('crdC' + JSON.stringify(P), function () { return imgCanvas(r.im); }), bx, '下视画面：横滚 ' + P.roll + '°、俯仰 ' + P.pitch + '°、偏航 ' + P.yaw + '°');
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(B.X(80), B.oy); g.lineTo(B.X(80), B.oy + B.h); g.moveTo(B.ox, B.Y(60)); g.lineTo(B.ox + B.w, B.Y(60)); g.stroke();
  if (!r.t) { txt(g, 'tag 不在画面里', 10, H - 40, { c: col('j') }); return; }
  drawDets(g, B, { tags: [r.t], lines: [], pad: null });
  var e1 = Math.hypot(r.full[0] - P.tx, r.full[1] - P.ty), e0 = Math.hypot(r.lev[0] - P.tx, r.lev[1] - P.ty);
  txt(g, '完整换算（用姿态）：tag 在飞机东 ' + f1(r.full[0]) + '、北 ' + f1(r.full[1]) + ' cm，误差 ' + f1(e1) + ' cm', 10, H - 52, { c: e1 < 2 ? col('i') : col('j') });
  txt(g, '假装机身水平：东 ' + f1(r.lev[0]) + '、北 ' + f1(r.lev[1]) + ' cm，误差 ' + f1(e0) + ' cm', 10, H - 30, { c: col('text-muted') });
  txt(g, '真值：东 ' + P.tx + '、北 ' + P.ty + ' cm', 10, H - 8, { c: col('text-muted') });
};
/* 串口帧 */
function frameBytes(P) {
  var id = P.id | 0, dx = Math.round(P.dx * 10), dy = Math.round(P.dy * 10), p = [0x02, id & 0xff, dx & 0xff, (dx >> 8) & 0xff, dy & 0xff, (dy >> 8) & 0xff, P.seq & 0xff], b = [0xAA, 0x55, p.length].concat(p), s = 0;
  for (var i = 2; i < b.length; i++) s = (s + b[i]) & 0xff; b.push(s); return b;
}
var CH_FRAME = function (g, W, H, P) {
  var b = frameBytes(P), names = ['帧头', '帧头', '长度', '类型', 'ID', 'dx 低', 'dx 高', 'dy 低', 'dy 高', '序号', '校验和'], cols = ['#64748b', '#64748b', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#10b981', '#22c55e', '#22c55e', '#64748b', '#ef4444'];
  var rx = b.slice(); if (P.err) rx[5] ^= 0x10;
  var n = b.length, cw = Math.min(64, (W - 30) / n), ox = (W - cw * n) / 2;
  [[b, '相机发出的', 30], [rx, '飞控收到的' + (P.err ? '（第 6 个字节被干扰翻了一位）' : ''), 150]].forEach(function (row) {
    txt(g, row[1], ox, row[2] - 8, { c: col('text-muted') });
    row[0].forEach(function (v, i) { var x = ox + i * cw; g.fillStyle = cols[i]; g.globalAlpha = row[0] !== b && v !== b[i] ? .9 : .15; g.fillRect(x + 1, row[2], cw - 2, 46); g.globalAlpha = 1; g.strokeStyle = cols[i]; g.strokeRect(x + 1, row[2], cw - 2, 46); txt(g, ('0' + v.toString(16).toUpperCase()).slice(-2), x + cw / 2, row[2] + 22, { al: 'center', b: 1, c: col('text') }); if (cw > 44) txt(g, names[i], x + cw / 2, row[2] + 40, { al: 'center', c: col('text-muted'), size: 11 }); });
  });
  var s = 0; for (var i = 2; i < rx.length - 1; i++) s = (s + rx[i]) & 0xff; var ok = s === rx[rx.length - 1];
  txt(g, '飞控重算校验和：0x' + ('0' + s.toString(16).toUpperCase()).slice(-2) + (ok ? ' = 帧里的校验和 → 收下' : ' ≠ 帧里的 0x' + ('0' + rx[rx.length - 1].toString(16).toUpperCase()).slice(-2) + ' → 整帧丢掉'), ox, 236, { c: ok ? col('i') : col('j'), b: 1 });
  var dx = (rx[6] << 8 | rx[5]); if (dx > 32767) dx -= 65536;
  txt(g, '如果不校验直接用：dx = ' + f1(dx / 10) + ' cm（本来是 ' + f1(P.dx) + ' cm）', ox, 262, { c: col('text-muted') });
};
/* 延迟补偿 */
function compRes(P) {
  var T = [], tru = [], meas = [], comp = [], lat = 0.08, dtF = 1 / 15, se = 0, sr = 0, n = 0;
  for (var t = 0; t <= 3; t += 0.005) {
    var x = 40 * Math.sin(1.6 * t), v = 64 * Math.cos(1.6 * t);
    var tc = Math.floor((t - lat) / dtF) * dtF, mx = 40 * Math.sin(1.6 * tc), age = t - tc, vf = 64 * Math.cos(1.6 * t);
    var cx = mx + vf * Math.min(P.tc / 1000, 0.3) * (P.mode === 2 ? age / Math.max(1e-3, lat) : 1);
    if (P.mode === 2) cx = mx + vf * age;
    T.push(t); tru.push(x); meas.push(t >= lat ? mx : NaN); comp.push(t >= lat ? cx : NaN);
    if (t > 0.5) { se += (cx - x) * (cx - x); sr += (mx - x) * (mx - x); n++; }
  }
  return { T: T, tru: tru, meas: meas, comp: comp, rms: Math.sqrt(se / n), raw: Math.sqrt(sr / n) };
}
var CH_COMP = function (g, W, H, P) {
  var r = compRes(P);
  plot(g, { x: 0, y: 0, w: W, h: H - 40 }, { x0: 0, x1: 3, y0: -50, y1: 50, xl: '时间 s', yl: '飞机相对目标的位置 cm', series: [{ x: r.T, y: r.tru, c: col('text'), w: 2 }, { x: r.T, y: r.meas, c: '#8b5cf6', w: 1.5 }, { x: r.T, y: r.comp, c: '#f59e0b', w: 2.5 }] });
  legend(g, 60, H - 30, [['真实', col('text')], ['视觉测到的（15 fps，延迟 80 ms）', '#8b5cf6'], ['补偿后', '#f59e0b']]);
  txt(g, '均方根误差：不补偿 ' + f1(r.raw) + ' cm，补偿后 ' + f1(r.rms) + ' cm', 60, H - 8, { c: r.rms < 1.5 ? col('i') : col('text'), b: 1 });
};
/* 状态机 */
var CH_FSM = function (g, W, H, P) {
  var S = [['巡查', '按航线飞\n每帧找 tag', 0.12, 0.25], ['疑似', '看到某编号\n减速、计数', 0.42, 0.25], ['确认', '连续 3 帧\n上报地面站', 0.74, 0.25], ['对准', '飞到目标上方\nK_p 小、限速', 0.74, 0.72], ['下降', '偏差 < 8 cm\n边降边对准', 0.42, 0.72], ['锁定落地', '< 25 cm 高\n用最后结果', 0.12, 0.72]];
  var bw = Math.min(150, W * 0.24), bh = 70, cur = P.st | 0;
  var E = [[0, 1, '看到'], [1, 0, '0.5 s 没再看到'], [1, 2, '连续 3 帧'], [2, 0, '继续巡查'], [2, 3, '任务要投放'], [3, 4, '偏差 < 8 cm'], [4, 3, '偏差 > 15 cm（爬升一点）'], [4, 5, '高度 < 25 cm'], [3, 0, '丢失 1 s']];
  E.forEach(function (e) { var a = S[e[0]], b = S[e[1]], x1 = a[2] * W, y1 = a[3] * H, x2 = b[2] * W, y2 = b[3] * H, off = e[0] > e[1] ? 14 : -14, ny = x2 - x1, nx = -(y2 - y1), L = Math.hypot(nx, ny) || 1; nx = nx / L * off; ny = ny / L * off; g.strokeStyle = col('text-muted'); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x1 + nx, y1 + ny); g.lineTo(x2 + nx, y2 + ny); g.stroke(); var mx = (x1 + x2) / 2 + nx * 1.8, my = (y1 + y2) / 2 + ny * 1.8; g.font = '12px system-ui,sans-serif'; var tw = g.measureText(e[2]).width; g.fillStyle = col('surface'); g.fillRect(mx - tw / 2 - 3, my - 9, tw + 6, 16); txt(g, e[2], mx, my + 4, { al: 'center', c: col('text-muted'), size: 12 }); });
  S.forEach(function (s, i) { var x = s[2] * W - bw / 2, y = s[3] * H - bh / 2; g.fillStyle = i === cur ? '#2563eb' : col('surface'); g.fillRect(x, y, bw, bh); g.strokeStyle = i === cur ? '#2563eb' : col('border'); g.lineWidth = 2; g.strokeRect(x, y, bw, bh); txt(g, s[0], x + 10, y + 22, { b: 1, c: i === cur ? '#fff' : col('text') }); s[1].split('\n').forEach(function (l, k) { txt(g, l, x + 10, y + 42 + k * 16, { c: i === cur ? '#dbeafe' : col('text-muted'), size: 12 }); }); });
};
var C5_PKT_MP = "# MaixCam：把识别结果打成二进制帧\nimport struct\nfrom maix import uart\nser = uart.UART('/dev/ttyS0', 115200)\nseq = 0\n\ndef send(kind, id_, dx_mm, dy_mm):\n    global seq\n    payload = struct.pack('<BBhhB', kind, id_, dx_mm, dy_mm, seq & 0xFF)   # 小端：类型、ID、dx、dy、序号\n    body = bytes([len(payload)]) + payload\n    ser.write(b'\\xAA\\x55' + body + bytes([sum(body) & 0xFF]))\n    seq += 1\n\n# 用法：send(2, tag.id(), int(right * 10), int(fwd * 10))   # 2 = AprilTag，1 = 起降区，3 = 直线";
var C5_PKT_FC = "// 飞控 / 任务机（ESP32，Arduino）：逐字节收，状态机拼帧\nstruct VisMsg { uint8_t kind, id; int16_t dx, dy; uint8_t seq; uint32_t t_ms; };\nstatic VisMsg vis; static volatile bool visNew = false;\n\nvoid visionPoll() {\n  static uint8_t st = 0, len = 0, buf[16], n = 0, sum = 0;\n  while (Serial2.available()) {\n    uint8_t c = Serial2.read();\n    switch (st) {\n      case 0: st = (c == 0xAA); break;\n      case 1: st = (c == 0x55) ? 2 : (c == 0xAA ? 1 : 0); break;\n      case 2: len = c; n = 0; sum = c; st = (len > 0 && len <= sizeof(buf)) ? 3 : 0; break;\n      case 3: buf[n++] = c; sum += c; if (n == len) st = 4; break;\n      case 4:\n        if (c == sum && len == 7) {                       // 校验通过才用\n          vis.kind = buf[0]; vis.id = buf[1];\n          vis.dx = (int16_t)(buf[2] | buf[3] << 8);\n          vis.dy = (int16_t)(buf[4] | buf[5] << 8);\n          vis.seq = buf[6]; vis.t_ms = millis(); visNew = true;\n        }\n        st = 0; break;\n    }\n  }\n}";
var C5_TF = "// 像素 → 场地坐标（完整版）。u0,v0 像素；f 焦距（像素）；h TOF 高度（cm）\n// roll/pitch/yaw：拍照那一刻的姿态（弧度）；ex,ey：飞机此刻的场地坐标估计\nvoid pix2field(float u0, float v0, float f, float h, float roll, float pitch, float yaw, float ex, float ey, float *gx, float *gy) {\n  float r = (u0 - W / 2) / f, fw = -(v0 - H / 2) / f, d = 1;          // 机体系：右、前、下\n  float fw1 = fw * cosf(pitch) - d * sinf(pitch), d1 = fw * sinf(pitch) + d * cosf(pitch);   // 俯仰\n  float r2 = r * cosf(roll) - d1 * sinf(roll), d2 = r * sinf(roll) + d1 * cosf(roll);        // 横滚\n  float t = h / d2;                                                   // 和地面求交\n  float right = r2 * t, fwd = fw1 * t;\n  *gx = ex + right * cosf(yaw) + fwd * sinf(yaw);                     // 偏航：转到场地系\n  *gy = ey - right * sinf(yaw) + fwd * cosf(yaw);\n}";

CHAPTERS.push({ id: 'c5', title: '接进飞行任务', tags: 'cv,com,ctl,emb', sum: '像素到场地坐标的完整换算；带帧头、长度、校验和的串口协议；用飞机自己的速度补偿视觉延迟；视觉在任务状态机里的位置；最后在电赛模拟赛题 3D 仿真里打开“真识别”，让飞机靠真看见完成任务。', steps: [
  { sec: '开篇', title: '从“认出来”到“飞过去”', read: true, stage: 'chart', chart: CH_PIPE, P: {},
    body: ROAD('c5') + HOOK('<p>前四章：相机能看多大、色块、直线、AprilTag，每一样都能从一帧画面里算出来了。</p>', '<p>把识别结果可靠地送进飞控，换算成场地坐标，处理延迟、误报和丢失，放进任务流程，最后在 3D 仿真里整个跑一遍。</p>') +
      '<p>右边是一台电赛飞机上视觉的完整链路。前四章讲的都在第二个框里。剩下的几个框，往往才是比赛现场出问题的地方：</p><ul><li>相机说“目标在右边 20 cm”，可那是 80 ms 之前、机身歪着时的“右边”；</li><li>串口线挨着电机线，偶尔有一个字节被干扰，dx 从 20 cm 变成了 430 cm；</li><li>某一帧误检，飞机掉头飞向一个不存在的包裹。</li></ul>' +
      '<p>这一章一个个解决它们。</p>' +
      NOTE('谁来做坐标换算？两种分工都常见：<b>相机算好场地坐标再发</b>（相机要知道姿态、高度和飞机位置，得由飞控先发过去）；或者<b>相机只发像素坐标，飞控来算</b>（飞控本来就有这些量）。推荐后者：数据少、时间戳好对齐、换算公式改起来不用重烧相机程序。') },
  { sec: '坐标', title: '像素 → 场地坐标，一步不落', stage: 'chart', chart: CH_COORD, P: { tx: 18, ty: 10, roll: 8, pitch: -6, yaw: 30 },
    ctrls: [sl('roll', '横滚', -15, 15, 0.5, 8, function (v) { return v + '°'; }), sl('pitch', '俯仰', -15, 15, 0.5, -6, function (v) { return v + '°'; }), sl('yaw', '偏航', -180, 180, 1, 30, function (v) { return v + '°'; }), sl('tx', 'tag 在飞机东边', -30, 30, 1, 18, function (v) { return v + ' cm'; }), sl('ty', 'tag 在飞机北边', -25, 25, 1, 10, function (v) { return v + ' cm'; })],
    body: '<p>第 1、2 章分别讲了倾斜补偿和偏航旋转。完整的换算是把它们串起来：</p>' +
      DER(['<b>像素 → 相机射线</b>：(Δu/f, −Δv/f, 1)，分别是“右、前、下”。', '<b>俯仰旋转</b>：射线绕“右”轴转 pitch。', '<b>横滚旋转</b>：再绕“前”轴转 roll。现在射线在“水平的机体系”里了。', '<b>和地面求交</b>：射线向下的分量是 d，按 h/d 放大，得到水平面上的“右、前”距离。', '<b>偏航旋转</b>：转到场地的东、北，加上飞机自己的位置。']) +
      CODE('pix2field.cpp', C5_TF, '旋转的顺序要和飞控姿态的定义一致（这里是先偏航、再俯仰、再横滚的常见约定）。最稳妥的办法是：把飞机斜着放在一个已知位置的 tag 上方，打印出换算结果，和尺子量的比。') +
      '<p>右边同时显示“完整换算”和“假装机身水平”两种结果。把横滚、俯仰调大，看后者错得有多厉害。</p>',
    task: { kind: 'check', goal: '横滚和俯仰都拉到 ±10° 以上，确认完整换算的误差仍 < 2 cm。', fn: function (S, P) { var r = coordRes(P); return Math.abs(P.roll) >= 10 && Math.abs(P.pitch) >= 10 && r.t && Math.hypot(r.full[0] - P.tx, r.full[1] - P.ty) < 2; } },
    ok: '<p>10° 的倾斜在 1 米高就是 17 cm 以上的误差，比一个方格的三分之一还大；完整换算后只剩一两厘米（来自 tag 中心的像素误差）。电赛模拟赛题 3D 仿真的任务机里 <code>unproject()</code> 做的就是这件事，用的是飞控估计的姿态（不是真值），所以还会带上姿态估计的误差。</p>' },
  EX('例题', '例题：一步步换算', '<p>飞机在场地 (120, 80) cm，离地 100 cm，机头朝东（偏航 90°），机身水平。320×240 画面，f ≈ 266。画面里 tag 中心在 (160, 67)。</p>',
    [num('tag 在飞机前方多少 cm？（保留一位小数）', 19.9, 0.3, 'cm', '(120 − 67) × 100 ÷ 266 ≈ 19.9 cm；右边 0 cm。'),
     opt('机头朝东时，“前方”是场地的哪个方向？', ['北（+y）', '东（+x）', '南', '西'], 1, '偏航 90°：前 = 东。', ['偏航 0° 才是北。', '', '反了。', '反了。']),
     num('tag 的场地 x 坐标是多少？（取整数）', 140, 1, 'cm', '120 + 19.9 ≈ 140。y 仍是 80。'),
     num('如果此刻机身其实往前倾了 5°（低头，俯仰 −5°）而你没补偿，x 会算偏多少 cm？（取整数）', 9, 1.5, 'cm', '低头时镜头看向前下方更远处，同一个像素对应的地面点更靠前：约 100 × tan(5°) ≈ 8.7 cm，你会以为 tag 更近，算出的 x 小了约 9 cm。')],
    '<p>这就是为什么刹车（机身后仰）、加速（前倾）的瞬间视觉结果最不可信：要么补偿，要么等飞机稳下来再读。</p>', CH_COORD, { P: { tx: 0, ty: 20, roll: 0, pitch: 0, yaw: 90 } }),
  { sec: '通信', title: '串口帧：帧头、长度、校验和', stage: 'chart', chart: CH_FRAME, P: { id: 4, dx: 19.5, dy: -12.3, seq: 37, err: 0 },
    ctrls: [{ tog: 'err', l: '在传输中翻转一位', v: 0 }, sl('dx', 'dx', -50, 50, 0.1, 19.5, function (v) { return v.toFixed(1) + ' cm'; }), sl('id', 'ID', 0, 29, 1, 4)],
    body: '<p>第 2~4 章用的是文本行（<code>T,4,195,-123\\n</code>）：调试方便，但每帧要十几到二十几个字节，解析要处理字符串，被干扰了也不知道。比赛时推荐二进制帧：</p>' +
      TBL(['字段', '字节', '作用'], [['帧头 AA 55', '2', '在一串字节里找到“一帧从哪开始”。两个字节连在一起，数据里碰巧出现的概率很小。'], ['长度', '1', '告诉接收方后面还有几个字节；长度不对的直接丢。'], ['类型', '1', '1 = 起降区，2 = AprilTag，3 = 直线……'], ['数据', 'n', 'ID、dx、dy（int16，单位 mm，小端）、序号'], ['校验和', '1', '长度到数据所有字节相加取低 8 位。收到后重算一遍，不一样就整帧丢掉。']]) +
      '<p>打开“翻转一位”，模拟电机干扰把第 6 个字节（dx 的低字节）翻了一位。</p>' + CODE('MaixCam · 发送', C5_PKT_MP) + CODE('ESP32 · 接收', C5_PKT_FC, '逐字节状态机：任何一步不对就回到“找帧头”。不要用 readBytesUntil 之类会阻塞的函数，飞控的主循环不能等串口。'),
    task: { kind: 'quiz', q: '“序号”字段有什么用？', opts: ['没用，可以省掉', '飞控能发现丢帧（序号跳了）和重复帧，也能算出视觉的实际帧率', '用来加密', '用来校验'], ans: 1, why: ['很有用。', '', '不是加密。', '校验是校验和的事。'] },
    ok: '<p>序号还能配合时间戳估计延迟：相机在帧里带上拍照时刻（或者飞控在收到时记下 millis()，再减去一个标定好的固定延迟）。下一步就用它补偿延迟。</p>' + PIT(['相机和飞控没共地：串口乱码。两边的 GND 一定要连。', '3.3 V 和 5 V 电平混接：MaixCam、ESP32 都是 3.3 V；OpenMV 的串口也是 3.3 V。', '波特率太低：9600 bps 发一帧 11 字节要 11 ms，用 115200 或更高。']) },
  { sec: '延迟', title: '用飞机自己的速度补偿延迟', stage: 'chart', chart: CH_COMP, P: { tc: 0, mode: 1 },
    ctrls: [sl('tc', '补偿时间', 0, 200, 5, 0, function (v) { return v + ' ms'; }), { sel: 'mode', l: '补偿方式', v: 1, opts: [[1, '固定补偿时间'], [2, '按每帧的实际年龄补偿']] }],
    body: '<p>飞机相对目标来回移动（黑线）。视觉 15 fps、延迟 80 ms，测到的位置（紫线）总是慢半拍、一格一格的。</p>' +
      '<p>飞控知道自己的速度（光流 / 位置估计），所以可以这样补：</p><div class="eq">现在的相对位置 ≈ 视觉测到的位置 + 飞机速度 × 这个测量的“年龄”</div>' +
      '<p>“年龄” = 现在 − 拍照时刻。最简单的是假设一个固定值（选“固定补偿时间”，拖动滑块）；更好的是每帧按实际年龄算：拍照时刻由序号 / 时间戳推出来，年龄在两帧之间是不断增长的（选第二种方式）。</p>',
    task: { kind: 'check', goal: '让补偿后的均方根误差 < 1.5 cm。', fn: function (S, P) { return compRes(P).rms < 1.5; } },
    hints: ['固定补偿时间要比 80 ms 多一点：两帧之间测量还会继续变老，平均年龄约 80 + 33 = 113 ms。', '或者直接选“按每帧的实际年龄补偿”。'],
    ok: '<p>补偿后的误差只剩几分之一。这在<b>飞机移动时对准</b>（巡线、追踪移动目标、边飞边找包裹）时效果最明显。注意它补的是“飞机自己动了多少”；如果目标也在动（比如追地面小车），还要加上目标的速度估计。</p><p>补偿的前提是速度估计本身准确、时间戳对得上。所以前面说的“相机只发像素、飞控来算”更好：时间戳、姿态、速度全在飞控手里。</p>' },
  { sec: '流程', title: '视觉在任务状态机里', stage: 'chart', chart: CH_FSM, P: { st: 0 },
    ctrls: [sl('st', '当前状态', 0, 5, 1, 0, function (v) { return ['巡查', '疑似', '确认', '对准', '下降', '锁定落地'][v]; })],
    body: '<p>视觉结果不是直接拿去控制飞机，而是驱动一个<b>状态机</b>。右边是“巡查找包裹 → 投放”这类任务的典型流程。几个设计要点：</p>' +
      '<ul><li><b>每个状态都要有“看不到了怎么办”</b>：疑似时 0.5 s 没再看到就回巡查；对准时丢失 1 s 就爬升重新找；下降到很低时干脆锁定最后结果直接落。</li><li><b>迟滞</b>：下降的条件是“偏差 &lt; 8 cm”，回到对准的条件是“偏差 &gt; 15 cm”。两个阈值不一样，避免在边界上来回切换。</li><li><b>超时</b>：任何状态待太久都要有出路（比如对准 10 s 还没成功就放弃这个包裹），电赛有总时间限制。</li><li><b>低空锁定</b>：离地 20~30 cm 以下，下视相机看到的范围只有二三十厘米，起降区可能占满画面甚至超出，识别反而不可靠。</li></ul>' +
      '<p>拖动滑块看每个状态在图上的位置。电赛模拟赛题 3D 仿真里的任务机（mission.js）就是按这个思路写的：巡查时边飞边找、3 帧确认、编号去重，降落时用相机对准起降区。</p>',
    task: { kind: 'quiz', q: '对准阶段，飞机在目标正上方附近，偏差在 7~9 cm 之间跳。如果“下降”和“回到对准”都用 8 cm 做阈值，会怎样？', opts: ['没问题', '在两个状态之间来回切换，一会儿降一会儿停，可能还会爬升', '飞机会炸', '会更快落地'], ans: 1, why: ['会抖。', '', '不至于。', '反而更慢。'] },
    ok: '<p>两个阈值之间留一段“死区”就是<b>迟滞</b>（施密特触发器的思路）。状态机里凡是由一个连续量触发的切换，都要这么做。</p>' },
  { sec: '仿真', title: '在 3D 仿真里打开“真识别”', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 1 },
    body: '<p>电赛模拟赛题 3D 仿真里原来的下视相机是“几何”的：它只判断一个包裹在不在视场里、离得够不够近，在就按 90% 的概率“看到”，再加一点随机误差和误检。它不管包裹在画面里多大、清不清楚、光照怎么样。</p>' +
      '<p>现在它多了一个选项：<b>参数 → 传感器和环境 → “下视相机用真识别”</b>。打开后，每一帧（按相机帧率）：</p><ol><li>Three.js 把机载相机看到的画面渲染成一张 320×240 的图（就是左下角小窗里的画面）；</li><li>用这门课的同一份代码跑 AprilTag 检测（自适应阈值、四边形、单应、tag36h11 解码）、红色起降区的色块检测、黑色标志线的直线拟合；</li><li>把像素坐标换算成场地坐标，交给任务机：3 帧确认、编号去重、上报地面站、降落对准、修正光流漂移。</li></ol>' +
      '<p>场地里的包裹也换成了真正的 tag36h11 图案，小窗上会画出识别到的四边形和编号。</p>' +
      '<h3>可以试试</h3><ul><li>先用默认参数跑一遍“基本要求：一键起飞”，看真识别能不能找到全部 3 个包裹。</li><li>在“代码”页把巡查高度从 100 依次改成 150、200 cm（指令表里的 alt），留意画面左下角的 tag 边长：大约从 32 像素缩到 22、15 像素。仿真的画面比真相机干净，tag 还能认出来，但包裹停在格子边上时，报出来的格子编号开始出错。想想第 1 章的“1 像素对应几厘米”，为什么高度一高，靠近边界的格子更容易判错？</li><li>把“相机帧率”从 15 调到 5、3 fps 再跑。先自己算一算：按巡查速度，飞过一个 tag 时它在画面里能停留几帧？够不够“连续 3 帧”确认？再看仿真结果和你算的是否一致。</li><li>把“光流漂移”调大，关掉/打开“用黑色标志线修正光流漂移”，看真识别出的标志线能不能把位置拉回来。</li></ul>' +
      '<p><a href="' + SIM_URL + '" target="_blank" rel="noopener">打开电赛模拟赛题 3D 仿真 →</a></p>' +
      NOTE('3D 仿真里的光照、镜头都比真相机理想（没有运动模糊、没有卷帘快门、颜色很干净），所以真识别在仿真里能做到的，现场不一定能做到；但仿真里都做不到的，现场一定做不到。') },
  { sec: '实战', title: '赛前检查表', read: true, stage: 'chart', chart: CH_FSM, P: { st: 3 },
    body: '<p>把这门课里的坑整理成一张表，赛前、赛中各过一遍：</p>' +
      TBL(['项目', '检查什么', '在哪一章'], [
        ['镜头', '对焦拧到 1 m 最清楚并点胶；保护膜撕了；镜头干净', '1'],
        ['曝光', '关自动曝光、自动白平衡、自动增益；固定 3~6 ms 曝光；场地最亮、最暗处各看一眼', '1、2'],
        ['分辨率', 'AprilTag 用 320×240，黑框 ≥ 24 像素；色块、巡线 160×120', '1、4'],
        ['阈值', 'LAB 阈值在比赛场地上重取，亮暗两处取并集；只卡一边', '2、3'],
        ['安装', '相机朝下、和机身对齐，测一次安装偏角；画面上方 = 机头', '1、5'],
        ['方向', '目标在机头右边时，算出来的 right 是正的；转机头后场地坐标仍然对', '2、5'],
        ['姿态补偿', '斜着放在 tag 上方，换算结果和尺子量的一致', '1、5'],
        ['通信', '共地、3.3 V、115200 以上、帧头 + 长度 + 校验和、序号', '5'],
        ['误报', '连续 N 帧确认；编号去重；速度指令限幅', '4、5'],
        ['丢失', '每个状态都有“看不到怎么办”和超时', '5'],
        ['延迟', '量一次实际延迟（LED 闪 + 相机拍 + 串口回显）；K<sub>p</sub> 按延迟定', '1、2'],
        ['电源', '相机独立稳压；电机全速时相机不重启', '1']]) +
      '<p>量延迟的一个土办法：让飞控在某时刻点亮一个 LED 并记下时间，相机看到 LED 亮了立刻发一个字节回来，飞控收到时再记一次时间。两者之差就是“曝光 + 处理 + 串口”的总延迟（多测几次取平均）。</p>' },
  EX('练习', '本章练习', '<p>5 道小题，也是整门课的复习。</p>',
    [opt('坐标换算更推荐放在飞控上做，主要因为：', ['飞控算得更快', '姿态、高度、速度、时间戳都在飞控手里，对齐方便', '相机不能做乘法', '能省一根线'], 1, '数据在哪，换算就放在哪。', ['不一定。', '', '能做。', '不能省线。']),
     num('一帧：AA 55 07 02 04 C3 00 85 FF 25，校验和应该是多少？（写成十进制 0~255）', 121, 0.01, '', '从长度开始加到最后一个数据字节：07+02+04+C3+00+85+FF+25 = 7+2+4+195+0+133+255+37 = 633，取低 8 位：633 − 512 = 121（0x79）。'),
     num('视觉延迟 80 ms、帧率 15 fps，平均“年龄”大约多少 ms？（取整数）', 113, 3, 'ms', '80 + (1000/15)/2 ≈ 80 + 33 = 113 ms。'),
     opt('真识别模式下，巡查高度从 100 cm 提到 150 cm，最先出现的问题是：', ['起降区认不出', 'AprilTag 漏检：黑框只剩 20 像素左右', '标志线认不出', '串口丢帧'], 1, '15 cm tag 在 150 cm、320 宽时黑框约 21 像素，到了能识别的边缘。', ['40 cm 的红方块在 150 cm 还很大。', '', '线很长，拟合没问题。', '和高度无关。']),
     opt('下面哪一项最不可能是“对准时飞机绕着目标转圈、越飞越远”的原因？', ['忘了偏航旋转（机体系当成了场地系）', '图像 x、y 方向弄反了', '某个轴的符号反了', '曝光时间太短'], 3, '方向、符号、坐标系弄错都会让它往错的方向修正；曝光短只会让画面暗一点。', ['很常见的原因。', '很常见的原因。', '很常见的原因。', ''])],
    '<p>到这里，一台电赛飞机的视觉系统就完整了：<b>看得清（相机）→ 认得出（色块、直线、AprilTag）→ 算得对（坐标换算）→ 传得稳（协议）→ 用得好（补偿、确认、状态机）</b>。</p>', CH_PIPE, { P: {} }),
  summaryStep(CH_PIPE, ['像素 → 场地：射线 → 俯仰、横滚旋转 → 和地面求交 → 偏航旋转 → 加上飞机位置；用拍照时刻的姿态。', '换算放在飞控上：姿态、高度、速度、时间戳都在那里。', '二进制帧：帧头 + 长度 + 类型 + 数据 + 序号 + 校验和；接收用逐字节状态机，不阻塞。', '延迟补偿：视觉位置 + 飞机速度 × 测量年龄；年龄 = 固定延迟 + 距上一帧的时间。', '视觉驱动状态机：每个状态都有丢失处理和超时；阈值切换加迟滞；低空锁定。', '在 3D 仿真里打开“真识别”，用同一份算法验证整条链路。'],
    ['MaixPy 文档：uart、struct；OpenMV 文档：pyb.UART。', 'docs/13 电赛控制类真题与训练计划：第六节“解题方案”里的任务机分工。', '电赛模拟赛题 3D 仿真：mission.js 里的 camera()、unproject() 和降落对准逻辑。'], {})
].concat([
  { sec: '小结', title: '接下来', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 1 },
    body: '<p>这门课到这里就结束了。你已经能从零写出一个 AprilTag 检测器，知道每个参数为什么这么设，也知道识别结果怎么变成飞机的动作。</p>' + NEXTQ('<p>接下来可以：</p><ul><li>打开<a href="' + SIM_URL + '" target="_blank" rel="noopener">电赛模拟赛题 3D 仿真</a>，打开“真识别”，把基本要求和发挥部分都跑一遍，故意把条件弄差（飞高、帧率低、漂移大），看哪一环先出问题。</li><li>买一个 MaixCam 或 OpenMV，打印几个 tag36h11（带白边），把这门课每章最后的代码烧进去，在桌面上先用手拿着相机试。</li><li>想认数字、动物这类没有固定图案的目标，下一步是神经网络（YOLO）：电赛基本功课程的“认出它、数清它、测出它”一章讲了入门。</li></ul>') }
]) });
