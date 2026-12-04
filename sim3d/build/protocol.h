// protocol.h —— 遥控器和飞机之间的“暗号”（两边必须一模一样）
//
// 通信方式：ESP-NOW（乐鑫自家的无线协议，不用连 WiFi 路由器，延迟约 1~3ms，空旷处能到 100 米以上）
// 遥控器每 20ms（50Hz）发一包 RcPacket，飞机收到后回一包 TelemetryPacket。
#pragma once
#include <stdint.h>

// 配对码：改成你自己的数字（遥控器和飞机写成一样的），防止和同学的飞机串台
#define PAIR_ID 0x2E5A

#define WIFI_CHANNEL 1

enum RcFlags : uint8_t {
  RC_FLAG_ARM = 1 << 0,        // 解锁（电机可以转）
  RC_FLAG_ACRO = 1 << 1,       // 1=特技模式(摇杆控制角速度)，0=自稳模式(摇杆控制角度)
  RC_FLAG_CALIB_ACC = 1 << 2,  // 请求校准加速度计（飞机放水平时用）
  RC_FLAG_ALT_HOLD = 1 << 3,   // 定高（升级用，需要气压计）
};

#pragma pack(push, 1)
struct RcPacket {
  uint16_t pair_id;
  uint16_t seq;        // 包序号，用来统计丢包
  int16_t roll;        // -1000 ~ 1000
  int16_t pitch;       // -1000 ~ 1000
  int16_t yaw;         // -1000 ~ 1000
  uint16_t throttle;   // 0 ~ 1000
  uint8_t flags;       // RcFlags
  uint8_t checksum;    // 前面所有字节的异或
};

struct TelemetryPacket {
  uint16_t pair_id;
  uint16_t vbat_mv;    // 电池电压（毫伏）
  int16_t roll_cd;     // 横滚角（0.01 度）
  int16_t pitch_cd;
  int16_t yaw_cd;
  uint8_t armed;
  uint8_t link_quality;  // 0~100 %
  uint8_t checksum;
};
#pragma pack(pop)

template <typename T>
inline uint8_t calcChecksum(const T& p) {
  const uint8_t* b = reinterpret_cast<const uint8_t*>(&p);
  uint8_t c = 0;
  for (unsigned i = 0; i < sizeof(T) - 1; i++) c ^= b[i];
  return c;
}
