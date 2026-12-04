"""
experiments.py —— 跑一遍所有仿真实验，结果图保存到 ../figs/

运行：  python3 experiments.py
需要：  pip install numpy matplotlib

每个实验都对应一个“飞控知识点”，详见 docs/仿真实验说明.md
"""
import os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
import quadsim as qs

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "figs")
os.makedirs(OUT, exist_ok=True)

# ---------- 统一图表风格 ----------
for f in ["WenQuanYi Zen Hei", "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", "SimHei"]:
    if any(f in x.name for x in font_manager.fontManager.ttflist):
        plt.rcParams["font.family"] = f
        break
plt.rcParams.update({
    "axes.unicode_minus": False, "figure.dpi": 110, "savefig.dpi": 160,
    "axes.edgecolor": "#c8c8c8", "axes.labelcolor": "#191919", "xtick.color": "#666666",
    "ytick.color": "#666666", "axes.grid": True, "grid.color": "#ececec", "grid.linewidth": 0.8,
    "axes.spines.top": False, "axes.spines.right": False, "lines.linewidth": 2,
    "axes.titleweight": "bold", "axes.titlesize": 12, "legend.frameon": False,
})
C1, C2, C3 = "#257de0", "#f47230", "#00b894"     # 分类色：蓝、橙、青
REF = "#191919"                                  # 目标/设定值：深灰虚线
deg = np.degrees


def save(fig, name):
    fig.tight_layout()
    path = os.path.join(OUT, name)
    fig.savefig(path, facecolor="white")
    plt.close(fig)
    print("saved", path)


def step_sp(amp=20, t0=0.5, t1=2.0):
    return lambda t: dict(roll=np.radians(amp) if t0 < t < t1 else 0.0, pitch=0.0, yaw_rate=0.0)


# =============================================================================
# 实验 1：P、PD、PID 的区别（角速度环）
# =============================================================================
def exp1_pid_terms():
    cases = [
        ("只有 P", dict(rate_rp=(0.020, 0.0, 0.0)), C2),
        ("P + D", dict(rate_rp=(0.020, 0.0, 0.0006)), C3),
        ("P + I + D（推荐）", dict(rate_rp=(0.020, 0.15, 0.0006)), C1),
    ]
    # 加一个“重心偏右”的恒定力矩，模拟电池没装正：这时只有 I 项能消除误差
    def cg_offset(t, quad):
        quad.ext_torque[:] = [0.0003, 0, 0]
    fig, ax = plt.subplots(figsize=(8, 4.2))
    for name, g, c in cases:
        L = qs.run(3.0, step_sp(), gains=g, use_estimator=False, disturb_fn=cg_offset)
        ax.plot(L["t"], deg(L["roll"]), color=c, label=name)
    ax.plot(L["t"], deg(L["sp_roll"]), "--", color=REF, lw=1.2, label="摇杆目标角度")
    ax.set(xlabel="时间 (秒)", ylabel="横滚角 (度)",
           title="实验 1：P / PD / PID 对比（电池装偏了一点，有恒定扰动力矩）")
    ax.legend(loc="lower center", ncol=4)
    ax.set_ylim(-8, 28)
    save(fig, "exp1_pid_terms.png")


# =============================================================================
# 实验 2：Kp 太小 / 合适 / 太大
# =============================================================================
def exp2_kp_sweep():
    cases = [("Kp 太小 (0.006)：软，来回晃悠", 0.006, C2), ("Kp 合适 (0.020)", 0.020, C1),
             ("Kp 太大 (0.250)：高频抖动", 0.250, C3)]
    fig, axes = plt.subplots(2, 1, figsize=(8, 6), sharex=True)
    for name, kp, c in cases:
        L = qs.run(2.5, step_sp(20, 0.3, 1.5), gains=dict(rate_rp=(kp, 7.5 * kp, 0.0006)), use_estimator=False)
        axes[0].plot(L["t"], deg(L["roll"]), color=c, label=name)
        axes[1].plot(L["t"], deg(L["wx"]), color=c, lw=1.4)
    axes[0].plot(L["t"], deg(L["sp_roll"]), "--", color=REF, lw=1.2, label="目标")
    axes[0].set(ylabel="横滚角 (度)", title="实验 2：角速度环 Kp 的影响（Ki 按比例一起变）")
    axes[0].legend(loc="upper right", fontsize=9)
    axes[1].set(xlabel="时间 (秒)", ylabel="横滚角速度 (度/秒)")
    save(fig, "exp2_kp_sweep.png")


