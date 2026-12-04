"""
wiring.py —— 画所有方案的接线图（输出到同目录 PNG）
运行： python3 wiring.py
"""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle
from matplotlib import font_manager

for f in ["WenQuanYi Zen Hei", "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC"]:
    if any(f in x.name for x in font_manager.fontManager.ttflist):
        plt.rcParams["font.family"] = f
        break
plt.rcParams["axes.unicode_minus"] = False
OUT = os.path.dirname(os.path.abspath(__file__))

# 线的颜色约定（和实物杜邦线颜色习惯一致）
COL = {"VBAT": "#d62728", "5V": "#d62728", "3V3": "#f47230", "GND": "#191919", "SIG": "#257de0",
       "I2C_SDA": "#00a888", "I2C_SCL": "#6a4ce2", "PWM": "#257de0", "MOT": "#8c564b", "ANA": "#e24d8b",
       "UART": "#00a888", "BAL": "#999999"}


class Diagram:
    def __init__(self, w, h, title, subtitle=""):
        self.fig, self.ax = plt.subplots(figsize=(w, h))
        self.ax.set_xlim(0, w * 10)
        self.ax.set_ylim(0, h * 10)
        self.ax.invert_yaxis()
        self.ax.axis("off")
        self.ax.set_aspect("equal")
        self.ax.text(5, 6, title, fontsize=16, fontweight="bold", va="top")
        if subtitle:
            self.ax.text(5, 13, subtitle, fontsize=10, color="#666666", va="top")
        self.pins = {}

    def box(self, key, x, y, w, h, title, pins, color="#eef4fc", edge="#257de0", note=None):
        """pins: [(名字, 边 'L'/'R'/'T'/'B', 位置 0~1)]"""
        ax = self.ax
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=2", fc=color, ec=edge, lw=1.6))
        ax.text(x + w / 2, y + 3.2, title, ha="center", va="top", fontsize=10.5, fontweight="bold")
        if note:
            ax.text(x + w / 2, y + h - 1.5, note, ha="center", va="bottom", fontsize=7.5, color="#555555")
        for name, side, t in pins:
            if side == "L":
                px, py, ha, dx = x, y + h * t, "left", 1.2
            elif side == "R":
                px, py, ha, dx = x + w, y + h * t, "right", -1.2
            elif side == "T":
                px, py, ha, dx = x + w * t, y, "center", 0
            else:
                px, py, ha, dx = x + w * t, y + h, "center", 0
            ax.add_patch(Circle((px, py), 0.9, fc="white", ec="#333333", lw=1, zorder=5))
            ty = py + (2.6 if side == "T" else (-1.6 if side == "B" else 0))
            ax.text(px + dx, ty, name, ha=ha, va="center", fontsize=7.8, zorder=6)
            self.pins[(key, name)] = (px, py)

    def wire(self, a, b, kind="SIG", via=None, label=None, lw=2.2, ls="-"):
        """a, b: (元件key, 引脚名)；via: 中间拐点列表 [(x,y)...] 或 'h'/'v' 自动拐一次"""
        p1, p2 = self.pins[a], self.pins[b]
        pts = [p1]
        if via == "h":
            pts.append((p2[0], p1[1]))
        elif via == "v":
            pts.append((p1[0], p2[1]))
        elif via == "hv":
            mx = (p1[0] + p2[0]) / 2
            pts += [(mx, p1[1]), (mx, p2[1])]
        elif via == "vh":
            my = (p1[1] + p2[1]) / 2
            pts += [(p1[0], my), (p2[0], my)]
        elif via:
            pts += via
        pts.append(p2)
        xs, ys = zip(*pts)
        self.ax.plot(xs, ys, color=COL[kind], lw=lw, ls=ls, solid_capstyle="round", zorder=3)
        if label:
            i = len(pts) // 2
            mx, my = (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2
            self.ax.text(mx, my - 1.2, label, fontsize=7.5, color=COL[kind], ha="center", va="bottom",
                         bbox=dict(fc="white", ec="none", pad=0.6), zorder=4)

    def note(self, x, y, text, size=8.5, color="#333333", **kw):
        self.ax.text(x, y, text, fontsize=size, color=color, va="top", **kw)

    def legend(self, x, y, kinds):
        names = {"VBAT": "电池正极", "3V3": "3.3V", "GND": "地 GND", "PWM": "PWM / 信号", "I2C_SDA": "I2C SDA",
                 "I2C_SCL": "I2C SCL", "MOT": "电机线", "ANA": "模拟信号", "UART": "串口", "5V": "5V"}
        for i, k in enumerate(kinds):
            self.ax.plot([x, x + 6], [y + i * 4, y + i * 4], color=COL[k], lw=3)
            self.ax.text(x + 8, y + i * 4, names[k], fontsize=8, va="center")

    def save(self, name):
        self.fig.tight_layout()
        self.fig.savefig(os.path.join(OUT, name), dpi=150, facecolor="white", bbox_inches="tight")
        plt.close(self.fig)
        print("saved", name)


# =============================================================================
# 300 元方案 A：开发板 + 模块（不用画 PCB，洞洞板/飞线就能做）
# =============================================================================
def drone_devboard():
    d = Diagram(20, 15, "300 元方案 · 飞机接线图（开发板版）",
                "ESP32-S3-DevKitC + GY-521(MPU6050) + 4 路 MOS 管电机驱动；引脚与 firmware/drone_fc/src/config.h 一致")
    d.box("bat", 6, 25, 22, 14, "1S 锂电池", [("+", "R", 0.35), ("-", "R", 0.75)], color="#fdeeee", edge="#d62728",
          note="3.7V 500~650mAh PH2.0")
    d.box("ldo", 40, 22, 22, 18, "3.3V 稳压模块", [("IN", "L", 0.35), ("GND", "L", 0.75), ("OUT", "R", 0.4)],
          color="#fff5ec", edge="#f47230", note="ME6211 / HT7333 低压差")
    d.box("esp", 75, 22, 32, 70, "ESP32-S3-DevKitC-1",
          [("3V3", "L", 0.08), ("GND", "L", 0.16), ("GPIO1", "L", 0.30), ("GPIO8", "R", 0.10), ("GPIO9", "R", 0.20),
           ("GPIO4", "L", 0.50), ("GPIO5", "L", 0.60), ("GPIO6", "L", 0.70), ("GPIO7", "L", 0.80),
           ("GPIO15", "R", 0.40), ("GPIO16", "R", 0.50), ("USB", "B", 0.5)],
          note="USB 口接电脑烧录（烧录时拔掉电池）")
    d.box("imu", 125, 22, 26, 26, "GY-521 (MPU6050)",
          [("VCC", "L", 0.2), ("GND", "L", 0.38), ("SCL", "L", 0.56), ("SDA", "L", 0.74)],
          color="#eefaf6", edge="#00a888", note="X 轴箭头朝机头，尽量放中心")
    d.box("led", 125, 55, 26, 16, "指示灯（可选）", [("红+", "L", 0.35), ("绿+", "L", 0.7)], color="#f5f5f5", edge="#999999",
          note="各串 1kΩ 电阻，负极接 GND")
    # 分压
    d.box("div", 40, 48, 22, 18, "电压检测分压", [("VBAT", "L", 0.3), ("中点", "R", 0.5), ("GND", "L", 0.75)],
          color="#f5f5f5", edge="#999999", note="100k + 100k")
    # 电源线
    d.wire(("bat", "+"), ("ldo", "IN"), "VBAT", via="h")
    d.wire(("bat", "-"), ("ldo", "GND"), "GND", via="h")
    d.wire(("ldo", "OUT"), ("esp", "3V3"), "3V3", via="hv")
    d.wire(("ldo", "GND"), ("esp", "GND"), "GND", via=[(68, 35.5), (68, 33.2)])
    d.wire(("bat", "+"), ("div", "VBAT"), "VBAT", via=[(33, 30), (33, 53.4)])
    d.wire(("div", "GND"), ("bat", "-"), "GND", via=[(35, 61.5), (35, 35.5)])
    d.wire(("div", "中点"), ("esp", "GPIO1"), "ANA", via="hv")
    # IMU
    d.wire(("esp", "GPIO8"), ("imu", "SDA"), "I2C_SDA", via=[(113, 29), (113, 41.2)], label="SDA")
    d.wire(("esp", "GPIO9"), ("imu", "SCL"), "I2C_SCL", via=[(117, 36), (117, 36.6)], label="SCL")
    d.wire(("esp", "3V3"), ("imu", "VCC"), "3V3", via=[(72, 27.6), (72, 18), (120, 18), (120, 27.2)])
    d.wire(("esp", "GND"), ("imu", "GND"), "GND", via=[(70, 33.2), (70, 16), (122, 16), (122, 31.9)])
    d.wire(("esp", "GPIO15"), ("led", "红+"), "PWM", via="hv")
    d.wire(("esp", "GPIO16"), ("led", "绿+"), "PWM", via="hv")
    # 电机驱动（4 路相同）
    names = [("M1 右后 CW", "GPIO4"), ("M2 右前 CCW", "GPIO5"), ("M3 左后 CCW", "GPIO6"), ("M4 左前 CW", "GPIO7")]
    for i, (mn, gp) in enumerate(names):
        y = 72 + i * 8.5
        d.box(f"m{i}", 40, y - 3, 22, 6.5, f"驱动 {mn[:2]}", [("G", "R", 0.5)], color="#f6efe9", edge="#8c564b")
        d.wire((f"m{i}", "G"), ("esp", gp), "PWM", via=[(68, y + 0.25), (68 + i * 1.5, y + 0.25),
                                                      (68 + i * 1.5, d.pins[("esp", gp)][1])])
        d.note(6, y - 2, f"{mn}  ←  {gp}", size=8.5)
    # 单路驱动电路细节
    x0, y0 = 6, 112
    d.note(x0, y0 - 3, "> 每一路电机驱动的电路（做 4 份）", size=10, fontweight="bold")
    ax = d.ax
    # 画一个简化示意：GPIO -47Ω- G ; 10k G-GND ; S-GND ; D-电机(-) ; 电机(+)-VBAT ; 二极管反并
    def comp(x, y, w, h, t):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1", fc="white", ec="#333", lw=1.2))
        ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=8.5)
    comp(x0, y0 + 4, 14, 6, "GPIO4~7")
    comp(x0 + 22, y0 + 4, 12, 6, "47Ω")
    comp(x0 + 42, y0 + 2, 18, 10, "AO3400A\nN-MOS")
    comp(x0 + 30, y0 + 18, 12, 6, "10kΩ")
    comp(x0 + 70, y0 - 3, 20, 7, "1N5819 二极管")
    comp(x0 + 70, y0 + 9, 20, 9, "空心杯电机")
    ax.plot([x0 + 14, x0 + 22], [y0 + 7, y0 + 7], color=COL["PWM"], lw=2)
    ax.plot([x0 + 34, x0 + 42], [y0 + 7, y0 + 7], color=COL["PWM"], lw=2)
    ax.text(x0 + 37.8, y0 + 5.5, "G", fontsize=8)
    ax.plot([x0 + 38, x0 + 38, x0 + 36], [y0 + 7, y0 + 18, y0 + 18], color=COL["PWM"], lw=2)
    ax.plot([x0 + 36, x0 + 36, x0 + 56], [y0 + 24, y0 + 28, y0 + 28], color=COL["GND"], lw=2)
    ax.plot([x0 + 51, x0 + 51, x0 + 56], [y0 + 12, y0 + 28, y0 + 28], color=COL["GND"], lw=2)
    ax.text(x0 + 52, y0 + 15, "S", fontsize=8)
    ax.text(x0 + 57, y0 + 28.6, "GND", fontsize=8, va="center")
    ax.plot([x0 + 60, x0 + 66, x0 + 66, x0 + 70], [y0 + 7, y0 + 7, y0 + 15.5, y0 + 15.5], color=COL["MOT"], lw=2)
    ax.text(x0 + 61, y0 + 5.5, "D", fontsize=8)
    ax.text(x0 + 66.5, y0 + 13.8, "电机 -", fontsize=7.5, color=COL["MOT"])
    ax.plot([x0 + 66, x0 + 66, x0 + 70], [y0 + 7, y0 + 0.5, y0 + 0.5], color=COL["MOT"], lw=2)
    ax.text(x0 + 66.5, y0 - 0.5, "阳极", fontsize=7)
    ax.plot([x0 + 90, x0 + 96, x0 + 96, x0 + 90], [y0 + 0.5, y0 + 0.5, y0 + 11.5, y0 + 11.5], color=COL["VBAT"], lw=2)
    ax.text(x0 + 97, y0 + 6, "电池 +\n（阴极、电机 +）", fontsize=7.5, color=COL["VBAT"], va="center")
    d.note(x0 + 108, y0 - 2,
           "要点：\n"
           "· 10kΩ 下拉保证上电瞬间电机不乱转\n"
           "· 二极管吸收电机断电时的反向尖峰，方向别接反\n"
           "  （有白色/灰色圈的一端=阴极=接电池 +）\n"
           "· 电机线：CW 电机通常红蓝线，CCW 通常黑白线，\n"
           "  “彩色/白色”那根接电池 +\n"
           "· 电池 + 和 GND 之间并一个 220µF/6.3V 电容防止\n"
           "  电机启动时电压掉下去导致 ESP32 重启", size=8.3)
    d.legend(165, 60, ["VBAT", "3V3", "GND", "PWM", "I2C_SDA", "I2C_SCL", "ANA", "MOT"])
    d.save("300_drone_wiring.png")


