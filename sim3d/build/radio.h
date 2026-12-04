// radio.h —— ESP-NOW 接收遥控指令、回传遥测
#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include "protocol.h"

namespace radio {

volatile bool gotPacket = false;
RcPacket latest;                 // 最新一包遥控数据
volatile uint32_t lastRxMs = 0;  // 最后一次收到的时间
uint8_t peerMac[6] = {0};
bool peerAdded = false;
uint16_t lastSeq = 0;
uint32_t rxCount = 0, lostCount = 0;
portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;

static void handle(const uint8_t* mac, const uint8_t* data, int len) {
  if (len != sizeof(RcPacket)) return;
  RcPacket p;
  memcpy(&p, data, sizeof(p));
  if (p.pair_id != PAIR_ID || p.checksum != calcChecksum(p)) return;
  portENTER_CRITICAL_ISR(&mux);
  if (rxCount > 0) {
    uint16_t gap = (uint16_t)(p.seq - lastSeq);
    if (gap > 1 && gap < 100) lostCount += gap - 1;
  }
  lastSeq = p.seq;
  rxCount++;
  latest = p;
  lastRxMs = millis();
  gotPacket = true;
  memcpy(peerMac, mac, 6);
  portEXIT_CRITICAL_ISR(&mux);
}

#if ESP_ARDUINO_VERSION_MAJOR >= 3
static void onRecv(const esp_now_recv_info_t* info, const uint8_t* data, int len) { handle(info->src_addr, data, len); }
#else
static void onRecv(const uint8_t* mac, const uint8_t* data, int len) { handle(mac, data, len); }
#endif

bool begin() {
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  esp_wifi_set_channel(WIFI_CHANNEL, WIFI_SECOND_CHAN_NONE);
  if (esp_now_init() != ESP_OK) return false;
  esp_now_register_recv_cb(onRecv);
  return true;
}

RcPacket get() {
  portENTER_CRITICAL(&mux);
  RcPacket p = latest;
  portEXIT_CRITICAL(&mux);
  return p;
}

uint8_t linkQuality() {
  static uint32_t lastRx = 0, lastLost = 0;
  static uint8_t q = 0;
  uint32_t rx = rxCount - lastRx, lost = lostCount - lastLost;
  lastRx = rxCount;
  lastLost = lostCount;
  if (rx + lost > 0) q = (uint8_t)(100 * rx / (rx + lost));
  return q;
}

void sendTelemetry(const TelemetryPacket& t) {
  if (millis() - lastRxMs > 1000) return;  // 没有遥控器就不发
  if (!peerAdded) {
    esp_now_peer_info_t peer = {};
    memcpy(peer.peer_addr, peerMac, 6);
    peer.channel = WIFI_CHANNEL;
    peer.encrypt = false;
    if (esp_now_add_peer(&peer) == ESP_OK) peerAdded = true;
  }
  esp_now_send(peerMac, (const uint8_t*)&t, sizeof(t));
}

}  // namespace radio
