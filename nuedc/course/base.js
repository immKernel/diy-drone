/* ===================== 通用写作组件 ===================== */
function DEF(t, x) { return '<div class="def"><div class="dt">' + t + '</div>' + x + '</div>'; }
function NOTE(x) { return '<div class="note">' + x + '</div>'; }
function ANA(t, x) { return '<div class="box analogy"><div class="bt">打个比方 · ' + t + '</div>' + x + '</div>'; }
function PIT(items) { return '<div class="box pitfall"><div class="bt">常见误区</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function CODE(file, code, note) { return '<div class="code"><div class="code-file">' + file + '</div><pre>' + esc(code) + '</pre>' + (note ? '<div class="code-note">' + note + '</div>' : '') + '</div>'; }
function DER(lines) { return '<ol class="derive">' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol>'; }
function MORE(items) { return '<div class="box more"><div class="bt">拓展阅读</div><ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>'; }
function SUMM(items) { return '<ul class="summary">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>'; }
function EXAM(t, x) { return '<div class="box more"><div class="bt">真题里的它 · ' + t + '</div>' + x + '</div>'; }
function num(q, value, tol, unit, reveal, diag) { return { q: q, num: value, tol: tol, unit: unit || '', reveal: reveal, diag: diag }; }
function opt(q, opts, ans, reveal, why) { return { q: q, opts: opts, ans: ans, reveal: reveal, why: why }; }
function EX(sec, title, body, parts, ok, chart, extra) { var s = { sec: sec, title: title, body: body, stage: 'chart', chart: chart, task: { kind: 'ex', parts: parts }, ok: ok }; if (extra) for (var k in extra) s[k] = extra[k]; return s; }

/* 主线：8 个专题 = 8 段 */
var ACTS = [
  { t: '让电机听话', q: '同样的油门，为什么两个轮子转得不一样？怎么让它们按你说的转？', ids: ['p1', 'p2'] },
  { t: '让它看见', q: '目标在哪？光照一变就认不出来怎么办？', ids: ['v1', 'v2'] },
  { t: '知道自己在哪', q: '没有 GPS 的室内，飞机和小车怎么知道自己走了多远？', ids: ['l1'] },
  { t: '把话说清楚', q: '视觉模块、主控、地面站之间，数据怎么不丢、不错？', ids: ['m1'] },
  { t: '电不掉链子', q: '电机一启动单片机就复位，跑到一半参数就不灵了，为什么？', ids: ['e1'] },
  { t: '结构不拖后腿', q: '激光歪 1° 差多少？舵机拉得动吗？振动从哪来？', ids: ['s1'] },
  { t: '一键跑完全程', q: '十几个动作怎么串起来，自动完成，现场还能改？', ids: ['f1'] },
  { t: '写给评委看', q: '20 分的设计报告，评委到底看什么？', ids: ['r1'] }
];
function actOf(id) { for (var i = 0; i < ACTS.length; i++) if (ACTS[i].ids.indexOf(id) >= 0) return i; return -1; }
function ROAD(id) { var a = actOf(id); return '<div class="road" aria-label="课程主线">' + ACTS.map(function (x, i) { return '<span class="' + (i < a ? 'past' : i === a ? 'here' : '') + '"><b>' + (i + 1) + '</b>' + x.t + '</span>'; }).join('<i>→</i>') + '</div>'; }
function HOOK(prev, now) { return '<div class="box hook"><div class="bt">上一章留下的问题</div>' + prev + '<div class="bt" style="margin-top:10px">这一章要做的事</div>' + now + '</div>'; }
function NEXTQ(x) { return '<div class="box nextq"><div class="bt">留给下一章的问题</div>' + x + '</div>'; }
function summaryStep(chart, items, more) { return { sec: '小结', title: '本章小结', read: true, stage: 'chart', chart: chart, body: SUMM(items) + MORE(more) }; }

/* ===================== 仿真：直流减速电机 + 编码器 ===================== */
/* 一阶模型：τ·dω/dt = K·u − ω − load。u 是 PWM 占空比（−100~100 %），ω 是输出轴转速 rpm。
   参数按常见 MG310/JGB37 级编码电机取：空载满占空比约 350 rpm，机械时间常数约 0.12 s。 */
var MOT = { K: 3.5, tau: 0.12, ppr: 1560, wheel: 0.065 };
var _cache = {};
function memo(key, fn) { if (_cache[key]) return _cache[key]; var r = fn(); var ks = Object.keys(_cache); if (ks.length > 60) _cache = {}; _cache[key] = r; return r; }
/* o: kp ki kd Ts(s) T(s) ref(t) load(t) umax aw(抗饱和) inc(增量式) quant(编码器量化) isep(积分分离阈值) Kmul(电机增益倍数) */
function motorRun(o) {
  var key = 'm' + JSON.stringify(o, function (k, v) { return typeof v === 'function' ? String(v) : v; });
  return memo(key, function () {
    var dt = 0.0005, Ts = o.Ts || 0.01, T = o.T || 1.5, umax = o.umax == null ? 100 : o.umax, K = MOT.K * (o.Kmul || 1);
    var w = 0, ang = 0, lastAng = 0, cnt = 0, u = 0, I = 0, e1 = 0, e2 = 0, meas = 0, lastMeas = 0, tNext = 0;
    var out = { t: [], w: [], m: [], u: [], r: [] };
    for (var i = 0, n = Math.round(T / dt); i <= n; i++) {
      var t = i * dt, r = o.ref ? o.ref(t) : 200, ld = o.load ? o.load(t) : 0;
      if (t >= tNext - 1e-9) {
        tNext += Ts;
        var turns = ang - lastAng; lastAng = ang;
        meas = o.quant === false ? w : Math.floor(turns * MOT.ppr + 1e-9) / MOT.ppr / Ts * 60;
        if (o.quant === false) meas = w;
        var e = r - meas;
        if (o.open != null) u = o.open(t);
        else if (o.inc) {
          var du = o.kp * (e - e1) + o.ki * Ts * e + o.kd / Ts * (e - 2 * e1 + e2);
          u = Math.max(-umax, Math.min(umax, u + du)); e2 = e1; e1 = e;
        } else {
          var useI = !(o.isep > 0 && Math.abs(e) > o.isep);
          if (useI) I += o.ki * e * Ts;
          var d = -(meas - lastMeas) / Ts; lastMeas = meas;
          var raw = o.kp * e + I + (o.kd || 0) * d;
          u = Math.max(-umax, Math.min(umax, raw));
          if (o.aw && raw !== u) I -= o.ki * e * Ts; /* 饱和时停止积分 */
        }
      }
      var stall = o.stall && o.stall(t), ue = o.dz ? (u > 0 ? 1 : -1) * Math.max(0, Math.abs(u) - o.dz) : u;
      w += (stall ? -w / 0.01 : (K * ue - w - ld) / MOT.tau) * dt;
      ang += w / 60 * dt;
      if (i % 4 === 0) { out.t.push(t); out.w.push(w); out.m.push(meas); out.u.push(u); out.r.push(r); }
    }
    return out;
  });
}
function stepInfo(t, y, r, tEnd) {
  var n = 0, mx = -1e9, tr = null, ts = 0;
  for (var i = 0; i < t.length && t[i] <= tEnd; i++) { n = i; if (y[i] > mx) mx = y[i]; if (tr === null && y[i] >= 0.9 * r) tr = t[i]; }
  for (var j = n; j >= 0; j--) if (Math.abs(y[j] - r) > 0.02 * Math.abs(r)) { ts = t[Math.min(j + 1, n)]; break; }
  if (ts >= t[n] - 0.02) ts = null;
  var k = Math.max(0, n - 20), avg = 0; for (var q = k; q <= n; q++) avg += y[q]; avg /= (n - k + 1);
  return { os: Math.max(0, (mx - r) / r * 100), tr: tr, ts: ts, ess: r - avg };
}
function f0(v) { return isFinite(v) ? Math.round(v) + '' : '—'; }
function f1(v) { return isFinite(v) ? v.toFixed(1) : '—'; }
function f2(v) { return isFinite(v) ? v.toFixed(2) : '—'; }
/* 两张上下叠的图：上面转速，下面 PWM */
function twoPlots(g, W, H, top, bot, split) {
  var h1 = Math.round(H * (split || 0.64));
  plot(g, { x: 0, y: 0, w: W, h: h1 }, top);
  if (bot) plot(g, { x: 0, y: h1, w: W, h: H - h1 }, bot);
}

/* ===================== 仿真：小车走 1 米（单环 vs 串级） ===================== */
/* o: mode 'single'|'casc'; kp kd（单环，PWM/厘米）；kpp（串级外环，rpm/厘米）、vmax；内环 PI：ikp iki；dz 电机死区 %；T */
function posRun(o) {
  return memo('p' + JSON.stringify(o), function () {
    var dt = 0.0005, T = o.T || 3, K = MOT.K * (o.Kmul || 1), w = 0, x = 0, u = 0, I = 0, lastX = 0, sp = 0, tIn = 0, tOut = 0, ref = 100;
    var out = { t: [], x: [], w: [], u: [], sp: [] }, dz = o.dz == null ? 8 : o.dz;
    for (var i = 0, n = Math.round(T / dt); i <= n; i++) {
      var t = i * dt, ld = o.load && t > 1.2 ? o.load : 0;
      if (o.mode === 'single') {
        if (t >= tIn - 1e-9) { tIn += 0.01; var e = ref - x, d = -(x - lastX) / 0.01; lastX = x; u = Math.max(-100, Math.min(100, o.kp * e + (o.kd || 0) * d)); }
      } else {
        if (t >= tOut - 1e-9) { tOut += 0.02; sp = Math.max(-(o.vmax || 300), Math.min(o.vmax || 300, o.kpp * (ref - x))); }
        if (t >= tIn - 1e-9) { tIn += 0.01; var ev = sp - w; I += o.iki * ev * 0.01; I = Math.max(-100, Math.min(100, I)); u = Math.max(-100, Math.min(100, o.ikp * ev + I)); }
      }
      var ue = (u > 0 ? 1 : -1) * Math.max(0, Math.abs(u) - dz);
      w += (K * ue - w - (w > 0 ? ld : w < 0 ? -ld : 0)) / MOT.tau * dt;
      if (Math.abs(w) < 0.5 && Math.abs(K * ue) < ld) w = 0;
      x += w / 60 * Math.PI * MOT.wheel * 100 * dt; /* 厘米 */
      if (i % 8 === 0) { out.t.push(t); out.x.push(x); out.w.push(w); out.u.push(u); out.sp.push(sp); }
    }
    return out;
  });
}
/* ===================== 仿真：车上云台瞄准（2025E） ===================== */
/* 小车在正方形轨道上跑，每到一个角车身 0.6 s 内转 90°。云台要让激光一直指着固定的靶。
   视觉 30 Hz、延迟 40 ms；云台舵机一阶 40 ms、最快 400°/s；可选陀螺仪前馈（200 Hz）。 */
function yawOf(t) { var a = 0, corners = [1.0, 2.6]; corners.forEach(function (c) { if (t > c) { var s = Math.min(1, (t - c) / 0.6); a += 90 * (s - Math.sin(2 * Math.PI * s) / (2 * Math.PI)); } }); return a; }
function gimbalRun(o) {
  return memo('g' + JSON.stringify(o), function () {
    var dt = 0.001, T = 4, th = 0, cmd = 0, hist = [], tCam = 0, tGy = 0, lastPsi = 0, out = { t: [], e: [], psi: [] };
    for (var i = 0, n = Math.round(T / dt); i <= n; i++) {
      var t = i * dt, psi = yawOf(t), err = -(psi + th);
      hist.push(err);
      if (o.ff && t >= tGy - 1e-9) { tGy += 0.005; cmd -= (psi - lastPsi); lastPsi = psi; }
      if (t >= tCam - 1e-9) { tCam += 1 / 30; var lag = Math.round(0.04 / dt), em = hist[Math.max(0, hist.length - 1 - lag)]; cmd += o.kv * em; }
      var rate = (cmd - th) / 0.04; rate = Math.max(-400, Math.min(400, rate)); th += rate * dt;
      if (i % 5 === 0) { out.t.push(t); out.e.push(50 * Math.tan(err * Math.PI / 180)); out.psi.push(psi); }
    }
    var mx = 0; out.e.forEach(function (v, k) { if (out.t[k] > 0.3) mx = Math.max(mx, Math.abs(v)); }); out.max = mx;
    return out;
  });
}
