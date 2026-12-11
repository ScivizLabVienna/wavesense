# Scene fragmentation under queue pressure — 2026-12-11

## Context
Read current main README, unified-sensing, acquisition-calibration, research plan/index, room10m results and initial radar-SDR fusion README/code; own branch README and queue-pressure implementation/report; issue #3 and hardware PR #1. Latest SDR and temporal reports still withhold geometry (same-frequency source substitution and hidden clock/gain nuisances). Hardware PR #1 reports USB diagnostics, zero observed UART bytes in the reported diagnostic, no verified concurrent SDR. Radar-only remains production default. This audit transports actual existing synthetic joint reconstruction outputs; no new reconstruction or geometry is inferred.

Primary protocol reference: [Waveshare HMMD mmWave Sensor](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), checked 2026-12-11: documented 16 range gates, 20 Doppler bins, four bytes per power value, four-byte header and tail, 0.7m gates and nominal 115200 baud. This gives 1288 bytes and 111.8ms at 8N1 if contiguous, not measured firmware behavior. Prior track [Derivative TCP/IP DAT documentation](https://docs.derivative.ca/TCP/IP_DAT) informs the distinction between application framing and TCP read boundaries; direct retrieval failed this run. No new paper claim.

## Reproduce
From repository root: `node research/scene-visualization/paired-fragment-pressure.mjs`.
Fixture blob eb65aee72c65148c560adb4634eba3dde874323b, seed 61211123, all 177 original synthetic reference-group recomputations from 105 frames. No new random draws. Two identical JS computational-core executions (1,157,888 checks per run), plus exact replay of committed source and fixture against committed results. Node v22.16.0 is installed but direct Git checkout fails DNS; CLI/hash wrapper not independently executed. Source and fixture blobs confirmed through GitHub. No measured compute/serialization timing, sensor or network throughput; exact ASCII JSON byte lengths and assumed framing overhead are model inputs.

## Model
Compare four policies with the SAME atomic transaction/control content, bounded latest pending scene, control priority, and purge of obsolete sender generations. Cap 0 sends one whole scene packet; 32, 64 or 128 are maximum scene payload bytes per fragment. A hypothetical 12-byte envelope is charged for each fragment including whole control/scene packets. Control is never split; can interrupt only at fragment boundaries. Abandon active obsolete scene remainder after the current fragment; receiver reassembles exactly one partial scene, discards on higher control generation or next scene start; display commits only on complete byte-exact JSON and valid generation. Model uses trusted out-of-band fragment IDs, offsets, generations and lengths; the 12-byte envelope is NOT a designed or validated wire encoding. Control priority cannot preempt bytes already buffered in a real TCP stream.

Previous stimulus retained: effective payload link 8/32/128 kbit/s (hypothetical host-to-display, not UART baud), bursts 0/4/16, revocation 30ms, control enqueue 30/70ms, reissue 45/85ms, stale worker results 50/95ms, retry 150ms. Original lease 300ms with assumed oldest radar input 50ms before t=0 and SDR timing bounds from fixture. 6372 schedules per policy, 25488 simulations. Unlike prior sampled-tick audit, integrate exact logical visibility durations between event times, clipped to original expiry, from revocation through 330ms. At an event, apply receipt before enqueues. No modeled visibility after lease or after notification of incompatible generation. No clock drift, packet loss, scanout or asynchronous callbacks. Times are integer microseconds, not measured latencies.

## Results (pooled synthetic logical durations, not real elapsed time)
| Scene cap | Whole | 32 B | 64 B | 128 B |
|---|---:|---:|---:|---:|
| Worst first-signal lag, delivered cases (ms) | 295 | 141 | 169 | 233 |
| Cases with signal by horizon | 6360 | 6372 | 6372 | 6372 |
| Valid reissue duration (s) | 72.126324 | 56.674106 | 63.115232 | 67.107349 |
| Revoked before notification (s) | 276.281480 | 270.849864 | 276.145870 | 273.866228 |
| Revoked after notification (s) | 0 | 0 | 0 | 0 |
| Cases with valid reissue | 1861 | 1496 | 1660 | 1738 |
| Wire bytes started (includes partial in flight) | 4086128 | 4689648 | 4309964 | 4050984 |
| Abandoned receiver partial scenes | 0 | 3396 | 1680 | 400 |

32B lowers worst delivered signal lag 52.2% but reduces valid reissue duration 21.4% and lowers pre-notification invalid exposure only 2.0% overall. Negative finding: all caps reduce valid reissue duration at all nonzero-availability rates; at 128 kbit/s all fragment caps increase pre-notification revoked exposure, despite priority. The slowest rate again yields zero valid reissue in all policies; fragmentation does not rescue the lease. At 128 kbit/s worst delivered signal lag is identical (44.875ms) across caps because control enqueue delay dominates. Whole packet policy has 12 undelivered signals by horizon; maxima are conditional on delivery. Fragmentation is not a universal improvement. Maximum two pending packets (excludes active and in-flight), observed receiver partial maximum 278 bytes including complete assembly just before parse; no hard parser allocation bound validated. See JSON for stratified results.

## Integration decision
Keep bounded whole-packet atomic scene transport as the default pending measured host performance; do not enable fixed fragmentation solely on these model results. If a measured revocation SLA cannot be met, compare independent control connection with genuinely bounded socket buffering or adaptive fragment size, preserving original expiry. Instrument control-decision/enqueue/receipt/display times, bytes accepted into socket, partial assembly discards, queue high-water and epoch changes; measure acquisition separately. Test reconnect/multiple revocations, explicit header encoding, malformed fragments and receiver allocation limits before network deployment. Do not equate exact logical interval checks with screen blanking or RF accuracy. No TX, raw recordings, identifiers, invented height or calibrated probabilities. Only scene-visualization paths changed.
