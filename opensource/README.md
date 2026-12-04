# 热门开源小四轴：直接复刻用的官方链接

这些是立创开源广场上人气最高、适合新手自己焊的 ESP32 小四轴。下面的链接都在 2026-12-04 打开核对过；人气数字是当天立创工程页上显示的（浏览 / 点赞 / 收藏 / 评论）。

**为什么不把它们的原理图、PCB 直接拷进本仓库**：三个工程的硬件都写了"未经作者授权，禁止转载"（E1 Mini 和耀坤是 CC BY-NC-SA 4.0，火龙果是 GPL 3.0）。琛光的固件许可证还另加了商业限制和品牌保留条款。所以这里只放官方链接，下载请去原工程页，那里的版本也一直是最新的。

## 🥇 琛光 E1 Mini（第一台最推荐）

| | |
|---|---|
| 立创工程页（原理图 / PCB / BOM / 附件里的物料清单和预编译固件） | <https://oshwhub.com/songge8/project_qqqyfdkm> |
| 人气 | 13.5 万 / 348 / 926 / 180 |
| 固件源码 | <https://github.com/songge8/CF-Drone>（GPL v3 + 琛光附加条款，Arduino 工程） |
| 官方文档站（快速上手、常见问题、固件下载） | <http://docs.cherglowtech.com/e-series/e1-mini> |
| 在线元件位置图（焊接时对照） | <https://pcbbom.cherglowtech.com/pcb/E1MiniV1.3Y> |
| B 站 | 组装教程 <https://www.bilibili.com/video/BV12vsX6xEDa/> · 网页遥控 <https://www.bilibili.com/video/BV1GSsd6CEZ2/> · 漂移处理 <https://www.bilibili.com/video/BV1Jisd6pE64/> |
| 开源协议 | 硬件 CC BY-NC-SA 4.0 |
| 复刻成本 | 工程页写约 45 元，实际买下来约 80~95 元（起购量 + 运费） |

本仓库配套：[11 复刻指南与下单清单](../docs/11_琛光E1Mini复刻指南与下单清单.md)、[12 周日动手日程表](../docs/12_周日动手日程表.md)、[14 焊接与上电排错手册](../docs/14_焊接与上电排错手册.md)、[焊接网页](https://immkernel.github.io/diy-drone/solder/)、[电赛模拟赛题仿真](https://immkernel.github.io/diy-drone/nuedc_sim/)（仿真的就是 E1 Mini）。

## 🥈 微辣火龙果 ESP32 迷你无人机（复刻人数最多）

| | |
|---|---|
| 立创工程页 | <https://oshwhub.com/malagis/esp32-mini-plane> |
| 人气 | 10.7 万 / 387 / 1100 / 202 |
| 固件 | Flix：<https://github.com/okalachev/flix>（国外开源飞控，2.0 版 PCB 也适配了耀坤飞控和 ESP-FC） |
| 开源协议 | GPL 3.0 |
| 复刻成本 | 工程页写约 70 元 |

注意：2.0 版 PCB 的电机引脚和 V1.4 以前不兼容，要按工程页说明改 Flix 引脚再编译。

## 🥉 耀坤无人机 立创 ESP32-S3 版（资料最细，一块板刷 4 套固件）

| | |
|---|---|
| 立创工程页 | <https://oshwhub.com/lindahe/project_sulkgarf> |
| 人气 | 5.5 千 / 40 / 54 / 4（项目新，复刻反馈还少） |
| 四套固件总入口 | <https://github.com/YaoKunS/ESP32-Quadcopter> |
| 耀坤自研飞控（推荐先刷，GPL v3） | <https://github.com/YaoKunS/ESP32-Drone> |
| Flix 耀坤整理版（QGC / 手柄） | <https://github.com/YaoKunS/flix> |
| ESP-FC 耀坤整理版（Betaflight / ELRS） | <https://github.com/YaoKunS/esp-fc> |
| 乐鑫 ESP-Drone 耀坤整理版（激光定高 + 光流悬停） | <https://github.com/YaoKunS/ESP-Drone> |
| B 站 33 分钟完整教程 | BV1Cyx467EfT（作者空间 <https://space.bilibili.com/3707011699050767>） |
| 开源协议 | 硬件 CC BY-NC-SA 4.0 |
| 复刻成本 | 约 80 元 |

本仓库配套：[09 耀坤 ESP32 四轴复刻指南](../docs/09_耀坤ESP32四轴复刻指南.md)。

## 更多对比

另外两个 STM32 / 8051 方案（要焊 48 脚芯片，难一档）和完整对比表见 [10 口碑好的开源小四轴对比](../docs/10_口碑好的开源小四轴对比.md)。
