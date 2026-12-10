# Radar inversion — wire protocol audit (2026-12-10)

## Verified documentation, not measured firmware

Primary module-vendor source: [Waveshare HMMD mmWave Sensor wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), sections "Communication Protocol", "Module Report Data / Debug Mode", "Terminology Explanation", and "Detection Range". Checked 2026-12-10. This verifies the *documented* working tensor shape for this module, not that every S3KM1110-based board or firmware revision behaves identically.

| Field | Vendor documentation | Remaining uncertainty |
|---|---|---|
| Header | AA BF 10 14 | Verify firmware and actual stream |
| Payload | 20 Doppler × 16 range gates × 4 bytes, squared amplitude | Actual scaling, saturation, clutter processing |
| Byte and axis order | Little-endian; all 16 range gates for each Doppler index | Verify with a controlled reflector; signed velocity order unknown |
| Trailer | FD FC FB FA | No checksum documented |
| Range gate | 70 cm | Bin centers, response width and absolute offset unmeasured |
| UART | 115200 baud default; one stop bit, no parity | Actual device and mode-specific throughput |
| Wall mounting | Vendor states horizontal and pitch ±45° in default configuration | Directional response and range-dependent detection not calibrated |

Each documented frame is 1288 bytes. Assuming 8N1 with no gaps, a frame needs 111.806 ms, hence a ceiling of 8.944 frames/s per UART at 115200 baud. This is inconsistent with treating the vendor's 100 ms general refresh specification as a sustained debug tensor rate. Measure actual debug interarrival intervals and byte loss, including whether another baud rate is supported; do not assume 10 Hz or synchronized acquisition.

The existing simulation uses ±60° azimuth, ±45° elevation and a hypothetical 0.2 m/s Doppler bin. The vendor's default wall-mount envelope is narrower than the simulated azimuth; neither an angular gain function nor Doppler velocity calibration is established. Distinguish vendor envelope from a hard cutoff in an inverse model.

## Implementation and test

```sh
node research/radar-inversion/test-debug-decoder.mjs
```

The dependency-free streaming decoder preserves the exact frame bytes and transposes the documented Doppler-major wire sequence to the range-major indexing used by the existing simulator. It reads raw 32-bit words as unsigned, retaining bit patterns; it does not infer a power conversion or Doppler bin sign. It buffers incomplete headers/frames and counts rejected candidate headers and skipped bytes. Its frame index is host-local, not an on-device sequence counter.

Executed 1,298 synthetic cases in a JS runtime: every two-chunk split of a 1,288-byte frame plus nine chunk sizes on a mixed stream with garbage, embedded framing magic, bad trailer, truncated frame and partial header. The synthetic expected values include high-bit words. All passed. These are unit tests, not validation of live parsing. A header/trailer collision can still yield a false valid frame; no payload checksum is documented, so corrupted payloads cannot be reliably detected. Timestamp at receipt, track loss externally, and retain raw bytes locally.

## Hardware gate

Capture firmware version and debug byte stream from each real unit. Compare raw shape/order with a reflector stepped over known ranges; separately use known inward/outward speeds to identify Doppler bin mapping, DC bin, wrapping and actual response. Measure empty-room static spectra and variation before fitting background models. Keep raw human recordings private. SDR remains excluded from the inverse model until independently validated.