def remote_devboard():
    d = Diagram(17, 11, "300 元方案 · 遥控器接线图（开发板版）",
                "ESP32-S3-DevKitC + 2 个 PS2 摇杆模块 + 0.96 寸 OLED；引脚与 firmware/remote/src/main.cpp 一致")
    d.box("bat", 5, 25, 20, 13, "锂电池", [("+", "R", 0.35), ("-", "R", 0.75)], color="#fdeeee", edge="#d62728",
          note="1S 或 18650")
    d.box("chg", 33, 22, 24, 22, "TP4056 充电板", [("B+", "L", 0.35), ("B-", "L", 0.75), ("OUT+", "R", 0.3),
                                                   ("OUT-", "R", 0.75)], color="#fdeeee", edge="#d62728",
          note="选带保护的(6 脚)款")
    d.box("sw", 64, 18, 14, 10, "拨动开关", [("1", "L", 0.6), ("2", "R", 0.6)], color="#f5f5f5", edge="#999999")
    d.box("ldo", 64, 34, 16, 14, "3.3V 稳压", [("IN", "T", 0.3), ("GND", "L", 0.6), ("OUT", "R", 0.5)],
          color="#fff5ec", edge="#f47230")
    d.box("esp", 90, 18, 30, 66, "ESP32-S3-DevKitC-1",
          [("3V3", "L", 0.1), ("GND", "L", 0.22), ("GPIO1", "R", 0.08), ("GPIO2", "R", 0.16),
           ("GPIO4", "R", 0.28), ("GPIO5", "R", 0.36), ("GPIO6", "L", 0.45), ("GPIO7", "L", 0.53),
           ("GPIO15", "R", 0.48), ("GPIO16", "R", 0.56), ("GPIO10", "L", 0.68), ("GPIO11", "L", 0.76),
           ("GPIO13", "L", 0.86), ("GPIO14", "L", 0.93), ("GPIO8", "R", 0.75)])
    d.box("js1", 132, 14, 26, 22, "左摇杆 模块", [("VRy", "L", 0.25), ("VRx", "L", 0.45), ("SW", "L", 0.65),
                                                ("+5V", "R", 0.3), ("GND", "R", 0.6)], color="#eefaf6", edge="#00a888",
          note="上下=油门 左右=偏航")
    d.box("js2", 132, 42, 26, 22, "右摇杆 模块", [("VRy", "L", 0.25), ("VRx", "L", 0.45), ("SW", "L", 0.65),
                                                ("+5V", "R", 0.3), ("GND", "R", 0.6)], color="#eefaf6", edge="#00a888",
          note="上下=俯仰 左右=横滚")
    d.box("oled", 40, 58, 22, 20, "0.96 寸 OLED", [("SDA", "R", 0.3), ("SCL", "R", 0.5), ("VCC", "L", 0.3),
                                                ("GND", "L", 0.6)], color="#eef4fc", edge="#257de0", note="I2C 4 针")
    d.box("btn", 5, 50, 24, 18, "按键 x2", [("ARM", "R", 0.35), ("MODE", "R", 0.7)], color="#f5f5f5", edge="#999999",
          note="另一脚都接 GND")
    d.box("bz", 40, 82, 22, 12, "有源蜂鸣器模块", [("I/O", "R", 0.5)], color="#f5f5f5", edge="#999999")
    d.box("ld", 70, 86, 14, 8, "LED+1k", [("+", "R", 0.5)], color="#f5f5f5", edge="#999999")
    d.wire(("bat", "+"), ("chg", "B+"), "VBAT", via="h")
    d.wire(("bat", "-"), ("chg", "B-"), "GND", via="h")
    d.wire(("chg", "OUT+"), ("sw", "1"), "VBAT", via="hv")
    d.wire(("sw", "2"), ("ldo", "IN"), "VBAT", via=[(82, 24), (82, 31), (68.8, 31)])
    d.wire(("chg", "OUT-"), ("ldo", "GND"), "GND", via="hv")
    d.wire(("ldo", "OUT"), ("esp", "3V3"), "3V3", via="hv")
    d.wire(("ldo", "GND"), ("esp", "GND"), "GND", via=[(84, 42.4), (84, 32.5)])
    d.wire(("esp", "GPIO1"), ("js1", "VRy"), "ANA", via="hv", label="油门")
    d.wire(("esp", "GPIO2"), ("js1", "VRx"), "ANA", via=[(125, 28.6), (125, 23.9)], label="偏航")
    d.wire(("esp", "GPIO15"), ("js1", "SW"), "PWM", via=[(127, 49.7), (127, 28.3)])
    d.wire(("esp", "GPIO4"), ("js2", "VRy"), "ANA", via=[(124, 36.5), (124, 47.5)], label="俯仰")
    d.wire(("esp", "GPIO5"), ("js2", "VRx"), "ANA", via=[(123, 41.8), (123, 51.9)], label="横滚")
    d.wire(("esp", "GPIO16"), ("js2", "SW"), "PWM", via=[(126, 55), (126, 56.3)])
    d.note(160, 16, "摇杆模块的 +5V 接 3.3V！\n（ESP32 的 ADC 最多 3.3V）", size=8, color="#d62728")
    d.wire(("esp", "GPIO6"), ("btn", "ARM"), "PWM", via="hv")
    d.wire(("esp", "GPIO7"), ("btn", "MODE"), "PWM", via="hv")
    d.wire(("esp", "GPIO10"), ("oled", "SDA"), "I2C_SDA", via="hv")
    d.wire(("esp", "GPIO11"), ("oled", "SCL"), "I2C_SCL", via="hv")
    d.wire(("esp", "GPIO14"), ("bz", "I/O"), "PWM", via="hv")
    d.wire(("esp", "GPIO13"), ("ld", "+"), "PWM", via="hv")
    d.note(132, 70, "电池电压检测：\n电池+ —100k— GPIO8 —100k— GND\n\n电源：OLED、摇杆、蜂鸣器的 VCC\n都接 3.3V，GND 全部连在一起", size=8.5)
    d.legend(5, 100 - 22, ["VBAT", "3V3", "GND", "ANA", "PWM", "I2C_SDA", "I2C_SCL"])
    d.save("300_remote_wiring.png")


