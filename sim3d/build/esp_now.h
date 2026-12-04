// esp_now.h —— 仿真 ESP-NOW：收到的包由浏览器里的“无线信道模型”（延迟、丢包）投递
#pragma once
#include "Arduino.h"
#define ESP_OK 0
typedef int esp_err_t;
typedef struct { uint8_t* src_addr; uint8_t* des_addr; void* rx_ctrl; } esp_now_recv_info_t;
typedef struct { uint8_t peer_addr[6]; uint8_t channel; bool encrypt; int ifidx; } esp_now_peer_info_t;
typedef void (*esp_now_recv_cb_t)(const esp_now_recv_info_t*, const uint8_t*, int);
extern esp_now_recv_cb_t g_espnowCb;
inline esp_err_t esp_now_init() { return ESP_OK; }
inline esp_err_t esp_now_register_recv_cb(esp_now_recv_cb_t cb) { g_espnowCb = cb; return ESP_OK; }
inline esp_err_t esp_now_add_peer(const esp_now_peer_info_t*) { return ESP_OK; }
inline esp_err_t esp_now_send(const uint8_t* mac, const uint8_t* d, size_t n) { return hal_espnow_send(mac, d, (int)n); }
typedef int portMUX_TYPE;
#define portMUX_INITIALIZER_UNLOCKED 0
#define portENTER_CRITICAL(m) ((void)0)
#define portEXIT_CRITICAL(m) ((void)0)
#define portENTER_CRITICAL_ISR(m) ((void)0)
#define portEXIT_CRITICAL_ISR(m) ((void)0)
