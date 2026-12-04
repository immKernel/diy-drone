"""
run.py —— 跑 ngspice 电路仿真并出图（对应飞控板/遥控器板的原理图）

  python3 run.py

需要：ngspice（sudo apt install ngspice）、numpy、matplotlib
输出：../figs/spice_*.png，以及 out/ 下的网表和原始数据
"""
import os, subprocess
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
FIGS = os.path.join(HERE, "..", "figs")
os.makedirs(OUT, exist_ok=True)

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
C1, C2, C3 = "#257de0", "#f47230", "#00b894"
REF = "#191919"


def spice(template, name, **params):
    """把模板里的 {KEY} 换成参数，跑 ngspice，返回 (t, [信号...])"""
    src = open(os.path.join(HERE, template), encoding="utf-8").read()
    data = os.path.join(OUT, name + ".txt")
    params["OUT"] = data
    for k, v in params.items():
        src = src.replace("{" + k + "}", str(v))
    cir = os.path.join(OUT, name + ".cir")
    open(cir, "w", encoding="utf-8").write(src.replace(".include models.lib", ".include " + os.path.join(HERE, "models.lib")))
    r = subprocess.run(["ngspice", "-b", cir], capture_output=True, text=True, cwd=OUT)
    if not os.path.exists(data):
        raise RuntimeError(r.stdout[-2000:] + r.stderr[-2000:])
    a = np.loadtxt(data)
    return a[:, 0], [a[:, 2 * i + 1] for i in range(a.shape[1] // 2)]


# ---------------------------------------------------------------------------
def motor():
    common = dict(F="19.5k", DUTY=0.5, STEP="2n", TSTOP="3.2m", TSTART="3.0m")
    t, (vg, vd, im, vb, ib) = spice("motor_driver.cir.in", "motor_diode", DIODE="", **common)
    t2, (vg2, vd2, im2, vb2, ib2) = spice("motor_driver.cir.in", "motor_nodiode", DIODE="*", **common)
    us = (t - t[0]) * 1e6
    us2 = (t2 - t2[0]) * 1e6
    fig, ax = plt.subplots(3, 2, figsize=(11, 7.6), sharex="col")
    for col, (u, g, d, i, title) in enumerate([(us, vg, vd, im, "有续流二极管 D11（原理图的设计）"),
                                              (us2, vg2, vd2, im2, "去掉续流二极管（错误示范）")]):
        ax[0, col].plot(u, g, color=C1)
        ax[0, col].set_ylabel("栅极电压 (V)")
        ax[0, col].set_title(title)
        ax[1, col].plot(u, d, color=C2)
        ax[1, col].set_ylabel("MOS 管漏极电压 (V)")
        ax[1, col].axhline(30, color="#d63c3c", ls="--", lw=1)
        ax[1, col].text(u[-1], 30, "AO3400A 耐压 30V ", color="#d63c3c", ha="right", va="bottom", fontsize=9)
        ax[1, col].set_ylim(-1, 34)
        ax[2, col].plot(u, i, color=C3)
        ax[2, col].set_ylabel("电机电流 (A)")
        ax[2, col].set_xlabel("时间 (µs)")
    ax[1, 0].annotate(f"关断时被二极管钳在 {vd.max():.1f}V", xy=(us[np.argmax(vd)], vd.max()), xytext=(60, 20), fontsize=9,
                      arrowprops=dict(arrowstyle="->", color="#666"))
    ax[1, 1].annotate(f"每次关断都冲到 {vd2.max():.0f}V（雪崩击穿）", xy=(us2[np.argmax(vd2)], vd2.max()), xytext=(60, 22), fontsize=9,
                      arrowprops=dict(arrowstyle="->", color="#666"))
    ax[2, 0].set_ylim(0, max(im.max(), im2.max()) * 1.2)
    ax[2, 1].set_ylim(0, max(im.max(), im2.max()) * 1.2)
    fig.suptitle("电路仿真 1：电机驱动 MOS 管（19.5kHz PWM，占空比 50%）", fontweight="bold")
    fig.tight_layout()
    fig.savefig(os.path.join(FIGS, "spice1_motor_driver.png"))
    plt.close(fig)
    # 关断瞬间放大
    edge = np.argmax(np.diff(vg) < -0.05)
    t_edge = t[edge]
    res = dict(vd_max_diode=vd.max(), vd_max_nodiode=vd2.max(), i_avg=im.mean(), i_ripple=im.max() - im.min())
    # 雪崩能量：没二极管时，每次关断电感能量 ½LI² 都要 MOS 管吸收
    L = 30e-6
    res["e_per_edge_uJ"] = 0.5 * L * im2.max() ** 2 * 1e6
    res["p_aval_mW"] = res["e_per_edge_uJ"] * 1e-6 * 19500 * 1e3
    # 不同 PWM 频率下的电流纹波
    ripple = {}
    for f, step, tstop, tstart in [("1k", "200n", "40m", "36m"), ("4k", "50n", "12m", "11m"), ("19.5k", "5n", "3.2m", "3.0m")]:
        tt, (g, d, i, b, ib_) = spice("motor_driver.cir.in", "motor_f" + f, F=f, DUTY=0.5, STEP=step, TSTOP=tstop, TSTART=tstart, DIODE="")
        ripple[f] = (tt - tt[0], i)
    fig, ax = plt.subplots(1, 3, figsize=(11, 3.4), sharey=True)
    for k, (f, (tt, i)) in enumerate(ripple.items()):
        ax[k].plot(tt * 1e3, i, color=[C2, C1, C3][k])
        ax[k].set_title(f"PWM {f}Hz：纹波 {i.max() - i.min():.2f}A")
        ax[k].set_xlabel("时间 (ms)")
    ax[0].set_ylabel("电机电流 (A)")
    fig.suptitle("电路仿真 2：为什么 PWM 用 19.5kHz（同样 50% 油门，电流纹波越小，电机越安静、越不发热）", fontweight="bold")
    fig.tight_layout()
    fig.savefig(os.path.join(FIGS, "spice2_pwm_freq.png"))
    plt.close(fig)
    res["ripple"] = {f: float(i.max() - i.min()) for f, (tt, i) in ripple.items()}
    return res


def power():
    cases = [("满电新电池（4.10V，内阻 60mΩ）", 4.10, 0.06, C1), ("快没电（3.55V，内阻 60mΩ）", 3.55, 0.06, C3),
             ("快没电 + 老电池（3.55V，内阻 300mΩ）", 3.55, 0.30, C2)]
    fig, ax = plt.subplots(2, 1, figsize=(10, 6.6), sharex=True)
    res = {}
    for k, (label, voc, rint, c) in enumerate(cases):
        t, (vb, v33, iesp) = spice("power_rail.cir.in", f"power{k}", VOC=voc, RINT=rint)
        ax[0].plot(t * 1e3, vb, color=c, label=label)
        ax[1].plot(t * 1e3, v33, color=c, label=label)
        res[label] = dict(vbat_min=float(vb.min()), v33_min=float(v33.min()))
    ax[1].axhline(2.7, color="#d63c3c", ls="--", lw=1)
    ax[1].text(45, 2.64, "ESP32 欠压复位 ≈2.7V（默认档位，可配置）", color="#d63c3c", ha="left", va="top", fontsize=9)
    ax[1].axhline(3.0, color="#999", ls=":", lw=1)
    ax[1].text(45, 2.96, "ESP32 推荐最低 3.0V", color="#777", ha="left", va="top", fontsize=9)
    ax[0].set_ylabel("电池电压 VBAT (V)")
    ax[1].set_ylabel("3.3V 电源轨 (V)")
    ax[1].set_xlabel("时间 (ms)：5ms 开始猛推油门，30ms 内电机电流 1A → 7A")
    ax[0].legend(loc="lower left", fontsize=9)
    ax[0].axvspan(5, 35, color="#f6f6f6", zorder=0)
    ax[1].axvspan(5, 35, color="#f6f6f6", zorder=0)
    ax[1].set_ylim(1.0, 3.5)
    fig.suptitle("电路仿真 3：猛推油门时，电池和 3.3V 稳压会不会“掉下去”", fontweight="bold")
    fig.tight_layout()
    fig.savefig(os.path.join(FIGS, "spice3_power_rail.png"))
    plt.close(fig)
    return res


def charger():
    fig, ax = plt.subplots(3, 1, figsize=(10, 7.6), sharex=True)
    res = {}
    for label, theta, c in [("理想（不考虑芯片发热）", 1, C1), ("考虑芯片发热（SOT-23-5，θJA≈230°C/W）", 230, C2)]:
        t, (vb, ich, tj, soc) = spice("charger.cir.in", f"charge_{theta}", THETA=theta)
        m = t / 60
        ax[0].plot(m, vb, color=c, label=label)
        ax[1].plot(m, ich * 1000, color=c, label=label)
        ax[2].plot(m, tj, color=c, label=label)
        done = np.argmax(ich < 1e-3) if (ich < 1e-3).any() else len(ich) - 1
        res[label] = dict(minutes=float(m[done]), i_start=float(ich[2] * 1000), tj_max=float(tj.max()))
    ax[0].axhline(4.2, color=REF, ls="--", lw=1)
    ax[0].set_ylabel("电池电压 (V)")
    ax[1].set_ylabel("充电电流 (mA)")
    ax[2].set_ylabel("芯片温度 (°C)")
    ax[2].axhline(110, color="#d63c3c", ls="--", lw=1)
    ax[2].text(30, 104, "热调节 ≈110°C（手册只给曲线，这是估计值；150°C 会热关断）", color="#d63c3c", fontsize=9, va="top")
    ax[2].set_xlabel("时间 (分钟)")
    ax[0].legend(loc="lower right", fontsize=9)
    ax[1].text(20, 455, "恒流 500mA", fontsize=10, color=C1, va="top")
    ax[1].text(52, 250, "恒压：电流慢慢变小", fontsize=10)
    fig.suptitle("电路仿真 4：遥控器 MCP73831 给 500mAh 电池充电（Rprog=2k → 设定 500mA）", fontweight="bold")
    fig.tight_layout()
    fig.savefig(os.path.join(FIGS, "spice4_charger.png"))
    plt.close(fig)
    return res


if __name__ == "__main__":
    import json
    r = {"motor": motor(), "power": power(), "charger": charger()}
    print(json.dumps(r, ensure_ascii=False, indent=1))
    json.dump(r, open(os.path.join(OUT, "results.json"), "w"), ensure_ascii=False, indent=1)
