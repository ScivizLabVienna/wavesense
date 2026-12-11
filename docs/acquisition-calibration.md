# Acquisition and calibration gates

Updated paired-node topology: each radar debug UART attaches to its associated ESP32-S3 operating in SDR mode. See [unified sensing architecture](unified-sensing.md) for concurrent acquisition, local timestamping, ambient reference management and coordination. Status: protocol proposal; no physical captures or live-device tests yet. The radar and SDR have different data and independent clocks. Do not silently substitute synthetic calibrated range or coherent phase for measured RF features.

## Capture contracts

Use local monotonic host time (nanoseconds encoded as decimal strings to avoid JS integer loss) and retain the original device tick if exposed. Store clock ID, sequence, arrival time, acquisition start/end estimate and uncertainty separately. Record gaps explicitly. Do not assume arrival time is acquisition time. Keep raw recordings local; publish aggregate metrics and synthetic fixtures only.

Radar payload: original raw frame plus decoded 16 x 20 values, once frame type, endianness, scaling, axis order and bin calibration are verified. Preserve unsigned/raw representation; do not interpret as calibrated velocities until tested. At nominal 115200 baud and 8N1, 1288 bytes take 111.8 ms on the wire, so 10 Hz is not guaranteed. Verify actual frame size and rates; avoid losing bytes when SDR capture and radar acquisition share the host.

SDR payload: upstream capture mode, tuning frequency, sample rate, sample format, gain, capture length, receive-only configuration, loss/overruns and clock metadata. USB/local transport; do not assume normal Wi-Fi can run concurrently on the same radio. Capture authorized signals; avoid recording payload data when aggregate spectral features suffice. No radiative transmission with experimental firmware.

## Experiment order (independent work tracks)

### A. 24 GHz calibration
- Empty room: record at least 60 seconds per radar, independently and simultaneously; compare noise, static bin stability, and interference.
- Known reflector at surveyed ranges and varying heights: estimate bin center, width, distance gain, blind zones and orientation response.
- Known radial motion using a controlled target: estimate Doppler sign, zero bin, velocity mapping and leakage; repeat inward/outward. Do not assume simulation's 0.2 m/s/bin.
- Capture timing: measure interframe intervals, sequence loss, receive jitter and any timestamp wrap. Compare host receipt with physical movement trigger.

### B. ESP SDR capture
- First use a conducted/shielded or authorized receive-only source. Measure actual occupied bandwidth, gain stability, saturation, DC offset, image rejection and usable sustained capture rate.
- Capture repeated reference observations from independently clocked receivers. Estimate frequency offset and drift vs time. Establish whether a reference signal can be extracted from the same observation, or whether separate reference reception is needed.
- Log derived spectral-power and temporal-variation features before attempting coherent imaging. Test motion contrast vs empty-room noise across room positions and held-out sessions.
- Never assume that raw I/Q alone gives bistatic delay or multiple spatial channels.

### C. Time association and fusion
- Estimate independent timestamp offsets and uncertainty using a shared observed event or a hardware trigger where available.
- Fuse asynchronous observations in timestamp order. Do not upsample 10 Hz data into independent 60 Hz measurements.
- Start with link-level evidence: measured feature changes compared with a calibrated motion-sensitivity model, separately for each receiver. If illumination/reference is unresolved, use no geometric SDR constraint.
- Test radar-only and radar+SDR on identical held-out sequences. Predeclare localization, false alarm, recall and uncertainty metrics. Disable fusion if it worsens results.

## Synthetic CFO check

Run `node experiments/sdr-reference.mjs`. It generates a known 37 Hz differential tone with a 317 Hz common carrier offset and already-separated complex reference/echo arrays. A common offset cancels under complex multiplication; a differential 5 Hz offset biases the estimate by ~5 Hz. At 2.4 GHz, 5 Hz corresponds to about 0.625 m/s bistatic path-rate error (not monostatic radial speed). The 37 Hz tone is a DSP unit-test input, not a typical human torso Doppler claim. This check does not establish that the real ESP can extract a usable reference/echo or resolve multipath.

## Acceptance gates

Do not train geometry models until the radar bin calibration, timestamp uncertainty, sensor placement, and feature repeatability are quantified. For SDR, report actual reference availability, residual CFO distribution, drop rate, and held-out utility. For both, keep uncertainty and measured/inferred provenance explicit. Require a stationary-target test with an independently collected empty-room baseline; distinguish newly introduced stationary targets from the background.
