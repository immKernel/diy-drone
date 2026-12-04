// remote —— 自制遥控器固件（ESP32-S3 + 两个摇杆 + 按键 + 0.96 寸 OLED）
//
// 操作方式（“美国手”，大多数人用的）：
//   左摇杆 上下 = 油门       左摇杆 左右 = 偏航（原地转圈）
//   右摇杆 上下 = 俯仰（前后） 右摇杆 左右 = 横滚（左右平移）
//
//   ARM 键  ：按一下解锁 / 再按一下上锁（必须油门在最低才能解锁）
//   MODE 键 ：切换 自稳 / 特技 模式（新手一直用自稳！）
//   长按 MODE 3 秒：让飞机校准加速度计（飞机要放在水平桌面上）
//
// 注意：便宜的摇杆模块上下都会自动回中。油门那一根（左摇杆）建议把上下方向的
// 回中弹簧拆掉（或者买“油门不回中”的摇杆），不然一松手油门就跑到 50%。
// 不想拆的话，把下面 THROTTLE_SPRING 改成 1，固件会把“回中位置”当作 0 油门。
#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <Wire.h>
#include <U8g2lib.h>
#include "protocol.h"

// ============ 引脚（与 hardware/remote 原理图一致）============
#define PIN_THR   1    // 左摇杆 Y（ADC1_CH0）
#define PIN_YAW   2    // 左摇杆 X
#define PIN_PITCH 4    // 右摇杆 Y
#define PIN_ROLL  5    // 右摇杆 X
#define PIN_BTN_ARM   6
#define PIN_BTN_MODE  7
#define PIN_BTN_L     15   // 左摇杆按下（预留）
#define PIN_BTN_R     16   // 右摇杆按下（预留）
#define PIN_VBAT  8        // 遥控器电池（100k/100k 分压）
#define PIN_SDA   10       // OLED
#define PIN_SCL   11
#define PIN_LED   13
#define PIN_BUZZ  14

// ============ 手感设置 ============
#define THROTTLE_SPRING 0      // 1 = 油门摇杆会回中（不拆弹簧）
#define DEADBAND 40            // 摇杆中间的死区（0~2047 中的多少）
#define EXPO 0.35f             // 指数曲线：越大中间越“钝”，新手更好控制
#define INVERT_THR   0         // 如果推上去油门反而变小，把对应的改成 1
#define INVERT_YAW   0
#define INVERT_PITCH 0
#define INVERT_ROLL  0

U8G2_SSD1306_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);
int center[4] = {2048, 2048, 2048, 2048};   // 开机校准得到的中点
int axisPins[4] = {PIN_THR, PIN_YAW, PIN_PITCH, PIN_ROLL};
bool armed = false, acro = false, calibReq = false;
uint16_t seq = 0;
volatile uint32_t lastTeleMs = 0;
TelemetryPacket tele;
uint8_t bcast[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
float myVbat = 4.0f;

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

// 把 ADC 读数(0~4095) 变成 -1000~1000，带死区和指数曲线
int16_t shapeStick(int raw, int c, bool invert) {
  int d = raw - c;
  if (abs(d) < DEADBAND) d = 0;
  float x = d > 0 ? (float)(d - DEADBAND) / (4095 - c - DEADBAND) : (float)(d + DEADBAND) / (c - DEADBAND);
  if (d == 0) x = 0;
  x = constrain(x, -1.0f, 1.0f);
  x = (1 - EXPO) * x + EXPO * x * x * x;     // expo 曲线
  if (invert) x = -x;
  return (int16_t)(x * 1000);
}

uint16_t readThrottle() {
  int raw = analogRead(PIN_THR);
  if (INVERT_THR) raw = 4095 - raw;
#if THROTTLE_SPRING
  int c = INVERT_THR ? 4095 - center[0] : center[0];
  float x = (float)(raw - c - DEADBAND) / (4095 - c - DEADBAND);   // 回中 = 0，推满 = 1
#else
  float x = (float)(raw - 150) / (4095 - 300);                     // 两端各留一点余量
#endif
  return (uint16_t)(constrain(x, 0.0f, 1.0f) * 1000);
}

void beep(int ms) {
  digitalWrite(PIN_BUZZ, HIGH);
  delay(ms);
  digitalWrite(PIN_BUZZ, LOW);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BTN_ARM, INPUT_PULLUP);
  pinMode(PIN_BTN_MODE, INPUT_PULLUP);
  pinMode(PIN_BTN_L, INPUT_PULLUP);
  pinMode(PIN_BTN_R, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BUZZ, OUTPUT);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);   // 0~3.3V 量程

  Wire.begin(PIN_SDA, PIN_SCL);
  oled.begin();
  oled.setFont(u8g2_font_6x12_tf);
  oled.clearBuffer();
  oled.drawStr(0, 12, "ESP32 RC");
  oled.drawStr(0, 30, "Calibrating sticks...");
  oled.drawStr(0, 44, "Don't touch!");
  oled.sendBuffer();

  // 开机时摇杆在中间，读 64 次取平均作为中点
  delay(300);
  for (int a = 0; a < 4; a++) {
    long s = 0;
    for (int i = 0; i < 64; i++) s += analogRead(axisPins[a]);
    center[a] = s / 64;
  }

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  esp_wifi_set_channel(WIFI_CHANNEL, WIFI_SECOND_CHAN_NONE);
  esp_wifi_set_max_tx_power(80);    // 最大发射功率 20dBm
  if (esp_now_init() != ESP_OK) Serial.println("ESP-NOW init failed");
  esp_now_register_recv_cb(onRecv);
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, bcast, 6);
  peer.channel = WIFI_CHANNEL;
  esp_now_add_peer(&peer);
  beep(80);
}