# =============================================================================
# 实验 3：姿态解算——只用陀螺仪 / 只用加速度计 / Mahony 融合
# =============================================================================
def exp3_estimator():
    # 先让飞机按“真实姿态”飞一段机动，把 IMU 原始数据记下来
    quad = qs.Quad(seed=3)
    quad.pos[2] = -1
    th0 = qs.hover_throttle()
    quad.motor_w[:] = np.sqrt(th0)
    fc = qs.FlightCtl(use_estimator=False)
    dt, ratio = 1 / 2000, 4
    sp_fn = lambda t: dict(roll=np.radians(15 * np.sin(1.2 * t)) if t > 1 else 0, pitch=0, yaw_rate=0, throttle=th0)
    gyro_q = np.array([1.0, 0, 0, 0])
    mah = qs.Mahony()
    T, true_r, gyro_r, acc_r, mah_r = [], [], [], [], []
    pwm = np.full(4, np.sqrt(th0))
    for k in range(int(20 * 2000)):
        t = k * dt
        if k % ratio == 0:
            g, a = quad.imu()
            pwm, _ = fc.update(g - quad.p.gyro_bias * 0, a, sp_fn(t), ratio * dt, true_q=quad.q)
            # (1) 陀螺仪直接积分：零偏会让角度越积越歪
            gyro_q = gyro_q + 0.5 * qs.q_mul(gyro_q, np.concatenate([[0], g])) * ratio * dt
            gyro_q /= np.linalg.norm(gyro_q)
            # (2) 只用加速度计：atan2 算倾角，很吵
            acc_roll = np.arctan2(-a[1], -a[2])
            # (3) Mahony 融合
            mq = mah.update(g, a, ratio * dt)
            T.append(t); true_r.append(qs.q_to_euler(quad.q)[0])
            gyro_r.append(qs.q_to_euler(gyro_q)[0]); acc_r.append(acc_roll); mah_r.append(qs.q_to_euler(mq)[0])
        quad.step(pwm, dt)
    T = np.array(T)
    fig, axes = plt.subplots(3, 1, figsize=(8, 7.5), sharex=True, sharey=True)
    for ax, est, name, c in zip(axes, [gyro_r, acc_r, mah_r],
                                ["只用陀螺仪积分：慢慢漂走", "只用加速度计：噪声很大", "Mahony 互补滤波：最接近真实值"],
                                [C2, C3, C1]):
        ax.plot(T, deg(np.array(est)), color=c, lw=1.0 if c == C3 else 2, label="估计值")
        ax.plot(T, deg(np.array(true_r)), "--", color=REF, lw=1.2, label="真实值")
        err = np.mean(np.abs(np.array(est) - np.array(true_r))[T > 2])
        ax.set_title(f"{name}（平均误差 {deg(err):.1f}°）", fontsize=11)
        ax.set_ylabel("横滚角 (度)")
        ax.legend(loc="upper left", fontsize=9, ncol=2)
    axes[0].set_ylim(-45, 45)
    axes[-1].set_xlabel("时间 (秒)")
    fig.suptitle("实验 3：姿态解算（飞机在左右来回摆）", fontweight="bold")
    save(fig, "exp3_estimator.png")


