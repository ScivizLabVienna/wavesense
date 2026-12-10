# RX-only radar UART → native USB CDC bridge (ESP32-S3 Super Mini)

## Safety and scope

This application copies bytes from a radar's **TX output** into the ESP32-S3's UART1 RX and then to the board's native USB Serial/JTAG CDC port. It has no UART TX configuration, no radar command path, no Wi-Fi/Bluetooth/radio APIs, and no physical-device operations in its build/test workflow. Firmware does not validate or alter the radar protocol. Both environments were built and exercised on one ESP32-S3.

## Pin mapping evidence and assumptions

- **Chosen connection: radar TX → Super Mini GPIO44, common ground. Do not connect ESP TX to radar RX.** The current board reference `https://deepbluembedded.com/esp32-s3-super-mini-pinout-datasheet-schematic/` identifies the Super Mini edge pad labelled RX as GPIO44 and Espressif's hardware design checklist `https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/schematic-checklist.html` identifies GPIO44 as the ESP32-S3's default U0RXD function. The firmware remaps UART1 RX to this documented GPIO with the GPIO matrix; it does not use UART0 or the pad's default function.
- Board-specific Super Mini listings are not a controlled schematic source. Confirm the exact board revision and labelled pad before wiring. Assume standard ESP32-S3 Super Mini, GPIO44 available at the RX edge pad, 3.3 V UART logic, compatible supply/common ground, radar output 115200 baud 8N1. These are assumptions, not measured properties of this unit or radar. Do not attach if output voltage/baud or board revision is unknown; level-shift as appropriate.
- USB uses the ESP32-S3 native USB Serial/JTAG CDC interface (not a UART bridge chip); connect to the board's USB connector. Keep GPIO43 disconnected from the radar.
- ESP32-S3 native USB CDC and USB-OTG/TinyUSB share a PHY; this config selects CDC-on-boot/USB-Serial-JTAG and does not select TinyUSB OTG.

## Measured USB diagnostic observation

On the attached unit, the USB CDC diagnostic image reported **15 consecutive one-second heartbeats**. Each report showed `gpio43_edges=0` and `gpio44_edges=0`. Each of the 15 lines also reported `uart_bytes=0 uart_errors=0`. The diagnostic reports cumulative `uart_bytes` and `uart_errors` counters, which must be captured explicitly in the raw log for a numeric UART result. These are firmware-observed counts, not independent waveform measurements.

Zero observed GPIO transitions do not establish that either GPIO is electrically disconnected, correctly wired, or idle; activity may have occurred outside the observation window or below the firmware's detection limits. USB heartbeat reception proves the host received diagnostic reports, not the radar wiring. A build or model/classifier output does not prove wiring either. No radar TX signal, UART waveform, pin voltage, or end-to-end byte forwarding was independently verified; treat wiring as unverified. Confirm exact board revision/pad mapping, use a scope or logic analyzer at the ESP32 RX pad, and inject/observe known UART test bytes before relying on the connection.

## Build (PlatformIO Core)

Install PlatformIO Core separately if needed, then from this directory run:

```sh
pio run -e esp32-s3-supermini-rx-usb
```

Pinned project platform is `espressif32@6.10.0` with Arduino framework and `esp32-s3-devkitc-1` as the generic S3 build target. Target hardware assumption is 4 MB flash. Image:

```
.pio/build/esp32-s3-supermini-rx-usb/firmware.bin
```

Build does not flash, open serial ports, or run radio transmission. Avoid `pio run -t upload` unless separately authorized; the bench upload was authorized and verified. Host reads raw byte stream from CDC (no framing or diagnostics are inserted); choose a host serial reader that does not transmit or assert reset lines.

## Configuration

- `RADAR_RX_GPIO` is GPIO44 as built. `RADAR_UART_BAUD` is 115200 and framing is 8N1. UART read buffers are 4096 bytes; reads are relayed in chunks up to 256 bytes. Writes block as USB backpressure permits, with each input chunk capped at 256 bytes. This is a byte relay, not a lossless guarantee under sustained USB stalls; measure drops on real hardware before relying on it.

## Evidence boundaries

Build success establishes compilation only. USB enumeration, flashing, and diagnostic heartbeats were verified. Two 60-second GPIO44 bridge captures (DTR low and high) returned no bytes. Radar waveform, byte forwarding, voltage and throughput remain unverified. Source references checked: Espressif ESP32-S3 Hardware Design Guidelines (U0RXD/GPIO44 mapping) and the board-specific Super Mini pinout guide (RX edge pad/GPIO44).