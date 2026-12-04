// pid.h —— PID 控制器（和 sim/quadsim.py 里的 PID 类一模一样）
//
//   P（比例）：误差越大，用力越大 —— “现在差多少”
//   I（积分）：误差一直存在就越攒越多 —— “过去一直差多少”（消除电池装偏、重心不正）
//   D（微分）：变化越快越要踩刹车 —— “将来会怎样”（抑制过冲）
#pragma once
#include <math.h>

class Pid {
 public:
  float kp, ki, kd, iLimit, outLimit, dLpfHz;
  Pid(float kp_, float ki_, float kd_, float iLim, float outLim, float dLpf = 30)
      : kp(kp_), ki(ki_), kd(kd_), iLimit(iLim), outLimit(outLim), dLpfHz(dLpf) {}

  void reset() {
    integ = 0;
    dFilt = 0;
    first = true;
  }

  float update(float sp, float meas, float dt) {
    float err = sp - meas;
    integ = clampf(integ + ki * err * dt, -iLimit, iLimit);
    // 微分作用在测量值上：摇杆猛打时不会产生冲击
    float d = first ? 0 : -(meas - prevMeas) / dt;
    first = false;
    prevMeas = meas;
    float a = dt / (dt + 1.0f / (2 * M_PI * dLpfHz));   // 一阶低通，D 项对噪声很敏感
    dFilt += a * (d - dFilt);
    return clampf(kp * err + integ + kd * dFilt, -outLimit, outLimit);
  }

  static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

 private:
  float integ = 0, prevMeas = 0, dFilt = 0;
  bool first = true;
};
