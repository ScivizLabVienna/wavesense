#include <Arduino.h>
#include "driver/uart.h"

// Standalone diagnostic image: passive edge observation and UART RX only.
static constexpr uart_port_t RADAR_UART = UART_NUM_1;
static constexpr int UART_RX_PIN = 44;
static constexpr int PIN_A = 43;
static constexpr int PIN_B = 44;
static constexpr uint32_t UART_BAUD = 115200;
static constexpr uint32_t REPORT_MS = 1000;
static constexpr size_t BUFFER_SIZE = 256;

static volatile uint32_t edges_a = 0;
static volatile uint32_t edges_b = 0;
static volatile uint32_t uart_bytes = 0;
static volatile uint32_t uart_errors = 0;
static uint8_t rx_buffer[BUFFER_SIZE];
static uint32_t last_report = 0;
static uart_event_t uart_event;
static QueueHandle_t events;

static void IRAM_ATTR edge_a() { ++edges_a; }
static void IRAM_ATTR edge_b() { ++edges_b; }

void setup() {
  // USB CDC heartbeat remains attempted regardless of host connection state.
  Serial.begin(115200);
  pinMode(PIN_A, INPUT);
  pinMode(PIN_B, INPUT);
  attachInterrupt(digitalPinToInterrupt(PIN_A), edge_a, CHANGE);
  attachInterrupt(digitalPinToInterrupt(PIN_B), edge_b, CHANGE);

  const uart_config_t config = {
      .baud_rate = static_cast<int>(UART_BAUD),
      .data_bits = UART_DATA_8_BITS,
      .parity = UART_PARITY_DISABLE,
      .stop_bits = UART_STOP_BITS_1,
      .flow_ctrl = UART_HW_FLOWCTRL_DISABLE,
      .rx_flow_ctrl_thresh = 0,
      .source_clk = UART_SCLK_APB,
  };
  ESP_ERROR_CHECK(uart_driver_install(RADAR_UART, 4096, 0, 32, &events, 0));
  ESP_ERROR_CHECK(uart_param_config(RADAR_UART, &config));
  ESP_ERROR_CHECK(uart_set_rx_timeout(RADAR_UART, 1));
  ESP_ERROR_CHECK(uart_set_pin(RADAR_UART, UART_PIN_NO_CHANGE, UART_RX_PIN,
                               UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE));
}

void loop() {
  const int count = uart_read_bytes(RADAR_UART, rx_buffer, sizeof(rx_buffer), 0);
  if (count > 0) uart_bytes += static_cast<uint32_t>(count);
  while (xQueueReceive(events, &uart_event, 0)) {
    if (uart_event.type == UART_FRAME_ERR || uart_event.type == UART_PARITY_ERR || uart_event.type == UART_FIFO_OVF || uart_event.type == UART_BUFFER_FULL) ++uart_errors;
  }
  const uint32_t now = millis();
  if (now - last_report >= REPORT_MS) {
    last_report = now;
    noInterrupts();
    const uint32_t a = edges_a, b = edges_b;
    interrupts();
    char line[160];
    const int n = snprintf(line, sizeof(line),
        "DIAG ms=%lu gpio43_edges=%lu gpio44_edges=%lu uart_bytes=%lu uart_errors=%lu\r\n",
        static_cast<unsigned long>(now), static_cast<unsigned long>(a),
        static_cast<unsigned long>(b), static_cast<unsigned long>(uart_bytes),
        static_cast<unsigned long>(uart_errors));
    if (n > 0) Serial.write(reinterpret_cast<const uint8_t*>(line), static_cast<size_t>(n));
  }
}
