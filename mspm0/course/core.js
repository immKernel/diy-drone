/* ===== 纯计算部分：模拟器和各种曲线（不碰 DOM，方便单独测试） ===== */
var TAU = 0.03, B = 1070, D2 = 180 / Math.PI;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rng(seed) { var s = seed; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
function gaussOf(r) { var u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }

/* 横滚一个轴 + 高度。cfg 是这一步固定的设定，P 是滑块的当前值（随时会变） */
function Sim(cfg, P) { this.c = cfg; this.P = P; this.flags = {}; this.timers = {}; this.reset(true); }
Sim.prototype.reset = function (first) {
  var c = this.c;
  this.t = 0; this.th = (c.th0 || 0) / D2; this.w = 0; this.m = 0; this.u = 0;
  this.z = c.alt ? (c.z0 || 0) : 1; this.vz = 0; this.col = c.alt ? (c.z0 ? 0.5 : 0) : 0.5;
  this.integ = 0; this.gF = 0; this.prevG = 0; this.estG = this.th; this.estF = this.th; this.est = this.th;
  this.acc = this.th; this.wPrev = 0; this.turb = 0; this.gust = 0; this.gustT = 2.5; this.gustLeft = 0; this.gustMag = 0;
  this.crashed = false; this.crashT = 0; this.hist = []; this.tick = 0; this.uLP = 0; this.jit2 = 0; this.r = rng(c.seed || 3);
  this.bres = null; this.man = 0; this.acc_t = 0; this.sp = 0;
  if (!first && c.onReset) c.onReset(this);
};
Sim.prototype.p = function (k, d) { var v = this.P[k]; return v === undefined ? (this.c[k] === undefined ? d : this.c[k]) : v; };
Sim.prototype.push = function () { this.w += 3.2; this.flags.pushed = true; this.flags.pushT = this.t; };
Sim.prototype.ctrl = function (dt) {
  var c = this.c, g = this.r;
  var bias = (this.bres !== null ? this.bres : this.p('bias', 0)) / D2;
  var vibA = this.p('vib', 0), fv = this.p('fv', 180);
  var raw = this.w + bias + this.p('noise', 0) * gaussOf(g) * 0.04 + vibA * Math.sin(2 * Math.PI * fv * this.t + 0.7);
  var fc = this.p('fc', 80), a = dt / (dt + 1 / (2 * Math.PI * fc));
  this.gF += a * (raw - this.gF);
  var thdd = (this.w - this.wPrev) / dt; this.wPrev = this.w;
  this.acc = this.th + gaussOf(g) * this.p('accNoise', 6) / D2 + 0.03 * thdd;
  this.estG += raw * dt;
  var k = this.p('k', 0.4); this.estF += raw * dt + k * (this.acc - this.estF) * dt;
  var e = c.est || 'true';
  this.est = e === 'gyro' ? this.estG : e === 'acc' ? this.acc : e === 'fuse' ? this.estF : this.th;
  var sp = c.wave ? c.wave * Math.sin(2 * Math.PI * 0.6 * this.t) / D2 : this.p('sp', 0) / D2;
  this.sp = sp;
  var mode = c.mode || 'off', u = 0;
  if (mode === 'open') u = this.p('u', 0);
  else if (mode === 'manual') u = this.man * (c.manK || 0.004);
  else if (mode === 'pid') {
    var er = sp - this.est;
    this.integ = clamp(this.integ + this.p('ki', 0) * er * dt, -0.1, 0.1);
    u = this.p('kp', 0) * er + this.integ - this.p('kd', 0) * this.gF;
  } else if (mode === 'cascade') {
    var rsp = clamp(this.p('ka', 6) * (sp - this.est), -5.2, 5.2), err = rsp - this.gF;
    this.integ = clamp(this.integ + 0.15 * err * dt, -0.1, 0.1);
    u = this.p('kr', 0.02) * err + this.integ;
  }
  if (c.altCtl) {
    var ez = this.p('zsp', 1) - this.z;
    this.integZ = clamp((this.integZ || 0) + this.p('kiz', 0) * ez * dt, -0.3, 0.3);
    this.thrCmd = clamp(this.p('hov', 0.5) + this.p('kz', 0) * ez - this.p('kvz', 0) * this.vz + this.integZ, 0, 1);
  }
  if (c.alt && this.z <= 0.001 && this.col < 0.3) { u = 0; this.integ = 0; }
  this.u = clamp(u, -0.3, 0.3);
  this.uLP += 0.05 * (this.u - this.uLP); var hp = this.u - this.uLP; this.jit2 += 0.01 * (hp * hp - this.jit2);
  // 湍流（慢慢变化的随机力矩）和阵风
  var ts = this.p('turb', 0); this.turb += -this.turb * dt / 0.6 + ts * Math.sqrt(2 * dt / 0.6) * gaussOf(g);
  if (this.p('gusts', 0)) {
    this.gustT -= dt;
    if (this.gustT <= 0) { this.gustT = 1.6 + g() * 1.8; this.gustLeft = 0.45; this.gustMag = (g() < 0.5 ? -1 : 1) * (0.02 + g() * 0.02) * this.p('gusts', 0); }
    if (this.gustLeft > 0) { this.gustLeft -= dt; this.gust = this.gustMag * Math.sin(Math.PI * (0.45 - this.gustLeft) / 0.45); } else this.gust = 0;
  } else this.gust = 0;
};
Sim.prototype.phys = function (dt) {
  var c = this.c;
  var thr = c.alt ? (c.altCtl ? (this.thrCmd || 0) : this.p('thr', 0)) : 0.5;
  this.col += (thr - this.col) * dt / TAU;
  this.m += (this.u - this.m) * dt / TAU;
  var onGround = c.alt && this.z <= 0.001 && this.col < 0.45;
  var dist = this.p('off', 0) + this.turb + this.gust;
  if (onGround) { this.w = 0; this.th *= 0.98; }
  else { this.w += B * (this.m + dist) * dt; this.th += this.w * dt; }
  if (c.alt) {
    var V = this.p('vbat', 4.2), f = (V / 4.2) * (V / 4.2);
    var T = 0.863 * f * this.col;
    var az = T * Math.cos(this.th) / 0.045 - 9.81 - 3.3 * this.vz;
    this.vz += az * dt; this.z += this.vz * dt;
    if (this.z < 0) { this.z = 0; if (this.vz < 0) this.vz = 0; }
    if (this.z > 2.6) { this.z = 2.6; if (this.vz > 0) this.vz = 0; }
  }
};
Sim.prototype.advance = function (dtReal) {
  if (this.crashed) { this.crashT += dtReal; if (this.crashT > 1.3) this.reset(false); return; }
  var dtc = 0.002, n = Math.max(1, Math.round(dtReal / dtc));
  for (var i = 0; i < n; i++) {
    this.ctrl(dtc);
    for (var j = 0; j < 10; j++) this.phys(dtc / 10);
    this.t += dtc; this.tick++;
    if (this.tick % 5 === 0) {
      this.hist.push([this.t, this.th, this.est, this.sp, this.z, this.u]);
      if (this.hist.length > 700) this.hist.shift();
    }
    if (Math.abs(this.th) > 1.3) { this.crashed = true; this.crashT = 0; this.flags.crashed = true; return; }
  }
};
Sim.prototype.rmsErr = function (sec) {
  var t0 = this.t - sec, s = 0, n = 0;
  for (var i = this.hist.length - 1; i >= 0 && this.hist[i][0] >= t0; i--) { var d = this.hist[i][2] - this.hist[i][1]; s += d * d; n++; }
  return n ? Math.sqrt(s / n) * D2 : 99;
};
Sim.prototype.maxAbs = function (sec, idx) {
  var t0 = this.t - sec, m = 0;
  for (var i = this.hist.length - 1; i >= 0 && this.hist[i][0] >= t0; i--) m = Math.max(m, Math.abs(this.hist[i][idx || 1]));
  return m * D2;
};
Sim.prototype.jitter = function () { return Math.sqrt(this.jit2) / 0.3 * 100; };

/* 角度 PD 环的频率特性（第 4、9 章用）：L = B/(s²(τs+1)) · (Kp + Kd·s·F(s)) · e^(−sT) */
function pdMargin(kp, kd, fc, hz) {
  var wf = 2 * Math.PI * fc, Td = 1 / (hz || 500), wc = NaN, pm = NaN, prevMag = null;
  for (var i = 0; i <= 2000; i++) {
    var w = Math.pow(10, -0.5 + i / 2000 * 3.5);
    var fr = 1 / (1 + (w / wf) * (w / wf)), fi = -(w / wf) * fr; // F(jw)
    var cre = kp + kd * w * (-fi), cim = kd * w * fr;            // Kp + Kd·jw·F
    var mag = Math.hypot(cre, cim) * B / (w * w * Math.hypot(1, w * TAU));
    if (prevMag !== null && prevMag >= 1 && mag < 1) {
      wc = w; pm = 180 + (Math.atan2(cim, cre) * D2 - 180 - Math.atan(w * TAU) * D2 - w * Td * D2);
      break;
    }
    prevMag = mag;
  }
  return { wc: wc, pm: pm };
}
/* 角速度环（固件写法）的开环频率特性（第 10 章） */
function rateL(w, p) {
  var wd = 2 * Math.PI * 30, den = 1 + (w / wd) * (w / wd);
  var re = p.kp + p.kd * w * w / wd / den, im = -0.15 / w + p.kd * w / den;
  var mag = Math.hypot(re, im) * B / (w * Math.hypot(1, w * TAU)) / Math.hypot(1, w / (2 * Math.PI * 98)) / Math.hypot(1, w / (2 * Math.PI * p.fc));
  var ph = Math.atan2(im, re) * D2 - 90 - Math.atan(w * TAU) * D2 - Math.atan(w / (2 * Math.PI * 98)) * D2 - Math.atan(w / (2 * Math.PI * p.fc)) * D2 - w * (1 / p.hz) * D2;
  return { mag: mag, ph: ph };
}
function rateMargins(p) {
  var ws = [], mg = [], ph = [], wc = NaN, pm = NaN, gm = NaN;
  for (var i = 0; i <= 600; i++) { var w = Math.pow(10, i / 600 * 3.6), r = rateL(w, p); ws.push(w); mg.push(20 * Math.log10(r.mag)); ph.push(r.ph); }
  for (var j = 1; j < ws.length; j++) {
    if (isNaN(wc) && mg[j - 1] >= 0 && mg[j] < 0) { wc = ws[j]; pm = 180 + ph[j]; }
    if (isNaN(gm) && ph[j - 1] > -180 && ph[j] <= -180) gm = -mg[j];
  }
  return { ws: ws, mg: mg, ph: ph, wc: wc, pm: pm, gm: gm };
}
/* 三次方程的根（根轨迹用） */
function cubicRoots(a3, a2, a1, a0) {
  var b = a2 / a3, c = a1 / a3, d = a0 / a3;
  var z = [[40, 90], [-65, 72], [-30, -90]];
  function mul(p, q) { return [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]]; }
  function f(s) { var s2 = mul(s, s), s3 = mul(s2, s); return [s3[0] + b * s2[0] + c * s[0] + d, s3[1] + b * s2[1] + c * s[1]]; }
  for (var it = 0; it < 200; it++) {
    z = z.map(function (zi, i) {
      var den = [1, 0];
      z.forEach(function (zj, j) { if (i !== j) den = mul(den, [zi[0] - zj[0], zi[1] - zj[1]]); });
      var fz = f(zi), n = den[0] * den[0] + den[1] * den[1];
      return [zi[0] - (fz[0] * den[0] + fz[1] * den[1]) / n, zi[1] - (fz[1] * den[0] - fz[0] * den[1]) / n];
    });
  }
  return z;
}
/* MOS 管驱动一路电机（第 11 章） */
function mosSim(D, f, noDiode) {
  var Vb = 3.9, L = 30e-6, R = 1.0, Rds = 0.04, Vf = 0.45, Vav = 34, emf = 0.55 * D * Vb, Tp = 1 / f, N = 1500, dt = Tp / N;
  var i = 0, t = [], vd = [], ia = [], isum = 0, i2 = 0, imax = -1, imin = 1e9, vmax = 0;
  for (var p = 0; p < 14; p++) for (var n = 0; n < N; n++) {
    var on = n < D * N, v, di;
    if (on) { v = i * Rds; di = (Vb - emf - i * (R + Rds)) / L; }
    else if (i > 1e-4) { if (noDiode) { v = Vav; di = (Vb - Vav - emf - i * R) / L; } else { v = Vb + Vf; di = (-Vf - emf - i * R) / L; } }
    else { i = 0; di = 0; v = Vb - emf; }
    i = Math.max(0, i + di * dt);
    if (p >= 11) { t.push(((p - 11) * N + n) * dt * 1e6); vd.push(v); ia.push(i); isum += i; if (on) i2 += i * i; imax = Math.max(imax, i); imin = Math.min(imin, i); vmax = Math.max(vmax, v); }
  }
  return { t: t, vd: vd, ia: ia, iavg: isum / (3 * N), ripple: imax - imin, vmax: vmax, loss: i2 / (3 * N) * Rds, Tp: Tp };
}
function powerCalc(voc, ri, im) {
  var vb = voc - (im + 0.35) * ri, v33 = Math.min(3.3, vb - 0.35 * 0.42);
  return { vb: vb, v33: v33, drop: (im + 0.35) * ri, hover: 0.045 * 9.81 / (0.863 * (vb / 4.2) * (vb / 4.2)), heat: (im + 0.35) * (im + 0.35) * ri };
}
if (typeof module !== 'undefined') module.exports = { Sim: Sim, pdMargin: pdMargin, rateMargins: rateMargins, cubicRoots: cubicRoots, mosSim: mosSim, powerCalc: powerCalc, D2: D2 };

