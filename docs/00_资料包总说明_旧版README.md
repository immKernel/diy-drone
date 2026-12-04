# 自制无人机资料包（300 / 600 / 900 元三档）

生成日期：2026-11-30

## 从哪开始看
1. `docs/01_300元方案_自制ESP32飞控.md` —— 主线：配件清单、原理、组装、烧录、首飞、调参
2. `docs/05_安全与法规.md` —— **动手前必看**
3. `docs/03_仿真实验说明.md` + `figs/` —— 8 个仿真实验的结果图和解释
4. `docs/02_600元与900元方案.md` —— 用现成飞控（Betaflight / INAV / ArduPilot）
5. `docs/04_学习路线与升级路线.md` —— 8 周学习计划和以后怎么升级
6. **3D 飞行模拟器**（网页，见总览页顶部链接；源码 `sim3d/`）—— 真实飞控固件编译成 WebAssembly，在浏览器里用手柄/键盘/手机飞
7. **电赛模拟赛题 3D 仿真**（网页，源码 `nuedc_sim/`）—— 在 4×3 米方格场地里让 E1 Mini 自己跑 docs/13 的模拟题：一键起飞、蛇形巡查、识别 AprilTag 包裹、返航降落、投放、派小车；指令表和位置控制器都能在网页里直接改
7b. **MSPM0 电赛小车入门课**（网页 https://claude.ai/artifact/QoZg3aUxKuEtmKX1Lfyqzv ，源码 `mspm0/course/`）—— 8 章 88 页：选板与 CCS/SysConfig/Keil、PWM 与 TB6612、编码器测速、速度环/位置环 PID、8 路灰度巡线、陀螺仪航向环、串口接视觉模块、完整跑 2024H 四个任务；浏览器内小车仿真、调参台、小测和 DriverLib C 代码
8. `docs/06_电路仿真说明.md` —— ngspice 电路仿真：电机驱动、电源轨、充电
8. `docs/07_设计评审报告.md` —— **rev1.1 严格评审**：发现了什么问题、怎么改的、改前改后对比

## 文件夹
```
drone/
├── docs/                     说明文档 + wiring/ 接线图（含画图脚本）
├── figs/                     仿真结果图（PNG + GIF 动画）
├── sim/                      Python 仿真：quadsim.py（物理模型+飞控算法）、experiments.py
├── mspm0/course/            MSPM0 小车课：mbase.js（小车模型、赛道、2024H 任务机）、m1~m8 各章、build.py（python3 build.py 生成 index.html 并自检）
├── nuedc_sim/                电赛模拟赛题仿真：mission.js（任务机、光流/TOF/相机、航线规划、评分）、app.js（场地和地面站）
├── sim3d/                    3D 飞行模拟器：hal/（假 Arduino）、build.sh（固件→WebAssembly）、web/（网页）
├── sim_circuit/              ngspice 电路仿真：网表模板、器件模型、run.py
├── firmware/
│   ├── common/protocol.h     遥控器和飞机共用的通信协议
│   ├── drone_fc/             飞控固件（PlatformIO 工程）
│   ├── remote/               自制遥控器固件（PlatformIO 工程）
│   └── xbox_bridge/          Xbox 手柄中转固件（Arduino IDE + Bluepad32）
└── hardware/
    ├── drone_fc/             飞控板：KiCad 工程、原理图 PDF、PCB 预览、production/（嘉立创打样文件）
    ├── remote/               遥控器板：同上
    └── gen/                  生成原理图/PCB 的 Python 脚本
```

## 我验证过的
| 项目 | 结果 |
|---|---|
| 飞控固件 `drone_fc` | 用 ESP32 Arduino 核心 3.0.7 编译通过（ESP32-S3，程序占 73% Flash） |
| 遥控器固件 `remote` | 编译通过（U8g2 2.37.1，占 70%） |
| Xbox 中转 `xbox_bridge` | 用 Bluepad32 核心 4.1.0 编译通过（经典 ESP32，占 85%） |
| 原理图 | KiCad 导出网表，与设计意图逐网络核对，0 处不一致；无悬空单脚网络（KiCad 7 命令行没有 ERC，用这两项代替） |
| PCB（rev1.1） | Freerouting 按电流分线宽布线 + KiCad DRC：飞控板、遥控器板均 0 未连接、0 电气错误（剩丝印重叠等外观提示）；逐网络核对实际线宽（飞控电池线 1.5~2.0mm、电机线 1.0mm）；最小孔 0.3mm 符合嘉立创双层板工艺 |
| 仿真 | 8 个实验全部跑通，图在 `figs/` |
| 3D 模拟器 | 飞控 main.cpp 等原样编译成 wasm（指纹校验一致）；无头浏览器 + Node 里测过：上电校准、解锁、起飞悬停、打杆、失控保护、电机半坏、IMU 断线→炸机锁定、老电池猛推油门→欠压重启 |
| 电路仿真 | ngspice 42 跑通 4 组：续流二极管（rev1.1 的 SS34）有/无、PWM 频率、电源轨跌落、充电曲线（器件模型为估算值） |

## 没法替你验证的
- 真机能不能飞：取决于实际电机、重量、焊接质量，第一次一般要调。
- PCB 打样后的实物：第一版 PCB 有小问题很正常。
- 价格：都是参考价，下单前自己比价。
