// xbox_bridge —— 用 Xbox 无线手柄遥控小四轴
//
//   Xbox 手柄 ──蓝牙──> ESP32（这块板子，15 元左右的开发板就行）──ESP-NOW──> 飞机
//
// 为什么要中转？飞机上的 ESP32 一边跑 500Hz 飞控一边连蓝牙会比较吃力，
// 而且中转板可以放在你手边，信号更稳。中转板直接插电脑 USB 或充电宝供电。
//
// ★ 编译环境（和飞控不同！）：
//   1. 安装 Arduino IDE 2.x
//   2. 文件 -> 首选项 -> 附加开发板管理器网址，填：
//      https://raw.githubusercontent.com/ricardoquesada/esp32-arduino-lib-builder/master/bluepad32_files/package_esp32_bluepad32_index.json
//   3. 开发板管理器搜 "esp32_bluepad32" 安装
//   4. 开发板选 "esp32_bluepad32 -> ESP32 Dev Module"（经典 ESP32 兼容的手柄最多）
//      或 "ESP32S3 Dev Module"（S3 只支持蓝牙 BLE 手柄，Xbox Series X|S 手柄可以）
//   5. 把 ../common/protocol.h 复制到本文件夹，然后上传
//
// ★ 配对：手柄按住顶部的配对键（Xbox 键旁边那个小按钮）直到 Xbox 灯快闪，
//   ESP32 上电后会自动连上，灯常亮即成功。
//
// ★ 按键映射：
//   RT（右扳机）  = 油门（松开 = 0，按到底 = 满油门；很顺手，不用拆弹簧）
//   左摇杆 左右   = 偏航
//   右摇杆        = 俯仰 / 横滚
//   A            = 解锁（需要 RT 完全松开）
//   B            = 上锁（紧急停机！任何时候按 B 电机立刻停）
//   Y            = 切换 自稳 / 特技
//   长按 X 3 秒   = 校准飞机加速度计（飞机放平）
//   低电压时手柄会震动提醒
#include <Bluepad32.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include "protocol.h"
#include "telemetry_rx.h"   // 接收飞机回传的电压等信息

ControllerPtr pad = nullptr;
uint8_t bcast[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
bool armed = false, acro = false;
uint16_t seq = 0;

void onConnected(ControllerPtr c) {
  if (!pad) {
    pad = c;
    Serial.printf("手柄已连接: %s\n", c->getModelName().c_str());
    c->playDualRumble(0, 300, 0x80, 0x40);   // 震一下表示连上了
  }
}

void onDisconnected(ControllerPtr c) {
  if (pad == c) {
    pad = nullptr;
    armed = false;     // 手柄断开：停止发包，飞机 300ms 后自动进入失控保护
    Serial.println("手柄断开！");
  }
}

// Xbox 摇杆范围 -512 ~ 511，带死区 + expo，输出 -1000 ~ 1000
int16_t shape(int v) {
  const int DB = 40;
  if (abs(v) < DB) return 0;
  float x = (v > 0 ? v - DB : v + DB) / (512.0f - DB);
  x = constrain(x, -1.0f, 1.0f);
  x = 0.65f * x + 0.35f * x * x * x;
  return (int16_t)(x * 1000);
}

void setup() {
  Serial.begin(115200);
  BP32.setup(&onConnected, &onDisconnected);
  BP32.forgetBluetoothKeys();     // 每次上电重新配对，避免连到别人的手柄

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  esp_wifi_set_channel(WIFI_CHANNEL, WIFI_SECOND_CHAN_NONE);
  esp_now_init();
  esp_now_register_recv_cb(onRecv);
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, bcast, 6);
  peer.channel = WIFI_CHANNEL;
  esp_now_add_peer(&peer);
  Serial.println("等待 Xbox 手柄配对……");
}

void loop() {
  static uint32_t nextMs = millis(), xPressMs = 0, lastRumble = 0;
  static bool aPrev = false, yPrev = false, xPrev = false;
  BP32.update();
  if ((int32_t)(millis() - nextMs) < 0) return;
  nextMs += 20;   // 50Hz
  if (!pad || !pad->isConnected()) return;   // 没手柄就不发，让飞机进失控保护

  RcPacket p;
  p.pair_id = PAIR_ID;
  p.seq = seq++;
  p.throttle = (uint16_t)constrain(pad->throttle() * 1000 / 1023, 0, 1000);   // RT 0~1023
  p.yaw = shape(pad->axisX());
  p.roll = shape(pad->axisRX());
  p.pitch = shape(pad->axisRY());   // 摇杆往前推 axisRY 为负 -> 俯仰为负 = 低头前进

  bool a = pad->a(), b = pad->b(), y = pad->y(), x = pad->x();
  if (a && !aPrev && p.throttle < 50) armed = true;
  if (b) armed = false;
  if (y && !yPrev) acro = !acro;
  if (x && !xPrev) xPressMs = millis();
  bool calib = x && !armed && millis() - xPressMs > 3000;
  aPrev = a; yPrev = y; xPrev = x;

  p.flags = (armed ? RC_FLAG_ARM : 0) | (acro ? RC_FLAG_ACRO : 0) | (calib ? RC_FLAG_CALIB_ACC : 0);
  p.checksum = calcChecksum(p);
  esp_now_send(bcast, (uint8_t*)&p, sizeof(p));

  // 飞机低电压：手柄每 2 秒震一下
  if (millis() - lastTeleMs < 500 && tele.vbat_mv < 3400 && millis() - lastRumble > 2000) {
    lastRumble = millis();
    pad->playDualRumble(0, 250, 0x80, 0x80);
  }
}
