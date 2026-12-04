"""
rc_board.py —— 生成「ESP32-S3 自制遥控器」原理图
摇杆用现成的 PS2 摇杆模块（KY-023 那种，2 元一个），通过排针插到板子上，焊接最简单。
运行： python3 rc_board.py   ->  ../remote/remote.kicad_sch
"""
import os
from kisch import Schematic
import lcsc as L

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "remote")
os.makedirs(OUT, exist_ok=True)

R0603 = "Resistor_SMD:R_0603_1608Metric"
C0603 = "Capacitor_SMD:C_0603_1608Metric"
C0805 = "Capacitor_SMD:C_0805_2012Metric"
SOD123 = "Diode_SMD:D_SOD-123"
LED0603 = "LED_SMD:LED_0603_1608Metric"
BTN_SMD = "Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A"
BTN_THT = "Button_Switch_THT:SW_PUSH_6mm_H5mm"

s = Schematic("ESP32-S3 自制遥控器", "remote", rev="1.1", company="300 元无人机方案",
              comments=("ESP-NOW 2.4GHz / 两个 PS2 摇杆模块 / 0.96 寸 OLED / 1S 锂电 + USB 充电",
                        "引脚定义与 firmware/remote/src/main.cpp 一致"))


def R(ref, val, x, y, a, b, rot=0):
    s.part("Device:R", ref, val, x, y, {"1": a, "2": b}, rot=rot, footprint=R0603, lcsc=L.R0603.get(val))


def C(ref, val, x, y, a, b="GND", fp=C0603, rot=0):
    s.part("Device:C", ref, val, x, y, {"1": a, "2": b}, rot=rot, footprint=fp, lcsc=L.C.get(val))


# 1. USB + 充电 + 电源切换 + 稳压 -------------------------------------------------
s.text("1. USB-C 充电/下载 + MCP73831 充电 + 3.3V 稳压", 15, 22)
s.box(12, 25, 170, 150)
s.part("Connector:USB_C_Receptacle_USB2.0_16P", "J1", "USB-C", 35, 70,
       {"A4": "VBUS", "B4": "VBUS", "A9": "VBUS", "B9": "VBUS", "A5": "CC1", "B5": "CC2",
        "A6": "USB_CONN_DP", "B6": "USB_CONN_DP", "A7": "USB_CONN_DN", "B7": "USB_CONN_DN",
        "A1": "GND", "A12": "GND", "B1": "GND", "B12": "GND", "S1": "GND"},
       footprint="Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12", lcsc=L.PART["USB-C"])
R("R1", "5.1k", 75, 45, "CC1", "GND")
R("R2", "5.1k", 85, 45, "CC2", "GND")
s.part("Power_Protection:USBLC6-2SC6", "U4", "USBLC6-2SC6", 100, 75,
       {"1": "USB_CONN_DP", "6": "USB_DP", "3": "USB_CONN_DN", "4": "USB_DN", "5": "VBUS", "2": "GND"}, lcsc=L.PART["USBLC6-2SC6"])
s.part("Battery_Management:MCP73831-2-OT", "U5", "MCP73831（充电 500mA）", 60, 120,
       {"V_{DD}": "VBUS", "V_{SS}": "GND", "V_{BAT}": "VBAT", "PROG": "CHG_PROG", "STAT": "CHG_STAT"}, lcsc=L.PART["MCP73831"])
C("C13", "4.7uF", 30, 120, "VBUS", fp=C0805)
C("C14", "4.7uF", 85, 125, "VBAT", fp=C0805)
R("R11", "2k", 75, 140, "CHG_PROG", "GND")
R("R12", "1k", 40, 140, "VBUS", "CHG_LED_A")
s.part("Device:LED", "D4", "充电（红）", 25, 140, {"A": "CHG_LED_A", "K": "CHG_STAT"}, footprint=LED0603, rot=180, lcsc=L.PART["LED_R"])
s.part("Connector_Generic:Conn_01x02", "J2", "电池 PH2.0", 100, 125, {"1": "VBAT", "2": "GND"},
       footprint="Connector_JST:JST_PH_S2B-PH-SM4-TB_1x02-1MP_P2.00mm_Horizontal", lcsc=L.PART["PH2.0"])
s.part("Device:D_Schottky", "D1", "B5819W", 130, 40, {"A": "VBUS", "K": "VSYS"}, footprint=SOD123, lcsc=L.PART["B5819W"])
s.part("Transistor_FET:AO3401A", "Q5", "AO3401A", 140, 75, {"G": "VBUS", "D": "VBAT", "S": "VSYS"}, lcsc=L.PART["AO3401A"])
R("R3", "100k", 125, 95, "VBUS", "GND")
s.part("Switch:SW_SPDT", "SW5", "电源开关", 120, 125, {"B": "VSYS", "A": "VSW"},
       footprint="Button_Switch_SMD:SW_SPDT_PCM12")
C("C3", "10uF", 135, 140, "VSW", fp=C0805)
s.part("Regulator_Linear:AP2112K-3.3", "U3", "AP2112K-3.3", 150, 118,
       {"VIN": "VSW", "EN": "VSW", "GND": "GND", "VOUT": "+3V3"}, lcsc=L.PART["AP2112K-3.3"])
C("C4", "10uF", 162, 140, "+3V3", fp=C0805)

