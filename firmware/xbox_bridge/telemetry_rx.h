// telemetry_rx.h —— 接收飞机回传的遥测（放在 .h 里是为了避开 Arduino IDE 对 .ino 的自动预处理）
#pragma once
#include <esp_now.h>
#include "protocol.h"

volatile uint32_t lastTeleMs = 0;
TelemetryPacket tele;

static void handleTele(const uint8_t* data, int len) {
  if (len != sizeof(TelemetryPacket)) return;
  TelemetryPacket t;
  memcpy(&t, data, sizeof(t));
  if (t.pair_id != PAIR_ID || t.checksum != calcChecksum(t)) return;
  tele = t;
  lastTeleMs = millis();
}
#if ESP_ARDUINO_VERSION_MAJOR >= 3
static void onRecv(const esp_now_recv_info_t*, const uint8_t* d, int l) { handleTele(d, l); }
#else
static void onRecv(const uint8_t*, const uint8_t* d, int l) { handleTele(d, l); }
#endif