# =============================================================================
# 600 元方案：1S 无刷小飞机（Betaflight + ELRS）
# =============================================================================
def tier600():
    d = Diagram(14, 8.5, "600 元方案 · 1S 无刷小四轴接线图",
                "一体化飞控（飞控 + 4 合 1 电调 + ELRS 接收机做在一块板上），只需要焊 4 个电机 + 电池线")
    d.box("fc", 55, 25, 40, 40, "1S AIO 飞控（F4, ELRS 内置）",
          [("M1", "R", 0.82), ("M2", "R", 0.18), ("M3", "L", 0.82), ("M4", "L", 0.18), ("BAT+", "B", 0.4),
           ("BAT-", "B", 0.6), ("USB", "T", 0.5), ("CAM/VTX", "T", 0.85)], note="16x16 或 25.5x25.5 孔距")
    for k, (x, y, t) in {"M4": (12, 18, "M4 左前 CW"), "M2": (110, 18, "M2 右前 CCW"),
                         "M3": (12, 55, "M3 左后 CCW"), "M1": (110, 55, "M1 右后 CW")}.items():
        side = "R" if x < 50 else "L"
        d.box(k, x, y, 26, 14, t, [("3 线", side, 0.5)], color="#f6efe9", edge="#8c564b", note="0802/1102 无刷")
        d.wire((k, "3 线"), ("fc", k), "MOT", via="hv", lw=4)
    d.box("bat", 60, 74, 30, 10, "1S 450mAh 锂电（BT2.0/PH2.0）", [("+", "T", 0.4), ("-", "T", 0.6)],
          color="#fdeeee", edge="#d62728")
    d.wire(("bat", "+"), ("fc", "BAT+"), "VBAT", lw=3)
    d.wire(("bat", "-"), ("fc", "BAT-"), "GND", lw=3)
    d.box("pc", 62, 2, 26, 10, "电脑 Betaflight 配置器", [("USB", "B", 0.5)], color="#eef4fc")
    d.wire(("pc", "USB"), ("fc", "USB"), "SIG", ls="--")
    d.note(100, 4, "可选升级：模拟摄像头+图传一体（C03 等）\n焊到 CAM/VTX 焊盘，配 FPV 眼镜", size=8)
    d.note(5, 75, "电机 3 根线不分顺序，转反了\n在 Betaflight 里软件反向即可\n（无刷电机不需要二极管、MOS 管）", size=8.3)
    d.save("600_wiring.png")