/* ===== 扩充章节用到的纯计算 ===== */
/* 卡尔曼滤波 vs 互补滤波：2 状态（角度、零偏） */
function kalmanRun(q, rr, opts) {
  opts = opts || {};
  var dt = 0.005, N = 2400, r = rng(21), bias = 2, out = { t: [], tru: [], kf: [], cf: [], kg: [], bEst: [] };
  var th = 0, kx = [0, 0], P = [[10, 0], [0, 10]], cf = 0, kc = opts.kc || 1.5, e1 = 0, e2 = 0, sg = 1, sa = 6;
  for (var n = 0; n < N; n++) {
    var t = n * dt, tr = 20 * Math.sin(2 * Math.PI * 0.3 * t) + 8 * Math.sin(2 * Math.PI * 1.1 * t);
    var dtr = 20 * 2 * Math.PI * 0.3 * Math.cos(2 * Math.PI * 0.3 * t) + 8 * 2 * Math.PI * 1.1 * Math.cos(2 * Math.PI * 1.1 * t);
    var gy = dtr + bias + gaussOf(r) * sg, ac = tr + gaussOf(r) * sa;
    // 预测
    kx[0] += (gy - kx[1]) * dt;
    var p00 = P[0][0] + dt * (dt * P[1][1] - P[0][1] - P[1][0]) + q * dt, p01 = P[0][1] - dt * P[1][1], p10 = P[1][0] - dt * P[1][1], p11 = P[1][1] + q * 0.001 * dt;
    // 更新
    var S = p00 + rr, k0 = p00 / S, k1 = p10 / S, y = ac - kx[0];
    kx[0] += k0 * y; kx[1] += k1 * y;
    P = [[(1 - k0) * p00, (1 - k0) * p01], [p10 - k1 * p00, p11 - k1 * p01]];
    cf += gy * dt + kc * (ac - cf) * dt;
    if (n > 200) { e1 += (kx[0] - tr) * (kx[0] - tr); e2 += (cf - tr) * (cf - tr); }
    if (n % 3 === 0) { out.t.push(t); out.tru.push(tr); out.kf.push(kx[0]); out.cf.push(cf); out.kg.push(k0); out.bEst.push(kx[1]); }
  }
  out.rmsK = Math.sqrt(e1 / (N - 201)); out.rmsC = Math.sqrt(e2 / (N - 201)); out.bias = kx[1]; out.kss = out.kg[out.kg.length - 1];
  return out;
}
/* 电机转速阶跃数据（系统辨识用，真值 K=41000 rpm、τ=42 ms） */
function sysidData() {
  var r = rng(33), t = [], y = [];
  for (var n = 0; n <= 150; n++) { var tt = n * 0.002, v = tt < 0.02 ? 0 : 0.6 * 41000 * (1 - Math.exp(-(tt - 0.02) / 0.042)); t.push(tt); y.push(v + gaussOf(r) * 700); }
  return { t: t, y: y };
}
function sysidRms(K, tau) {
  var d = sysidData(), s = 0;
  for (var i = 0; i < d.t.length; i++) { var m = d.t[i] < 0.02 ? 0 : 0.6 * K * (1 - Math.exp(-(d.t[i] - 0.02) / tau)); s += (m - d.y[i]) * (m - d.y[i]); }
  return Math.sqrt(s / d.t.length);
}
/* 混控：X 型，返回四个电机（固件顺序 M1 右后 CW、M2 右前 CCW、M3 左后 CCW、M4 左前 CW） */
function mixer(thr, r, p, y, desat) {
  var m = [thr - r - p - y, thr - r + p + y, thr + r - p + y, thr + r + p - y];
  if (desat) {
    var mx = Math.max.apply(null, m), mn = Math.min.apply(null, m);
    if (mx > 1) m = m.map(function (v) { return v - (mx - 1); });
    else if (mn < 0) m = m.map(function (v) { return v - mn; });
  }
  var c = m.map(function (v) { return clamp(v, 0, 1); });
  return { raw: m, out: c, roll: (c[2] + c[3] - c[0] - c[1]) / 4, pitch: (c[1] + c[3] - c[0] - c[2]) / 4, yaw: (c[1] + c[2] - c[0] - c[3]) / 4, thr: (c[0] + c[1] + c[2] + c[3]) / 4 };
}
/* 无线丢包：返回 2 秒内每个包是否收到 */
function radioRun(p, burst, seed) {
  var r = rng(seed || 9), got = [], bad = false;
  for (var n = 0; n < 150; n++) {
    if (burst) { if (!bad && r() < 0.025) bad = true; else if (bad && r() < 0.05) bad = false; }
    got.push(!(bad || r() < p));
  }
  var gap = 0, maxGap = 0, fs = 0, inFs = false;
  for (var i = 0; i < got.length; i++) { if (got[i]) { gap = 0; inFs = false; } else { gap += 20; if (gap > 300 && !inFs) { fs++; inFs = true; } } maxGap = Math.max(maxGap, gap); }
  var lost = got.filter(function (g) { return !g; }).length;
  return { got: got, maxGap: maxGap, fs: fs, loss: lost / got.length };
}
function endurance(C) {
  var m = 33 + 0.025 * C, I = 3.2 * Math.pow(m / 45, 1.5), hov = m / 88;
  return { m: m, I: I, hov: hov, t: 0.8 * C / 1000 / I * 60 };
}
if (typeof module !== 'undefined') { module.exports.kalmanRun = kalmanRun; module.exports.sysidRms = sysidRms; module.exports.mixer = mixer; module.exports.radioRun = radioRun; module.exports.endurance = endurance; }
