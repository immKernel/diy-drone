/* ===================== 第 1 章 · 下视相机：飞机眼里的世界 ===================== */
/* 一套“全都找一遍”的流水线，首页和第 1、5 章用 */
function detectAll(img) {
  var tg = VIS.findTags(img), red = VIS.findBlobs(img, [0, 100, 28, 127, 0, 127], { pix: Math.max(6, img.w * img.h / 1500), close: true, merge: true, margin: 2 });
  var dark = VIS.labMask(img, [0, 38, -20, 20, -20, 20]), bl = VIS.blobs(dark, img.w, img.h, img.w / 4).list.filter(function (b) { return b.elong > 5; });
  var lines = bl.map(function (b) { var lm = new Uint8Array(dark.length), lab = VIS.blobs(dark, img.w, img.h, 1).labels; for (var i = 0; i < lm.length; i++) lm[i] = lab[i] === b.id ? 1 : 0; return VIS.regression(lm, img.w, img.h); }).filter(Boolean);
  return { tags: tg.tags, pad: red.list.sort(function (a, b) { return b.n - a.n; })[0] || null, lines: lines };
}
function drawDets(g, B, d, o) {
  o = o || {};
  if (d.pad && !o.noPad) { g.strokeStyle = '#ffd400'; g.lineWidth = 2; g.strokeRect(B.X(d.pad.x), B.Y(d.pad.y), d.pad.w * B.s, d.pad.h * B.s); g.beginPath(); g.moveTo(B.X(d.pad.cx) - 6, B.Y(d.pad.cy)); g.lineTo(B.X(d.pad.cx) + 6, B.Y(d.pad.cy)); g.moveTo(B.X(d.pad.cx), B.Y(d.pad.cy) - 6); g.lineTo(B.X(d.pad.cx), B.Y(d.pad.cy) + 6); g.stroke(); tagLbl(g, '起降区', B.X(d.pad.x), B.Y(d.pad.y) - 2, 'rgba(150,110,0,.9)'); }
  if (!o.noLine) d.lines.forEach(function (L) { var k = L.len / 2; g.strokeStyle = '#21c7ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(B.X(L.cx - L.dx * k), B.Y(L.cy - L.dy * k)); g.lineTo(B.X(L.cx + L.dx * k), B.Y(L.cy + L.dy * k)); g.stroke(); });
  d.tags.forEach(function (t) { polyline(g, t.corners.map(function (p) { return [B.X(p[0]), B.Y(p[1])]; }), '#36e07a', 2.5, true); g.fillStyle = '#ff3b6b'; g.beginPath(); g.arc(B.X(t.corners[0][0]), B.Y(t.corners[0][1]), 4, 0, 7); g.fill(); tagLbl(g, 'ID ' + t.id, B.X(t.cx) + 6, B.Y(t.cy) - 4, 'rgba(10,110,50,.9)'); });
}
var HERO_SC = fieldScene({ tags: [[3, -35, 30], [7, 45, -25, 15, 0.6], [12, 120, 40, 15, -0.3], [5, 160, -30, 15, 2.2]], lines: [[-200, 62, 400, 62, 1.8]], light: { grad: 0.12, gx: 60 } });
function heroDraw(g, W, H, hero, dt) {
  hero.t += dt; var k = Math.floor(hero.t / 0.25);
  if (k !== hero.k || !hero.img) {
    hero.k = k; var t = k * 0.25, C = cam({ x: 60 + 90 * Math.sin(t * 0.18), y: 10 + 25 * Math.sin(t * 0.31), h: 105 + 10 * Math.sin(t * 0.5), yaw: 12 * Math.sin(t * 0.23), roll: 3 * Math.sin(t * 1.1), pitch: 2 * Math.cos(t * 0.9) });
    hero.img = VIS.render(HERO_SC, C, 200, 150, { noise: 3, seed: k, ss: 1 }); hero.cv2 = imgCanvas(hero.img); hero.d = detectAll(hero.img);
  }
  g.fillStyle = col('surface'); g.fillRect(0, 0, W, H);
  var B = putImg(g, hero.cv2, { x: 6, y: 6, w: W - 12, h: H - 12 });
  drawDets(g, B, hero.d);
}

/* ---- 第 1 章的图 ---- */
var SC1 = fieldScene({ tags: [[3, -38, 22], [7, 42, -24, 15, 0.5]], lines: [[-200, 48, 200, 48, 1.8]], light: { grad: 0.1, gx: 0 } });
var CH_INTRO = function (g, W, H, P) {
  var img = shot('intro', SC1, cam({ x: 5, y: 5, h: 100, yaw: 8 }), 320, 240, { noise: 3 }), d = memo('introD', function () { return detectAll(img); });
  var bx = panels(W, H, 1, 34, 0.75)[0], B = putImg(g, memo('introC', function () { return imgCanvas(img); }), bx, 'MaixCam 下视画面 320×240，离地 100 cm');
  if (P.det) drawDets(g, B, d);
  txt(g, P.det ? '绿框：AprilTag（编号 + 四角，红点是 tag 的左上角）  黄框：红色起降区  蓝线：黑色标志线' : '打开“叠加识别结果”，看看这一帧里能识别出什么', 10, H - 12, { c: col('text-muted') });
};
/* 像素放大镜 */
var CH_PIXEL = function (g, W, H, P) {
  var img = shot('pix', SC1, cam({ x: 5, y: 5, h: 100, yaw: 8 }), 80, 60, { noise: 3 }), cv = memo('pixC', function () { return imgCanvas(img); });
  var wide = W > 640, lb = wide ? { x: 10, y: 10, w: W * 0.5 - 15, h: H - 50 } : { x: 10, y: 10, w: W - 20, h: H * 0.45 };
  var B = putImg(g, cv, lb, '整张画面（80×60，放大显示）'), px = P.px | 0, py = P.py | 0;
  g.strokeStyle = '#00d0ff'; g.lineWidth = 2; g.strokeRect(B.X(px - 2), B.Y(py - 2), 5 * B.s, 5 * B.s);
  var rb = wide ? { x: W * 0.5 + 5, y: 30, w: W * 0.5 - 15, h: H - 80 } : { x: 10, y: H * 0.45 + 40, w: W - 20, h: H * 0.55 - 70 }, cs = Math.min(rb.w, rb.h) / 5;
  var L = VIS.toLab(img);
  for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
    var x = Math.max(0, Math.min(79, px + dx)), y = Math.max(0, Math.min(59, py + dy)), i = y * 80 + x, r = img.rgb[i * 3], gg = img.rgb[i * 3 + 1], b = img.rgb[i * 3 + 2];
    var X0 = rb.x + (dx + 2) * cs, Y0 = rb.y + (dy + 2) * cs;
    g.fillStyle = 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ')'; g.fillRect(X0, Y0, cs - 2, cs - 2);
    var lum = 0.3 * r + 0.59 * gg + 0.11 * b, tc = lum > 120 ? '#111' : '#fff';
    if (cs > 54) { txt(g, 'R ' + (r | 0), X0 + 5, Y0 + 16, { c: tc, size: 12 }); txt(g, 'G ' + (gg | 0), X0 + 5, Y0 + 31, { c: tc, size: 12 }); txt(g, 'B ' + (b | 0), X0 + 5, Y0 + 46, { c: tc, size: 12 }); }
    if (!dx && !dy) { g.strokeStyle = '#00d0ff'; g.lineWidth = 3; g.strokeRect(X0 - 1, Y0 - 1, cs, cs); }
  }
  var i0 = py * 80 + px;
  txt(g, '中心像素 (' + px + ', ' + py + ')：R ' + (img.rgb[i0 * 3] | 0) + '  G ' + (img.rgb[i0 * 3 + 1] | 0) + '  B ' + (img.rgb[i0 * 3 + 2] | 0) + '   →  L ' + f0(L[i0 * 3]) + '  a ' + f0(L[i0 * 3 + 1]) + '  b ' + f0(L[i0 * 3 + 2]), 10, H - 14, { c: col('text') });
};
function pixIsRed(P) { var img = shot('pix', SC1, cam({ x: 5, y: 5, h: 100, yaw: 8 }), 80, 60, { noise: 3 }), L = VIS.toLab(img), i = (P.py | 0) * 80 + (P.px | 0); return L[i * 3 + 1] > 30; }
/* 视场与覆盖 */
function camF(W, hfov) { return W / 2 / Math.tan(rad(hfov) / 2); }
var SC_FOOT = fieldScene({ tags: [[3, 0, 0], [7, 60, 35, 15, 0.4], [12, -70, -30, 15, -0.7]], pad: false });
var CH_FOOT = function (g, W, H, P) {
  var res = P.res || 320, w = res, h = res * 3 / 4, C = cam({ h: P.h, hfov: P.fov }), img = shot('foot' + res, SC_FOOT, C, w, h, { noise: 2 }), d = memo('footD' + JSON.stringify([res, P.h, P.fov]), function () { return VIS.findTags(img); });
  var wide = W > 640, b1 = wide ? { x: 10, y: 10, w: W * 0.42, h: H - 60 } : { x: 10, y: 10, w: W - 20, h: H * 0.42 };
  /* 左：从侧面看，相机视锥 */
  var fw = 2 * P.h * Math.tan(rad(P.fov) / 2), gx = b1.x + b1.w / 2, gy = b1.y + b1.h - 30, sc = Math.min((b1.h - 70) / 260, (b1.w - 20) / 600);
  g.strokeStyle = col('border'); g.lineWidth = 2; g.beginPath(); g.moveTo(b1.x, gy); g.lineTo(b1.x + b1.w, gy); g.stroke();
  var cy = gy - P.h * sc; g.fillStyle = 'rgba(33,199,255,.15)'; g.beginPath(); g.moveTo(gx, cy); g.lineTo(gx - fw / 2 * sc, gy); g.lineTo(gx + fw / 2 * sc, gy); g.closePath(); g.fill();
  g.strokeStyle = '#21a7e0'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = col('text'); g.fillRect(gx - 14, cy - 5, 28, 6);
  txt(g, '离地 ' + P.h + ' cm', gx + 18, cy, { c: col('text') }); txt(g, '地面宽 ' + f0(fw) + ' cm', gx, gy + 18, { al: 'center', c: col('text-muted') });
  /* 右：画面 */
  var b2 = wide ? { x: W * 0.46, y: 10, w: W * 0.52, h: H - 60 } : { x: 10, y: H * 0.42 + 30, w: W - 20, h: H * 0.58 - 80 };
  var B = putImg(g, memo('footC' + JSON.stringify([res, P.h, P.fov]), function () { return imgCanvas(img); }), b2, res + '×' + (res * 3 / 4) + ' 画面');
  drawDets(g, B, { tags: d.tags, lines: [], pad: null });
  var f = camF(res, P.fov), px = 12 * f / P.h;
  txt(g, '每像素 ' + f2(fw / res) + ' cm   包裹黑框 12 cm ≈ ' + f1(px) + ' 像素   识别出 ' + d.tags.length + ' 个', 10, H - 14, { c: px >= 24 ? col('i') : col('j') });
};
/* 倾斜 */
var SC_TILT = fieldScene({ grid: true });
var CH_TILT = function (g, W, H, P) {
  var Ct = cam({ h: P.h, roll: P.roll }), img = shot('tilt', SC_TILT, Ct, 160, 120, { noise: 2 });
  var r = memo('tiltB' + P.h + '_' + P.roll, function () { return VIS.findBlobs(img, [0, 100, 28, 127, 0, 127], { pix: 20, close: true }).list.sort(function (a, b) { return b.n - a.n; })[0]; });
  var wide = W > 640, b1 = wide ? { x: 10, y: 10, w: W * 0.44, h: H - 70 } : { x: 10, y: 10, w: W - 20, h: H * 0.4 };
  var gx = b1.x + b1.w / 2, gy = b1.y + b1.h - 30, sc = Math.min((b1.h - 50) / 200, (b1.w - 20) / 120);
  g.strokeStyle = col('border'); g.lineWidth = 2; g.beginPath(); g.moveTo(b1.x, gy); g.lineTo(b1.x + b1.w, gy); g.stroke();
  g.fillStyle = '#c4342a'; g.fillRect(gx - 20 * sc, gy - 3, 40 * sc, 5);
  var cy = gy - P.h * sc, a = rad(P.roll);
  g.save(); g.translate(gx, cy); g.rotate(a); g.fillStyle = col('text'); g.fillRect(-26, -3, 52, 6); g.restore();
  var off = P.h * Math.tan(a);
  g.setLineDash([5, 4]); g.strokeStyle = '#21a7e0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(gx, cy); g.lineTo(gx - off * sc, gy); g.stroke(); g.setLineDash([]);
  g.strokeStyle = col('text-muted'); g.beginPath(); g.moveTo(gx, cy); g.lineTo(gx, gy); g.stroke();
  txt(g, '光轴落点偏 ' + f1(off) + ' cm', gx - off * sc, gy + 18, { al: 'center', c: '#21a7e0' });
  var b2 = wide ? { x: W * 0.48, y: 10, w: W * 0.5, h: H - 70 } : { x: 10, y: H * 0.4 + 30, w: W - 20, h: H * 0.6 - 90 };
  var B = putImg(g, memo('tiltC' + P.h + '_' + P.roll, function () { return imgCanvas(img); }), b2, '下视画面（飞机就在起降区正上方）');
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(B.X(80), B.oy); g.lineTo(B.X(80), B.oy + B.h); g.moveTo(B.ox, B.Y(60)); g.lineTo(B.ox + B.w, B.Y(60)); g.stroke();
  var e = tiltErr(P);
  if (r) drawDets(g, B, { pad: r, tags: [], lines: [] }, {});
  txt(g, e ? ((P.comp ? '补偿后' : '不补偿') + '：以为起降区在飞机' + (e.x > 0 ? '右' : '左') + '边 ' + f1(Math.abs(e.x)) + ' cm（其实就在正下方）') : '画面里找不到起降区', 10, H - 34, { c: e && Math.abs(e.x) < 2 ? col('i') : col('j') });
  txt(g, '画面中心十字 = 机身正下方（机身水平时）', 10, H - 12, { c: col('text-muted') });
};
function tiltErr(P) {
  var Ct = cam({ h: P.h, roll: P.roll }), img = shot('tilt', SC_TILT, Ct, 160, 120, { noise: 2 });
  var r = VIS.findBlobs(img, [0, 100, 28, 127, 0, 127], { pix: 20, close: true }).list.sort(function (a, b) { return b.n - a.n; })[0]; if (!r) return null;
  var p = VIS.fromPix(P.comp ? Ct : cam({ h: P.h }), 160, 120, r.cx, r.cy); return { x: p[0], y: p[1] };
}
/* 运动模糊 */
var SC_BLUR = fieldScene({ tags: [[7, 0, 0, 15, 0.3]], pad: false });
function blurShot(P) {
  var v = P.v, te = P.te / 1000, len = v * te, gain = Math.min(8, 8 / P.te), exN = Math.min(1, P.te * gain / 8), noise = 2 + 3 * gain;
  return memo('blur' + JSON.stringify(P), function () { var img = VIS.render(SC_BLUR, cam({ h: 100 }), 240, 180, { ss: 1, blur: Math.min(10, Math.max(1, Math.ceil(len / 0.5) + 1)), vx: 0, vy: len, noise: noise, ex: exN }); img.det = VIS.findTags(img); img.len = len; return img; });
}
var CH_BLUR = function (g, W, H, P) {
  var img = blurShot(P), bx = panels(W, H, 1, 52, 0.75)[0];
  var B = putImg(g, memo('blurC' + JSON.stringify(P), function () { return imgCanvas(img); }), bx, '向前飞 ' + P.v + ' cm/s，曝光 ' + P.te + ' ms');
  drawDets(g, B, { tags: img.det.tags, lines: [], pad: null });
  var cmpp = 2 * 100 * Math.tan(rad(31)) / 240;
  txt(g, '曝光期间飞了 ' + f1(img.len) + ' cm = 拖影 ' + f1(img.len / cmpp) + ' 像素（tag 一格约 ' + f1(1.5 / cmpp) + ' 像素）', 10, H - 34, { c: col('text') });
  txt(g, img.det.tags.length ? '✓ 读出 ID ' + img.det.tags[0].id + '（错 ' + img.det.tags[0].ham + ' 位）' : '✗ 读不出来：拖影把黑白格抹平了', 10, H - 12, { c: img.det.tags.length ? col('i') : col('j') });
};
/* 延迟时间线 */
var CH_LAT = function (g, W, H, P) {
  var segs = [['曝光', P.te, '#8b5cf6'], ['读出传感器', 1000 / P.fps * 0.5, '#0ea5e9'], ['识别算法', P.proc, '#f59e0b'], ['串口发送', 2, '#10b981'], ['飞控下一次用上', 5, '#64748b']];
  var tot = 0; segs.forEach(function (s) { tot += s[1]; });
  var x0 = 20, x1 = W - 20, sc = (x1 - x0) / Math.max(tot * 1.15, 60), y = 50;
  txt(g, '从“光打到传感器上”到“飞控用上这个结果”', x0, 26, { b: 1 });
  var x = x0; segs.forEach(function (s, i) { var w = s[1] * sc; g.fillStyle = s[2]; g.fillRect(x, y, Math.max(1, w - 1), 34); if (w > 60) txt(g, s[0], x + 5, y + 21, { c: '#fff', size: 12 }); else txt(g, s[0], x + 2, y + 52 + (i % 2) * 16, { c: s[2], size: 12 }); x += w; });
  txt(g, '总延迟 ≈ ' + f0(tot) + ' ms', x + 6, y + 22, { b: 1 });
  var ev = P.v * tot / 1000;
  var py = y + 110; txt(g, '飞机以 ' + P.v + ' cm/s 飞，用上结果时它已经又飞了 ' + f1(ev) + ' cm', x0, py, { c: ev > 5 ? col('j') : col('i') });
  txt(g, '两帧间隔 ' + f0(1000 / P.fps) + ' ms：每 ' + f0(1000 / P.fps) + ' ms 才有一个新的测量值', x0, py + 22, { c: col('text-muted') });
  /* 小图：误差随时间（锯齿） */
  var bx = { x: 0, y: py + 34, w: W, h: H - py - 40 };
  if (bx.h > 100) {
    var T = [], E = [], dtF = 1000 / P.fps; for (var t = 0; t <= 400; t += 2) { var last = Math.floor((t - tot) / dtF) * dtF + tot; T.push(t); E.push(P.v * (t - (last - tot)) / 1000); }
    plot(g, bx, { x0: 0, x1: 400, y0: 0, y1: Math.max(5, P.v * (tot + dtF) / 1000 * 1.2), xl: '时间 ms', yl: '“飞控以为的位置”落后多少 cm', series: [{ x: T, y: E, c: '#f59e0b' }] });
  }
};
var C1_CODE_MP = "# MaixCam / MaixPy：下视相机最小程序\nfrom maix import camera, display, image, app, time\n\ncam = camera.Camera(320, 240)          # 分辨率：AprilTag 用 320×240，色块和巡线 160×120 就够\ncam.exposure(4000)                     # 固定曝光 4 ms（单位 us），防运动模糊；关掉自动曝光\ncam.awb_mode(camera.AwbMode.Manual)    # 关自动白平衡，颜色阈值才稳定\ndisp = display.Display()\n\nwhile not app.need_exit():\n    t0 = time.ticks_ms()\n    img = cam.read()\n    # …… 这里放识别代码（第 2~4 章）……\n    disp.show(img)\n    print('帧耗时', time.ticks_ms() - t0, 'ms')";
var C1_CODE_OMV = "# OpenMV：下视相机最小程序\nimport sensor, time\n\nsensor.reset()\nsensor.set_pixformat(sensor.RGB565)\nsensor.set_framesize(sensor.QVGA)        # 320×240；巡线/色块可以用 QQVGA 160×120\nsensor.skip_frames(time=2000)            # 等自动曝光、白平衡先稳定下来\nsensor.set_auto_gain(False)              # 然后把它们锁住\nsensor.set_auto_whitebal(False)\nsensor.set_auto_exposure(False, exposure_us=4000)\nclock = time.clock()\n\nwhile True:\n    clock.tick()\n    img = sensor.snapshot()\n    # …… 识别代码 ……\n    print(clock.fps(), 'fps')";

CHAPTERS.push({ id: 'c1', title: '下视相机：飞机眼里的世界', tags: 'cv,phy,mea', sum: '画面是一张数表；离地多高看多大一块地、每像素几厘米；机身一歪画面就跑偏；飞得快要用短曝光；从曝光到飞控用上，中间隔了几十毫秒。选 OpenMV 还是 MaixCam。', steps: [
  { sec: '开篇', title: '飞机为什么要低头看', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 0 }, ctrls: [{ tog: 'det', l: '叠加识别结果', v: 0 }],
    body: ROAD('c1') + '<p>电赛的飞行器题，几乎每年都要飞机“自己看”：</p><ul><li><b>找降落点</b>：一键起飞、完成任务后回到起降区降落，偏差要在 10 cm 以内。光流和 TOF 只知道自己“相对起飞点”走了多远，累计误差一圈下来就有十几厘米；让相机直接看到起降区，误差才压得下来。</li><li><b>沿线飞</b>：2019 年 B 题“巡线机器人”要沿地上的线飞行；很多题的场地边缘有黑色标志线，飞机看到它就能纠正位置漂移。</li><li><b>认目标</b>：模拟赛题里要在 4×3 米的方格场地里找 AprilTag 包裹，把“在哪一格、编号几”报给地面站；也有题要识别颜色、形状或数字。</li></ul>' +
      '<p>这三件事，用的都是<b>挂在机身下面、镜头朝下的一个摄像头</b>，电赛里最常见的是 OpenMV 和 MaixCam（K230 也越来越多）。它们都能用十几行 MicroPython 写完一个识别程序，再通过串口把结果发给飞控。</p>' +
      '<p>右边就是这样一台相机在 1 米高拍到的一帧。打开“叠加识别结果”：两个 AprilTag 的编号和四个角、红色起降区的位置、一条黑色标志线，都是浏览器里的识别算法对这一帧<b>真算出来</b>的，和你以后在 MaixCam 上跑的是同一套思路。</p>' +
      NOTE('这门课的每张画面，都是按小孔相机模型从“飞机高度、姿态、镜头视场角、场地上画了什么”逐像素算出来的，所以飞高了、歪了、飞快了，画面会像真相机一样跟着变。') +
      '<h3>这门课怎么走</h3><p>第 1 章先搞清楚相机本身：一帧画面是什么，能看多大、多清楚，飞机的运动怎么影响画面。第 2 章用颜色找起降区并对准降落，第 3 章沿黑线飞，第 4 章认 AprilTag，第 5 章把它们接进飞控和任务流程，并放进电赛模拟赛题的 3D 仿真里跑。</p>' },
  { sec: '像素', title: '画面是一张数表', stage: 'chart', chart: CH_PIXEL, P: { px: 20, py: 20 },
    ctrls: [sl('px', '横坐标 x（列）', 0, 79, 1, 20), sl('py', '纵坐标 y（行）', 0, 59, 1, 20)],
    body: '<p>摄像头的感光芯片上排着一格一格的感光点，每一格测到的光变成一个<b>像素</b>。彩色画面里每个像素存三个数：红 R、绿 G、蓝 B，各 0~255。一帧 320×240 的画面就是一张 240 行、320 列、每格三个数的表，一共 23 万个数。</p>' +
      '<p>坐标的约定：<b>原点在左上角</b>，x 向右数列，y 向下数行。这和数学课的坐标系 y 轴方向相反，写代码时最容易搞错。</p>' +
      '<p>右边为了看清楚只用了 80×60。拖动两个滑块移动蓝框，放大镜里是蓝框周围 5×5 个像素的值。最下面一行还把中心像素换算成了 LAB（第 2 章细讲）。</p>' +
      '<p>试着把十字移到红色起降区上，看看红色的像素三个数是什么样子；再移到白圈、地面、方格线上比较一下。</p>',
    task: { kind: 'check', goal: '把蓝框中心移到红色起降区上（红色的像素上）。', fn: function (S, P) { return pixIsRed(P); } },
    hints: ['起降区在画面正中偏左下一点，40 cm 的红方块。', '试试 x = 38、y = 32 附近。'],
    ok: '<p>红色像素的 R 明显比 G、B 大（大约 150 对 40）；白圈三个数都大；方格线三个数都小一些。“识别”这件事说到底就是：<b>写一条规则判断每个像素是不是目标，再把是目标的像素凑成一块，算出它在哪</b>。</p><p>还注意到：同样是“地面”，左右两边的数并不一样大，右边更亮。这是场地光照不均，第 2 章要专门对付它。</p>' },
  { sec: '视场', title: '先猜：飞高一倍会怎样', stage: 'chart', chart: CH_FOOT, P: { h: 100, fov: 62, res: 320 },
    body: '<p>飞机在 1 米高时，画面里的 AprilTag 包裹黑框大约 32 像素宽。现在让它飞到 2 米。</p>',
    task: { kind: 'quiz', q: '飞到 2 米后，包裹在画面里会变成多大？', opts: ['还是 32 像素：包裹大小没变', '约 16 像素：宽度减半', '约 8 像素：缩成四分之一', '约 23 像素：按根号 2 缩小'], ans: 1,
      why: ['包裹没变，但离相机远了，看起来就小了。', '', '那是面积缩成四分之一，边长只减半。', '没有根号关系，成像大小和距离成反比。'] },
    ok: '<p>小孔成像：物体在画面里的大小 = 焦距 × 实际大小 ÷ 距离。距离翻倍，像素尺寸减半、面积变成四分之一。反过来，<b>看到的地面范围</b>（覆盖面积）翻倍、面积变成四倍。飞高能看得更广，代价是每个东西都变小了。下一步具体算一算。</p>' },
  { sec: '视场', title: '离地多高，看多大一块地', stage: 'chart', chart: CH_FOOT, P: { h: 100, fov: 62, res: 320 },
    ctrls: [sl('h', '离地高度', 30, 250, 1, 100, function (v) { return v + ' cm'; }), sl('fov', '水平视场角', 40, 120, 1, 62, function (v) { return v + '°'; }), { sel: 'res', l: '分辨率', v: 320, opts: [[160, '160×120（QQVGA）'], [320, '320×240（QVGA）']] }],
    body: '<p>相机能看到的角度范围叫<b>视场角</b>（FOV）。MaixCam 自带镜头的水平视场角大约 60° 多一点，OpenMV 默认镜头也差不多；换广角镜头能到 90°~120°，但边缘会弯（畸变）。</p>' +
      '<div class="eq">地面宽度 = 2 × 高度 × tan(视场角 ÷ 2)\n每像素 = 地面宽度 ÷ 横向像素数\n焦距 f（像素）= (横向像素数 ÷ 2) ÷ tan(视场角 ÷ 2)\n物体占几个像素 = f × 实际尺寸 ÷ 高度</div>' +
      '<p>左边是从侧面看的视锥，右边是这台相机真拍到的画面（这里有三个包裹，算法实时去认）。拖动高度，看画面怎么变、识别什么时候开始失败。</p>' +
      '<h3>AprilTag 要多少像素</h3><p>tag36h11 的黑框里是 8×8 格（含一圈黑边），要读出每一格是黑是白，每格至少要两三个像素。所以经验值是：<b>黑框边长至少 20~25 像素</b>，再小就开始读错、读不出。</p>',
    task: { kind: 'check', goal: '在 320×240 下，把飞机升到包裹黑框还有 ≥ 24 像素的最高高度（125~133 cm 之间）。', fn: function (S, P) { return P.res == 320 && P.fov == 62 && P.h >= 125 && P.h <= 133; } },
    hints: ['f = 160 ÷ tan(31°) ≈ 266 像素。', '24 = 266 × 12 ÷ h，h ≈ 133 cm。视场角保持 62°。'],
    ok: '<p>320×240、62° 视场，飞到约 133 cm 时黑框正好 24 像素。如果换成 160×120，同样的要求只能飞 66 cm。<b>分辨率翻倍，能认 tag 的高度也翻倍</b>，代价是每帧的计算量变成四倍。这就是为什么认 AprilTag 一般用 320×240，而只找色块、巡线时 160×120 就够了。</p><p>电赛模拟赛题要求在 100±10 cm 高度巡查，用 320×240 绰绰有余；但要是用 160×120，1 米高就认不出来了。再试试把视场角拉到 100°：地面宽了，包裹却更小了。</p>' },
  EX('例题', '例题：1 米高的一帧画面', '<p>MaixCam 水平视场角 62°，分辨率 320×240，离地 100 cm 悬停。场地方格 50 cm，包裹黑框边长 12 cm。</p>',
    [num('画面横向覆盖地面多宽？（取整数，cm）', 120, 1.5, 'cm', '2 × 100 × tan(31°) = 200 × 0.601 ≈ 120 cm。'),
     num('每个像素对应地面多少厘米？（保留两位小数）', 0.38, 0.01, 'cm', '120 ÷ 320 ≈ 0.38 cm。'),
     num('画面里同时最多能完整看到几个方格的宽度？（取整数）', 2, 0.01, '格', '120 ÷ 50 = 2.4，最多完整看到 2 格宽（纵向 90 cm，不到 2 格）。'),
     num('包裹黑框在画面里有多少像素宽？（取整数）', 32, 1, '像素', '12 ÷ 0.375 = 32 像素，或者 f × 12 ÷ 100 = 266 × 0.12。'),
     opt('蛇形巡查时，要保证每个方格都完整进过画面，相邻两条航线最多隔多远？', ['50 cm：一格', '大约 70 cm：画面纵向 90 cm 减去一格多一点的余量', '120 cm：画面宽度', '随便，相机看得到就行'], 0, '画面横向 120 cm，要让一个 50 cm 的格子完整落在画面里，航线要从格子中间穿过；最稳的是每排格子各飞一条，即 50 cm 一条。', ['', '格子要完整进画面，每条航线能完整覆盖的只有它正下方那一排格子（120 cm 宽里只能完整放下 2 格，而且要恰好对齐）。', '那样两条航线之间的格子只能看到一半。', '包裹可能在格子的边上，只看到一半就认不出来。'])],
    '<p>这些数决定了航线怎么规划。电赛模拟赛题的 3D 仿真里，蛇形航线就是按“每排格子飞一条、从格子中间穿过”设计的。</p>', CH_FOOT, { P: { h: 100, fov: 62, res: 320 } }),
  { sec: '姿态', title: '机身一歪，画面就跑偏', stage: 'chart', chart: CH_TILT, P: { h: 100, roll: 0, comp: 0 },
    ctrls: [sl('roll', '横滚角（右滚为正）', -15, 15, 0.5, 0, function (v) { return v + '°'; }), sl('h', '离地高度', 40, 200, 1, 100, function (v) { return v + ' cm'; }), { tog: 'comp', l: '用 IMU 姿态补偿', v: 0 }],
    body: '<p>四轴要往右飞，就得先往右歪；悬停时被风一吹也会歪几度。<b>相机是焊死在机身上的</b>，机身歪多少，镜头就歪多少。</p>' +
      '<p>右边的飞机就悬停在起降区正上方。拖动横滚角：起降区在画面里跑了，可飞机其实一点没动。如果直接把“起降区偏离画面中心多少”当成“飞机偏离起降区多少”，飞控就会被骗着往反方向飞。</p>' +
      '<div class="eq">光轴落点偏移 = 高度 × tan(倾角)\n100 cm × tan(5°) ≈ 8.7 cm</div>' +
      '<p>5° 在四轴上是很小的倾角（刹车时 15°~20° 很常见），但已经带来 8.7 cm 的“假偏差”，快赶上 10 cm 的降落要求了。</p>' +
      '<h3>怎么补偿</h3><p>飞控的 IMU 知道此刻的横滚角和俯仰角。把像素坐标先变成相机里的一条射线，再<b>用姿态把射线转回水平坐标系</b>，再和地面求交，就得到真实的地面位置。第 5 章会写出完整的坐标变换；简单场合也可以用近似：偏移量减去 h·tan(倾角)。</p>',
    task: { kind: 'check', goal: '把横滚角拉到 8° 以上，打开姿态补偿，让估计误差小于 2 cm。', fn: function (S, P) { var e = tiltErr(P); return Math.abs(P.roll) >= 8 && P.comp && e && Math.hypot(e.x, e.y) < 2; } },
    ok: '<p>补偿之后，起降区的位置又算对了。实际做的时候有两个细节：</p><ul><li><b>用拍照那一刻的姿态</b>，不是现在的姿态。相机延迟几十毫秒，姿态变得快时差别很大。最好飞控把姿态连同时间戳一起发给相机，或者相机把拍照时刻发回飞控，飞控在历史姿态里查。</li><li>相机和 IMU 的安装要对齐，或者测出安装偏角一并补偿。相机装歪 2°，1 米高就是 3.5 cm 的固定误差。</li></ul>' },
  { sec: '运动', title: '飞得快，画面就糊', stage: 'chart', chart: CH_BLUR, P: { v: 120, te: 30 },
    ctrls: [sl('v', '飞行速度', 0, 150, 5, 120, function (v) { return v + ' cm/s'; }), sl('te', '曝光时间', 1, 30, 0.5, 30, function (v) { return v + ' ms'; })],
    body: '<p>感光芯片要“攒”一段时间的光才能出一帧，这段时间叫<b>曝光时间</b>。曝光期间飞机还在飞，同一块地面先后落在几个像素上，就是<b>运动模糊</b>（拖影）。</p>' +
      '<div class="eq">拖影长度（像素）= 速度 × 曝光时间 ÷ 每像素厘米数</div>' +
      '<p>室内光线下，摄像头的自动曝光常常开到 20~30 ms。右边是 1 米高、240×180 画面（每像素 0.5 cm，tag 一格 1.5 cm = 3 像素），飞机以 120 cm/s 往前飞、曝光 30 ms 拍到的包裹：拖影 3.6 cm，7 个像素，超过两格，黑白格被抹成了一片灰。</p>' +
      '<p>缩短曝光拖影就短了，但光少了，相机只好把增益（放大倍数）调高，画面的噪点跟着变大（拉到 1~2 ms 看看）。找一个两边都过得去的曝光时间。</p>',
    task: { kind: 'check', goal: '速度保持 ≥ 100 cm/s，调曝光时间，让 tag 被读出来。', fn: function (S, P) { return P.v >= 100 && blurShot(P).det.tags.length > 0; } },
    hints: ['拖影要明显短于两格（6 像素 = 3 cm）。', '曝光 4~10 ms 试试。'],
    ok: '<p>这个仿真里，算法只在每格中心采一个点，拖影到将近两格才彻底读不出。真相机还有镜头本身的模糊、卷帘快门（一行一行曝光）造成的变形，所以实际要留余量，经验规则是：<b>拖影不超过 tag 一格的一半最稳</b>。实际做法：</p><ul><li>代码里关掉自动曝光，固定一个 3~6 ms 的短曝光，增益手动调到画面亮度够用。</li><li>场地太暗时宁可补光（机身下加一圈 LED），也别拉长曝光。</li><li>任务上，认 tag 时让飞机<b>放慢或悬停</b>：巡查时 30~50 cm/s 走，看到疑似目标就减速确认。</li></ul><p>同样的道理也适用于机身<b>转动</b>：偏航 90°/s、曝光 20 ms，画面边缘的拖影能有好几个像素。</p>' },
  { sec: '运动', title: '从曝光到飞控用上，隔了多久', read: true, stage: 'chart', chart: CH_LAT, P: { te: 5, fps: 30, proc: 25, v: 50 },
    ctrls: [sl('fps', '帧率', 5, 60, 1, 30, function (v) { return v + ' fps'; }), sl('proc', '识别算法耗时', 3, 80, 1, 25, function (v) { return v + ' ms'; }), sl('te', '曝光时间', 1, 30, 1, 5, function (v) { return v + ' ms'; }), sl('v', '飞行速度', 0, 150, 5, 50, function (v) { return v + ' cm/s'; })],
    body: '<p>视觉结果到飞控手里，总是“过去的照片”。一帧要经过：曝光 → 从传感器读出来 → 跑识别算法 → 串口发给飞控 → 飞控下一个控制周期用上。右边把这几段排成了一条时间线。</p>' +
      '<p>MaixCam 上 320×240 找 AprilTag 一帧大约十几到几十毫秒，OpenMV H7 Plus 上要更久（帧率常常只有十帧上下）；色块和巡线快得多。加起来，<b>总延迟 40~100 ms 很常见</b>。</p>' +
      '<p>飞机以 50 cm/s 飞，60 ms 的延迟就是 3 cm 的位置差；而且测量值是一顿一顿来的（下图锯齿），两帧之间飞控只能拿着旧值用。</p>' +
      '<h3>这会带来什么</h3><ul><li>闭环里的<b>延迟会让控制变得容易振荡</b>：K<sub>p</sub> 一大就来回晃。这是第 2 章降落对准要面对的问题。</li><li>延迟可以<b>补偿</b>：飞控知道自己这几十毫秒里的速度，把“拍照时刻的位置”加上“这段时间走过的距离”就是现在的位置（第 5 章）。</li><li>串口波特率别太低：115200 bps 发 20 字节要 1.7 ms，9600 bps 就要 21 ms。</li></ul>' +
      course('ctl,emb', '自动控制原理：纯延迟环节 e<sup>−τs</sup> 与相位裕度 · 嵌入式系统：实时性与流水线') },
  { sec: '选型', title: 'OpenMV、MaixCam 还是 K230', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 1 },
    body: '<p>电赛里最常见的三种“能写 Python 的摄像头”：</p>' +
      TBL(['', 'OpenMV（H7 / H7 Plus / RT1062）', 'MaixCam（Sipeed）', 'K230（嘉楠，CanMV / 庐山派等）'],
        [['芯片', 'STM32H7 / i.MX RT 单片机', '全志/Sophgo SG2002，跑 Linux', 'K230 双核 RISC-V，跑 Linux + RT-Smart'],
         ['写程序', 'OpenMV IDE + MicroPython', 'MaixVision + MaixPy（Python 3）', 'CanMV IDE + MicroPython'],
         ['find_blobs / 巡线', '快，160×120 能上百帧', '快', '快'],
         ['find_apriltags', '320×240 较慢，个位数到十几帧', '320×240 几十帧', '几十帧'],
         ['神经网络（YOLO 等）', '很吃力', '有 NPU，可以跑', '有 KPU，可以跑'],
         ['资料', '中文教程最全（book.openmv.cc）', 'wiki.sipeed.com/maixpy', '官方文档 + 社区']]) +
      '<p class="hero-note">帧率是大致的量级，和分辨率、画面内容、固件版本关系很大，以自己实测为准。</p>' +
      '<p>选型建议：<b>只做色块、巡线</b>，哪个都行，OpenMV 资料最多、上手最快；<b>要认 AprilTag 还要跑得快，或者以后要上神经网络</b>，选 MaixCam 或 K230。这门课的代码同时给 OpenMV 和 MaixPy 两个版本，函数名几乎一样（<code>find_blobs</code>、<code>find_apriltags</code>、<code>get_regression</code>）。</p>' +
      '<h3>一开始就要写的几行</h3>' + CODE('MaixCam · main.py', C1_CODE_MP) + CODE('OpenMV · main.py', C1_CODE_OMV, '两个版本的共同点：固定分辨率；先让自动曝光、白平衡稳定，再锁住。后面每章的识别代码都接在 while 循环里。') +
      PIT(['在宿舍台灯下调好参数就上场：比赛场地的光照、地面材质都不一样，一定要在相同的场地材料（喷绘布、KT 板）上测。', '镜头保护膜没撕、镜头没对焦：OpenMV 的镜头是拧的，要对着 1 米外的东西拧到最清楚再点胶固定。', '相机供电跟电机共用一路：电机一启动电压一掉，相机重启。相机最好单独一路稳压。']) },
  EX('练习', '本章练习', '<p>5 道小题，覆盖这一章。</p>',
    [opt('图像坐标 (0, 0) 在画面的哪里？', ['正中央', '左上角', '左下角', '右上角'], 1, '原点在左上角，x 向右，y 向下。', ['那是“画面中心”，一般要自己减去 (W/2, H/2)。', '', '数学坐标系是这样，图像不是。', '不对。']),
     num('160×120、水平视场 62° 的相机，焦距约多少像素？（取整数）', 133, 1.5, '像素', '80 ÷ tan(31°) ≈ 133。'),
     num('这台相机在 80 cm 高，15 cm 的包裹（含白边）在画面里多少像素宽？（取整数）', 25, 1, '像素', '133 × 15 ÷ 80 ≈ 25。黑框（12 cm）只有 20 像素，已经在能读出的边缘了。'),
     num('飞机悬停在 120 cm 高，俯仰角 6°（抬头），光轴落点偏离正下方多少 cm？（保留一位小数）', 12.6, 0.2, 'cm', '120 × tan(6°) = 120 × 0.105 ≈ 12.6 cm。'),
     opt('飞机 60 cm/s 巡查时 tag 经常读不出来，最该先试的是：', ['提高分辨率到 640×480', '固定一个短曝光（如 4 ms），必要时补光', '把 tag 打印得更小', '降低帧率'], 1, '拖影是主要原因；先缩短曝光。', ['计算量变成四倍，帧率掉下来，延迟更大。', '', '会更难认。', '降低帧率不影响单帧拖影。'])],
    '<p>这一章的几个数要记住：<b>每像素厘米数 = 2h·tan(FOV/2) ÷ W</b>；倾斜带来的假偏移 <b>h·tan(θ)</b>；拖影 <b>v·t<sub>exp</sub></b>。</p>', CH_FOOT, { P: { h: 80, fov: 62, res: 160 } }),
  summaryStep(CH_INTRO, ['一帧画面是一张像素表，原点在左上角，x 向右、y 向下；每像素存 R、G、B 三个数。', '小孔成像：物体占的像素 = f × 实际尺寸 ÷ 距离；f = (W/2) ÷ tan(FOV/2)。飞高一倍，看到的地面宽一倍，东西小一半。', 'AprilTag 黑框至少 20~25 像素才稳；320×240、62° 视场，大约能飞到 1.3 米。', '机身倾斜 θ，光轴落点就偏 h·tan(θ)：1 米高 5° 就是 8.7 cm，必须用 IMU 姿态补偿。', '运动模糊 = 速度 × 曝光时间。固定短曝光，拖影不超过 tag 一格的一半。', '从曝光到飞控用上，延迟 40~100 ms；延迟会让闭环容易振荡，也可以用飞控自己的速度去补。'],
    ['OpenMV 中文教程（book.openmv.cc）：“感光元件”“图像处理入门”两章。', 'MaixPy 文档（wiki.sipeed.com/maixpy）：camera 模块，曝光与白平衡设置。', 'Szeliski《Computer Vision: Algorithms and Applications》第 2 章：图像形成与针孔相机模型。'], { det: 1 })
].concat([
  { sec: '小结', title: '下一个问题', read: true, stage: 'chart', chart: CH_INTRO, P: { det: 1 },
    body: '<p>现在你知道了相机能看多大、多清楚，以及飞机的运动会怎么“骗”它。</p>' + NEXTQ('<p>那么怎样从这张像素表里把红色起降区挑出来？场地一边亮一边暗，同一块红色在两边的 RGB 差了一倍；起降区中间还有个白圈，场地上还有别的红东西。挑出来以后，怎么让飞机根据它对准降落、而不是来回晃？下一章：色块。</p>') }
]) });
