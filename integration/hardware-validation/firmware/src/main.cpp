#include <Arduino.h>
#include "driver/uart.h"

// UART1 RX only: radar TX -> ESP32 GPIO44 (3.3 V logic assumed).
// UART TX remains unconfigured; do not connect ESP TX to radar RX.
static constexpr uart_port_t RADAR_UART = UART_NUM_1;
static constexpr int RADAR_RX_PIN = RADAR_RX_GPIO;
static constexpr uint32_t RADAR_BAUD = RADAR_UART_BAUD;
static constexpr size_t CHUNK = USB_CHUNK_BYTES;
static uint8_t buffer[CHUNK];

void setup() {
  // Native USB Serial/JTAG CDC is the sole host-facing output.
  Serial.begin(115200);
  const uart_config_t config = {
      .baud_rate = static_cast<int>(RADAR_BAUD),
      .data_bits = UART_DATA_8_BITS,
      .parity = UART_PARITY_DISABLE,
      .stop_bits = UART_STOP_BITS_1,
      .flow_ctrl = UART_HW_FLOWCTRL_DISABLE,
      .rx_flow_ctrl_thresh = 0,
      .source_clk = UART_SCLK_APB,
  };
  // Install RX-only UART driver and route only RX. Never configure a TX pin.
  ESP_ERROR_CHECK(uart_driver_install(RADAR_UART, 4096, 0, 0, nullptr, 0));
  ESP_ERROR_CHECK(uart_param_config(RADAR_UART, &config));
  ESP_ERROR_CHECK(uart_set_pin(RADAR_UART, UART_PIN_NO_CHANGE, RADAR_RX_PIN,
                               UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE));
}

void loop() {
  const int count = uart_read_bytes(RADAR_UART, buffer, sizeof(buffer), 0);
  if (count > 0) {
    size_t offset = 0;
    while (offset < static_cast<size_t>(count)) {
      const size_t written = Serial.write(buffer + offset, count - offset);
      if (written == 0) break;
      offset += written;
    }
  }
  // No radio APIs, GPIO output, commands, framing edits, or radar-TX path.
}
