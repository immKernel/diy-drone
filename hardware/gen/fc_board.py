"""
fc_board.py —— 生成「ESP32-S3 自制飞控板」原理图

运行： python3 fc_board.py   ->  ../drone_fc/drone_fc.kicad_sch
"""
import os
from kisch import Schematic
import lcsc as L

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "drone_fc")
os.makedirs(OUT, exist_ok=True)

R0603 = "Resistor_SMD:R_0603_1608Metric"
C0603 = "Capacitor_SMD:C_0603_1608Metric"
C0805 = "Capacitor_SMD:C_0805_2012Metric"
C1206 = "Capacitor_SMD:C_1206_3216Metric"
SOD123 = "Diode_SMD:D_SOD-123"
LED0603 = "LED_SMD:LED_0603_1608Metric"
BTN = "Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A"

s = Schematic("ESP32-S3 自制小四轴飞控板", "drone_fc", rev="1.1", company="300 元无人机方案",
              comments=("1S 锂电 / 8520 空心杯电机 x4 / MPU6050 / ESP-NOW 遥控",
                        "引脚定义与 firmware/drone_fc/src/config.h 一致"))


def R(ref, val, x, y, a, b, rot=0):
    s.part("Device:R", ref, val, x, y, {"1": a, "2": b}, rot=rot, footprint=R0603, lcsc=L.R0603.get(val))


def C(ref, val, x, y, a, b="GND", fp=C0603, rot=0):
    s.part("Device:C", ref, val, x, y, {"1": a, "2": b}, rot=rot, footprint=fp, lcsc=L.C.get(val))


# =====================================================================
# 1. 电源：USB-C 供电/下载 + 1S 电池 + 自动切换 + 3.3V 稳压
# =====================================================================
s.text("1. 电源：USB 和电池自动切换，AP2112K 稳压 3.3V", 15, 22)
s.box(12, 25, 160, 140)
s.part("Connector:USB_C_Receptacle_USB2.0_16P", "J1", "USB-C", 35, 70,
       {"A4": "VBUS", "B4": "VBUS", "A9": "VBUS", "B9": "VBUS", "A5": "CC1", "B5": "CC2",
        "A6": "USB_CONN_DP", "B6": "USB_CONN_DP", "A7": "USB_CONN_DN", "B7": "USB_CONN_DN",
        "A1": "GND", "A12": "GND", "B1": "GND", "B12": "GND", "S1": "GND"},
       footprint="Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12", lcsc=L.PART["USB-C"])
R("R1", "5.1k", 75, 45, "CC1", "GND")
R("R2", "5.1k", 85, 45, "CC2", "GND")
s.part("Power_Protection:USBLC6-2SC6", "U4", "USBLC6-2SC6", 100, 75,
       {"1": "USB_CONN_DP", "6": "USB_DP", "3": "USB_CONN_DN", "4": "USB_DN", "5": "VBUS", "2": "GND"},
       lcsc=L.PART["USBLC6-2SC6"])
# USB -> 肖特基二极管 -> VSYS
s.part("Device:D_Schottky", "D1", "B5819W", 115, 40, {"A": "VBUS", "K": "VSYS"}, footprint=SOD123, lcsc=L.PART["B5819W"])
# 电池 -> P-MOS（插 USB 时自动断开电池到 VSYS 的通路）
s.part("Connector_Generic:Conn_01x02", "J2", "BAT 1S PH2.0", 25, 120, {"1": "VBAT", "2": "GND"},
       footprint="Connector_JST:JST_PH_S2B-PH-SM4-TB_1x02-1MP_P2.00mm_Horizontal", lcsc=L.PART["PH2.0"])
s.part("Transistor_FET:AO3401A", "Q5", "AO3401A", 130, 70, {"G": "VBUS", "D": "VBAT", "S": "VSYS"}, lcsc=L.PART["AO3401A"])
R("R3", "100k", 130, 95, "VBUS", "GND")
C("C1", "47uF 6.3V", 55, 120, "VBAT", fp=C1206)
C("C2", "47uF 6.3V", 68, 120, "VBAT", fp=C1206)
C("C3", "10uF", 95, 120, "VSYS", fp=C0805)
s.part("Regulator_Linear:AP2112K-3.3", "U3", "AP2112K-3.3", 125, 118,
       {"VIN": "VSYS", "EN": "VSYS", "GND": "GND", "VOUT": "+3V3"}, lcsc=L.PART["AP2112K-3.3"])
C("C4", "10uF", 150, 120, "+3V3", fp=C0805)

# =====================================================================
# 2. 主控：ESP32-S3-WROOM-1（带 WiFi/蓝牙，自带 USB）
# =====================================================================
s.text("2. 主控 ESP32-S3-WROOM-1-N8R2", 175, 22)
s.box(172, 25, 300, 190)
s.part("RF_Module:ESP32-S3-WROOM-1", "U1", "ESP32-S3-WROOM-1-N8R2", 235, 105,
       {"3V3": "+3V3", "1": "GND", "40": "GND", "41": "GND", "EN": "EN",
        "IO0": "BOOT", "IO1": "VBAT_SENSE",
        "IO4": "M1_PWM", "IO5": "M2_PWM", "IO6": "M3_PWM", "IO7": "M4_PWM",
        "IO8": "SDA", "IO9": "SCL", "IO10": "IMU_INT",
        "IO11": "EXP_IO11", "IO12": "EXP_IO12",
        "IO15": "LED_R", "IO16": "LED_G", "IO17": "EXP_TX", "IO18": "EXP_RX",
        "IO19": "USB_DN", "IO20": "USB_DP"}, lcsc=L.PART["ESP32-S3-WROOM-1-N8R2"])