# =============================================================================
# 900 元方案：3 寸 4S + GPS（INAV / ArduPilot）
# =============================================================================
def tier900():
    d = Diagram(15, 9.5, "900 元方案 · 3 寸 4S 带 GPS 接线图",
                "F405 飞控 + 4 合 1 电调叠层（20x20），ELRS 接收机，M10 GPS；跑 INAV（定点/返航/航点）或 ArduPilot")
    d.box("esc", 55, 52, 40, 26, "4 合 1 电调（下层）",
          [("M1", "R", 0.75), ("M2", "R", 0.25), ("M3", "L", 0.75), ("M4", "L", 0.25), ("BAT+", "B", 0.35),
           ("BAT-", "B", 0.65), ("8pin", "T", 0.5)], color="#f6efe9", edge="#8c564b", note="BLHeli_S / Bluejay 30A")
    d.box("fc", 55, 18, 40, 24, "F405 飞控（上层）",
          [("8pin", "B", 0.5), ("UART1 RX/TX", "L", 0.35), ("UART2 RX/TX", "R", 0.35), ("SDA/SCL", "R", 0.75),
           ("5V", "L", 0.75), ("USB", "T", 0.5)], note="内置气压计、黑盒子")
    d.wire(("esc", "8pin"), ("fc", "8pin"), "PWM", lw=3, label="8pin 排线")
    for k, (x, y, t) in {"M4": (12, 50, "M4 左前"), "M2": (112, 50, "M2 右前"),
                         "M3": (12, 72, "M3 左后"), "M1": (112, 72, "M1 右后")}.items():
        side = "R" if x < 50 else "L"
        d.box(k, x, y, 26, 12, t, [("3 线", side, 0.5)], color="#f6efe9", edge="#8c564b", note="1404 3800KV")
        d.wire((k, "3 线"), ("esc", k), "MOT", via="hv", lw=4)
    d.box("rx", 8, 16, 26, 16, "ELRS 2.4G 接收机", [("RX", "R", 0.3), ("TX", "R", 0.5), ("5V/G", "R", 0.75)],
          color="#eefaf6", edge="#00a888", note="EP1/EP2")
    d.wire(("rx", "TX"), ("fc", "UART1 RX/TX"), "UART", via="hv", label="TX→RX, RX→TX")
    d.wire(("rx", "5V/G"), ("fc", "5V"), "5V", via="hv")
    d.box("gps", 112, 14, 28, 22, "M10 GPS + 罗盘", [("TX/RX", "L", 0.3), ("SDA/SCL", "L", 0.62), ("5V/G", "L", 0.85)],
          color="#eef4fc", edge="#257de0", note="装在机架尾部，远离电源线")
    d.wire(("gps", "TX/RX"), ("fc", "UART2 RX/TX"), "UART", via="hv")
    d.wire(("gps", "SDA/SCL"), ("fc", "SDA/SCL"), "I2C_SDA", via="hv")
    d.box("bat", 58, 86, 34, 8, "4S 650~850mAh（XT30）+ 电容 35V 470µF", [("+", "T", 0.35), ("-", "T", 0.65)],
          color="#fdeeee", edge="#d62728")
    d.wire(("bat", "+"), ("esc", "BAT+"), "VBAT", lw=3.5)
    d.wire(("bat", "-"), ("esc", "BAT-"), "GND", lw=3.5)
    d.note(5, 86, "第一次通电务必串“保险丝/冒烟塞”\n（smoke stopper），装桨前用\nBetaflight/INAV 电机页面确认转向", size=8.3,
           color="#d62728")
    d.save("900_wiring.png")


if __name__ == "__main__":
    drone_devboard()
    remote_devboard()
    tier600()
    tier900()
