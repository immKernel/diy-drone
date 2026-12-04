// main.cpp —— 300 元自制小四轴飞控主程序
//
// 一次控制循环（每 2ms，500Hz）做的事：
//   1. 读 MPU6050           -> 角速度、加速度
//   2. Mahony 姿态解算        -> 现在飞机歪了多少度
//   3. 读遥控器               -> 你想让它歪多少度、油门多大
//   4. 角度环 P               -> 想要的转动速度
//   5. 角速度环 PID           -> 每个轴要多大力矩
//   6. 混控                   -> 4 个电机分别多少油门
//   7. 安全检查               -> 失控保护 / 炸机保护 / 低电压
//
// 串口命令（Serial Monitor 里输入，回车发送）：
//   help                 显示帮助
//   status               显示姿态、电压、信号
//   plot                 开/关 绘图输出（用 PlatformIO 的 Serial Plotter 或 Arduino 串口绘图器看曲线）
//   calacc               加速度计水平校准（把飞机放在水平桌面上）
//   get                  显示所有 PID 参数
//   set <名字> <数值>      修改参数，例如：set rkp 0.025
//   save                 把参数存进 Flash，下次上电还在
//   motor <1-4> <0-100>  单独测试某个电机（拆掉桨叶再测！）
#include <Arduino.h>
#include <Preferences.h>
#include "config.h"
#include "imu.h"
#include "ahrs.h"
#include "pid.h"
#include "motors.h"
#include "radio.h"

Mpu6050 imu;
Mahony ahrs;
Motors motors;
Preferences prefs;

struct Gains {
  float angleKp = ANGLE_KP;
  float rKp = RATE_RP_KP, rKi = RATE_RP_KI, rKd = RATE_RP_KD;
  float yKp = RATE_YAW_KP, yKi = RATE_YAW_KI, yKd = RATE_YAW_KD;
} gains;

Pid pidRoll(RATE_RP_KP, RATE_RP_KI, RATE_RP_KD, 0.1f, 0.3f);
Pid pidPitch(RATE_RP_KP, RATE_RP_KI, RATE_RP_KD, 0.1f, 0.3f);
Pid pidYaw(RATE_YAW_KP, RATE_YAW_KI, RATE_YAW_KD, 0.1f, 0.2f, 20);

enum State { DISARMED, ARMED, FAILSAFE, CRASHED };
State state = DISARMED;
const char* stateName[] = {"未解锁", "已解锁", "失控保护", "炸机锁定"};

float gyroF[3] = {0};          // 低通后的陀螺仪
float vbat = 4.0f;             // 电池电压 V
uint32_t failsafeStartMs = 0;
float failsafeThrottle = 0;
bool plotOn = false;
int testMotor = -1;
float testDuty = 0;
bool armSwitchWasOn = false;

// ---------------------------------------------------------------------------
void applyGains() {
  pidRoll.kp = pidPitch.kp = gains.rKp;
  pidRoll.ki = pidPitch.ki = gains.rKi;
  pidRoll.kd = pidPitch.kd = gains.rKd;
  pidYaw.kp = gains.yKp;
  pidYaw.ki = gains.yKi;
  pidYaw.kd = gains.yKd;
}

void loadSettings() {
  prefs.begin("fc", true);
  if (prefs.isKey("gains")) prefs.getBytes("gains", &gains, sizeof(gains));
  if (prefs.isKey("accoff")) prefs.getBytes("accoff", imu.accOffset, sizeof(imu.accOffset));
  prefs.end();
  applyGains();
}

void saveSettings() {
  prefs.begin("fc", false);
  prefs.putBytes("gains", &gains, sizeof(gains));
  prefs.putBytes("accoff", imu.accOffset, sizeof(imu.accOffset));
  prefs.end();
}

void resetPids() {
  pidRoll.reset();
  pidPitch.reset();
  pidYaw.reset();
}

float readVbat() {
  uint32_t mv = analogReadMilliVolts(PIN_VBAT);
  return mv * VBAT_DIVIDER / 1000.0f;
}

