# Increment 3: provenance-aware synthetic pursuit replay (2026-12-10)

Read main README and acquisition/calibration, research and experiment-log docs, main room10m experiment, and prior scene-v1 README, replay and TD adapter. Main at 3efda8f044debbe084c0c3d35eeb414593bced9f. Reused the temporal branch's actual inference functions from commit 870d384a87e3edfa48f29e053d2e9d7a023801a7, blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65, without changing that branch.

This is a **separate experimental synthetic v2 packet**, not a compatible replacement for the existing v1 TCP server. It replays the upstream dropout scenario with seed 561577, 16 frames, 4 available radar maps normally and 0 during frames 7–9. Truth enters the simulator only. Output contains computed synthetic reconstruction candidates and tracks, not truth coordinates, shapes, raw RF, or personal data. A bitmask describes inputs available to the estimator, not attribution of an individual track or proof a sensor contributed. No SDR. Simulated time in integer microseconds is NOT acquisition time. Acquisition clock and calibration are explicitly null.

The candidate score is the upstream pursuit residual-reduction heuristic, not a probability. Track updates are inferred from inferred candidates; prediction-only states retain the previous update timestamp and have separate display styling. XY model variances are not calibrated covariance; z spread is the upstream heuristic 0.8 m. SVG draws actual candidate centers and XY model spread, not anatomical geometry. A missing candidate is not negative occupancy. Out-of-room positions are rejected by this prototype rather than clipped into misleading locations.

![Actual synthetic reconstruction and tracker replay](provenance-replay.svg)

## Reproduce

From repository root, Node.js, no dependencies. Obtain the pinned upstream commit from the same repo if not already present:
```sh
git fetch origin research/temporal-fusion
git show 870d384a87e3edfa48f29e053d2e9d7a023801a7:research/temporal-fusion/background-pursuit-tracking.mjs > upstream-temporal.mjs
node research/scene-visualization/provenance-replay.mjs upstream-temporal.mjs --export
```
The CLI checks the Git blob SHA-1 before executing the pure JS functions; use a byte-preserving shell (e.g. Git Bash on Windows). This run executed the identical core JS functions in the tool JS isolate against the verified fetched source; the Node file I/O and SHA wrapper were not independently executed. No random seed beyond the upstream seed and scenario. Counters are deterministic; timing is environment-specific. The existing v1 protocol and TouchDesigner adapter are unchanged.

## Results and limitations

16 frames, 39 candidate instances, 42 track instances; 3 all-sensor-dropout frames with zero candidates and 9 prediction-only track instances. The first test incorrectly expected an updated confirmed track at frame 10 (recovery); it failed. Inspection showed that the old tracks expired after the upstream 0.8 s limit and new detections require two hits. At frame 10 there are 3 candidates but zero confirmed tracks. At frame 11, 0.181922 s later in simulation, IDs 4, 5, 6 are confirmed rather than old IDs 1, 2, 3. At frame 14, one prediction-only track coexists with available radar inputs. This is a useful reason to display candidate, track and availability layers independently rather than conflate them. No tracker thresholds changed.

10 malformed provenance/state sequences rejected. Payload 672–1439 bytes including LF. See JSON results for serialize/parse/validate microbenchmark only. No acquisition, network, GPU, TD or inference throughput measured. This is one existing nominal synthetic trajectory, not new held-out detection evaluation. Complete/partial sensor availability is derived from actual simulated maps, but independent acquisition clocks, source ages, asynchronous observations, calibrated uncertainty, and per-candidate evidence contributions are not implemented. V2 validator is a synthetic fixture diagnostic, not a hardened public network parser or a live sensor contract. SVG is generated programmatically and not visually inspected in a renderer during this run.

Next gate: design sensor-specific clock mapping and validity intervals in a separate live schema; integrate with the bounded receiver only after implementing freshness at both observation and publication layers. Distinguish stale evidence, no observations, and valid negative observations. Do not assign measured geometry or numerical confidence to these tracker outputs.
