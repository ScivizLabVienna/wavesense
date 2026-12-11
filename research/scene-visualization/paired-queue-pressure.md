# Atomic scene reissue under queue pressure — 2026-12-11

## Context and scope
Read main README, unified-sensing, acquisition-calibration, research plan/index, room10m results and radar-sdr-fusion README/code; own branch README and paired-reference-display/paired-atomic-reissue source and report; issue #3 and draft hardware PR #1. PR #1 head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d remains USB bridge diagnostics, no verified radar UART activity or concurrent SDR. Recent other-track reports document weak or negative held-out mixed-IQ utility and unverified source association; radar-only remains default, SDR geometry disabled. This experiment models visualization delivery of existing synthetic joint-detector outputs only, not additional localization or hardware progress.

Primary docs checked via search result text (direct page opens failed): [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) lists 16 range gates, 20 Doppler bins, four bytes per power value, four-byte header/tail and 70 cm gates. Nominal 115200 baud, 8N1 implies 111.8 ms for 1288 bytes if serialized contiguously, not measured firmware cadence. [Derivative TCP/IP DAT](https://docs.derivative.ca/TCP/IP_DAT) documents arbitrary TCP read boundaries and delimiter-based line framing. Neither establishes the actual acquisition or rendering throughput. No new paper claim.

## Reproduce
From repo root: `node research/scene-visualization/paired-queue-pressure.mjs`
Fixture Git blob eb65aee72c65148c560adb4634eba3dde874323b, inherited seed 61211123, all 177 original synthetic reference-group recomputations from 105 frames. No invented shapes, additional random draws, or fresh acquisitions. Computational core executed twice identically in available JS runtime, 809925 checks each; committed core and fixture retrieved and executed a third time, matching committed JSON exactly. Node v22.16.0 exists locally but Git checkout fails DNS resolution; Node CLI wrapper and hash check not independently run. No host network, serialization time or compute timing benchmark claimed. Exact payload byte counts used as model inputs.

## Model
Prior audit held delivery latency equal despite larger nested transactions. Here compare the SAME atomic packet and control format across three application queue policies: FIFO; control priority at packet boundaries (unbounded within finite experiment); and control priority + one latest pending scene, dropping superseded scenes and purging/rejecting old generation on sender revocation. A single packet in flight cannot be preempted in any policy. Initial old scene is already at receiver at t=0. Each scenario enqueues 0/4/16 old scene packets at 5ms + 1ms increments; revocation at 30ms; control enqueue at 30/70ms; valid reissue at 45/85ms; old worker results at 50/95ms; valid retry at 150ms. Original acquisition deadline retained, assumed oldest radar input 50ms before t=0, SDR end minus clock bound as in previous audit; TTL 300ms. Receiver requires matching generation, increasing sequence and non-revoked dependencies. End at 330ms; sample every 5ms, conservatively require lease through next quantum. Each modeled packet occupies ceil(ASCII JSON line bytes * 8e6 / rate) microseconds at hypothetical effective payload rates 8/32/128 kbit/s. These are sensitivity parameters for host-to-display queue service, NOT actual radar UART baud or measured LAN bandwidth. 6372 schedules per policy, 19116 policy simulations.

## Results
| Metric | FIFO | Control priority | Bounded latest |
|---|---:|---:|---:|
| Maximum queued packets (excludes 1 in flight) | 20 | 20 | 2 |
| Maximum queued JSON bytes | 3094 | 3094 | 342 |
| Any revocation signal delivered by horizon | 4248 | 6372 | 6372 |
| Revoked visible sample ticks before signal | 70115 | 55996 | 54049 |
| Revoked visible sample ticks after signal | 0 | 0 | 0 |
| Valid reissue sample ticks | 8123 | 8104 | 12849 |
| Cases with valid reissue | 1059 | 1057 | 1676 |
| Valid reissue ticks at 8 kbit/s | 0 | 0 | 0 |
| Valid reissue ticks at 32 kbit/s | 686 | 686 | 2037 |
| Valid reissue ticks at 128 kbit/s | 7437 | 7418 | 10812 |

Bounded latest queue improves pooled valid reissue sample ticks by 58.2% vs FIFO and reduces pre-notification revoked sample ticks by 22.9%. Control priority alone slightly reduces valid reissue ticks (negative finding). No policy restores visible reissue at 8 kbit/s in this sweep. Worst first-signal lag remains 293ms across all three; at 32 kbit/s it falls from 189.5ms FIFO to 84.5ms both prioritized policies. Bounded policy discards 49708 pending or stale scene packets across schedules. These are deterministic model counts, not measured availability, throughput or latency. See results JSON for rate-stratified counters; signal lag sums are conditional on delivery by horizon (different denominators).

## Integration and limitations
Prioritize independent small control messages and one latest scene BEFORE serializing into a socket; a priority queue cannot overtake bytes already accepted by a TCP stream. Keep independent expiry and generation barriers. The bounded cap here covers application pending packets only, not OS socket, driver, GPU or display buffers. No fragmentation, transport headers, retransmissions, connection loss, OS buffers, concurrent callback, multi-generation revocations, independent control channel, or scanout modeled. FIFO and priority are finite-stimulus baselines, not production recommendations. All packets are trusted typed fixture objects; no parser/security validation in this audit. No post-notification revoked evidence at sample instants is not proof of continuous blanking between samples. No geometry, height, calibrated probability or RF coherence inferred; no TX, raw records or identifiers.

Hardware/host integration: measure control and scene queue bytes, high-water mark, dropped/coalesced scenes, bytes already in flight, time from revocation decision to control receipt, and actual display blanking; measure UART and SDR acquisition separately. Preserve node/boot/config/calibration/reference epochs and acquisition intervals/uncertainty. Consider a separate control connection only after testing independent queueing and expiry. No changes outside scene-visualization branch.
