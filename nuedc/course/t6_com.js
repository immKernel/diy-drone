/* ===================== 专题四：把话说清楚 · 仿真 ===================== */
/* 串口一个字节：起始位 + 8 位数据（低位先发）+ 停止位。接收端时钟比发送端慢 e（%） */
function uartDecode(byte, e) {
  var bits = [0]; for (var k = 0; k < 8; k++) bits.push((byte >> k) & 1); bits.push(1);
  var Tr = 1 + e / 100, samp = [], val = 0;
  for (var k = 0; k < 10; k++) { var t = (k + 0.5) * Tr, idx = Math.floor(t), b = idx < 10 ? bits[idx] : 1; samp.push([t, b, idx]); if (k >= 1 && k <= 8) val |= b << (k - 1); }
  return { bits: bits, samp: samp, val: val, fe: samp[9][1] !== 1, ok: val === byte && samp[9][1] === 1 };
}
/* 帧：AA 55 | LEN=4 | CMD | 4 字节数据 | SUM，共 9 字节。200 帧，经过有误码、偶尔丢字节的信道 */
function mkFrames(n) { var fr = []; for (var i = 0; i < n; i++) { var p = [i & 255, (i * 37 + 11) & 255, (i * 101 + 7) & 255, (i * 13 + 200) & 255], f = [0xAA, 0x55, 4, 0x01].concat(p); var s = 0; for (var k = 2; k < f.length; k++) s += f[k]; f.push(s & 255); fr.push(f); } return fr; }
function parseRun(P) {
  return memo('pa' + JSON.stringify(P), function () {
    var r = rnd(97), N = 200, fr = mkFrames(N), ber = (P.ber || 0) / 1000, drop = P.drop ? 0.004 : 0, st = [], keys = {};
    fr.forEach(function (f) { keys[f.slice(3, 8).join(',')] = 1; });
    var tx = [].concat.apply([], fr), rx = [];
    tx.forEach(function (b) { if (r() < drop) return; for (var k = 0; k < 8; k++) if (r() < ber) b ^= 1 << k; rx.push(b); });
    var out = [], mode = P.mode || 0, i = 0;
    if (mode === 0) { for (i = 0; i + 9 <= rx.length; i += 9) out.push(rx.slice(i + 3, i + 8)); }
    else {
      while (i + 9 <= rx.length) {
        if (rx[i] === 0xAA && rx[i + 1] === 0x55) {
          var f = rx.slice(i, i + 9);
          if (mode === 1) { out.push(f.slice(3, 8)); i += 9; continue; }
          var s = 0; for (var k = 2; k < 8; k++) s += f[k];
          if (f[2] === 4 && (s & 255) === f[8]) { out.push(f.slice(3, 8)); i += 9; continue; }
          st.push(-1); i += 1; continue; /* 校验失败：丢掉，从下一个字节重新找帧头 */
        }
        i++;
      }
    }
    var good = 0, bad = 0;
    out.forEach(function (o) { if (keys[o.join(',')]) { good++; st.push(1); } else { bad++; st.push(0); } });
    var rej = st.filter(function (x) { return x === -1; }).length;
    return { good: good, bad: bad, rej: rej, lost: N - good, st: st };
  });
}
/* 应答重发：每次发送成功的概率 (1 − loss)²（数据和应答都要到） */
function arqRun(P) {
  return memo('aq' + JSON.stringify(P), function () {
    var r = rnd(131), loss = P.loss / 100, n = P.retry, cmds = [];
    for (var c = 0; c < 40; c++) { var tries = 0, ok = false; while (tries <= n && !ok) { tries++; ok = r() > loss && r() > loss; } cmds.push([tries, ok]); }
    var p = 1 - (1 - loss) * (1 - loss), pf = Math.pow(p, n + 1);
    return { cmds: cmds, pf: pf, p: p };
  });
}
/* 带宽：每秒要发的字节 */
var BW_ITEMS = [['视觉结果 30 Hz × 12 B', 360], ['姿态/位置 100 Hz × 20 B', 2000], ['地面站状态 10 Hz × 40 B', 400], ['printf 调试 100 Hz × 60 B', 6000]];
var BAUDS = [9600, 57600, 115200, 230400, 460800, 921600];
function bwOf(P) { var bytes = BW_ITEMS.reduce(function (s, it, i) { return s + (i === 3 && !P.dbg ? 0 : it[1]); }, 0), baud = BAUDS[P.baud], cap = baud / 10; return { bytes: bytes, cap: cap, use: bytes / cap * 100, frame: 20 * 10 / baud * 1000 }; }
function hx(b) { return ('0' + b.toString(16).toUpperCase()).slice(-2); }
var CH_UART = function (g, W, H, P) {
  var byte = [0x55, 0xAA, 0x0F][P.bv || 0], d = uartDecode(byte, P.e || 0), x0 = 40, bw = (W - 60) / 11.5, yH = 60, yL = 150;
  var X = function (t) { return x0 + (t + 0.5) * bw; };
  g.save(); g.translate(0, Math.max(0, (H - 310) / 2.6));
  g.strokeStyle = col('border'); g.lineWidth = 1; for (var k = 0; k <= 10; k++) { g.beginPath(); g.moveTo(X(k), 40); g.lineTo(X(k), 175); g.stroke(); }
  g.font = '13px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = col('text-muted');
  var names = ['起始', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', '停止'];
  names.forEach(function (n, k) { g.fillText(n, X(k + 0.5), 30); g.fillStyle = col('text'); g.font = '600 14px system-ui,sans-serif'; g.fillText(d.bits[k], X(k + 0.5), 98); g.font = '13px system-ui,sans-serif'; g.fillStyle = col('text-muted'); });
  g.strokeStyle = col('k'); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, yH); g.lineTo(X(0), yH);
  for (var k = 0; k < 10; k++) { var y = d.bits[k] ? yH : yL; g.lineTo(X(k), y); g.lineTo(X(k + 1), y); }
  g.lineTo(X(11), yH); g.stroke();
  d.samp.forEach(function (s, k) { var good = k === 0 || k === 9 ? s[1] === (k === 9 ? 1 : 0) : s[2] === k; g.strokeStyle = good ? col('result') : col('j'); g.fillStyle = g.strokeStyle; g.lineWidth = 2; g.beginPath(); g.moveTo(X(s[0]), 215); g.lineTo(X(s[0]), 178); g.stroke(); g.beginPath(); g.moveTo(X(s[0]), 172); g.lineTo(X(s[0]) - 5, 182); g.lineTo(X(s[0]) + 5, 182); g.closePath(); g.fill(); });
  g.textAlign = 'left'; g.font = '14px system-ui,sans-serif'; g.fillStyle = col('text');
  g.fillText('发送：0x' + hx(byte) + '　　接收端读到：0x' + hx(d.val) + (d.fe ? '，而且停止位读成了 0（帧错误）' : ''), 12, 250);
  g.fillStyle = d.ok ? col('result') : col('j'); g.fillText(d.ok ? '收对了' : '收错了', 12, 274);
  g.fillStyle = col('text-muted'); g.fillText('下面的箭头是接收端按自己的时钟、在它以为的“每一位中间”采样的时刻', 12, 298);
  g.restore();
};
var CH_PARSE = function (g, W, H, P) {
  var q = parseRun(P), cols = 20, cw = Math.min(28, (W - 24) / cols), ox = 12, oy = 60;
  var r = rnd(97), fr = mkFrames(3), tx = [].concat.apply([], fr);
  g.font = '13px ui-monospace,monospace'; g.textAlign = 'left'; g.fillStyle = col('text-muted'); g.fillText('收到的字节流（前 3 帧）：', 12, 20);
  var x = 12; tx.forEach(function (b, i) { var hd = i % 9 < 2; g.fillStyle = hd ? col('k') : i % 9 === 8 ? col('result') : col('text'); g.fillText(hx(b), x, 42); x += 22; if (x > W - 30) x = W + 99; });
  q.st.forEach(function (s, i) { var cx = ox + (i % cols) * cw, cy = oy + Math.floor(i / cols) * cw; g.fillStyle = s === 1 ? col('k') : s === 0 ? col('j') : col('surface-2'); g.fillRect(cx + 1, cy + 1, cw - 3, cw - 3); });
  var rows = Math.ceil(q.st.length / cols), by = oy + rows * cw + 26;
  g.font = '14px system-ui,sans-serif'; g.fillStyle = col('text');
  g.fillText('发了 200 帧：收对 ' + q.good + ' 帧，校验不过丢掉 ' + q.rej + ' 帧，', 12, by);
  g.fillStyle = q.bad ? col('j') : col('result'); g.fillText('收错了却当成对的用了 ' + q.bad + ' 帧', 12, by + 22);
  g.fillStyle = col('text-muted'); g.fillText('蓝：对　红：错了但被采用（最危险）　灰：发现出错、丢掉', 12, by + 46);
};
var CH_ARQ = function (g, W, H, P) {
  var a = arqRun(P), cw = (W - 24) / 40, sq = Math.min(cw - 2, 22), base = Math.min(H - 110, 40 + 9 * (sq + 2));
  a.cmds.forEach(function (c, i) { var x = 12 + i * cw; for (var k = 0; k < c[0]; k++) { var last = k === c[0] - 1; g.fillStyle = last && c[1] ? col('k') : col('j'); g.globalAlpha = last ? 1 : .55; g.fillRect(x, base - (k + 1) * (sq + 2), sq, sq); } g.globalAlpha = 1; if (!c[1]) { g.fillStyle = col('j'); g.font = '600 14px system-ui'; g.textAlign = 'center'; g.fillText('✕', x + sq / 2, base + 18); } });
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text');
  g.fillText('40 条命令，每一格是一次发送（红：没收到应答，蓝：成功）。底下 ✕ 是重发用完也没送到', 12, base + 44);
  g.fillText('一次发送成功率 ' + ((1 - a.p) * 100).toFixed(1) + '%，一条命令最终失败的概率 ' + (a.pf < 1e-4 ? a.pf.toExponential(1) : (a.pf * 100).toFixed(2) + '%'), 12, base + 68);
  g.fillStyle = col('text-muted'); g.fillText('“成功”要数据和应答都到：(1 − 丢包率)²', 12, base + 92);
};
var CH_BW = function (g, W, H, P) {
  g.save(); g.translate(0, Math.max(0, (H - 330) / 2.6)); var b = bwOf(P), x0 = 12, bw = W - 24, sc = bw / Math.max(b.cap, b.bytes) , y = 60, cs = [col('k'), col('i'), col('result'), col('j')];
  g.font = '14px system-ui,sans-serif'; g.textAlign = 'left'; g.fillStyle = col('text'); g.fillText('串口 ' + BAUDS[P.baud] + ' 波特 ≈ 每秒 ' + Math.round(b.cap) + ' 字节（每字节 10 位）', 12, 30);
  g.fillStyle = col('surface-2'); g.fillRect(x0, y, b.cap * sc, 40); var x = x0;
  BW_ITEMS.forEach(function (it, i) { if (i === 3 && !P.dbg) return; g.fillStyle = cs[i]; g.fillRect(x, y, it[1] * sc, 40); x += it[1] * sc; });
  g.strokeStyle = col('text'); g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x0 + b.cap * sc * 0.5, y - 10); g.lineTo(x0 + b.cap * sc * 0.5, y + 50); g.stroke(); g.setLineDash([]);
  g.fillStyle = col('text-muted'); g.font = '13px system-ui'; g.fillText('50%', x0 + b.cap * sc * 0.5 + 4, y - 4);
  BW_ITEMS.forEach(function (it, i) { var yy = y + 80 + i * 26; g.fillStyle = cs[i]; g.globalAlpha = i === 3 && !P.dbg ? .3 : 1; g.fillRect(12, yy - 10, 14, 14); g.fillStyle = col('text'); g.font = '14px system-ui'; g.fillText(it[0] + ' = ' + it[1] + ' B/s', 34, yy + 2); g.globalAlpha = 1; });
  var yy = y + 80 + 4 * 26 + 16; g.fillStyle = b.use > 50 ? col('j') : col('result'); g.fillText('占用 ' + b.use.toFixed(0) + '%' + (b.use > 100 ? '：根本发不完，数据越积越多' : b.use > 50 ? '：太满，一有突发就排队' : '：留有余量'), 12, yy);
  g.fillStyle = col('text-muted'); g.fillText('一帧 20 字节在线上要走 ' + b.frame.toFixed(2) + ' ms', 12, yy + 24);
  g.restore();
};

