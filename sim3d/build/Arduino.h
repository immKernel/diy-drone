// Arduino.h —— 仿真用的“假 Arduino”（只给浏览器仿真用，真机编译不会用到这个文件）
//
// 飞控固件 main.cpp / imu.h / motors.h / radio.h / ahrs.h / pid.h 原封不动地编译进 WebAssembly，
// 它们调用的 Arduino / ESP32 函数（读 I2C、写 PWM、读 ADC、ESP-NOW 收发、延时……）
// 在这里被换成“去问浏览器里的物理仿真”。所以网页里跑的就是你烧进 ESP32 的那份代码。
#pragma once
#include <stdint.h>
#include <string.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include <ctype.h>

#define ESP_ARDUINO_VERSION_MAJOR 3
#define HIGH 1
#define LOW 0
#define OUTPUT 1
#define INPUT 0

#define HAL(name) __attribute__((import_module("hal"), import_name(name)))
extern "C" {
HAL("micros") uint32_t hal_micros();
HAL("delay") void hal_delay(uint32_t ms);
HAL("gpio_write") void hal_gpio_write(int pin, int v);
HAL("adc_mv") uint32_t hal_adc_mv(int pin);
HAL("pwm_write") void hal_pwm_write(int pin, uint32_t v);
HAL("serial_write") void hal_serial_write(const char* s, int len);
HAL("i2c_write") int hal_i2c_write(int addr, const uint8_t* buf, int len, int stop);
HAL("i2c_read") int hal_i2c_read(int addr, uint8_t* buf, int len);
HAL("espnow_send") int hal_espnow_send(const uint8_t* mac, const uint8_t* data, int len);
HAL("prefs_get") int hal_prefs_get(const char* key, void* buf, int len);
HAL("prefs_put") void hal_prefs_put(const char* key, const void* buf, int len);
}

#define constrain(amt, low, high) ((amt) < (low) ? (low) : ((amt) > (high) ? (high) : (amt)))
#define radians(deg) ((deg) * 0.017453292519943295)
#define degrees(rad) ((rad) * 57.29577951308232)

inline uint32_t micros() { return hal_micros(); }
inline uint32_t millis() { return hal_micros() / 1000; }
inline void delay(uint32_t ms) { hal_delay(ms); }
extern int g_pinState[64];
inline void pinMode(int, int) {}
inline void digitalWrite(int pin, int v) { g_pinState[pin & 63] = v; hal_gpio_write(pin, v); }
inline int digitalRead(int pin) { return g_pinState[pin & 63]; }
inline void analogReadResolution(int) {}
inline uint32_t analogReadMilliVolts(int pin) { return hal_adc_mv(pin); }
inline void ledcAttach(int, int, int) {}
inline void ledcWrite(int pin, uint32_t v) { hal_pwm_write(pin, v); }

// 极简 String（只实现了飞控串口命令行用到的功能）
class String {
 public:
  String() { b[0] = 0; }
  String(const char* s) { set(s); }
  String& operator+=(char c) { if (n < 127) { b[n++] = c; b[n] = 0; } return *this; }
  bool operator==(const char* s) const { return strcmp(b, s) == 0; }
  bool startsWith(const char* s) const { return strncmp(b, s, strlen(s)) == 0; }
  unsigned length() const { return n; }
  const char* c_str() const { return b; }
  void trim() {
    int s = 0;
    while (s < n && isspace((unsigned char)b[s])) s++;
    int e = n;
    while (e > s && isspace((unsigned char)b[e - 1])) e--;
    memmove(b, b + s, e - s);
    n = e - s;
    b[n] = 0;
  }
 private:
  void set(const char* s) { n = strlen(s); if (n > 127) n = 127; memcpy(b, s, n); b[n] = 0; }
  char b[128];
  int n = 0;
};

class SerialPort {
 public:
  void begin(int) {}
  void print(const char* s) { hal_serial_write(s, strlen(s)); }
  void println(const char* s = "") { print(s); print("\n"); }
  void println(const String& s) { println(s.c_str()); }
  int printf(const char* fmt, ...) {
    char buf[256];
    va_list ap;
    va_start(ap, fmt);
    int r = vsnprintf(buf, sizeof(buf), fmt, ap);
    va_end(ap);
    print(buf);
    return r;
  }
  int available() { return head != tail; }
  int read() {
    if (head == tail) return -1;
    char c = q[tail];
    tail = (tail + 1) % sizeof(q);
    return (uint8_t)c;
  }
  void push(char c) {
    int nh = (head + 1) % sizeof(q);
    if (nh != tail) { q[head] = c; head = nh; }
  }
 private:
  char q[512];
  int head = 0, tail = 0;
};
extern SerialPort Serial;