C("C5", "10uF", 185, 165, "+3V3", fp=C0805)
C("C6", "100nF", 195, 165, "+3V3")
R("R4", "10k", 210, 165, "+3V3", "EN")
C("C7", "1uF", 222, 165, "EN")
s.part("Switch:SW_Push", "SW1", "RESET", 245, 168, {"1": "EN", "2": "GND"}, footprint=BTN, lcsc=L.PART["TS-1187A"])
R("R5", "10k", 265, 165, "+3V3", "BOOT")
s.part("Switch:SW_Push", "SW2", "BOOT", 283, 168, {"1": "BOOT", "2": "GND"}, footprint=BTN, lcsc=L.PART["TS-1187A"])

# =====================================================================
# 3. 姿态传感器：MPU6050（陀螺仪 + 加速度计）
# =====================================================================
s.text("3. 姿态传感器 MPU6050（I2C 地址 0x68）", 315, 22)
s.box(312, 25, 410, 140)
s.part("Sensor_Motion:MPU-6050", "U2", "MPU-6050", 355, 80,
       {"VDD": "+3V3", "VLOGIC": "+3V3", "GND": "GND", "AD0": "GND", "FSYNC": "GND", "CLKIN": "GND",
        "REGOUT": "IMU_REGOUT", "CPOUT": "IMU_CPOUT", "SDA": "SDA", "SCL": "SCL", "INT": "IMU_INT"},
       lcsc=L.PART["MPU-6050"])
C("C8", "100nF", 330, 122, "IMU_REGOUT")
C("C9", "2.2nF", 342, 122, "IMU_CPOUT")
C("C10", "100nF", 354, 122, "+3V3")
C("C11", "10nF", 366, 122, "+3V3")
R("R6", "4.7k", 382, 122, "+3V3", "SDA")
R("R7", "4.7k", 396, 122, "+3V3", "SCL")

# =====================================================================
# 4. 电机驱动 x4：N-MOS 低边开关 + 续流二极管
# =====================================================================
s.text("4. 电机驱动 x4（AO3400A 低边开关，PWM 19.5kHz，SS34 续流，电机线直接焊在焊盘上）", 15, 152)
s.box(12, 155, 160, 285)
for i, (bx, by) in enumerate([(25, 175), (90, 175), (25, 235), (90, 235)]):
    n = i + 1
    R(f"R{10 + n}", "47", bx, by + 12, f"M{n}_PWM", f"M{n}_G", rot=90)
    R(f"R{20 + n}", "10k", bx + 12, by + 25, f"M{n}_G", "GND")
    s.part("Transistor_FET:AO3400A", f"Q{n}", "AO3400A", bx + 25, by + 12,
           {"G": f"M{n}_G", "S": "GND", "D": f"M{n}_NEG"}, lcsc=L.PART["AO3400A"])
    s.part("Device:D_Schottky", f"D{10 + n}", "SS34", bx + 40, by - 2, {"K": "VBAT", "A": f"M{n}_NEG"},
           footprint="Diode_SMD:D_SMA", rot=90, lcsc=L.PART["SS34"])
    s.part("Connector_Generic:Conn_01x02", f"J{10 + n}", f"电机 M{n} 焊盘", bx + 50, by + 12,
           {"1": "VBAT", "2": f"M{n}_NEG"}, footprint="drone:MotorPads_1x02_SMD")

# =====================================================================
# 5. 杂项：电池电压检测、指示灯、扩展口、安装孔
# =====================================================================
s.text("5. 电压检测 / 指示灯 / 扩展口", 175, 202)
s.box(172, 205, 410, 285)
R("R8", "100k", 185, 230, "VBAT", "VBAT_SENSE")
R("R9", "100k", 197, 230, "VBAT_SENSE", "GND")
C("C12", "100nF", 209, 230, "VBAT_SENSE")
R("R10", "1k", 230, 230, "LED_R", "LED_R_A")
s.part("Device:LED", "D2", "红", 245, 250, {"A": "LED_R_A", "K": "GND"}, footprint=LED0603, rot=90, lcsc=L.PART["LED_R"])
R("R30", "1k", 265, 230, "LED_G", "LED_G_A")
s.part("Device:LED", "D3", "绿", 280, 250, {"A": "LED_G_A", "K": "GND"}, footprint=LED0603, rot=90, lcsc=L.PART["LED_G"])
s.part("Connector_Generic:Conn_02x04_Odd_Even", "J7", "扩展口", 335, 225,
       {"1": "+3V3", "2": "GND", "3": "SDA", "4": "SCL", "5": "EXP_TX", "6": "EXP_RX", "7": "EXP_IO11",
        "8": "EXP_IO12"}, footprint="Connector_PinHeader_2.54mm:PinHeader_2x04_P2.54mm_Vertical")
# 测试点：拿到板子先量这几个点（见 docs/01 的“逐步上电检查”）
for i, (net, xx) in enumerate([("VBAT", 185), ("VSYS", 197), ("+3V3", 209), ("GND", 221)]):
    s.part("Connector:TestPoint", f"TP{i + 1}", net, xx, 268, {"1": net}, footprint="TestPoint:TestPoint_Pad_D1.5mm")
for i in range(4):
    s.part("Mechanical:MountingHole", f"H{i + 1}", "M2", 360 + 10 * i, 250, {},
           footprint="MountingHole:MountingHole_2.2mm_M2")

if __name__ == "__main__":
    s.save(os.path.join(OUT, "drone_fc.kicad_sch"))
    import json
    json.dump(s.parts, open(os.path.join(OUT, "parts.json"), "w"), ensure_ascii=False, indent=1)
