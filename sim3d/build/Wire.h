// Wire.h —— 仿真 I2C：总线上挂着一颗“虚拟 MPU6050”，寄存器读写都交给浏览器里的传感器模型
#pragma once
#include "Arduino.h"
class TwoWire {
 public:
  void begin(int, int, uint32_t) {}
  void beginTransmission(int a) { addr = a; txn = 0; }
  void write(uint8_t v) { if (txn < 16) tx[txn++] = v; }
  uint8_t endTransmission(bool stop = true) { return (uint8_t)hal_i2c_write(addr, tx, txn, stop); }
  int requestFrom(int a, int n) {
    if (n > 32) n = 32;
    rxn = hal_i2c_read(a, rx, n);
    rxp = 0;
    return rxn;
  }
  int available() { return rxn - rxp; }
  int read() { return rxp < rxn ? rx[rxp++] : -1; }
 private:
  int addr = 0, txn = 0, rxn = 0, rxp = 0;
  uint8_t tx[16], rx[32];
};
extern TwoWire Wire;