# =============================================================================
# 实验 4：控制频率的影响
# =============================================================================
def exp4_loop_rate():
    cases = [("50 Hz", 50, C2), ("100 Hz", 100, C3), ("500 Hz（我们的固件）", 500, C1)]
    fig, ax = plt.subplots(figsize=(8, 4.2))
    for name, hz, c in cases:
        L = qs.run(2.0, step_sp(20, 0.3, 1.3), ctrl_hz=hz, use_estimator=False,
                   gains=dict(rate_rp=(0.08, 0.6, 0.0006)))
        ax.plot(L["t"], deg(L["roll"]), color=c, label=name, drawstyle="steps-post")
    ax.plot(L["t"], deg(L["sp_roll"]), "--", color=REF, lw=1.2, label="目标")
    ax.set(xlabel="时间 (秒)", ylabel="横滚角 (度)", title="实验 4：同一组（偏激进的）PID 参数，控制频率越低越容易抖")
    ax.set_ylim(-25, 45)
    ax.legend(loc="upper right")
    save(fig, "exp4_loop_rate.png")


# =============================================================================
# 实验 5：阵风扰动
# =============================================================================
def exp5_gust():
    def gust(t, quad):
        quad.ext_torque[:] = [0.004, -0.002, 0] if 1.0 < t < 1.05 else 0
        quad.ext_force[:] = [0.05, 0.08, 0] if 1.0 < t < 1.5 else 0
    hover = lambda t: dict(roll=0, pitch=0, yaw_rate=0)
    L = qs.run(4, hover, disturb_fn=gust, seed=5)
    fig, axes = plt.subplots(2, 1, figsize=(8, 5.5), sharex=True)
    axes[0].axvspan(1.0, 1.5, color="#f3f3f3", lw=0)
    axes[0].text(1.25, -12, "阵风", ha="center", color="#666666")
    axes[0].plot(L["t"], deg(L["roll"]), color=C1, label="横滚")
    axes[0].plot(L["t"], deg(L["pitch"]), color=C2, label="俯仰")
    axes[0].set(ylabel="角度 (度)", title="实验 5：一阵风吹过来，飞控多快能把飞机摆正")
    axes[0].legend(loc="upper right")
    pwm = np.array(L["pwm"])
    for i, c in zip(range(4), [C1, C2, C3, "#f2a600"]):
        axes[1].plot(L["t"], pwm[:, i] * 100, color=c, lw=1.2, label=f"M{i + 1}")
    axes[1].set(xlabel="时间 (秒)", ylabel="电机 PWM (%)", title="四个电机的输出：飞控在不停地微调")
    axes[1].legend(loc="upper right", ncol=4, fontsize=9)
    save(fig, "exp5_gust.png")


# =============================================================================
# 实验 6：电池电压下降 —— 不定高会慢慢掉高度；加气压计定高（升级内容）就稳了
# =============================================================================
def exp6_battery_althold():
    hover = lambda t: dict(roll=0, pitch=0, yaw_rate=0)
    dur = 240
    # 先跑“气压计定高”，它会自动找到需要的油门
    L2 = qs.run(dur, hover, ctrl_hz=250, phys_hz=1000, seed=6,
                alt_hold=dict(kp=0.15, ki=0.04, kd=0.12, target_fn=lambda t: 1.0))
    # 再模拟“手动油门”：飞手在刚起飞时把油门调到刚好悬停（取定高前 20 秒的平均油门），之后不再动
    th_fixed = float(np.mean(L2["thr"][(L2["t"] > 5) & (L2["t"] < 25)]))
    L1 = qs.run(dur, lambda t: dict(roll=0, pitch=0, yaw_rate=0, throttle=th_fixed), ctrl_hz=250, phys_hz=1000, seed=6)
    fig, axes = plt.subplots(3, 1, figsize=(8, 7.5), sharex=True)
    axes[0].plot(L1["t"], L1["alt"], color=C2, label="手动固定油门（不定高）")
    axes[0].plot(L2["t"], L2["alt"], color=C1, label="气压计定高（升级后）")
    axes[0].axhline(1.0, ls="--", color=REF, lw=1.2, label="目标高度 1 米")
    axes[0].set(ylabel="高度 (米)", title="实验 6：电池越飞越没电，同样的油门推力越来越小")
    axes[0].legend(loc="upper right", fontsize=9)
    thr_s = np.convolve(np.array(L2["thr"]) * 100, np.ones(250) / 250, mode="same")   # 1 秒滑动平均
    axes[1].plot(L2["t"][200:-200], thr_s[200:-200], color=C1, lw=2, label="定高算出来的油门（1 秒平均）")
    axes[1].axhline(th_fixed * 100, ls="--", color=C2, lw=1.4, label="手动固定油门")
    axes[1].set(ylabel="油门指令 (%)")
    axes[1].legend(loc="upper left", fontsize=9)
    axes[2].plot(L2["t"], L2["vbat"], color=C3, lw=1.2, label="电池电压（带载）")
    axes[2].axhline(3.3, ls=":", color="#d62728", lw=1.2, label="建议降落电压 3.3V")
    axes[2].set(xlabel="时间 (秒)", ylabel="电压 (V)")
    axes[2].legend(loc="upper right", fontsize=9)
    save(fig, "exp6_battery_althold.png")


