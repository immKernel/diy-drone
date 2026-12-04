// ahrs.h —— Mahony 姿态解算（和 sim/quadsim.py 里的 Mahony 类一模一样）
//
// 思路一句话：陀螺仪积分算角度（快、准，但会慢慢漂），
//           加速度计知道“哪边是地面”（不漂，但很吵），
//           用加速度计一点点把陀螺仪的漂移拉回来。
#pragma once
#include <math.h>

class Mahony {
 public:
  float q0 = 1, q1 = 0, q2 = 0, q3 = 0;  // 四元数（机体 -> 世界）
  float kp = 0.4f, ki = 0.01f;
  float roll = 0, pitch = 0, yaw = 0;    // 弧度

  void update(const float g_in[3], const float a[3], float dt) {
    float gx = g_in[0], gy = g_in[1], gz = g_in[2];
    float n = sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    // 加速度明显不是 1g 的时候（剧烈机动、撞击），不信加速度计
    if (n > 4.0f && n < 16.0f) {
      // 测到的重力方向（取反：加速度计静止时指向“上”）
      float ax = -a[0] / n, ay = -a[1] / n, az = -a[2] / n;
      // 用当前四元数估计的重力方向（旋转矩阵第三行）
      float vx = 2 * (q1 * q3 - q0 * q2);
      float vy = 2 * (q2 * q3 + q0 * q1);
      float vz = 1 - 2 * (q1 * q1 + q2 * q2);
      // 误差 = 两个方向的叉乘
      float ex = ay * vz - az * vy;
      float ey = az * vx - ax * vz;
      float ez = ax * vy - ay * vx;
      ix += ki * ex * dt;
      iy += ki * ey * dt;
      iz += ki * ez * dt;
      gx += kp * ex + ix;
      gy += kp * ey + iy;
      gz += kp * ez + iz;
    }
    // 四元数积分：q += 0.5 * q ⊗ (0, ω) * dt
    float hdt = 0.5f * dt;
    float a0 = q0, a1 = q1, a2 = q2, a3 = q3;
    q0 += (-a1 * gx - a2 * gy - a3 * gz) * hdt;
    q1 += (a0 * gx + a2 * gz - a3 * gy) * hdt;
    q2 += (a0 * gy - a1 * gz + a3 * gx) * hdt;
    q3 += (a0 * gz + a1 * gy - a2 * gx) * hdt;
    float qn = 1.0f / sqrtf(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3);
    q0 *= qn; q1 *= qn; q2 *= qn; q3 *= qn;
    // 转欧拉角
    roll = atan2f(2 * (q0 * q1 + q2 * q3), 1 - 2 * (q1 * q1 + q2 * q2));
    float sp = 2 * (q0 * q2 - q3 * q1);
    pitch = fabsf(sp) >= 1 ? copysignf(M_PI / 2, sp) : asinf(sp);
    yaw = atan2f(2 * (q0 * q3 + q1 * q2), 1 - 2 * (q2 * q2 + q3 * q3));
  }

  // 刚上电时，直接用加速度计算出初始姿态，不用慢慢收敛
  void initFromAcc(const float a[3]) {
    float r = atan2f(-a[1], -a[2]);
    float p = atan2f(a[0], sqrtf(a[1] * a[1] + a[2] * a[2]));
    float cr = cosf(r / 2), sr = sinf(r / 2), cp = cosf(p / 2), sp = sinf(p / 2);
    q0 = cr * cp; q1 = sr * cp; q2 = cr * sp; q3 = -sr * sp;
    ix = iy = iz = 0;
  }

 private:
  float ix = 0, iy = 0, iz = 0;
};
