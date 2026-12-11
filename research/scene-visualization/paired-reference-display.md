# Paired radar / SDR reference revocation and display reissue — 2026-12-11

## Context

Current main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8, README, unified-sensing and acquisition-calibration docs, noncoherent fusion code/report, own branch native viewport, scene packet, atom attribution, fresh subset, provenance replay and scanout binding reviewed. Issue #3 and hardware PR #1 read: USB bridge diagnostics only, no verified radar UART activity or concurrent SDR acquisition. No protocol, hardware or physical resolution claim. 16x20, 0.7 m gates and 0.2 m/s Doppler bins remain simulator assumptions. No transmission, CSI, payload decoding, raw data or real identifiers.

## Reproduce

From repository root, Node.js (no dependencies):
```sh
git fetch origin research/temporal-fusion
git show 0006f82bf48aedc0a19346c5adb94313605abe6e:research/temporal-fusion/paired-iq-tracking.mjs > upstream-paired.mjs
node research/scene-visualization/paired-reference-display.mjs upstream-paired.mjs --svg > paired-reference-local.json
```
Use a byte-preserving shell. The CLI hashes the pinned upstream blob (82b5a602b24996edd141c5d5080934d9f27c67f3). Core functions executed twice in a JavaScript isolate against the connector-fetched exact blob, outputs identical; Node CLI filesystem/hash wrapper not independently executed. The figure is generated from actual candidate arrays, not truth points or anatomical shapes; not visually inspected in a renderer. No literature claims added.

## Experiment

Instrument the temporal fusion branch's guarded synthetic detector without changing its functions or hardware branch. Use seed 61211123, replicate zero of each of the 15 existing scenario types, full 48-frame reference-selection and radar timeline, and sample frames 0,12,18,19,24,30,36. This is a subset of upstream's existing bank, not independent holdout. 3117 simulated radar tensors plus 900 background tensors; 11534 simulated IQ blocks (independent synthetic reference monitor is assumed). The radar range profile is derived from the simulated power tensor. Reference group is anonymous synthetic transmitter slot k, not an actual discovered or calibrated source identity. The experiment injects immediate group revocation at display decision time, removes all selected links in that group, and reruns the same detector on retained inputs without adjusting thresholds or tracker. Compare to radar-only counterfactual and conservative withholding. No attempt to discover reference validity from raw RF. No post-revocation history or real clock scheduling is modeled.

The output includes exact planar grid candidate arrays with input node and reference-slot sets per snapshot, simulated acquisition end times and synthetic clock bounds. They are conservative possible dependencies at detector level, not per-candidate attribution. These are diagnostic fields, not a production wire schema. No z value, score, posterior covariance, calibrated probability or free-space semantics is fabricated. A 2D candidate is a marker, not a vertical column of occupied voxels. Reissue should obtain a new immutable render/evidence identity tied to the surviving input set and original acquisition/expiry deadlines; do not renew them on redraw. Actual lease gating, radar acquisition timestamps, reference epoch fields and packet integration are separate future work.

## Results

105 sampled frames; 94 with selected SDR links and 11 without. 6 had fewer than three radar tensors, yielding no candidates under the inherited gate. All 11 no-reference frames reproduced radar-only candidate arrays exactly. Of 94 link-bearing frames, switching to radar-only changed the ordered output in 15 and the position set in 14. Single reference group revocation (one hypothetical independent reissue per present group per frame) changed candidate sets in 18/177 cases (10.17%). 23 original positions disappeared and 23 new positions appeared. Withhold-all would hide 311 candidate instances across these 177 events; reissue produced 311 instances in aggregate, not necessarily the same locations or correct detections. No new abstentions due solely to revocation in these cases. No truth-based evaluation of reissued detections: these numbers are availability and position-change diagnostics, not precision, recall or localization gains. 1174 audit checks plus 9715 upstream checks per execution. No measured latency or live throughput; isolated test runtime is not a renderer or detector benchmark.

![Actual synthetic planar detector candidates](paired-reference-display.svg)

Example: crossing, frame 0, slot 1 revoked. One selected grid position moves 0.5 m, and the radar-only counterfactual happens to match the original full set. Reissuing only the old positions with a different label would be invalid even when they happen to match by chance.

## Integration decision

Use group-wide invalidation and recomputation rather than subtracting a color channel from the displayed scene. For the unified pipeline, maintain a separate planar marker layer until a validated 3D inversion exists. Retain the conservative all-possible-input dependency policy for the selection algorithm, including correlation groups and prior calibration; tracker histories require their own dependencies. Withhold or explicitly expire old snapshots when recomputation cannot complete inside their lease; do not reinterpret a withheld snapshot as free space. Do not enable spatial SDR constraints on physical data pending held-out validation. Next: connect the actual paired-node packet provenance (boot, sequence, acquisition interval, calibration and reference epochs, correlation group, revocation) to the existing lease gate, with a replay adversarial test for a late old frame after reference revocation. No other branch changed.

Source: [pinned temporal fusion report](https://github.com/ScivizLabVienna/wavesense/commit/0006f82bf48aedc0a19346c5adb94313605abe6e), [coordination issue](https://github.com/ScivizLabVienna/wavesense/issues/3), [hardware PR](https://github.com/ScivizLabVienna/wavesense/pull/1).