# =============================================================================
# 实验 7：完整的一次飞行（摇杆脚本）+ 3D 轨迹
# =============================================================================
def flight_script(t):
    """模拟你推摇杆：起飞 -> 悬停 -> 往前飞 -> 右转 -> 往右飞 -> 停 -> 降落"""
    th0 = qs.hover_throttle()
    sp = dict(roll=0.0, pitch=0.0, yaw_rate=0.0, throttle=th0)
    if t < 1.5:
        sp["throttle"] = th0 * 1.25                          # 起飞
    elif t < 3:
        pass
    elif t < 5:
        sp["pitch"] = np.radians(-12); sp["throttle"] = th0 * 1.03    # 低头 -> 往前飞
    elif t < 6:
        sp["pitch"] = np.radians(8)                          # 刹车
    elif t < 7.5:
        sp["yaw_rate"] = np.radians(60)                      # 原地右转 90°
    elif t < 9.5:
        sp["roll"] = np.radians(12); sp["throttle"] = th0 * 1.03      # 往右飞
    elif t < 10.5:
        sp["roll"] = np.radians(-8)
    elif t < 14:
        sp["throttle"] = th0 * 0.88                          # 慢慢下降
    else:
        sp["throttle"] = 0.0
    return sp


def exp7_flight():
    L = qs.run(15, flight_script, seed=7, start_alt=0.0)
    # 世界系 NED：x=北, y=东
    fig = plt.figure(figsize=(9, 4.5))
    ax = fig.add_subplot(1, 2, 1, projection="3d")
    ax.plot(L["y"], L["x"], L["alt"], color=C1, lw=2)
    ax.scatter([L["y"][0]], [L["x"][0]], [L["alt"][0]], color=C3, s=40, label="起飞点")
    ax.scatter([L["y"][-1]], [L["x"][-1]], [L["alt"][-1]], color=C2, s=40, label="降落点")
    ax.set_xlabel("东 (米)"); ax.set_ylabel("北 (米)"); ax.set_zlabel("高度 (米)")
    ax.set_title("3D 飞行轨迹")
    ax.legend(loc="upper left", fontsize=8)
    ax2 = fig.add_subplot(1, 2, 2)
    ax2.plot(L["t"], deg(L["roll"]), color=C1, label="横滚")
    ax2.plot(L["t"], deg(L["pitch"]), color=C2, label="俯仰")
    ax2.plot(L["t"], deg(np.unwrap(L["yaw"])), color=C3, label="偏航")
    ax2.set(xlabel="时间 (秒)", ylabel="角度 (度)", title="姿态")
    ax2.legend(loc="lower left", fontsize=9)
    save(fig, "exp7_flight3d.png")
    return L


