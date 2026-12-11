# Independent radar fallback lease — 2026-12-11

## Context
Reviewed current main README, unified-sensing, acquisition-calibration, research docs, research index, radar-SDR fusion README and code, room10m experiment, own scene README, preceding incarnation audit code/report and paired-reference-display fixture. Reviewed issue #3 latest reports and hardware draft PR #1: USB-only diagnostics, no verified radar UART activity or concurrent SDR RX. Vendor [HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) checked today: 16 range gates, 20 Doppler entries, four-byte squared amplitude, nominal 0.7 m gates. Exact installed firmware, timing and scaling remain unverified. No new scientific paper claim.

## Experiment
A valid fused scene can have a shorter lease than its independent radar-only reconstruction. Instead of retaining stale fused positions, relabeling them, or clearing everything, send the exact independently recomputed radar-only array with a separate acquisition deadline and use it only while that deadline remains valid. Compare receipt-relative TTL, comparing producer deadline directly against receiver clock, bounded clock conversion with one candidate array, and bounded conversion with both arrays.

Given a synthetic producer-minus-receiver clock offset in [-40,+40] ms, the latest possible producer-domain now is receiver-now +40 ms. Admit and display only before the earliest possible acquisition-end plus TTL. For fused evidence use the minimum over SDR and radar dependencies. In production the mapping must have a certified current offset interval including drift and uncertainty, clock/boot epoch, and a bounded render/presentation horizon; the +40 ms value is only a stress input. Missing or expired mapping means withhold, not zero occupancy. Apply existing generation/incarnation guards independently before selecting a candidate, and do not renew deadlines on duplicates. This experiment isolates expiry with a fixed valid authority generation; it does not implement a combined network protocol, multiple scene ordering or revocation.

## Reproduce
From repository root: `node research/scene-visualization/paired-dual-lease.mjs`

Fixture blob eb65aee72c65148c560adb4634eba3dde874323b, seed 61211123, 84 of 105 existing synthetic planar joint radar tensor + SDR I/Q-derived frames with nonempty full candidates, at least one radar and reference. No new geometry or random draws. Use exact full and radar-only arrays; an empty radar array withholds markers, not free space. Existing reference-end minus clock-bound is used as both the conservative lower endpoint and worst-case illustrative truth; radar end is assumed 50 ms before nominal frame time. Both use hypothetical 300/600 ms TTL, not recommendations. Five arrival ages 0/50/150/300/450 ms; five in-bound offsets -40/-20/0/+20/+40 ms and one hidden +80 ms offset. Evaluate 66 instants at 10 ms spacing per arrival/policy. 20,160 policy-schedules; 601,018 counted checks per execution, two identical V8 runs of exact CLI computational function. Committed code/results fetched successfully, CLI wrapper not independently executed.

## Results
Within declared offset bound, 2,100 schedules per TTL/policy:

| TTL | Policy | Invalid schedules | Valid fused instants | Valid radar-only instants |
|---|---|---:|---:|---:|
| 300 ms | receipt TTL | 2100 | 7815 | 0 |
| 300 ms | producer clock naive | 389 | 6780 | 0 |
| 300 ms | bounded single | 0 | 4602 | 0 |
| 300 ms | bounded dual | 0 | 4602 | 13458 |
| 600 ms | receipt TTL | 2100 | 49155 | 0 |
| 600 ms | producer clock naive | 725 | 47112 | 0 |
| 600 ms | bounded single | 0 | 42378 | 0 |
| 600 ms | bounded dual | 0 | 42378 | 24822 |

Pooled valid sampled instants 46,980 single vs 85,260 dual (+81.48%); no additional valid fused instants, only radar-only. These are isolated replay schedules, not elapsed live display time or localization accuracy. Hidden +80 ms offset breaks both bounded policies: dual shows expired evidence in 252/420 schedules at 300 ms and 420/420 at 600 ms. Receipt-based TTL is unsafe even without clock error due to acquisition and transport age. Additional radar payload may increase latency; not modeled or measured.

## Decision and coordination
Recommend independently leased radar-only candidates in atomic scene transactions, subject to current authority, actual acquisition intervals, verified clock-domain mapping and generation binding. At display cook recompute validity against monotonic time; a cached active GPU buffer must be independently disabled on expiry. [Derivative Execute DAT](https://docs.derivative.ca/Execute_DAT) documents frame-start/end callbacks, but these do not prove presentation or scan-out deadlines. Request measured clock mapping uncertainty over USB load/reconnect and separate radar/SDR acquisition-end bounds; test delayed arrival and expiry with exact independent fallback and no relabeling. Physical acquisition, RF calibration, network overhead and TD cook/presentation untested. No TX, raw recordings or real identifiers. Only own branch/path changed.
