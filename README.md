# 自制无人机全套资料（diy-drone）

一台 ESP32 小四轴从"为什么能飞"到"焊出来、飞起来、去打电赛"的全部资料：交互式课程网页、仿真、飞控固件、KiCad 电路板、文档和博客。

> 网页版直接点下面的链接就能打开（GitHub Pages，手机电脑都行），不用下载。
> 博客（12 篇连载）在另一个仓库：<https://immkernel.github.io/drone/>

---

## ⭐ 想直接复刻热门开源无人机？从这里开始

不想从零设计、只想照着现成的热门开源方案焊一台能飞的，看这一节。完整的官方链接、协议和注意事项在 [opensource/README.md](opensource/README.md)。

| 推荐 | 开源方案 | 官方工程页 | 固件源码 | 本仓库的复刻指南 |
|---|---|---|---|---|
| 🥇 第一台首选 | **琛光 E1 Mini**（ESP32，手机网页就能飞，约 45 元料） | [立创开源](https://oshwhub.com/songge8/project_qqqyfdkm)（926 收藏） | [songge8/CF-Drone](https://github.com/songge8/CF-Drone) | [docs/11 复刻指南与下单清单](docs/11_琛光E1Mini复刻指南与下单清单.md) → [docs/12 动手日程](docs/12_周日动手日程表.md) → [docs/14 焊接排错](docs/14_焊接与上电排错手册.md) |
| 🥈 复刻人数最多 | **微辣火龙果 ESP32 迷你无人机** | [立创开源](https://oshwhub.com/malagis/esp32-mini-plane)（1100 收藏） | [okalachev/flix](https://github.com/okalachev/flix) | [docs/10 对比](docs/10_口碑好的开源小四轴对比.md) |
| 🥉 资料最细 | **耀坤无人机 ESP32-S3 版**（一块板刷 4 套固件，可光流悬停） | [立创开源](https://oshwhub.com/lindahe/project_sulkgarf) | [YaoKunS/ESP32-Quadcopter](https://github.com/YaoKunS/ESP32-Quadcopter) | [docs/09 复刻指南](docs/09_耀坤ESP32四轴复刻指南.md) |

还没决定买哪台：先看 [docs/08 第一台入门方案](docs/08_第一台入门方案.md) 和 [docs/10 五个开源小四轴对比](docs/10_口碑好的开源小四轴对比.md)。

> 这三个项目的原理图和 PCB 写了"未经作者授权禁止转载"，所以本仓库只放链接，去官方工程页下载。下面"自己设计飞控"那部分（`firmware/`、`hardware/`）才是本仓库原创的 300 元方案。

---

## 一、先看这几个（按推荐顺序）

| # | 入口 | 在线打开 | 是什么 |
|---|---|---|---|
| 0 | `index.html` | [总目录](https://immkernel.github.io/diy-drone/) | 本仓库所有网页的导航页 |
| 1 | `overview/index.html` | [三档方案总览](https://immkernel.github.io/diy-drone/overview/) | 300 / 600 / 900 元三档无人机方案一页看完，含接线图、仿真图 |
| 2 | `docs/05_安全与法规.md` | [GitHub 上看](docs/05_安全与法规.md) | **动手前必看** |
| 3 | `course/index.html` | [飞控，看得见](https://immkernel.github.io/diy-drone/course/) | 主课程：用一台小四轴串起控制原理、传感器、电路等，带交互动画和小测 |
| 4 | `sim3d/web/index.html` | [3D 飞行模拟器](https://immkernel.github.io/diy-drone/sim3d/web/) | 真实飞控固件编译成 WebAssembly，在浏览器里用键盘/手柄/手机飞 |
| 5 | `docs/` | 见下方"文档阅读顺序" | 所有说明文档（Markdown，GitHub 上直接能看） |

## 二、全部网页入口

| 网页 | 在线打开 | 源码在哪 / 怎么重新生成 |
|---|---|---|
| 总目录 | [打开](https://immkernel.github.io/diy-drone/) | `index.html` |
| 三档方案总览 | [打开](https://immkernel.github.io/diy-drone/overview/) | `overview/` |
| 飞控课程《飞控，看得见》 | [打开](https://immkernel.github.io/diy-drone/course/) | `course/`：各章在 `book1~7.js`、`extra.js` 等，`python3 build.py` 合成 `index.html` 并自检 |
| 3D 飞行模拟器 | [打开](https://immkernel.github.io/diy-drone/sim3d/web/) | `sim3d/`：`build.sh` 把 `firmware/drone_fc` 编译成 `web/fw.wasm`，详见 `sim3d/README.md` |
| 电赛控制类训练路线 | [打开](https://immkernel.github.io/diy-drone/nuedc/) | `nuedc/index.html`，对应文档 `docs/13` |
| 电赛基本功课程 | [打开](https://immkernel.github.io/diy-drone/nuedc/course/) | `nuedc/course/`：`t1~t99_*.js` 各章，`python3 build.py` 生成 |
| 电赛模拟赛题 3D 仿真 | [打开](https://immkernel.github.io/diy-drone/nuedc_sim/) | `nuedc_sim/`：`mission.js` 任务机/航线/评分，`app.js` 场地和地面站 |
| MSPM0 电赛小车入门课 | [打开](https://immkernel.github.io/diy-drone/mspm0/course/) | `mspm0/course/`：`m1~m8_*.js` 各章，`mbase.js` 小车模型，`python3 build.py` 生成 |
| 飞行器视觉课程 | [打开](https://immkernel.github.io/diy-drone/vision/course/) | `vision/course/`：`c1~c5_*.js` 各章，`python3 build.py` 生成 |
| 周日焊接与上电排错 | [打开](https://immkernel.github.io/diy-drone/solder/) | `solder/`，对应文档 `docs/14` |

> 带 `.orig` 的文件（`app.orig.js`、`shell.orig.html`）是课程框架的原始模板，`build.py` 会读它们，别删。

## 三、文档阅读顺序（`docs/`）

**刚入门、想先飞起来：**
1. [08 第一台入门方案](docs/08_第一台入门方案.md) —— 买什么、多少钱、怎么飞起来
2. [10 口碑好的开源小四轴对比](docs/10_口碑好的开源小四轴对比.md)
3. [11 琛光 E1 Mini 复刻指南与下单清单](docs/11_琛光E1Mini复刻指南与下单清单.md)
4. [12 周日动手日程表](docs/12_周日动手日程表.md) + [14 焊接与上电排错手册](docs/14_焊接与上电排错手册.md)
5. [09 耀坤 ESP32 四轴复刻指南](docs/09_耀坤ESP32四轴复刻指南.md)（另一条可选路线）

**想自己从零设计飞控（本仓库的固件和电路板）：**
1. [01 300 元方案：自制 ESP32 飞控](docs/01_300元方案_自制ESP32飞控.md) —— 主线：配件、原理、组装、烧录、首飞、调参
2. [05 安全与法规](docs/05_安全与法规.md)
3. [03 仿真实验说明](docs/03_仿真实验说明.md)（配 `figs/` 里的图）
4. [06 电路仿真说明](docs/06_电路仿真说明.md)
5. [07 设计评审报告](docs/07_设计评审报告.md) —— rev1.1 改了什么
6. [02 600 元与 900 元方案](docs/02_600元与900元方案.md) —— 用现成飞控（Betaflight / INAV / ArduPilot）
7. [04 学习路线与升级路线](docs/04_学习路线与升级路线.md)

**准备电赛：** [13 电赛控制类真题与训练计划](docs/13_电赛控制类真题与训练计划.md)，配合上面的电赛网页和 MSPM0 小车课。

`docs/wiring/` 是接线图（PNG）和画图脚本 `wiring.py`。`docs/00_资料包总说明_旧版README.md` 是原来的总说明，里面有"我验证过什么、没法验证什么"的表。

## 四、固件（`firmware/`）

| 文件夹 | 是什么 | 怎么编译 / 烧录 |
|---|---|---|
| `drone_fc/` | 飞控固件（ESP32-S3） | 装 VS Code + PlatformIO 插件 → 打开 `firmware/drone_fc` 文件夹 → USB 连板子 → 点底栏 →（Upload）→ 🔌 串口监视器 115200 |
| `remote/` | 自制遥控器固件 | 同上，打开 `firmware/remote` |
| `xbox_bridge/` | Xbox 手柄转 ESP-NOW 的中转固件（经典 ESP32） | Arduino IDE + Bluepad32 板卡包，打开 `xbox_bridge.ino` |
| `common/protocol.h` | 遥控器和飞机共用的通信协议 | 被上面两个工程通过 `-I../common` 引用，别单独挪走 |

飞控代码结构：`main.cpp`（主循环/状态机）、`imu.h`（MPU6050）、`ahrs.h`（Mahony 姿态解算）、`pid.h`、`motors.h`、`radio.h`（ESP-NOW）、`config.h`（所有可调参数）。

## 五、硬件（`hardware/`）

| 文件夹 | 内容 |
|---|---|
| `drone_fc/` | 飞控板 KiCad 工程（`.kicad_pro` 用 KiCad 打开）、原理图 PDF/PNG、PCB 正反面预览图、DRC 报告 |
| `remote/` | 遥控器板，结构同上 |
| `*/production/` | **嘉立创（JLCPCB）下单用**：`*_gerber.zip` 直接上传打板；要 SMT 贴片就再传 `BOM.csv` + `CPL.csv` |
| `gen/` | 用 Python 生成原理图和 PCB 的脚本（`fc_board.py` / `rc_board.py` 等），以及网表核对、DRC、导出脚本 |

## 六、仿真

| 文件夹 | 内容 | 怎么跑 |
|---|---|---|
| `sim/` | Python 四轴物理模型 + 飞控算法，8 个实验 | `python3 sim/experiments.py`，结果图在 `figs/` |
| `sim_circuit/` | ngspice 电路仿真：电机驱动、PWM 频率、电源轨、充电 | `python3 sim_circuit/run.py`（需装 ngspice），图输出到 `figs/spice*.png`；原始波形数据太大没放进仓库，跑一下就会重新生成 |
| `sim3d/` | 3D 飞行模拟器源码（见上面网页表） | `sim3d/build.sh`（需 clang + wasm32-wasi） |
| `figs/` | 所有仿真结果图和飞行 GIF | — |

## 七、博客（`blog/`）

`blog/posts/01~12.md` 是 12 篇连载的 Markdown 原稿，`blog/tools/build.py` 把它们生成 HTML。已发布在 <https://immkernel.github.io/drone/>（源码仓库 [immKernel/immKernel.github.io](https://github.com/immKernel/immKernel.github.io) 的 `drone/` 目录）。

## 目录总览

```
diy-drone/
├── index.html        网页总目录（GitHub Pages 首页）
├── overview/         三档方案总览网页
├── course/           主课程《飞控，看得见》
├── sim3d/            3D 飞行模拟器（固件→WebAssembly）
├── nuedc/            电赛训练路线网页 + course/ 电赛基本功课程
├── nuedc_sim/        电赛模拟赛题 3D 仿真
├── mspm0/course/     MSPM0 电赛小车课
├── vision/course/    飞行器视觉课
├── solder/           焊接与上电排错网页
├── opensource/       热门开源无人机的官方链接汇总（E1 Mini / 火龙果 / 耀坤）
├── docs/             全部说明文档 + wiring/ 接线图
├── firmware/         飞控 / 遥控器 / Xbox 中转固件
├── hardware/         KiCad 工程 + 嘉立创生产文件 + 生成脚本
├── sim/  sim_circuit/  figs/   仿真代码和结果图
└── blog/             博客原稿和生成脚本
```

价格都是参考价；真机能不能飞取决于实际焊接和调参，第一次一般要调。
