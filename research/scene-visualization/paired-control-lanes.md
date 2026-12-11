# Independent control lanes under equal total capacity — 2026-12-11

## Context

Reviewed current main README, unified-sensing/acquisition-calibration/research docs, room10m results and initial fusion README/code; own branch README, paired reference, queue and fragmentation audits; issue #3 (including recent temporal and fusion results) and hardware PR #1 (head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d). Hardware paired contract is synthetic only; PR still reports USB diagnostics, no verified UART activity or concurrent SDR acquisition. No new geometry, physical observations or paper claims. Prior vendor protocol reference [Waveshare HMMD mmWave Sensor](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) was inaccessible during this run; prior documented 16x20, 0.7m gates and nominal 115200 baud remain unverified on actual firmware. Host-display service rates below are not UART or SDR rates.

## Reproduce

From repository root: `node research/scene-visualization/paired-control-lanes.mjs`.
Fixture is the original 177 reference revocations of 105 joint synthetic frames, blob eb65aee72c65148c560adb4634eba3dde874323b, seed 61211123, no new draws. 6372 schedules per policy, 38232 simulations total. 1,187,909 counted checks per execution; two identical core V8 runs, then two identical runs from connector-fetched committed source/fixture. Shared baseline matches ten prior whole-packet metrics exactly. Node v22.16.0 installed, but GitHub DNS failure still prevents independent CLI/hash-wrapper execution. No measured CPU/serialization/network or acquisition throughput; byte counts are exact ASCII JSON plus hypothetical framing.

## Experiment

Compare previous bounded whole-packet shared priority lane with reserved independent control shares of 10%, 25%, 50% of the same TOTAL modeled payload service rate (8/32/128 kbit/s), a non-equal-budget case with an additional full-rate control lane, and 25% reservation where the standalone control packet is always lost. Each lane is nonpreemptive. Idle reserved capacity cannot be borrowed. This is NOT a TCP implementation or a claim that two sockets create physically independent bandwidth. No dynamic capacity allocation, OS buffers, retransmission, packet fragmentation, correlated loss or clock drift. One revocation per scenario. The atomic transaction always repeats the same generation barrier and denied reference mask; its delivery can revoke even when standalone control is lost. No authentication or multiple-generation protocol audit.

Same schedule and assumed 12-byte envelope as paired-fragment-pressure, 300ms original evidence lease, stale results and duplicate retry. Continuous logical display intervals integrated from 30ms revocation through 330ms. At ties process control receipt first, then data receipt, then sender events. Never renew original acquisition expiry. Old in-flight data can finish but cannot restore a revoked display after notification. Entire candidate arrays compared to exact original/recomputed fixture; no interpolated shape/height or probability. Loss case charges attempted wire bytes; counts only lost control packets whose modeled service completes before horizon. A zero maximum lag in a stratum with zero delivered signals is not a zero-latency measurement.

## Results (pooled simulated durations; not elapsed wall time)

| Policy | Valid reissue (s) | Revoked before notification (s) | Worst lag among delivered (ms) | Signals by horizon |
|---|---:|---:|---:|---:|
| Shared | 72.126324 | 276.281480 | 295 | 6360/6372 |
| 10% reserved | 68.157752 | 388.345255 | 299.445 | 4346/6372 |
| 25% reserved | 58.392594 | 358.954388 | 296 | 4608/6372 |
| 50% reserved | 40.264798 | 312.652089 | 196 | 6372/6372 |
| Extra full rate | 73.583820 | 255.225540 | 118 | 6372/6372 |
| 25% reserved, control lost | 58.392594 | 408.105810 | 151.667 | 4248/6372 |

Zero modeled post-notification revoked display for every policy. Max two pending packets (excludes active in-flight), no memory bound on actual OS or renderer. All equal-budget reservations worsen pooled pre-notification exposure and valid display duration versus shared; 50% improves worst delivered notification latency but costs 44.2% valid duration. Additional full-rate lane improves worst lag 60% and valid duration 2.0%, but doubles modeled capacity, not a free optimization. At 128 kbit/s shared and extraFull have identical valid duration; enqueue delay matters. At 8 kbit/s no valid reissue under any policy. With lost standalone control, every signal comes from a data-lane atomic transaction; valid duration matches split25 but invalid pre-notification exposure rises 13.7%. Zero delivery at 8 kbit/s in the loss case. Its lower worst *delivered* lag is selection bias; do not rank policies by that metric alone.

## Decision and hardware/host coordination

Keep bounded whole-packet shared priority as provisional default at a fixed bottleneck; retain redundant control metadata in atomic reissue. Consider a separate control connection only if real measurement establishes additional service or a useful scheduling advantage, not fixed reservation merely because the connection is separate. Instrument actual queue residence, OS accepted vs transmitted bytes, competing load, independent control/data receipt and physical presentation time; compare shared and dual sockets on the target LAN under equal total offered capacity and reconnect/loss. A separate path must share authority/session state and preserve original deadlines. Acquisition timestamps/clock bounds, reference validity and measured UART/SDR concurrence are separate prerequisites. No production promotion, no TX, raw recordings, payloads or real identifiers. Only scene-visualization branch paths modified.