// LED：绿灯常亮=已解锁；绿灯慢闪=等待解锁；红灯快闪=低电压；红绿交替=失控保护；红灯常亮=炸机锁定/传感器故障
void updateLeds() {
  uint32_t t = millis();
  bool slow = (t / 500) % 2, fast = (t / 100) % 2;
  bool r = false, g = false;
  switch (state) {
    case DISARMED: g = slow; break;
    case ARMED: g = true; break;
    case FAILSAFE: r = slow; g = !slow; break;
    case CRASHED: r = true; break;
  }
  if (vbat * 1000 < VBAT_LOW_MV && state != CRASHED) r = fast;
  digitalWrite(PIN_LED_RED, r);
  digitalWrite(PIN_LED_GREEN, g);
}

// ---------------------------------------------------------------------------
// 串口命令行
void handleSerial() {
  static String line;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c != '\n') {
      line += c;
      continue;
    }
    line.trim();
    if (line == "help") {
      Serial.println("命令: status | plot | calacc | get | set <名字> <值> | save | motor <1-4> <0-100>");
      Serial.println("参数名: akp rkp rki rkd ykp yki ykd");
    } else if (line == "status") {
      Serial.printf("状态=%s 横滚=%.1f 俯仰=%.1f 偏航=%.1f 电压=%.2fV 信号=%d%%\n", stateName[state],
                    degrees(ahrs.roll), degrees(ahrs.pitch), degrees(ahrs.yaw), vbat, radio::linkQuality());
    } else if (line == "plot") {
      plotOn = !plotOn;
    } else if (line == "calacc") {
      if (state == ARMED) Serial.println("请先上锁！");
      else {
        imu.calibrateAccLevel();
        saveSettings();
        Serial.printf("完成：偏移 %.3f %.3f %.3f\n", imu.accOffset[0], imu.accOffset[1], imu.accOffset[2]);
      }
    } else if (line == "get") {
      Serial.printf("akp=%.3f  rkp=%.4f rki=%.4f rkd=%.5f  ykp=%.4f yki=%.4f ykd=%.5f\n", gains.angleKp, gains.rKp,
                    gains.rKi, gains.rKd, gains.yKp, gains.yKi, gains.yKd);
    } else if (line.startsWith("set ")) {
      char name[8];
      float v;
      if (sscanf(line.c_str() + 4, "%7s %f", name, &v) == 2) {
        String n(name);
        if (n == "akp") gains.angleKp = v;
        else if (n == "rkp") gains.rKp = v;
        else if (n == "rki") gains.rKi = v;
        else if (n == "rkd") gains.rKd = v;
        else if (n == "ykp") gains.yKp = v;
        else if (n == "yki") gains.yKi = v;
        else if (n == "ykd") gains.yKd = v;
        else Serial.println("不认识这个参数名");
        applyGains();
        Serial.println("OK（记得 save）");
      }
    } else if (line == "save") {
      saveSettings();
      Serial.println("已保存");
    } else if (line.startsWith("motor ")) {
      int m, pct;
      if (state != DISARMED) Serial.println("请先上锁！");
      else if (sscanf(line.c_str() + 6, "%d %d", &m, &pct) == 2 && m >= 1 && m <= 4) {
        testMotor = (pct > 0) ? m - 1 : -1;
        testDuty = constrain(pct, 0, 100) / 100.0f;
        Serial.printf("电机 M%d -> %d%%（确认桨叶已拆！输入 motor %d 0 停止）\n", m, pct, m);
      }
    } else if (line.length()) {
      Serial.println("未知命令，输入 help");
    }
    line = "";
  }
}

// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  motors.begin();                                  // 第一件事：确保电机是停的
  analogReadResolution(12);
  delay(1500);                                     // 给你时间打开串口监视器
  Serial.println("\n=== ESP32 自制小四轴飞控 ===");

  if (!imu.begin(PIN_SDA, PIN_SCL)) {
    Serial.println("找不到 MPU6050！检查 SDA/SCL 接线和 3.3V 供电");
    digitalWrite(PIN_LED_RED, HIGH);
    while (true) delay(1000);
  }
  loadSettings();
  Serial.println("校准陀螺仪……请保持飞机静止");
  while (!imu.calibrateGyro()) {
    Serial.println("检测到晃动，重新校准");
    digitalWrite(PIN_LED_RED, !digitalRead(PIN_LED_RED));
  }
  digitalWrite(PIN_LED_RED, LOW);
  imu.read();
  ahrs.initFromAcc(imu.acc);

  if (!radio::begin()) Serial.println("ESP-NOW 初始化失败");
  Serial.print("本机 MAC: ");
  Serial.println(WiFi.macAddress());
  Serial.println("就绪。输入 help 查看命令。");
}

