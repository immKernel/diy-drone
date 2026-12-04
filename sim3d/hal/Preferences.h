// Preferences.h —— 仿真 Flash 存储：存到浏览器 localStorage，所以“save”之后刷新网页参数还在（和真机断电保存一样）
#pragma once
#include "Arduino.h"
class Preferences {
 public:
  bool begin(const char* ns, bool) { strncpy(n, ns, 15); n[15] = 0; return true; }
  void end() {}
  bool isKey(const char* k) { char b[1]; return hal_prefs_get(key(k), b, 0) >= 0; }
  size_t getBytes(const char* k, void* buf, size_t len) { int r = hal_prefs_get(key(k), buf, (int)len); return r < 0 ? 0 : r; }
  size_t putBytes(const char* k, const void* buf, size_t len) { hal_prefs_put(key(k), buf, (int)len); return len; }
 private:
  const char* key(const char* k) { snprintf(kb, sizeof(kb), "%s.%s", n, k); return kb; }
  char n[16] = {0}, kb[40];
};