def exp7_animation(L):
    """生成一个 GIF 小动画（俯视 + 侧视），看飞机怎么动"""
    from matplotlib.animation import FuncAnimation, PillowWriter
    d = qs.Params.arm / np.sqrt(2) * 6   # 放大 6 倍画，不然太小看不见
    arms = np.array([[-d, d, 0], [d, d, 0], [-d, -d, 0], [d, -d, 0]])
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(8, 4))
    idx = np.arange(0, len(L["t"]), 25)
    E, N, A = L["y"], L["x"], L["alt"]
    a1.plot(E, N, color="#c8c8c8", lw=1)
    a2.plot(N, A, color="#c8c8c8", lw=1)
    a1.set(xlim=(E.min() - 0.8, E.max() + 0.8), ylim=(N.min() - 0.8, N.max() + 0.8), xlabel="东 (米)",
           ylabel="北 (米)", title="俯视")
    a1.set_aspect("equal")
    a2.set(xlim=(N.min() - 0.8, N.max() + 0.8), ylim=(-0.1, A.max() + 0.6), xlabel="北 (米)", ylabel="高度 (米)",
           title="侧视")
    l1, = a1.plot([], [], color=C1, lw=3)
    l1b, = a1.plot([], [], color=C1, lw=3)
    nose1, = a1.plot([], [], "o", color=C2, ms=7)
    l2, = a2.plot([], [], color=C1, lw=3)
    txt = a1.text(0.02, 0.95, "", transform=a1.transAxes, color="#191919")

    def euler_R(r, p, y):
        return qs.q_to_R(qs.euler_to_q(r, p, y))

    def upd(j):
        i = idx[j]
        R = euler_R(L["roll"][i], L["pitch"][i], L["yaw"][i])
        w = (R @ arms.T).T  # NED
        c = np.array([N[i], E[i], -A[i]])
        P = w + c
        # 俯视：x轴=东(y), y轴=北(x)
        l1.set_data([P[0, 1], P[3, 1]], [P[0, 0], P[3, 0]])
        l1b.set_data([P[1, 1], P[2, 1]], [P[1, 0], P[2, 0]])
        nose = c + R @ np.array([d * 1.2, 0, 0])
        nose1.set_data([nose[1]], [nose[0]])
        # 侧视：北-高度（看横截面）
        l2.set_data([P[:, 0].min(), P[:, 0].max()],
                    [-P[np.argmin(P[:, 0]), 2], -P[np.argmax(P[:, 0]), 2]])
        txt.set_text(f"t = {L['t'][i]:.1f} s")
        return l1, l1b, nose1, l2, txt

    ani = FuncAnimation(fig, upd, frames=len(idx), interval=50, blit=True)
    fig.tight_layout()
    path = os.path.join(OUT, "exp7_flight.gif")
    ani.save(path, writer=PillowWriter(fps=20))
    plt.close(fig)
    print("saved", path)


# =============================================================================
# 实验 8：推力线性化（固件里的 sqrt）有没有用
# =============================================================================
def exp8_linearize():
    """同一组 PID，在“低油门（下降）”和“高油门（爬升）”时表现一样吗？"""
    fig, axes = plt.subplots(1, 2, figsize=(10, 4), sharey=True)
    th = qs.hover_throttle()
    for ax, lin, title in [(axes[0], False, "没有推力线性化"), (axes[1], True, "有推力线性化（固件里的 sqrt）")]:
        for k, name, c in [(0.6, "低油门（正在下降）", C2), (1.5, "高油门（正在爬升）", C1)]:
            # 线性化关掉时，油门指令直接就是 PWM，所以要换算成同样的推力
            thr = th * k if lin else np.sqrt(th * k)
            sp = lambda t, thr=thr: dict(roll=np.radians(20) if 0.3 < t < 1.3 else 0, pitch=0, yaw_rate=0, throttle=thr)
            L = qs.run(1.8, sp, gains=dict(thrust_linearize=lin), use_estimator=False, start_alt=5)
            ax.plot(L["t"], deg(L["roll"]), color=c, label=name)
        ax.plot(L["t"], deg(L["sp_roll"]), "--", color=REF, lw=1.2, label="目标")
        ax.set(xlabel="时间 (秒)", title=title)
        ax.legend(loc="upper right", fontsize=8.5)
    axes[0].set_ylabel("横滚角 (度)")
    fig.suptitle("实验 8：推力线性化（推力 ∝ PWM²）——在这架小飞机上影响不大，两边曲线几乎重合", fontweight="bold")
    save(fig, "exp8_linearize.png")


if __name__ == "__main__":
    exp1_pid_terms()
    exp2_kp_sweep()
    exp3_estimator()
    exp4_loop_rate()
    exp5_gust()
    exp8_linearize()
    L = exp7_flight()
    exp7_animation(L)
    exp6_battery_althold()
