// glue.cpp —— 把固件的 setup()/loop() 暴露给网页调用，并提供上面假硬件用到的全局对象
#include "Arduino.h"
#include "Wire.h"
#include "WiFi.h"
#include "esp_now.h"
#include "ahrs.h"

SerialPort Serial;
TwoWire Wire;
WiFiClass WiFi;
int g_pinState[64];
esp_now_recv_cb_t g_espnowCb = nullptr;

void setup();
void loop();
extern Mahony ahrs;      // main.cpp 里的姿态解算对象（只读，用来在网页上显示“飞控以为自己是什么姿态”）

#define EXPORT(name) extern "C" __attribute__((export_name(name)))
static uint8_t rxBuf[64];
static uint8_t srcMac[6] = {0x5A, 0x2E, 0, 0, 0, 2};

EXPORT("fw_setup") void fw_setup() { setup(); }
EXPORT("fw_loop") void fw_loop() { loop(); }
EXPORT("fw_serial_push") void fw_serial_push(int c) { Serial.push((char)c); }
EXPORT("fw_rx_buf") uint8_t* fw_rx_buf() { return rxBuf; }
EXPORT("fw_espnow_deliver") void fw_espnow_deliver(int len) {
  if (!g_espnowCb) return;
  esp_now_recv_info_t info = {srcMac, nullptr, nullptr};
  g_espnowCb(&info, rxBuf, len);
}
static float est[3];
EXPORT("fw_attitude") float* fw_attitude() { est[0] = ahrs.roll; est[1] = ahrs.pitch; est[2] = ahrs.yaw; return est; }
// main.cpp 里的两个全局变量（状态机状态、滤波后的电池电压），只读，给网页显示用
extern int state;
extern float vbat;
EXPORT("fw_state") int fw_state() { return state; }
EXPORT("fw_vbat") float fw_vbat() { return vbat; }
