// motors.h —— 用 ESP32 的 LEDC 外设输出 4 路 PWM，驱动 MOS 管，MOS 管驱动空心杯电机
#pragma once
#include <Arduino.h>
#include "config.h"

class Motors {
 public:
  void begin() {
    for (int i = 0; i < 4; i++) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
      ledcAttach(pins[i], MOTOR_PWM_FREQ, MOTOR_PWM_BITS);
#else
      ledcSetup(i, MOTOR_PWM_FREQ, MOTOR_PWM_BITS);
      ledcAttachPin(pins[i], i);
#endif
    }
    stop();
  }

  // duty: 0.0 ~ 1.0
  void write(const float duty[4]) {
    const int maxv = (1 << MOTOR_PWM_BITS) - 1;
    for (int i = 0; i < 4; i++) {
      float d = duty[i] < 0 ? 0 : (duty[i] > 1 ? 1 : duty[i]);
      out[i] = d;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
      ledcWrite(pins[i], (uint32_t)(d * maxv));
#else
      ledcWrite(i, (uint32_t)(d * maxv));
#endif
    }
  }

  void stop() {
    const float z[4] = {0, 0, 0, 0};
    write(z);
  }

  float out[4] = {0};

 private:
  const int pins[4] = {PIN_M1, PIN_M2, PIN_M3, PIN_M4};
};
