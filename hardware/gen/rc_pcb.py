"""
rc_pcb.py —— 遥控器 PCB（110 x 60 mm）
两个摇杆模块用直角排针插在 J3/J4 上，平躺在左右两块空白区域（虚线框）上方，用 M3 铜柱垫高固定。
OLED 屏插在 J5 上，盖在中间。
运行： /usr/bin/python3 rc_pcb.py --route
"""
import os
import sys
import kipcb

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "remote")
PCB = os.path.join(OUT, "remote.kicad_pcb")
OUTLINE = (100, 100, 210, 160, 4)

P = {
    "U1": (155, 106.75, 0),
    "C5": (141.4, 103.4, 90), "C6": (143.6, 103.4, 90), "R4": (143.6, 107.6, 90), "C7": (141.4, 107.6, 90),
    "R5": (166.6, 116.5, 90),
    "SW1": (123.5, 105.2, 0, "B"), "SW2": (183, 106, 0, "B"),
    # 摇杆接口（直角排针）
    "J3": (114.92, 119.5, 90), "J4": (185.08, 119.5, 90),
    "C20": (144, 122, 0), "C21": (144, 124.4, 0), "C22": (166, 122, 0), "C23": (166, 124.4, 0),
    # 按键
    "SW3": (110.5, 108.5, 0), "SW4": (193, 108.5, 0),
    # OLED
    "J5": (151.19, 127, 90), "R6": (150, 131.4, 0), "R7": (160, 131.4, 0),
    # 蜂鸣器 / LED
    "BZ1": (130.5, 113.5, 0), "Q6": (139, 122, 0), "R13": (139, 125.6, 0),
    "D2": (171, 113, 0), "R10": (171, 115.6, 0),
    # 电压检测
    "R8": (171, 120, 0), "R9": (171, 122.4, 0), "C12": (171, 124.8, 0),
    # USB / 充电 / 电源
    "J1": (155, 156.3, 0), "R1": (148.4, 149.6, 90), "R2": (161.6, 149.6, 90), "U4": (155, 147.4, 0),
    "U5": (143, 145, 0), "C13": (143, 141, 0), "C14": (143, 149, 0), "R11": (139, 145, 90), "R12": (136.6, 141, 0),
    "D4": (136.6, 138.5, 0),
    "J2": (130, 154.9, 0),
    "D1": (167, 142, 0), "Q5": (167, 146, 0), "R3": (170.6, 146, 90), "SW5": (178, 157.2, 0),
    "C3": (172, 151, 0), "U3": (167, 151.4, 0), "C4": (167, 155, 0),
    # 安装孔（四角）
    "TP1": (126, 146, 0, "B"), "TP2": (172, 140, 0, "B"), "TP3": (163, 140, 0, "B"), "TP4": (130, 146, 0, "B"),
    "H1": (104.5, 155.5, 0), "H2": (205.5, 155.5, 0), "H3": (104.5, 104.5, 0), "H4": (205.5, 104.5, 0),
}

# v1.1：v1.0 因脚本 bug 电源线全是 0.2mm；现在按电流分级（充电 500mA、ESP32 峰值 ~400mA）
CLASSES = {
    "chg": (0.6, ["VBAT", "VSYS", "VSW"]),
    "pwr": (0.3, ["VBUS", "+3V3", "GND"]),   # 要进 USB-C 细焊盘，先 0.3，布完再自动加宽
}

if __name__ == "__main__":
    board, fps = kipcb.build(os.path.join(OUT, "parts.json"), P, OUTLINE, PCB, title="ESP32-S3 自制遥控器 v1.1",
                             keepouts=[(144, 100, 166, 101.4)])
    print("重叠:", [b for b in kipcb.overlaps(board) if "U1" not in b])
    if "--route" in sys.argv:
        import pcbnew
        kipcb.fix_small_drills(board)
        pcbnew.SaveBoard(PCB, board)
        board = kipcb.autoroute(PCB, CLASSES, passes=60)
        kipcb.stitch_vias(board, OUTLINE, pitch=4.0, avoid=[(144, 100, 166, 101.5)])
        kipcb.add_gnd_pour(board, OUTLINE, full=True)
        print("未连接:", kipcb.report_unrouted(board))
        pcbnew.SaveBoard(PCB, board)
