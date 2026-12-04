// config.h —— 所有“可以改的数字”都在这里
#pragma once

// ============ 引脚（和 hardware/ 里的原理图、接线图一致）============
// 开发板方案（ESP32-S3-DevKitC + GY-521 模块）和自制 PCB 方案用同一套引脚
#define PIN_SDA        8     // MPU6050 SDA
#define PIN_SCL        9     // MPU6050 SCL
#define PIN_IMU_INT    10    // MPU6050 INT（本固件暂不使用，预留）
#define PIN_M1         4     // 右后  顺时针 CW
#define PIN_M2         5     // 右前  逆时针 CCW
#define PIN_M3         6     // 左后  逆时针 CCW
#define PIN_M4         7     // 左前  顺时针 CW
#define PIN_VBAT       1     // 电池电压检测（经过 100k/100k 分压）
#define PIN_LED_RED    15
#define PIN_LED_GREEN  16

// ============ 电机 PWM ============
#define MOTOR_PWM_FREQ  19500   // Hz，空心杯电机常用 16k~32k，人耳听不到
#define MOTOR_PWM_BITS  12      // 分辨率 0~4095

// ============ 控制循环 ============
#define LOOP_HZ         500     // 主循环频率（仿真实验 4 说明了为什么不能太低）

// ============ PID 参数（单位：弧度、弧度/秒；和 sim/quadsim.py 完全一致）============
// 调参顺序：先调角速度环（RATE），再调角度环（ANGLE）。详见 docs/ 里的调参指南
#define ANGLE_KP        6.0f
#define RATE_RP_KP      0.020f
#define RATE_RP_KI      0.15f
#define RATE_RP_KD      0.0006f
#define RATE_YAW_KP     0.040f
#define RATE_YAW_KI     0.10f
#define RATE_YAW_KD     0.0f

// ============ 摇杆手感 ============
#define MAX_ANGLE_DEG   30.0f   // 自稳模式：摇杆打满时飞机倾斜的角度
#define MAX_RATE_DPS    300.0f  // 特技模式：摇杆打满时的翻转速度（度/秒）
#define MAX_YAW_DPS     180.0f  // 偏航最大速度

// ============ 安全 ============
#define FAILSAFE_MS        300    // 超过这么久没收到遥控信号 -> 进入失控保护
#define FAILSAFE_LAND_MS   3000   // 失控保护期间缓慢降落多久后彻底停机
#define CRASH_ANGLE_DEG    70.0f  // 倾斜超过这个角度认为炸机了，立刻停电机
#define VBAT_LOW_MV        3400   // 低于此电压：红灯快闪，请马上降落
#define VBAT_CRIT_MV       3200   // 低于此电压：强制慢慢降落（保护电池）
#define VBAT_DIVIDER       2.0f   // 分压比（100k + 100k）
#define IDLE_THROTTLE      0.05f  // 解锁后怠速（让你知道它已经解锁了！）