void loop() {
  static uint32_t nextMs = millis(), lastOled = 0, modePressMs = 0;
  static bool armPrev = true, modePrev = true;
  // 50Hz
  while ((int32_t)(millis() - nextMs) < 0) {}
  nextMs += 20;

  RcPacket p;
  p.pair_id = PAIR_ID;
  p.seq = seq++;
  p.throttle = readThrottle();
  p.yaw = shapeStick(analogRead(PIN_YAW), center[1], INVERT_YAW);
  // 摇杆往前推 = 低头 = 负的俯仰角（飞控约定：抬头为正）
  p.pitch = -shapeStick(analogRead(PIN_PITCH), center[2], INVERT_PITCH);
  p.roll = shapeStick(analogRead(PIN_ROLL), center[3], INVERT_ROLL);

  // ---- 按键 ----
  bool armBtn = digitalRead(PIN_BTN_ARM), modeBtn = digitalRead(PIN_BTN_MODE);
  if (!armBtn && armPrev) {                 // ARM 按下沿
    if (armed) armed = false;
    else if (p.throttle < 50) armed = true;
    else { beep(30); delay(60); beep(30); } // 油门不在最低，拒绝解锁
  }
  if (!modeBtn && modePrev) modePressMs = millis();
  if (modeBtn && !modePrev) {               // MODE 松开
    if (millis() - modePressMs < 1000) acro = !acro;
  }
  calibReq = !modeBtn && !armed && millis() - modePressMs > 3000;
  armPrev = armBtn;
  modePrev = modeBtn;

  p.flags = (armed ? RC_FLAG_ARM : 0) | (acro ? RC_FLAG_ACRO : 0) | (calibReq ? RC_FLAG_CALIB_ACC : 0);
  p.checksum = calcChecksum(p);
  esp_now_send(bcast, (uint8_t*)&p, sizeof(p));

  // ---- 状态提示 ----
  bool linkOk = millis() - lastTeleMs < 500;
  digitalWrite(PIN_LED, armed ? HIGH : ((millis() / 500) % 2));
  if (linkOk && tele.vbat_mv < 3400 && (millis() / 250) % 4 == 0) digitalWrite(PIN_BUZZ, HIGH);  // 飞机低电压报警
  else digitalWrite(PIN_BUZZ, LOW);

  // ---- OLED（10Hz 刷新）----
  if (millis() - lastOled > 100) {
    lastOled = millis();
    myVbat = analogReadMilliVolts(PIN_VBAT) * 2 / 1000.0f;
    char buf[32];
    oled.clearBuffer();
    oled.drawStr(0, 10, armed ? "ARMED" : "SAFE");
    oled.drawStr(48, 10, acro ? "ACRO" : "ANGLE");
    snprintf(buf, sizeof(buf), "RC %.2fV", myVbat);
    oled.drawStr(84, 10, buf);
    if (linkOk) {
      snprintf(buf, sizeof(buf), "Drone %.2fV  LQ %d%%", tele.vbat_mv / 1000.0f, tele.link_quality);
      oled.drawStr(0, 24, buf);
      snprintf(buf, sizeof(buf), "R%6.1f P%6.1f", tele.roll_cd / 100.0f, tele.pitch_cd / 100.0f);
      oled.drawStr(0, 36, buf);
    } else {
      oled.drawStr(0, 24, "No telemetry");
    }
    // 油门条
    oled.drawFrame(0, 44, 128, 8);
    oled.drawBox(0, 44, p.throttle * 128 / 1000, 8);
    snprintf(buf, sizeof(buf), "Y%5d P%5d R%5d", p.yaw, p.pitch, p.roll);
    oled.drawStr(0, 63, buf);
    if (calibReq) oled.drawStr(70, 36, "CAL ACC");
    oled.sendBuffer();
  }
}
