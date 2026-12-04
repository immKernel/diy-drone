# sim3d —— 3D 飞行模拟器（真实固件 + 物理模型）

在线版：见总览页顶部“打开 3D 飞行模拟器”。手机、电脑都能开。

## 它是怎么做的

```
firmware/drone_fc/src/*.cpp/.h（一行不改） + hal/（假 Arduino）
          │  clang --target=wasm32-wasi   （build.sh）
          ▼
      web/fw.wasm   ←— 飞控：main.cpp 的 setup()/loop()、Mahony、PID、混控、状态机、失控保护、串口命令行
          │  hal_* 函数调用
          ▼
      web/sim.js    ←— “真实世界”：45g 刚体、空心杯电机、1S 电池 + 内阻、AP2112K 掉压、ESP32 欠压复位、
                       虚拟 MPU6050（寄存器级：量程、量化、98Hz 低通、噪声随振动变大、零偏温漂）、
                       ESP-NOW 信道（延迟、丢包）、虚拟遥控器（逻辑照抄 xbox_bridge）、Flash（浏览器 localStorage）
          ▼
      web/app.js    ←— three.js 画面、Xbox 手柄（Gamepad API）/ 键盘 / 手机摇杆、仪表、调参、故障注入、串口监视器
```

`web/fw_sources.sha256.txt` 记录了编译用的固件文件指纹，`build.sh` 会检查它和 `firmware/` 里的完全一致。

## 重新编译

```bash
# 需要 clang/wasm-ld（LLVM 15+）和 wasi-sysroot（https://github.com/WebAssembly/wasi-sdk/releases）
WASI_SYSROOT=/path/to/wasi-sysroot bash build.sh
```
改了固件（比如 PID 默认值、失控保护时间）后重新跑一次，网页里就是新固件。

## 本地运行

```bash
cd web && python3 -m http.server 8000   # 然后浏览器打开 http://localhost:8000
```

## 和真机的差别

- 有两个机型可切换（网页“操作”页，或网址末尾加 `#e1` / `#s300`）：
  - **琛光 E1 Mini**（默认）：约 55g、对角轴距约 120mm、8520 + 65mm 桨、1S 600mAh，全部按公开资料**估算**。真机只有自稳，所以定高辅助默认关。飞控仍是本项目固件，不是作者的 CF-Drone 固件。
  - **300 元方案**：和 `sim/quadsim.py` 一致，也是估算，不是实测。
  - 参数在 `web/sim.js` 的 `MODELS` 里。
- “定高辅助”是模拟以后加气压计的效果，真机固件没有这个功能。
- 仿真不了：虚焊、走线干扰、机架共振、桨叶打滑、真实乱流、地面效应。