// ---------------------------------------------------------------------------
void loop() {
  static uint32_t nextUs = micros();
  static uint32_t loopCount = 0;
  const uint32_t periodUs = 1000000 / LOOP_HZ;
  const float dt = 1.0f / LOOP_HZ;

  // 等到下一个 2ms 时刻，保证循环频率恒定
  while ((int32_t)(micros() - nextUs) < 0) {}
  nextUs += periodUs;
  loopCount++;

  // ---- 1. 读传感器 ----
  if (!imu.read()) {           // I2C 出错：立刻停电机（安全第一）
    motors.stop();
    state = CRASHED;
    return;
  }
  const float a = dt / (dt + 1.0f / (2 * M_PI * 80));   // 陀螺仪 80Hz 低通
  for (int k = 0; k < 3; k++) gyroF[k] += a * (imu.gyro[k] - gyroF[k]);

  // ---- 2. 姿态解算 ----
  ahrs.update(imu.gyro, imu.acc, dt);

  // ---- 3. 遥控器 ----
  RcPacket rc = radio::get();
  uint32_t now = millis();
  bool linkOk = (now - radio::lastRxMs) < FAILSAFE_MS && radio::rxCount > 0;
  bool armSwitch = linkOk && (rc.flags & RC_FLAG_ARM);
  float thrIn = rc.throttle / 1000.0f;

  // ---- 状态机：解锁 / 上锁 / 失控保护 / 炸机 ----
  switch (state) {
    case DISARMED:
      // 遥控器长按 MODE 键：校准加速度计（只在上锁时有效）
      if (linkOk && (rc.flags & RC_FLAG_CALIB_ACC)) {
        static uint32_t lastCal = 0;
        if (now - lastCal > 5000) {
          lastCal = now;
          motors.stop();
          imu.calibrateAccLevel();
          saveSettings();
          Serial.println("加速度计已校准");
          nextUs = micros();
        }
      }
      // 解锁条件：开关从关拨到开 + 油门在最低 + 飞机基本水平
      if (armSwitch && !armSwitchWasOn && thrIn < 0.05f && fabsf(ahrs.roll) < 0.35f && fabsf(ahrs.pitch) < 0.35f) {
        state = ARMED;
        resetPids();
        testMotor = -1;
        Serial.println("解锁！");
      }
      break;
    case ARMED:
      if (!linkOk) {
        state = FAILSAFE;
        failsafeStartMs = now;
        failsafeThrottle = constrain(thrIn, 0.0f, 0.6f);
        Serial.println("信号丢失 -> 失控保护：自动放平并慢慢下降");
      } else if (!armSwitch) {
        state = DISARMED;
        Serial.println("上锁");
      }
      break;
    case FAILSAFE:
      if (linkOk && armSwitch) state = ARMED;            // 信号回来了，交还控制
      else if (now - failsafeStartMs > FAILSAFE_LAND_MS) {
        state = DISARMED;
        Serial.println("失控保护结束，停机");
      }
      break;
    case CRASHED:
      if (!armSwitch) state = DISARMED;                  // 把解锁开关拨回去才能重新开始
      break;
  }
  armSwitchWasOn = armSwitch;
  if ((state == ARMED || state == FAILSAFE) &&
      (fabsf(ahrs.roll) > radians(CRASH_ANGLE_DEG) || fabsf(ahrs.pitch) > radians(CRASH_ANGLE_DEG)) &&
      !(rc.flags & RC_FLAG_ACRO)) {
    state = CRASHED;
    Serial.println("倾角过大，判定炸机，电机已停止");
  }

  // ---- 电池（每 50 次循环读一次）----
  if (loopCount % 50 == 0) vbat += 0.1f * (readVbat() - vbat);

  // ---- 4~6. 控制 ----
  float duty[4] = {0, 0, 0, 0};
  if (state == ARMED || state == FAILSAFE) {
    float spRoll = 0, spPitch = 0, spYawRate = 0, thr;
    if (state == ARMED) {
      spRoll = rc.roll / 1000.0f;
      spPitch = rc.pitch / 1000.0f;
      spYawRate = rc.yaw / 1000.0f * radians(MAX_YAW_DPS);
      // 油门曲线：中间段更细腻
      thr = IDLE_THROTTLE + (1 - IDLE_THROTTLE) * thrIn;
      if (vbat * 1000 < VBAT_CRIT_MV) thr = fminf(thr, 0.45f);   // 电压太低，强制限油门
    } else {
      // 失控保护：保持水平，油门在 3 秒内线性降到 0
      float k = 1.0f - (now - failsafeStartMs) / (float)FAILSAFE_LAND_MS;
      thr = failsafeThrottle * (0.85f + 0.15f * k) * (k > 0 ? 1 : 0);
    }
    float rr, pr;
    if (rc.flags & RC_FLAG_ACRO && state == ARMED) {
      rr = spRoll * radians(MAX_RATE_DPS);
      pr = spPitch * radians(MAX_RATE_DPS);
    } else {
      // 角度环：外环 P
      float maxRate = radians(MAX_RATE_DPS);
      rr = Pid::clampf(gains.angleKp * (spRoll * radians(MAX_ANGLE_DEG) - ahrs.roll), -maxRate, maxRate);
      pr = Pid::clampf(gains.angleKp * (spPitch * radians(MAX_ANGLE_DEG) - ahrs.pitch), -maxRate, maxRate);
    }
    // 角速度环：内环 PID
    float uR = pidRoll.update(rr, gyroF[0], dt);
    float uP = pidPitch.update(pr, gyroF[1], dt);
    float uY = pidYaw.update(spYawRate, gyroF[2], dt);
    if (thrIn < 0.05f && state == ARMED) resetPids();   // 地面上不积分

    // 混控（X 型）
    float m[4] = {
        thr - uR - uP - uY,  // M1 右后 CW
        thr - uR + uP + uY,  // M2 右前 CCW
        thr + uR - uP + uY,  // M3 左后 CCW
        thr + uR + uP - uY,  // M4 左前 CW
    };
    float mx = fmaxf(fmaxf(m[0], m[1]), fmaxf(m[2], m[3]));
    float mn = fminf(fminf(m[0], m[1]), fminf(m[2], m[3]));
    if (mx > 1) for (int i = 0; i < 4; i++) m[i] -= mx - 1;
    else if (mn < IDLE_THROTTLE * 0.5f && thr > 0.1f) for (int i = 0; i < 4; i++) m[i] -= mn - IDLE_THROTTLE * 0.5f;
    for (int i = 0; i < 4; i++) duty[i] = sqrtf(Pid::clampf(m[i], 0, 1));   // 推力线性化
  } else if (state == DISARMED && testMotor >= 0) {
    duty[testMotor] = testDuty;
  }
  motors.write(duty);

  // ---- 7. 低频任务：遥测、串口、LED ----
  if (loopCount % 25 == 0) {   // 20Hz
    TelemetryPacket t;
    t.pair_id = PAIR_ID;
    t.vbat_mv = (uint16_t)(vbat * 1000);
    t.roll_cd = (int16_t)(degrees(ahrs.roll) * 100);
    t.pitch_cd = (int16_t)(degrees(ahrs.pitch) * 100);
    t.yaw_cd = (int16_t)(degrees(ahrs.yaw) * 100);
    t.armed = state == ARMED;
    t.link_quality = radio::linkQuality();
    t.checksum = calcChecksum(t);
    radio::sendTelemetry(t);
    updateLeds();
    if (plotOn)   // 串口绘图器格式：名字:值
      Serial.printf("roll:%.1f pitch:%.1f gx:%.0f gy:%.0f m1:%.0f m2:%.0f m3:%.0f m4:%.0f\n", degrees(ahrs.roll),
                    degrees(ahrs.pitch), degrees(gyroF[0]), degrees(gyroF[1]), duty[0] * 100, duty[1] * 100,
                    duty[2] * 100, duty[3] * 100);
  }
  if (loopCount % 10 == 0) handleSerial();
}
