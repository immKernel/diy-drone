#pragma once
#include "Arduino.h"
#define WIFI_STA 1
class WiFiClass {
 public:
  void mode(int) {}
  void disconnect() {}
  String macAddress() { return String("SIM:00:00:2E:5A:01"); }
};
extern WiFiClass WiFi;