# 2. 主控 ------------------------------------------------------------------------
s.text("2. 主控 ESP32-S3-WROOM-1-N8R2", 185, 22)
s.box(182, 25, 300, 190)
s.part("RF_Module:ESP32-S3-WROOM-1", "U1", "ESP32-S3-WROOM-1-N8R2", 240, 105,
       {"3V3": "+3V3", "1": "GND", "40": "GND", "41": "GND", "EN": "EN", "IO0": "BOOT",
        "IO1": "STICK_THR", "IO2": "STICK_YAW", "IO4": "STICK_PITCH", "IO5": "STICK_ROLL",
        "IO6": "BTN_ARM", "IO7": "BTN_MODE", "IO15": "BTN_L", "IO16": "BTN_R",
        "IO8": "VBAT_SENSE", "IO10": "OLED_SDA", "IO11": "OLED_SCL", "IO13": "LED", "IO14": "BUZZ",
        "IO19": "USB_DN", "IO20": "USB_DP"}, lcsc=L.PART["ESP32-S3-WROOM-1-N8R2"])
C("C5", "10uF", 195, 165, "+3V3", fp=C0805)
C("C6", "100nF", 205, 165, "+3V3")
R("R4", "10k", 218, 165, "+3V3", "EN")
C("C7", "1uF", 230, 165, "EN")
s.part("Switch:SW_Push", "SW1", "RESET", 250, 168, {"1": "EN", "2": "GND"}, footprint=BTN_SMD, lcsc=L.PART["TS-1187A"])
R("R5", "10k", 268, 165, "+3V3", "BOOT")
s.part("Switch:SW_Push", "SW2", "BOOT", 285, 168, {"1": "BOOT", "2": "GND"}, footprint=BTN_SMD, lcsc=L.PART["TS-1187A"])

# 3. 摇杆 + 按键 -----------------------------------------------------------------
s.text("3. 摇杆模块接口 + 按键（按键用内部上拉）", 315, 22)
s.box(312, 25, 410, 150)
s.part("Connector_Generic:Conn_01x05", "J3", "左摇杆（油门/偏航）", 335, 55,
       {"1": "GND", "2": "+3V3", "3": "STICK_YAW", "4": "STICK_THR", "5": "BTN_L"},
       footprint="Connector_PinSocket_2.54mm:PinSocket_1x05_P2.54mm_Vertical")
s.part("Connector_Generic:Conn_01x05", "J4", "右摇杆（横滚/俯仰）", 385, 55,
       {"1": "GND", "2": "+3V3", "3": "STICK_ROLL", "4": "STICK_PITCH", "5": "BTN_R"},
       footprint="Connector_PinSocket_2.54mm:PinSocket_1x05_P2.54mm_Vertical")
for i, (sig, xx) in enumerate([("STICK_THR", 330), ("STICK_YAW", 345), ("STICK_PITCH", 360), ("STICK_ROLL", 375)]):
    C(f"C{20 + i}", "100nF", xx, 90, sig)
s.part("Switch:SW_Push", "SW3", "ARM 解锁", 335, 125, {"1": "BTN_ARM", "2": "GND"}, footprint=BTN_THT)
s.part("Switch:SW_Push", "SW4", "MODE 模式", 385, 125, {"1": "BTN_MODE", "2": "GND"}, footprint=BTN_THT)

# 4. 显示 / 提示 / 电压检测 --------------------------------------------------------
s.text("4. OLED / 蜂鸣器 / 指示灯 / 电压检测", 15, 202)
s.box(12, 205, 300, 285)
s.part("Connector_Generic:Conn_01x04", "J5", "0.96 寸 OLED（I2C）", 35, 240,
       {"1": "GND", "2": "+3V3", "3": "OLED_SCL", "4": "OLED_SDA"},
       footprint="Connector_PinSocket_2.54mm:PinSocket_1x04_P2.54mm_Vertical")
R("R6", "4.7k", 65, 235, "+3V3", "OLED_SDA")
R("R7", "4.7k", 77, 235, "+3V3", "OLED_SCL")
R("R13", "1k", 105, 240, "BUZZ", "BUZZ_B", rot=90)
s.part("Transistor_BJT:MMBT3904", "Q6", "MMBT3904", 125, 240, {"B": "BUZZ_B", "E": "GND", "C": "BUZZ_K"}, lcsc=L.PART["MMBT3904"])
s.part("Device:Buzzer", "BZ1", "有源蜂鸣器 3V", 145, 228, {"+": "+3V3", "-": "BUZZ_K"},
       footprint="Buzzer_Beeper:Buzzer_12x9.5RM7.6")
R("R10", "1k", 175, 235, "LED", "LED_A")
s.part("Device:LED", "D2", "蓝", 190, 255, {"A": "LED_A", "K": "GND"}, footprint=LED0603, rot=90, lcsc=L.PART["LED_B"])
R("R8", "100k", 215, 235, "VBAT", "VBAT_SENSE")
R("R9", "100k", 228, 235, "VBAT_SENSE", "GND")
C("C12", "100nF", 241, 235, "VBAT_SENSE")
# 测试点（背面）：拿到板子先量这几个点
for i, net in enumerate(["VBAT", "VSW", "+3V3", "GND"]):
    s.part("Connector:TestPoint", f"TP{i + 1}", net, 200 + 12 * i, 250, {"1": net}, footprint="TestPoint:TestPoint_Pad_D1.5mm")
for i in range(4):
    s.part("Mechanical:MountingHole", f"H{i + 1}", "M3", 260 + 10 * i, 265, {},
           footprint="MountingHole:MountingHole_3.2mm_M3")

if __name__ == "__main__":
    s.save(os.path.join(OUT, "remote.kicad_sch"))
    import json
    json.dump(s.parts, open(os.path.join(OUT, "parts.json"), "w"), ensure_ascii=False, indent=1)
