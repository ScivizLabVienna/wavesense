# Fresh-subset stream contract: expiry after publication — 2026-12-10

## Problem

The preceding fresh-subset reconstruction recomputes all candidates using fresh inputs at the instant of inference. Those inputs may expire while the resulting packet waits in transport or is repeatedly rendered. A receiver must not make an old reconstruction fresh by assigning it a new receipt timestamp. This increment implements and tests an independent, explicitly synthetic packet schema and latest-only receiver policy over the **actual** 64 stored reconstructions, not invented point clouds. It does not rerun inference or simulate independent radar acquisitions.

## Reproduce

From repository root on research/scene-visualization, using Node.js (no dependencies):

```sh
node research/scene-visualization/fresh-stream-contract.mjs
```

The optional argument is an exact copy of fresh-subset-results.json; the CLI checks Git blob SHA-1 9e616ea92b5b057d9ed44945287185809a10b9f8. The core functions were executed directly in a JavaScript isolate on the connector-fetched fixture; 2501 assertions passed. The Node file/hash wrapper, real socket transport and TouchDesigner were not executed here. Git CLI network resolution was unavailable in the local container; do not infer CLI verification from the isolate test. Results in [fresh-stream-results.json](fresh-stream-results.json). Main README, research/calibration/experiment-log docs, main room10m experiment, scene README, provenance replay, previous fresh-subset experiment/fixture/report and existing Python replay/adapter were reviewed. No external code or new paper claims. The vendor debug documentation and Derivative Script CHOP documentation were inaccessible in this run; actual 16 x 20 firmware framing and TD callback behavior remain unverified.

## Contract

- One bounded ASCII LF-delimited JSON snapshot, schema fresh-subset-replay-v1; the 64 frames round-trip all 80 actual candidate instances with unchanged coordinates and scores. No scoring-only full-reference count, withheld count, truth, calibrated probability or inferred anatomy. Explicit synthetic source/fixture identity, seed (scene identity), simulation clock, source sequence/time, null physical acquisition/calibration fields and SDR not used. Candidates carry every possible input evidence ID and mask; source evidence intervals must be consistent with that mask and fresh at publication.
- Receiver keeps exactly one accepted snapshot, with source sequence and local arrival in a **trusted common simulated clock**. It accepts a newer sequence, rejects an older sequence, and does not refresh receipt age for duplicates. A newer unavailable snapshot replaces a previous valid one; do not resurrect an earlier snapshot. An independent scene requires explicit reset. Identical-sequence packet must match canonical JSON bytes. Initial missing sequences are not counted as gaps. It is an offline policy experiment; not an authenticated or hardened protocol, not a byte-stream framer, not the existing v1 voxel server or a deployed TD adapter. JSON duplicate object keys are not rejected by JSON.parse; production parser must reject them and handle resource/connection limits.
- Receipt-only baseline and evidence-aware receiver use the same event ordering and one-slot state. Both expire receipt age over 300 ms. The latter additionally withholds a previously valid reconstruction if **any** input's conservative oldest time is over 300 ms old. No dependency dropping without actual reinference. It keeps valid reconstruction with no candidates distinct from unavailable source, stale evidence, stale receipt and startup unknown. Neither unavailable nor no candidates demonstrates free space. Expiry is inclusive at the threshold. For this fixture every initially fresh input is already 50 ms old when published: at most 250 ms of evidence validity remains. Receipt and evidence times share a simulated domain; this does not solve clock synchronization or unknown network delay.

## Paired synthetic delivery benchmark

Eight original independent scene seeds: 917201, 917239, 917283, 917327, 917369, 917413, 917459, 917503. Eight source frames per scene at 250 ms cadence. Rendering sampled every 25 ms from first source time until 600 ms after final source time, 760 ticks/profile. Transport schedules are fixed illustrative scenarios, independent of geometry, not empirical timing distributions. Every even-indexed delivered snapshot gets a duplicate 80 ms later. Nominal arrival delay 20 ms; jitter/reorder delays by frame [20,310,15,170,290,15,0,320] ms; outage delays [20,70,5,35,120,15,30,20] ms with source frames 3–5 not delivered. All source frames use the preceding synthetic simultaneous-tensor age-mask experiment. No physical RF measurements, no actual asynchronous acquisition, no socket or TD throughput.

| Profile | Receipt-only visible ticks | Of these: expired evidence | Evidence-aware visible ticks | Evidence-aware expired visible ticks |
|---|---:|---:|---:|---:|
| Nominal | 406 | 16 | 390 | 0 |
| Jitter/reorder | 312 | 168 | 144 | 0 |
| Outage | 288 | 40 | 248 | 0 |
| Total | 1006 | 224 | 782 | 0 |

Across profiles, receipt-only policy displays 464 expired candidate-tick instances; these are repeated display instances, not unique detections or independent observations. The new policy eliminates these by construction, while reducing visible ticks 22.3% relative to receipt-only (53.8% in jitter/reorder). This is a conservative age-policy result, not improved localization/recall or evidence that stale candidates were false. At jitter/reorder 24 late packets were ignored and 16 sequence gaps counted; duplicate packets do not extend validity. The fixture serializes to 54,103 ASCII bytes total (845.36 mean and 1,393 maximum per snapshot including LF). This is exact payload size, not a bandwidth/compute benchmark; no timings measured.

## Decision and hardware falsification

Keep evidence-aware expiry separate from receipt staleness. For actual integration, independently calibrate the relationship between producer acquisition timestamps and receiver clock with explicit conservative bounds; if unavailable, mark evidence timing unknown, do not substitute local receipt. Propagate source clock/session identity and uncertainty, account for transport, processing and render delay. Test on hardware with timed known reflector events, deliberately slow consumers, source restart, partial frames, duplicate/conflicting messages, clock resets and long disconnect/reconnect. On a calibrated live stream, expire candidates based on a validated motion/error/age budget and assess loss of legitimate visibility, false coasting and uncertainty versus a receipt-only baseline across held-out scenes. Recompute on fresh subsets when possible rather than simply withholding. Keep source sequence distinct from heartbeat and render ticks; do not advance evidence time on either. Integrate with bounded actual TCP replay and TD adapter only after explicit clock mapping and schema checks. Do not mix with the older synthetic voxel packet. No real-time claims, SDR fusion, raw captures, transmissions or personal data; main and other tracks untouched.