CHAPTERS.push({ id: 'm1', title: '把话说清楚：串口、帧协议、无线与地面站', tags: 'com,dig', sum: '模块之间怎么传数据才不丢、不错、不乱：串口时序和波特率误差，帧头 + 长度 + 校验的状态机解析，数据打包，应答重发和序号，带宽预算，无线选型，以及用地面站看曲线、调参数。', steps: [
  { sec: '开篇', title: '数据在路上会出什么事', read: true, stage: 'chart', chart: CH_PARSE, P: { mode: 0, ber: 0, drop: 1 },
    body: ROAD('m1') + HOOK('<p>上一章结束时，车和飞机知道自己在哪了；再往前，视觉模块能认出目标。但这些结果分别在不同的芯片上：视觉在 OpenMV/MaixCam，位置和控制在主控，进度要显示在地面站，2021F、2023G 还要车和车、车和飞机互相通知。</p>', '<p>从最底层的串口讲起：一个字节在线上长什么样，波特率差一点为什么就收错。然后设计一个<b>帧协议</b>（帧头、长度、校验），写一个不怕丢字节、不怕误码的解析状态机；再讲无线链路上的<b>应答重发和序号</b>，算一笔带宽账，最后是地面站。</p>') +
      '<p>右边是最常见的“协议”：发送方每次发 9 个字节，接收方每收满 9 个就当作一帧。线路很干净，没有误码，只是<b>开头丢了一个字节</b>。</p><p>结果：后面 199 帧全错，而且程序完全不知道。这一章就从这里开始。</p>' + course('com', '通信原理：异步串行通信与帧同步') },
  { sec: '串口', title: '一个字节在线上长什么样', stage: 'chart', chart: CH_UART, P: { e: 0, bv: 0 },
    body: '<p>UART（串口）平时线上是高电平。发一个字节时：先拉低一位的时间（<b>起始位</b>），再按<b>低位在前</b>发 8 个数据位，最后拉高一位（<b>停止位</b>）。一共 10 位。</p>' +
      '<p>收发双方<b>没有共用时钟</b>，只是事先约好每一位多长（波特率 115200 就是每位 8.68 µs）。接收端看到下降沿就开始计时，在它认为的每一位的正中间采样。</p>' +
      DEF('波特率误差', '两边实际的波特率和约定值之差。只要差一点点，越往后的位采样点就偏得越多：第 10 位时，偏差已经累积了 9.5 倍。') +
      '<p>拖动“接收端时钟误差”，看采样点怎么慢慢滑出去。</p>',
    ctrls: [{ s: 'e', l: '接收端时钟误差', min: -8, max: 8, step: 0.5, v: 0, f: function (v) { return (v > 0 ? '+' : '') + v + ' %'; } }, { sel: 'bv', l: '发送的字节', v: 0, opts: [[0, '0x55'], [1, '0xAA'], [2, '0x0F']] }],
    task: { kind: 'check', goal: '把误差调大，直到 0x55 收错为止。', fn: function (S, P) { return (P.bv || 0) === 0 && !uartDecode(0x55, P.e).ok; } },
    hints: ['往正的或负的方向一直拖。', '大约超过 ±5.5% 就会出错。'],
    ok: '<p>停止位的采样点在第 9.5 位处，偏差超过半位就会落到隔壁去：0.5 ÷ 9.5 ≈ <b>5.3%</b>。这是收发双方误差<b>加起来</b>的上限。再考虑信号边沿不陡、噪声等因素，一般要求每一边的误差都在 <b>±2%</b> 以内。</p><p>换成 0xAA 试试：同样的误差，有时候反而“碰巧收对”了，因为它的最高位是 1，和停止位一样。这类问题最难查：<b>有的数据对、有的数据错</b>。</p>' + course('com,dig', '数字电路：异步串行接口 · 通信原理：位同步') },
  EX('串口', '例题：波特率从哪来', '<p>串口的波特率是由单片机时钟分频得到的：分频值 = 时钟 ÷ (16 × 波特率)。有的单片机只能整数分频。</p>',
    [num('16 MHz 时钟要得到 115200，分频值应该是多少？（保留两位小数）', 8.68, 0.006, '', '16 000 000 ÷ (16 × 115200) ≈ 8.68。'),
     num('只能取整数 9，实际波特率是多少？（取整）', 111111, 1, '波特', '16 000 000 ÷ (16 × 9) ≈ 111111。'),
     num('误差是百分之几？（保留一位小数，负数表示偏慢）', -3.5, 0.06, '%', '(111111 − 115200) ÷ 115200 ≈ −3.5%。'),
     opt('另一边是 ESP32（误差几乎为 0），能稳定通信吗？', ['能，3.5% 小于 5.3%', '很勉强：超出了每边 ±2% 的经验值，加上边沿和噪声，可能时好时坏', '完全不能', '只要换成 0x55 就能'], 1, '理论上限 5.3%，但实际要留余量。', ['理论上能，实际余量太少。', '', '大多数时候能收到，所以更难查。', '和数据无关。'])],
    '<p>这就是老式 51 单片机常用 <b>11.0592 MHz</b> 晶振的原因：11 059 200 ÷ (16 × 6) 正好等于 115200，零误差。STM32、MSPM0、ESP32 有小数分频，误差都在 1% 以内。但如果你自己改了时钟树（比如为了省电降频），记得重新核对波特率误差。</p>', CH_UART, { P: { e: -3.5, bv: 0 } }),
  { sec: '帧协议', title: '先猜：读到的数字为什么偶尔不对', stage: 'chart', chart: CH_PARSE, P: { mode: 0, ber: 0, drop: 1 },
    body: '<p>OpenMV 每帧用 <code>print("%d,%d" % (x, y))</code> 发目标坐标，比如 <code>123,45\\n</code>。主控收到换行就用 <code>sscanf</code> 解析。大部分时候都对，但每隔一阵子会出现一个离谱的值，比如 x = 23 或者 x = 12345，云台猛地一甩。</p>',
    task: { kind: 'quiz', q: '最可能的原因是？', opts: ['OpenMV 算错了', '主控的接收缓冲区偶尔满了或者被打断，丢了字节、或者两帧粘在一起；文本格式又没有任何办法发现“这一帧不完整”', '波特率太高', 'sscanf 有 bug'], ans: 1,
      why: ['OpenMV 那边打印出来是对的。', '', '波特率误差会造成大量乱码，不会只是偶尔一个数不对。', 'sscanf 只是忠实地解析了收到的残缺字符串。'] },
    ok: '<p>丢一个字符：<code>123,45</code> 变成 <code>23,45</code>，sscanf 照样能解析出两个数。丢一个换行：两帧粘成 <code>123,45123,46</code>，y 变成 45123。<b>文本本身没有任何“这一帧是不是完整”的信息</b>。</p><p>文本协议的好处是调试方便（串口助手直接能看懂）。可以继续用，但至少要加上：固定的开头字符（如 <code>$</code>）、字段个数检查、范围检查和校验和（NMEA 格式的 GPS 数据就是这样做的）。更常用的是下面要讲的<b>二进制帧</b>。</p>' },
  { sec: '帧协议', title: '设计一个帧：帧头、长度、校验', read: true, stage: 'chart', chart: CH_PARSE, P: { mode: 2, ber: 1, drop: 1 },
    body: '<p>一个够用的二进制帧：</p><div class="eq">AA 55 | LEN | CMD | DATA × LEN | SUM</div>' +
      DEF('每个字段的作用', '<b>帧头 AA 55</b>：两个字节，用来在字节流里找到“一帧从哪开始”。用两个字节是因为数据里碰巧出现一个 0xAA 的概率很大，连续出现 AA 55 小得多。<br><b>LEN</b>：数据有几个字节。接收方据此知道要再收多少，不同命令可以不一样长。<br><b>CMD</b>：这一帧是什么（1 = 目标坐标，2 = 开始任务，3 = 参数……）。<br><b>SUM</b>：从 LEN 到数据最后一个字节全部加起来，取低 8 位。接收方自己算一遍，对不上就丢掉。') +
      '<p>接收方用<b>状态机</b>一个字节一个字节地处理，每收到一个字节就在串口中断（或 DMA 空闲中断后）里调用一次：</p>' +
      CODE('proto.c', 'enum { WAIT_AA, WAIT_55, GET_LEN, GET_CMD, GET_DATA, GET_SUM } st = WAIT_AA;\nuint8_t len, cmd, buf[32], n, sum;\n\nvoid on_byte(uint8_t b)\n{\n    switch (st) {\n    case WAIT_AA:  if (b == 0xAA) st = WAIT_55;                       break;\n    case WAIT_55:  st = (b == 0x55) ? GET_LEN : (b == 0xAA ? WAIT_55 : WAIT_AA); break;\n    case GET_LEN:  len = b; sum = b; n = 0;\n                   st = (len <= sizeof buf) ? GET_CMD : WAIT_AA;      break;\n    case GET_CMD:  cmd = b; sum += b; st = len ? GET_DATA : GET_SUM; break;\n    case GET_DATA: buf[n++] = b; sum += b; if (n == len) st = GET_SUM; break;\n    case GET_SUM:  if (b == sum) handle(cmd, buf, len);   /* 校验对了才用 */\n                   st = WAIT_AA;                                    break;\n    }\n}', '三个细节：LEN 要检查上限，否则一个误码的 LEN = 200 会让缓冲区溢出；WAIT_55 时又收到 AA 要留在原地；handle() 里只拷贝数据、置标志，不要在中断里做耗时的事。') +
      CODE('openmv_send.py', 'import struct\ndef send(cmd, data):              # data: bytes\n    body = struct.pack("<BB", len(data), cmd) + data\n    uart.write(b"\\xAA\\x55" + body + bytes([sum(body) & 0xFF]))\n\nsend(1, struct.pack("<hh", cx - 160, cy - 120))   # 两个有符号 16 位，小端', 'struct.pack 的 "<" 表示小端，"h" 是 int16。STM32、ESP32、MSPM0 都是小端，接收方直接 memcpy 到 int16_t 就行。') },
  { sec: '帧协议', title: '动手：三种解析方式比一比', stage: 'chart', chart: CH_PARSE, P: { mode: 0, ber: 0, drop: 0 },
    body: '<p>同样发 200 帧（每帧 9 字节）。可以给线路加上误码（电机干扰、长导线），也可以让接收方偶尔丢一个字节（中断被别的高优先级任务占着）。</p><ul><li><b>按固定位置</b>：每收满 9 个字节算一帧。</li><li><b>只找帧头</b>：看到 AA 55 就把后面 7 个字节当一帧。</li><li><b>帧头 + 长度 + 校验</b>：上一页的状态机。</li></ul>',
    ctrls: [{ sel: 'mode', l: '解析方式', v: 0, opts: [[0, '按固定位置'], [1, '只找帧头'], [2, '帧头 + 长度 + 校验']] }, { s: 'ber', l: '误码率（千分之）', min: 0, max: 3, step: 0.5, v: 0, f: function (v) { return v + ' ‰'; } }, { tog: 'drop', l: '偶尔丢字节', v: 0 }],
    task: { kind: 'check', goal: '在误码率 ≥ 1‰、打开丢字节的情况下，没有任何一帧“错了却被采用”，并且收对至少 180 帧。', fn: function (S, P) { var q = parseRun(P); return P.ber >= 1 && P.drop && q.bad === 0 && q.good >= 180; } },
    hints: ['先把误码率调到 1‰、打开丢字节，然后三种方式都试一遍。', '“只找帧头”能从丢字节里恢复，但发现不了误码。'],
    ok: '<p>三种方式各差在哪：</p><ul><li>固定位置：丢一个字节，后面全错，而且永远对不回来。</li><li>只找帧头：丢字节后下一帧就能重新对齐，但误码的数据照样被用了（红格）。</li><li>加上校验：出错的帧被发现、丢掉（灰格），<b>宁可少一帧，也不用错的</b>。对控制来说，少一帧数据只是延迟了 33 ms，用错一帧可能让云台甩出去。</li></ul>' },
  { sec: '帧协议', title: '校验和够用吗：从累加和到 CRC', read: true, stage: 'chart', chart: CH_PARSE, P: { mode: 2, ber: 3, drop: 1 },
    body: '<p>累加和（SUM）简单，但有盲区：</p><ul><li>两个字节同一位一个 0→1、一个 1→0，和不变。</li><li>两个字节的顺序互换了，和不变。</li><li>全是 0 的帧，和也是 0：线断了一直读到 0x00，会被当成合法帧（所以帧头不能是 00）。</li></ul>' +
      DEF('CRC（循环冗余校验）', '把整帧数据看作一个很长的二进制数，除以一个约定的多项式，余数就是 CRC。CRC-8 有 8 位，CRC-16 有 16 位。<br>它能发现所有单个、两个位的错误，所有奇数个位的错误，以及长度不超过校验位数的连续错误（突发错误）。累加和做不到这些。') +
      '<p>怎么选：</p><ul><li>板子上几厘米的线、帧很短：累加和 + 帧头 + 长度检查就够了。</li><li>长导线、电机旁边、无线透传模块、帧比较长（几十字节以上）：用 CRC-16（如 CRC-16/MODBUS）。网上有现成的查表实现，几十行代码，单片机算一帧只要几微秒。</li><li>ESP-NOW、蓝牙、WiFi 这些无线协议自己已经带 CRC，坏包会被直接丢掉。你看到的问题主要是<b>丢包</b>，不是误码。这是后面“应答重发”要处理的。</li></ul>' +
      EXAM('2023G 空地协同', '<p>飞机发现火源后，要把火源坐标通过无线发给地面小车，小车再开过去“灭火”。坐标错一个字节，小车就开到别处去了。这种一次性、关键的数据，要同时做到：校验（不用错的）+ 应答（确认对方收到了）。</p>') + course('com', '通信原理：差错控制编码 · CRC') },
  EX('帧协议', '例题：手算一帧', '<p>按 AA 55 | LEN | CMD | DATA | SUM 的格式，发送命令 1，数据是两个 int16（小端）：x = 10，y = −2。</p>',
    [num('LEN 是多少？', 4, 0.1, '', '两个 int16，4 个字节。'),
     num('x = 10 的两个字节，低字节是多少（十进制）？', 10, 0.1, '', '10 = 0x000A，小端先发低字节 0x0A = 10，再发 0x00。'),
     num('y = −2 的两个字节，低字节是多少（十进制）？', 254, 0.1, '', '−2 的 16 位补码是 0xFFFE，低字节 0xFE = 254，高字节 0xFF = 255。'),
     num('SUM 是多少（十进制）？', 12, 0.1, '', 'LEN 4 + CMD 1 + 10 + 0 + 254 + 255 = 524，取低 8 位：524 − 512 = 12。'),
     opt('接收方把 4 个数据字节按 int16 读出来，结果是 x = 2560、y = −257。最可能哪里错了？', ['校验算错了', '大小端搞反了：把低字节当成了高字节', '波特率错了', '帧头错了'], 1, '0x0A00 = 2560，0xFEFF = −257，正好是高低字节对调。', ['校验只管对不对，不会把数改成这样。', '', '波特率错会是一堆乱码。', '帧头错就根本收不到。'])],
    '<p>大小端、有无符号、缩放系数（比如坐标 ×10 再发，接收后 ÷10），是帧协议里最常见的三类 bug。写好协议后，<b>先用串口助手发几帧手算好的数据</b>，确认接收端解析出来的值完全一致，再接到真模块上。</p>', CH_PARSE, { P: { mode: 2, ber: 0, drop: 0 } }),
  { sec: '无线', title: '应答和重发：确认对方收到了', stage: 'chart', chart: CH_ARQ, P: { loss: 10, retry: 0 },
    body: '<p>无线链路和有线不同：坏包被丢掉了，你却不知道。2021F 双车协同，小车 1 发“可以出发了”，小车 2 没收到，就一直在原地等。</p>' +
      DEF('应答重发（ARQ）', '发送方发出数据后等对方回一个“收到了”（ACK）。在规定时间（比如 20 ms）内没等到，就重发一次，最多重发 n 次。') +
      '<p>注意：数据和应答<b>都要</b>到达才算一次成功；只要其中一个丢了，发送方就会重发。拖动丢包率和最多重发次数。</p>',
    ctrls: [{ s: 'loss', l: '丢包率', min: 0, max: 40, step: 1, v: 10, f: function (v) { return v + ' %'; } }, { s: 'retry', l: '最多重发次数 n', min: 0, max: 8, step: 1, v: 0, f: function (v) { return v; } }],
    task: { kind: 'check', goal: '丢包率不低于 10% 时，一条命令最终失败的概率低于千分之一。', fn: function (S, P) { return P.loss >= 10 && arqRun(P).pf < 1e-3; } },
    hints: ['失败概率 = (一次失败的概率)^(n+1)。', '丢包 10%，一次失败约 19%。0.19 的几次方小于 0.001？'],
    ok: '<p>失败概率按指数下降：丢包 10% 时，重发 4 次就能做到万分之二点五。代价是<b>延迟</b>：每次重发都要等一个超时。</p><p>用 ESP-NOW 时，<code>esp_now_send</code> 的发送回调会告诉你对方的硬件有没有收到这一包（MAC 层自动应答）。但这只说明对方的无线芯片收到了，不代表对方程序处理了。关键命令最好在应用层再回一个“已执行”。</p>' + course('com', '通信原理：自动重传请求（ARQ）') },
  { sec: '无线', title: '先猜：同一个命令执行了两次', stage: 'chart', chart: CH_ARQ, P: { loss: 20, retry: 4 },
    body: '<p>加上应答重发以后，出现了新问题：飞机发“小车前进一格”，小车收到了、前进了一格，也回了应答。但<b>应答在路上丢了</b>。飞机等不到应答，又发了一次“前进一格”。</p>',
    task: { kind: 'quiz', q: '小车怎么知道第二个是重发的，不应该再执行？', opts: ['不可能知道，只能降低丢包率', '每条命令带一个序号；小车记住上一次执行的序号，序号一样就只回应答、不再执行', '收到命令后等 1 秒再执行', '命令改成“前进到第 3 格”这种绝对的形式'], ans: 1,
      why: ['有办法。', '', '解决不了，只是变慢。', '这也是好办法（幂等），但不是所有命令都能这样改。'] },
    ok: '<p>两种办法常常一起用：</p><ul><li><b>序号</b>：发送方每发一条新命令，序号加 1；重发时序号不变。接收方记住上一次处理的序号，重复的只回 ACK。</li><li><b>幂等</b>：把命令设计成执行一次和执行多次效果一样，比如“前进到第 3 格”而不是“前进一格”，“设置速度为 30”而不是“加速 10”。</li></ul><p>帧格式里加一个字节的 SEQ 就够了：AA 55 | LEN | CMD | SEQ | DATA | SUM。</p>' },
  { sec: '带宽', title: '动手：串口发得过来吗', stage: 'chart', chart: CH_BW, P: { baud: 2, dbg: 1 },
    body: '<p>一根串口上同时跑好几种数据：视觉结果、姿态、给地面站的状态，调试时还有一大堆 printf。每秒要发的字节数加起来，不能超过串口的能力（波特率 ÷ 10），而且最好只用一半，留出余量给突发。</p>',
    ctrls: [{ sel: 'baud', l: '波特率', v: 2, opts: BAUDS.map(function (b, i) { return [i, b + '']; }) }, { tog: 'dbg', l: '同时 printf 调试信息', v: 1 }],
    task: { kind: 'check', goal: '开着 printf 调试时，串口占用低于 50%。', fn: function (S, P) { return P.dbg && bwOf(P).use < 50; } },
    hints: ['115200 时是 76%。', '至少翻一倍。'],
    ok: '<p>两个结论：</p><ul><li><b>printf 是带宽大户</b>：一行 "roll=1.23 pitch=-0.45 ..." 就是五六十个字节，比二进制帧大好几倍。调试时打印，比赛时关掉；或者改用二进制格式发给上位机画曲线（后面讲）。</li><li><b>波特率越高，越要用 DMA</b>：921600 时每 10.8 µs 来一个字节，每个字节进一次中断，CPU 光处理中断就很忙。用 DMA + 空闲中断（IDLE）整帧接收，中断次数降到每帧一次。</li></ul>' + NOTE('如果占用一直在 100% 以上，发送缓冲区会越积越多，<b>收到的数据越来越旧</b>：视觉结果已经是半秒前的了，控制效果会莫名其妙变差。这比丢包更难发现。') },
  { sec: '无线', title: '无线模块怎么选', read: true, stage: 'chart', chart: CH_ARQ, P: { loss: 5, retry: 3 },
    body: '<table><tr><th>方案</th><th>典型延迟</th><th>距离（室内）</th><th>一包最多</th><th>特点</th></tr>' +
      '<tr><td>ESP-NOW（ESP32 自带）</td><td>1~3 ms</td><td>几十米</td><td>250 字节</td><td>不用连路由器，点对点或广播，自带 MAC 层应答</td></tr>' +
      '<tr><td>nRF24L01</td><td>1 ms 左右</td><td>十几到几十米</td><td>32 字节</td><td>便宜，硬件自动应答重发（Enhanced ShockBurst）</td></tr>' +
      '<tr><td>蓝牙串口（HC-05、BLE 透传）</td><td>10~50 ms</td><td>10 m</td><td>透传</td><td>手机能直接连，配对麻烦，延迟抖动大</td></tr>' +
      '<tr><td>WiFi UDP / TCP</td><td>几到几十 ms</td><td>看路由器</td><td>大</td><td>能连电脑地面站，但赛场 WiFi 很拥挤</td></tr>' +
      '<tr><td>LoRa</td><td>几十到几百 ms</td><td>很远</td><td>几十字节</td><td>电赛场地用不到它的距离，速度太慢</td></tr></table>' +
      '<p><b>你的 ESP32 无人机已经在用 ESP-NOW</b>，这正是电赛里性价比最高的选择：车上、飞机上、地面站各放一块 ESP32（主控不是 ESP32 的，用一块 ESP32-C3 做“无线串口”，主控通过串口和它说话）。</p>' +
      PIT(['赛场上几十支队伍同时用 2.4 GHz，丢包率会比宿舍高得多。一定要做应答重发，并在报告里写出来。', 'ESP-NOW 默认广播会被所有人收到：用对方的 MAC 地址点对点发送，或者在帧里加队伍识别字节。', '<b>先看规则</b>：2021F 允许车与车之间无线通信，但外界不得有附加装置；有的题要求通信“只能在指定设备之间”。地面站算不算“外界附加装置”，要看具体题目的说法。']) },
  { sec: '地面站', title: '地面站：看曲线、调参数、看任务进度', read: true, stage: 'chart', chart: CH_BW, P: { baud: 3, dbg: 0 },
    body: '<p>“地面站”在电赛里有两种用途：</p><ol><li><b>题目要求的显示终端</b>：2025H 要求在地面站上显示每个方格里发现了什么动物、各有几只；2023G 要显示火源位置。这部分算分。</li><li><b>你自己的调试工具</b>：实时曲线（调 PID 必备）、无线改参数、看状态机走到哪一步。这部分不算分，但决定了你四天里调得有多快。</li></ol>' +
      '<h3>最省事的调试方案：VOFA+</h3><p>免费的上位机，支持串口、TCP、UDP。用它的 JustFloat 格式：把几个 float 原样（小端）发出去，后面跟 4 个字节的帧尾 <code>00 00 80 7F</code>，它就自动画成多条曲线。</p>' +
      CODE('vofa.c', 'void vofa_send(float *ch, int n)        /* 例如 ch = {目标速度, 实际速度, PWM} */\n{\n    static const uint8_t tail[4] = {0x00, 0x00, 0x80, 0x7F};\n    uart_write((uint8_t *)ch, n * 4);\n    uart_write(tail, 4);\n}', '3 个通道 100 Hz：每秒 1600 字节，115200 下占 14%。比 printf 同样内容省一大半。') +
      '<h3>无线调参</h3><p>给帧协议加一条命令：CMD = 3，DATA = 参数编号 + float 值。地面站上拖一下滑块，飞机上的 Kp 就变了，不用每次重新烧录。你的遥控器有屏幕，可以直接做成调参面板。</p>' +
      PIT(['<b>一定要有一键急停</b>：地面站或遥控器上一个按钮，发“全部电机停转”，接收端收到后优先处理。飞机调参时尤其要有，而且急停命令要能在主循环卡住时也生效（放在中断里处理）。', '比赛时关掉所有调试输出，或者降到很低的频率。', '题目要求的地面站显示，要按题目的格式和措辞做，评委对照着打分。']) + course('com,emb', '嵌入式系统：上位机调试与参数整定') },
  EX('练习', '本章练习', '<p>6 道小题，覆盖这一章。做错的会进错题本。</p>',
    [num('115200 波特、每字节 10 位，每秒最多发多少字节？', 11520, 1, 'B/s', '115200 ÷ 10 = 11520。'),
     opt('收发双方的波特率误差加起来，理论上不能超过大约多少？', ['0.5%', '约 5%', '20%', '没有限制'], 1, '停止位采样点在第 9.5 位，0.5 ÷ 9.5 ≈ 5.3%。实际每边控制在 ±2%。', ['太严了。', '', '远超。', '有。']),
     opt('只靠“看到帧头就读后面 N 个字节”的解析方式，最大的问题是：', ['丢字节后对不齐', '误码的数据会被当成正确的用掉', '速度太慢', '帧头会被数据里的字节冒充，而且永远无法恢复'], 1, '能重新对齐，但发现不了误码；要加校验。', ['它能靠帧头重新对齐。', '', '不慢。', '冒充会造成一帧错误，但下一帧就恢复了。']),
     num('丢包率 20%，数据和应答都要到才算成功。一次发送失败的概率是多少？（小数，保留两位）', 0.36, 0.005, '', '1 − 0.8 × 0.8 = 0.36。'),
     opt('飞机重发“前进一格”，小车执行了两次。正确的修复是：', ['把重发次数改成 0', '帧里加序号，重复的序号只回应答不执行', '把丢包率降到 0', '小车每次执行完延时 1 s'], 1, '序号去重（或者把命令改成幂等的）。', ['不重发就会漏命令。', '', '做不到。', '没用。']),
     num('int16 的 −1 按小端发送，第一个字节是多少（十进制）？', 255, 0.1, '', '−1 = 0xFFFF，两个字节都是 255。')],
    '<p>通信的检查清单：<b>波特率误差、帧头 + 长度 + 校验、状态机解析、大小端和缩放、应答重发 + 序号、带宽余量、急停</b>。</p>', CH_PARSE, { P: { mode: 2, ber: 1, drop: 1 } }),
  summaryStep(CH_PARSE, ['UART 没有共用时钟，靠约定的波特率在每一位中间采样。双方误差加起来不能超过约 5%，每边控制在 ±2%。', '字节流要分帧：帧头（两个字节）+ 长度 + 命令 + 数据 + 校验，用状态机一个字节一个字节解析，校验不过就丢。', '累加和够短帧用；长导线、长帧用 CRC-16。数据统一用小端，注意有无符号和缩放系数。', '无线的问题主要是丢包：应答重发让失败概率按指数下降；重发会造成重复，要加序号或把命令设计成幂等的。', '算带宽：每秒字节数 ≤ 波特率 ÷ 10 的一半。printf 是带宽大户；高波特率要用 DMA + 空闲中断。', '地面站：题目要求的显示要按格式做；调试用 VOFA+ 看曲线、无线改参数；一定要有一键急停。'],
    ['VOFA+ 文档：JustFloat / FireWater 协议。', 'Espressif 文档：ESP-NOW 用户指南（发送回调与重传）。', '2021F、2023G、2025H 原题中关于通信和地面站的要求。']) ].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_UART, P: { e: 6, bv: 0 },
    body: '<p>现在各个模块之间能可靠地传数据了。</p>' + NEXTQ('<p>但你可能遇到过这样的事：桌上调得好好的，一接上电机、一推油门，串口就开始乱码，OLED 花屏，单片机莫名其妙复位；电池用到一半，原来调好的 PID 也“不灵”了。这些问题跟协议无关，问题在<b>电</b>上。下一段：电不掉链子。</p>') }
]) });
