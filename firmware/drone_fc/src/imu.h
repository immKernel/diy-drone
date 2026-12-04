// imu.h —— MPU6050 驱动（直接读写寄存器，不依赖第三方库，方便你看懂原理）
//
// MPU6050 = 3 轴陀螺仪（测角速度）+ 3 轴加速度计（测加速度/重力方向）
// 通过 I2C 总线通信，地址 0x68。
//
// 坐标系转换：GY-521 模块/自制板上芯片的 X 轴箭头朝机头、芯片正面朝上时，
// 芯片坐标是 X前 Y左 Z上；飞控内部用 FRD（X前 Y右 Z下），所以 Y、Z 取反。
// 如果你的芯片装的方向不一样，改 IMU_ROTATE 里的符号即可。
#pragma once
#include <Arduino.h>
#include <Wire.h>

class Mpu6050 {
 public:
  static constexpr uint8_t ADDR = 0x68;
  float gyro[3] = {0};      // rad/s，FRD
  float acc[3] = {0};       // m/s²，FRD（静止水平时约为 0,0,-9.8）
  float gyroBias[3] = {0};
  float accOffset[3] = {0};

  bool begin(int sda, int scl) {
    Wire.begin(sda, scl, 400000);    // I2C 400kHz 快速模式
    if (read8(0x75) != 0x68 && read8(0x75) != 0x70 && read8(0x75) != 0x72) return false;  // WHO_AM_I
    write8(0x6B, 0x80);              // 复位
    delay(100);
    write8(0x6B, 0x01);              // 唤醒，时钟用陀螺仪 X 轴 PLL（更稳）
    write8(0x1A, 0x02);              // 数字低通滤波 DLPF = 98Hz（滤掉一部分电机振动）
    write8(0x19, 0x00);              // 采样率 = 1kHz
    write8(0x1B, 0x18);              // 陀螺仪量程 ±2000 °/s
    write8(0x1C, 0x10);              // 加速度计量程 ±8g
    delay(50);
    return true;
  }

  // 一次读 14 个字节：加速度(6) 温度(2) 陀螺仪(6)
  bool read() {
    Wire.beginTransmission(ADDR);
    Wire.write(0x3B);
    if (Wire.endTransmission(false) != 0) return false;
    if (Wire.requestFrom((int)ADDR, 14) != 14) return false;
    int16_t r[7];
    for (int i = 0; i < 7; i++) r[i] = (Wire.read() << 8) | Wire.read();
    const float ACC_SCALE = 9.80665f / 4096.0f;          // ±8g -> 4096 LSB/g
    const float GYRO_SCALE = 0.0174533f / 16.4f;         // ±2000°/s -> 16.4 LSB/(°/s)
    // 芯片坐标 (X前 Y左 Z上) -> FRD (X前 Y右 Z下)；加速度计测“比力”，静止时芯片 Z 读到 +1g
    float ax = r[0] * ACC_SCALE, ay = -r[1] * ACC_SCALE, az = -r[2] * ACC_SCALE;
    float gx = r[4] * GYRO_SCALE, gy = -r[5] * GYRO_SCALE, gz = -r[6] * GYRO_SCALE;
    acc[0] = ax - accOffset[0];
    acc[1] = ay - accOffset[1];
    acc[2] = az - accOffset[2];
    gyro[0] = gx - gyroBias[0];
    gyro[1] = gy - gyroBias[1];
    gyro[2] = gz - gyroBias[2];
    return true;
  }

  // 上电时飞机必须放平、别动！采 1 秒数据求平均，作为陀螺仪零偏
  // 返回 false 表示期间有人碰了飞机，需要重来
  bool calibrateGyro() {
    float sum[3] = {0}, sumSq[3] = {0};
    float saved[3] = {gyroBias[0], gyroBias[1], gyroBias[2]};
    gyroBias[0] = gyroBias[1] = gyroBias[2] = 0;
    const int N = 500;
    for (int i = 0; i < N; i++) {
      read();
      for (int k = 0; k < 3; k++) {
        sum[k] += gyro[k];
        sumSq[k] += gyro[k] * gyro[k];
      }
      delay(2);
    }
    for (int k = 0; k < 3; k++) {
      float mean = sum[k] / N;
      float var = sumSq[k] / N - mean * mean;
      if (var > 0.0004f) {               // 抖动太大，说明有人在动飞机
        for (int j = 0; j < 3; j++) gyroBias[j] = saved[j];
        return false;
      }
      gyroBias[k] = mean;
    }
    return true;
  }

  // 加速度计水平校准：飞机放在水平桌面上调用一次，结果存进 Flash
  void calibrateAccLevel() {
    float sum[3] = {0};
    accOffset[0] = accOffset[1] = accOffset[2] = 0;
    const int N = 500;
    for (int i = 0; i < N; i++) {
      read();
      for (int k = 0; k < 3; k++) sum[k] += acc[k];
      delay(2);
    }
    accOffset[0] = sum[0] / N;
    accOffset[1] = sum[1] / N;
    accOffset[2] = sum[2] / N + 9.80665f;   // 水平时 Z 应该是 -g
  }

 private:
  void write8(uint8_t reg, uint8_t v) {
    Wire.beginTransmission(ADDR);
    Wire.write(reg);
    Wire.write(v);
    Wire.endTransmission();
  }
  uint8_t read8(uint8_t reg) {
    Wire.beginTransmission(ADDR);
    Wire.write(reg);
    Wire.endTransmission(false);
    Wire.requestFrom((int)ADDR, 1);
    return Wire.available() ? Wire.read() : 0xFF;
  }
};
