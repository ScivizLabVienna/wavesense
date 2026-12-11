# Atomic reference authority + reconstruction reissue — 2026-12-11

## Context
Read main README, unified-sensing, acquisition-calibration and research docs, main room10m results and radar-sdr-fusion README/code, scene branch README, paired-epoch-barrier source/report, paired-reference-display fixture, fresh-stream and scanout-binding contracts. Issue #3 and draft hardware PR #1 reviewed. PR still reports USB diagnostics only, no verified radar UART activity or concurrent UART+SDR; no new physical results. Other tracks report negative/mixed synthetic SDR utility, including temporal fusion mixed single-channel IQ and corrected reference-assisted Doppler. Do not treat ambient discovery as a verified reference or enable SDR spatial fusion by default.

Primary documentation rechecked: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor describes debug RDMAP 20 x 16 x 4 bytes plus four-byte header/tail, 70 cm gates, nominal 115200 baud. 1288 bytes at 8N1 requires ~111.8 ms wire time, not measured cadence. https://derivative.ca/UserGuide/ScriptCHOP_Class documents float32 channel arrays; no proof of atomic presentation. No new paper claim.

## Reproduce
From repository root:
```sh
node research/scene-visualization/paired-atomic-reissue.mjs
```
Fixture: paired-reference-display-results.json Git blob eb65aee72c65148c560adb4634eba3dde874323b, seed 61211123, all 177 original synthetic reference-group recomputations from 105 frames. No new reconstruction, truth shape, or random draws. Direct execution of source computational core twice with connector-read fixture yielded identical results (1,880,127 checks each). Node CLI wrapper and hash verification at runtime were not executed here; connector blob identity checked. Results in paired-atomic-reissue-results.json.

## Design
The previous split control/scene protocol fences on a newer generation but drops a scene that arrives ahead of control. Preserve the same generation barrier, sequence checks, conservative original acquisition lease and session identity, but let a recomputed scene include its authoritative *full* control snapshot, atomically validated and applied by the receiver. A separate control path can still invalidate early. Require exact same generation, no denied reference group, bounded planar candidate array; contradictory current control or latest duplicate payload latches closed. An empty scene clears display; replay never renews its deadline. Late workers with old generation are rejected even with higher publication sequence. No arbitrary buffering of ahead scenes.

This is a logical transaction in one receiver call, not atomic RF acquisition, TCP delivery, GPU upload or scanout. Assumes a trusted host supplies immutable, correct generation/dependency/lease metadata and authentic control snapshots. It does not detect a worker falsely relabeling old geometry, nor prove all historical duplicate identities are immutable. Standalone control and scene packets are trusted typed fixture objects; transaction validation is illustrative, not a hardened parser (bitmask domain, range, size and authentication must be enforced at the wire boundary). No slot reuse; multiple successive revocations, epoch restart, concurrent callbacks and bounded actual network queueing remain to be tested. No height or probability semantics.

## Sweep
Identical 96 schedules per revocation to preceding barrier audit; revocation at 30ms, separate control at 30/55/100ms or lost, recomputed scene at 45/85/130ms or lost, delayed old worker at 50/95/140ms, retry at 150ms or absent. Old duplicates, old control and wrong-session packet injected. Time quantum 5ms, TTL 300ms, radar oldest acquisition age assumed 50ms; deadline capped at original earliest input age, including SDR end timestamp minus clock bound. No refresh on reissue. For atomic variant the recomputed packet includes authoritative control; same delivery time and loss as its split scene counterpart (idealized equal-delay comparison, not a measured transport effect). 16,992 schedules.

| Metric | Split | Atomic |
|---|---:|---:|
| Valid reissue 5ms quanta | 22,486 | 65,584 |
| Cases with any valid reissue | 2,906 | 6,850 |
| Revoked quanta after first signal | 0 | 0 |
| Revoked quanta before first signal | 97,605 | 97,605 |
| Withheld quanta after revocation | 899,429 | 856,331 |

4,032 schedules gain valid reissue time; none lose it in this sweep. 2.917x valid reissue time, not a physical availability or throughput improvement. 354 distinct ASCII JSON lines (fresh and retry per revocation) occupy 40,402 bytes for scene-only and 86,332 bytes for nested transaction (2.137x; excludes separate control packets, framing beyond LF and repeated delivery). No serialization/compute timing claimed. Negative controls include malformed generation pairing, denied dependency, contradictory authority and duplicate, wrong session, expired lease, old worker, empty scene. Both policies still expose evidence before any delivered signal; no receiver can infer an unseen revocation from these packets alone.

## Integration
Use atomic authoritative snapshot + recomputed candidate payload when reissuing after revocation; keep separate prompt control and independent expiry. Use immutable worker input IDs and dependency generation captured at inference start, not restamped on publication. Use bounded queues, latest-only receiver, session/boot/calibration/reference epochs and anonymous correlation groups; integrate with the output identity binding from scanout-binding.md. Avoid float32 channels as authority identifiers: keep exact metadata outside geometry arrays and bind to the actual selected output. Measure real control/scene queue delays, packet-size effects, acquisition interval/clock uncertainty and physical blanking before deployment. An unknown/withheld image is not empty room. No raw records, payload decoding, TX, Wi-Fi CSI, main or hardware edits.
