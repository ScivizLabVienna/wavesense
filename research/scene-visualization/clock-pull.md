# Conservative evidence age over unsynchronized pull clocks — 2026-12-10

## Increment

The previous shared-simulation-clock contract assumed that the display and producer knew the same time origin. For a trusted pull connection, a conservative upper bound on evidence age does not require estimating the absolute offset between these two host clocks. It still requires a valid producer-domain mapping of actual sensor acquisition times, bounded clock rates, and a fresh reply timestamp captured causally after the request begins. This prototype is synthetic only.

Let E be the oldest evidence timestamp in producer clock, S the producer timestamp sampled after receiving the request and before sending the reply, C0 the local time just before sending the request, and C1 the local time at the display decision. For both clock rates bounded relative to physical time by [1-r,1+r], real age at decision is at most ((S-E)+(C1-C0)+2 us)/(1-r), rounded upward. The 2 us accounts for integer microsecond truncation in the two intervals. Add a conservative real-time render-to-display budget if one is known. Proof: actual age is the elapsed time between the evidence event and producer stamp plus elapsed time from producer stamp to decision; the latter interval is contained in the whole client request-to-decision interval. This double counts outbound latency and can abstain on otherwise valid evidence. It does not assume symmetric network delay. Unknown clock-rate bound disables visibility. Unknown actual acquisition mapping is not fixed by this algorithm; do not use synthetic replay timestamps as live acquisitions. A server clock reset or incorrectly stamped response invalidates the proof.

The new Python 3.10+ test module uses bounded ASCII JSON, duplicate-key rejection, strict provenance, conservative candidate dependencies, one request per TCP connection and one response; server binds loopback only. No queue of past reconstruction messages. It preserves actual selected candidate coordinates and heuristic scores, does not render additional geometry, and uses a separate synthetic envelope with null physical calibration/acquisition fields. The server chooses a snapshot based on its synthetic replay clock; stamp is separate from original evidence times. No sender or receiver SDK integration yet. A single-frame fixture is used for the localhost experiment, so it does not demonstrate dynamic scene updates. This is not a hardened public network service. Long-lived worker, latest-only client/session enforcement, sequence rollback checks, source restart handling and actual render adapter are still absent in this module.

## Reproduce

From repository root, with Python 3.10+ (standard library only):

```sh
python research/scene-visualization/clock_pull.py research/scene-visualization/fresh-subset-results.json
```

The default CLI checks exact Git blob SHA-1 9e616ea92b5b057d9ed44945287185809a10b9f8. Network DNS failed in the local container, but the GitHub connector retrieved and verified that fixture blob and its first complete scene frame (seed 917201, sequence 0, two candidates, mask 31). The following equivalent extract is what was locally tested, after transferring that first frame's relevant fields; the full blob/hash path has not been executed locally:

```sh
python -c "import json; d=json.load(open('research/scene-visualization/fresh-subset-results.json')); json.dump({'scene_frames':[d['scene_frames'][0]]},open('clock-local-extract.json','w'))"
python research/scene-visualization/clock_pull.py clock-local-extract.json --local-extract
```

The tested code blob (local git hash-object and connector fetch agreed): 0013d1312e5e1bcb7967760b65204a3d6c467f8e. Python 3.13.5. No RNG; exhaustive Cartesian grid. All 1010 assertions passed, including 972 mathematical age checks, duplicate-key/provenance/framing rejection, candidate parity, unknown clock and expiry. Test used actual localhost TCP with 30 one-shot connections to a single synthetic frame; server deliberately splits writes, which need not produce distinct TCP reads. No actual RF samples or personal data.

## Results

Grid: producer evidence age at reply 50, 200, 260, 310 ms; each network direction independently 0, 10, 100 ms; post-receipt hold 0, 50, 150 ms; producer and client rates independently -100, 0, +100 ppm, arbitrary different clock origins. 300 ms provisional evidence TTL, zero added render budget for this experiment, illustrative 100 ppm bound (not calibrated). Cases are deterministic stress conditions, not statistically independent scenes or representative network frequencies.

| Policy | Visible cases | Expired visible cases |
|---|---:|---:|
| Receipt-only | 972 | 540 |
| Oracle real age | 432 | 0 |
| Conservative age bound | 297 | 0 |

Negative result: the bound rejects 135/432 (31.25%) otherwise valid decisions, in part because outbound delay is counted again and a positive rounding/drift margin excludes exact-boundary cases. No detection/localization gain implied. Clock uncertainty at sensor-to-producer stage remains outside this model.

Recorded first local run:
- 30 loopback requests, median 283.5 us from immediately before send through complete response decode; excludes connection setup.
- 300 encode+decode iterations, median 91.3375 us; no warmup, tiny two-candidate fixture, environment-specific.
- 1102 bytes in the selected test envelope (includes LF).
- No sensor cadence, network LAN, GPU, TD cook, full pipeline or throughput measurements.

## Source and integration audit

Reviewed main README, HANDOVER, research/calibration/experiment-log docs, main room-scale/render experiments, scene branch README, previous fresh-subset and fresh-stream reports/code, and older Python replay/adapter. The [Waveshare HMMD vendor page](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), retrieved 2026-12-10, documents a debug RDMAP with 20 Doppler entries by 16 range gates, 4 bytes per squared amplitude, Doppler-major ordering, 4-byte header and tail, 70 cm gate length and default 115200 baud. This supports a 1288-byte documented frame for that module, not a verification of the deployed firmware, bin calibration or sustained cadence. Nominal 8N1 wire time ~111.8 ms exceeds the documented 100 ms general refresh period; measure actual debug cadence, do not infer 10 Hz. No new paper claims. [Derivative Script CHOP class](https://docs.derivative.ca/ScriptCHOP_Class) confirms float32 channel/sample arrays; TouchDesigner has not been executed here. The next implementation should keep one validated snapshot and its original C0 plus producer stamp, never refresh them on duplicate or heartbeat, expire at render cook with actual render budget, handle clock resets and reconnects, and explicitly map unknown/stale/unavailable/valid-empty separately. Test multi-frame replay and producer-to-sensor calibration with independently timed reflector events before hardware deployment. No SDR fusion, no transmissions, no changes to main or other tracks.
