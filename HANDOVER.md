# Wavesense — autonomous hardware research handover

**Updated topology: 2026-12-11.** Read [unified sensing architecture](docs/unified-sensing.md) and [coordination issue #3](https://github.com/ScivizLabVienna/wavesense/issues/3) first; they supersede older independent-device assumptions and define dynamic RF references and isolated TX research. Each radar debug UART is connected directly to its paired ESP32-S3 SDR board. Validate simultaneous UART and SDR acquisition on that board. This is an executable research brief for an engineering agent with physical access to the boards, acquisition host, room and TouchDesigner workstation. Treat the entire document as the continuation prompt. The source of truth is the versioned repository, not previous chat summaries. The six research tracks are consolidated in main as research artifacts; they have not been activated in a production pipeline. This handover indexes them rather than duplicating their contents.

## 1. Mission

Continue Wavesense autonomously as a scientific engineering project: build, calibrate, validate and deploy a real-time, non-wearable, room-scale dual-frequency RF motion sensing and probabilistic 3D/4D reconstruction system for live scientific/artistic visualization in TouchDesigner. Target a 10 x 10 m room (2.8 m ceiling is a simulation assumption; measure actual dimensions). Detect and track moving and newly stationary people and distinguish them from static/changed furniture as far as physically possible. Preserve uncertainty and multiple plausible spatial hypotheses. No invented anatomical mesh, no LiDAR-equivalent claims, no forced completion.

The nominal deployment is five 24 GHz S3KM1110-based FMCW radar modules in debug mode and five ESP32-S3 receivers using cyber-murmel's experimental SDR firmware. **No Wi-Fi CSI.** Normal Wi-Fi on the same ESP radio is not assumed to be available during SDR operation. Use USB or another verified independent transport. A 360-degree camera or calibrated multi-camera/depth system may optionally provide consented independent reference observations or training supervision if available; keep RF-only metrics separate and do not silently make cameras a required input. The original sensor inventory, firmware versions, actual room, host OS and board connectivity are not yet established.

Central question: does actual, calibrated 2.4 GHz SDR evidence improve held-out localization, velocity, tracking continuity or uncertainty over five 24 GHz radars alone? If it does not, retain radar-only operation and display SDR diagnostics separately. Hardware access is the key new capability: prioritize physical measurements over additional favorable synthetic experiments. Do not spend the first iteration training a neural network.

## 2. Operating rules and hardware safety

- Work in a dedicated `integration/hardware-validation` branch (create from current main if missing; continue if it exists). Do not force push, rewrite history, overwrite the five ongoing research branches, or auto-merge PRs. Coordinate with the parallel research agents by reading their current heads and reporting findings. Use isolated worktrees and independent paths. Record every source commit SHA and build configuration. Propose reviewed integrations with a PR; do not merge until validated and authorized.
- Work autonomously on reversible, authorized steps. Parallelize independent bench tasks and software tests; serialize actions competing for the same USB device or RF bench. Avoid unbounded resource usage. When blocked on hardware, identify the exact device, permission, wiring, missing tool or test condition and continue independent tasks. Do not claim background work unless an actual scheduler/agent process exists.
- Inventory boards, USB bridges, module revisions, exact chip markings, pinouts, required supply voltage/current, UART logic level and firmware BEFORE connecting or flashing. Consult the specific board/vendor docs, not guesses about similar boards. Verify common ground, TX/RX direction, voltage compatibility and correct power supply. Avoid connecting two power supplies in a way that backfeeds a board. Do not erase existing flash, change fuses, bootloaders or board settings irreversibly without an authorized backup/recovery plan. Preserve current configurations; use read-only inspection first.
- **ESP SDR RECEIVE ONLY.** The upstream experimental firmware warns against radiative testing. Verify the firmware's actual receive-only mode and configuration; do not enable DAC/TX, arbitrary over-air waveforms, jamming or other experimental radiation. Use authorized existing illumination or a properly shielded/conducted, independently characterized reference with suitable protection/attenuation. Never connect RF ports directly without verifying safe levels, impedance and DC isolation. Do not modify certified radar RF emissions outside their supported modes; follow local rules.
- Collect data only in authorized spaces, with informed consent of participants and no covert sensing. Keep raw RF, camera/audio, identities, network identifiers, credentials and private paths outside the public Git repository. Do not decode unrelated communications content. Prefer aggregate spectral features where possible. Publish only consented, sanitized aggregate metrics, protocol fixtures that are synthetic or specifically cleared for publication, and code. Audit staged changes and gitignore before every push. Do not copy upstream code without a license audit; original project license is not yet selected.
- Separate **documented hardware specification**, **verified live measurement**, **synthetic assumption**, **derived inference**, and **untested proposal** in every report and data field. Unknown, stale, invalid and empty are distinct states. A render frame is not an acquisition. Never describe a heuristic score as calibrated probability. No paper or benchmark may be invented.

## 3. Retrieve everything before modifying code

Repository: https://github.com/ScivizLabVienna/wavesense

From a clean checkout, using the user's authorized Git access:

```sh
git clone https://github.com/ScivizLabVienna/wavesense.git
cd wavesense
git fetch --all
git branch -r
git rev-parse origin/main
git status --short
# If no local or remote hardware-validation branch exists:
git switch -c integration/hardware-validation origin/main
# Otherwise resume the existing hardware-validation branch without resetting it.
```

Read README.md, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/ and assets/ on main. The old README's status refers to the baseline on main, not the current research heads. Fetch and enumerate all five branches (including reports not appended to their README files):

```sh
for track in radar-inversion sdr-sensing temporal-fusion scene-visualization literature-audit; do
  ref="origin/research/$track"
  git rev-parse "$ref"
  git log -8 --oneline "$ref"
  git ls-tree -r --name-only "$ref" "research/$track/"
done
```

Use `git show origin/research/<track>:research/<track>/<file>` or a separate worktree for inspection/testing. Example: `git worktree add --detach ../wavesense-radar origin/research/radar-inversion`. Run experiments from their own branch roots so relative fixtures resolve. Windows users can run the loop in Git Bash or the equivalent PowerShell. Use Node.js (modern LTS), Python 3.10+ and NumPy for the existing tools, plus platform-specific UART/USB dependencies only as needed. Check actual versions and install dependencies into a dedicated environment. Some previous tests executed the core JavaScript functions but did not independently test the CLI wrappers; reproduce all relevant commands before integration.

### Branch and experiment index

These branches are active and may advance. The commits below are verified or previously recorded research entry points, not necessarily current branch tips. Use the actual fetched code/reports and resolve exact names through the tree listing above. If an old summary, link or commit fails, flag it and find the current branch file; do not fabricate replacement results.

| Branch | Primary entry points and contents |
|---|---|
| [main](https://github.com/ScivizLabVienna/wavesense/tree/main) | Baseline: `experiments/observability.mjs`, `room10m.mjs`, `threshold-diagnostic.mjs`, `temporal-diagnostic.mjs`, `sdr-reference.mjs`, corresponding JSON results, `room10m-cloud.json`, `render-room10m.mjs`, README SVG. |
| [radar-inversion](https://github.com/ScivizLabVienna/wavesense/tree/research/radar-inversion/research/radar-inversion) | README, `debug-decoder.mjs`, `test-debug-decoder.mjs`, independent-scene background subtraction and `sparse-mismatch.mjs`; later standalone reports cover joint NNLS, receiver weights, `cross-receiver-consistency.mjs` and `2026-12-10-cross-receiver-consistency-audit.md`. [Latest verified consistency report](https://github.com/ScivizLabVienna/wavesense/commit/a985ae03d9fd114f74347ebd13920b5ac7003eb9). |
| [sdr-sensing](https://github.com/ScivizLabVienna/wavesense/tree/research/sdr-sensing/research/sdr-sensing) | README, `gap-aware-power.mjs`, `zsdr-cs16-decoder.mjs`, clock-interval, power-confounding and `spectral-gap-guard.mjs` experiments/reports. [Latest verified spectral audit](https://github.com/ScivizLabVienna/wavesense/commit/10c9f4e1a14570fa3e95cca8265efcc8222c64ce). |
| [temporal-fusion](https://github.com/ScivizLabVienna/wavesense/tree/research/temporal-fusion/research/temporal-fusion) | README (iterations 1–5), `kalman-association.mjs`, `background-pursuit-tracking.mjs`, coverage-aware tracking and asynchronous motion alignment; `buffered-event-tracking.mjs`. [Latest verified implementation](https://github.com/ScivizLabVienna/wavesense/commit/f1e31587c77b8132f784fb7b70bf7168d8688a6e). |
| [scene-visualization](https://github.com/ScivizLabVienna/wavesense/tree/research/scene-visualization/research/scene-visualization) | README, `scene-packet.mjs`, `render-support.mjs`, `support-projections.svg`, `scene_replay.py`, `td_adapter.py`, `provenance-replay.mjs`, freshness experiments, `atom-attribution.mjs` and `atom-attribution.md`. [Latest verified attribution report](https://github.com/ScivizLabVienna/wavesense/commit/af789a800c4ca225af516fd9883ec4eea79e921e). |
| [literature-audit](https://github.com/ScivizLabVienna/wavesense/tree/research/literature-audit/research/literature-audit) | Dated audits (no single README found), `physical-scales.mjs`, `rti-common-mode.mjs`, artifact and asynchronous transfer experiments, `stationary-collision-audit.mjs`, `2026-12-10-stationary-ambiguity-audit.md`. [Latest verified report](https://github.com/ScivizLabVienna/wavesense/commit/23c971821c2560eea00684b16d5e2f12f0391381). |

Run the main smoke suite:
```sh
node experiments/observability.mjs
node experiments/room10m.mjs
node experiments/threshold-diagnostic.mjs
node experiments/temporal-diagnostic.mjs
node experiments/sdr-reference.mjs
node experiments/render-room10m.mjs
```
On corresponding research checkouts:
```sh
node research/radar-inversion/test-debug-decoder.mjs
node research/radar-inversion/sparse-mismatch.mjs
node research/radar-inversion/cross-receiver-consistency.mjs
node research/sdr-sensing/gap-aware-power.mjs
node research/sdr-sensing/zsdr-cs16-decoder.mjs
node research/sdr-sensing/spectral-gap-guard.mjs
node research/temporal-fusion/kalman-association.mjs
node research/temporal-fusion/background-pursuit-tracking.mjs
node research/temporal-fusion/buffered-event-tracking.mjs
node research/scene-visualization/scene-packet.mjs
python research/scene-visualization/scene_replay.py test
python research/scene-visualization/td_adapter.py
node research/scene-visualization/atom-attribution.mjs
node research/literature-audit/physical-scales.mjs
node research/literature-audit/rti-common-mode.mjs
node research/literature-audit/stationary-collision-audit.mjs
```
Read file headers/README for any flags or required fixtures; the smoke list is not a claim that all CLIs have already run or that they are the complete branch contents. Do not cherry-pick whole branches as production software. Extract reusable modules from standalone experimental scripts, preserve original reproductions, add tests for real input formats and record licenses/source SHAs.

## 4. What has been learned — not physical performance

All localization/detection results so far are synthetic. Test designs differ across iterations, so compare paired methods within an experiment, not numbers across unrelated scenes.

- Main single-target simulation: 0.7 m gates and 0.12 m prequantization noise. Five coplanar radars RMSE 0.573 m, one elevated 0.379 m. Hypothetical SDR excess-path oracle 0.264 m at 0.5 m assumed error. This oracle is NOT a capability of the ESP SDR and must never be enabled in real inference.
- Main 10 m room: coarse 0.35 m grid, 500 exported evidence cells, ghost clusters and vertical columns. Height-column aggregation across 120 synthetic frames improved F1 from 49.7% to 73.8%; temporal accumulation 69.1%. No calibrated occupancy or furniture surface. Grid spacing is not resolution.
- Radar track: independent empty-room subtraction with preserved near-zero Doppler dramatically helped stationary targets. Greedy sparse residual inversion improved detection relative to background-column baseline under both nominal and perturbed synthetic conditions. Joint amplitude refitting reduced residual but increased false detections; fixed receiver noise weights degraded results when noise shifted. Keep unweighted greedy pursuit as default candidate baseline, not deployed proven detector. The most recent consistency diagnostic reduced FP 64 to 27 but also TP 199 to 179 across 216 truth instances; use these exact counts to recompute metrics rather than relying on any rounded chat summary. Candidate location still used all sensors; leave-one-out amplitude prediction is not genuinely independent validation. Attach support metadata, do not hard-gate all candidates (dropout harms recall). Need true held-out-receiver reconstruction, changing-clutter tests and independent calibration.
- Temporal track: sparse inversion + causal Kalman/global association performed well in favorable nominal synthetic scenes (93.5% F1 at 1.25 m, 85.5% at 0.75 m). Coverage-aware reporting reduced false coasting; tracking remains vulnerable to moved furniture and unobservable exits. Latest buffered experiment: 14 new scenes, 224 ticks, 476 truth instances; strict legacy 38.7% F1, independent prediction ticks 75.2%, buffered disjoint single-use batches 80.7% at 1.25 m (67.5% at 0.75 m for buffered). Underlying stress conditions differ. Use prediction ticks independent of acquisition ticks; never reuse cached observations as fresh evidence. Buffered batches are not a full asynchronous Bayesian filter. Uncertainty propagation and adaptive expiration remain open.
- SDR track: continuous narrowband reception is more promising for temporal sensing than sparse high-rate snapshots, conditional on measured stability and actual firmware support. Gap-aware power and Hann FFT tiles reject missing/invalid windows; distributed losses may leave no usable tile. Cochannel contamination passed the spectral guard in synthetic tests and biased reference power by 9.54 dB. Gain/common-mode normalization can erase true shared motion, and post-gain noise can defeat it. Sample-clock interval estimator worked only under correctly bounded synthetic transport delays; a hidden 30 ms constant delay invalidated every absolute timing interval without being detected. No verified physical reference, synchronization or geometric benefit. SDR fusion remains disabled.
- Visualization track: sparse column JSON reproduced all 500 exported scores at original 0.001 precision (3,215 B versus 23,176 B conventional JSON for that fixture). The existing Python localhost TCP replay recorded ~0.52 ms median round trip, 200 requests; not real RF, LAN or TD throughput. Column moment median vertical display sigma ~0.805 m is descriptive spread, not localization covariance. Provenance replay differentiates reconstruction candidates, observation-updated tracks and predictions; freshness policy with provisional 300 ms observations/800 ms predictions hides stale or unknown evidence. Latest attribution analysis: 39 candidate instances, six with negative per-sensor objective contributions; 20 of 60 omission comparisons shifted/disappeared beyond 0.75 m. Do not infer sensor independence or confidence from touched bins. Retain conservative possible-input dependencies and reconstruct on fresh subsets before publishing a new evidence set.
- Literature track: multiple known illumination sources and common-mode correction helped favorable synthetic RTI, but source separation, model mismatch and simultaneous real link observation are unverified. Matched echo artifact model helped but wrong echo model hurt; calibrate before use. Time-aware reconstruction helps under longer timing skew but wrong clock offset can improve loose F1 while worsening localization. Exact discrete two-target hard-bin ambiguity experiment found alternative scenes >1.25 m apart frequently even with fifth elevated sensor. Not a real-world probability; stronger amplitude/sub-bin evidence may disambiguate some cases. Preserve multimodality and abstain rather than hallucinate.

## 5. Physical forward models and limits

### 24 GHz debug radar

Primary vendor documentation: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode . This page describes an SXKMXXX0-family module; verify installed board/firmware. Documented debug header AA BF 10 14, 20 Doppler indices each containing 16 range values, four-byte little-endian squared amplitude, trailer FD FC FB FA, no documented checksum. Total 1,288 bytes. Nominal range gate spacing 0.70 m, default UART 115200 baud with 8N1; theoretical wire time 111.8 ms/frame or <=8.94 Hz before gaps. Actual update cadence, bin center and scale, zero Doppler, velocity sign, saturation, antenna patterns, internal clutter processing and firmware compatibility are UNMEASURED. Vendor default wall mounting describes +/-45 degrees horizontal/pitch detection; not a measured beam. Do not assume true angle-of-arrival or elevation channels, coherent raw phase, calibrated velocity, 10 Hz actual frames or cross-module phase coherence.

For sensor i at surveyed position s_i, point x, velocity v: r_i = ||x-s_i||, v_r = (x-s_i) dot v / r_i, monostatic Doppler magnitude 2|v_r|/lambda. At 24 GHz lambda ~1.25 cm. Use measured signed velocity mapping and calibrated bin-integrated response/antenna gain. Additive-power sum is a simplifying model; test interference, multipath, saturation, gain and aspect dependence. Greedy sparse inversion fits residuals using nonnegative template amplitudes; residual improvement alone is not geometric correctness. No near-zero Doppler notch for stationary-object inference without a separate validated background model.

### ESP SDR

Upstream repo: https://github.com/cyber-murmel/esp-sdr-zephyr ; upstream may redirect/rename to zsdr. Inspect current source and pin build. Previous ordinary CS16 receive decoder audited against https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339 . Do not assume a different firmware matches. Pinned transport: 4096-byte bulk-IN block, 16-byte little-endian header EBLK, uint16 flags, uint16 complex-pair count, uint64 first sample index, up to 1020 ordinary CS16 pairs; decoder rejects other modes. Preserve original headers: upstream flattened output may zero-fill index gaps. Do not use zero-filled files alone for continuity-sensitive features. Track discontinuities, retunes, gains, sample rate changes, resets and clock IDs. Use integer sample indices (BigInt/uint64), timestamps as decimal-string ns where needed. Keep capture gaps explicit and reject invalid windows rather than infer silence.

Nominal continuous 250 kS/s ordinary CS16 mode from upstream example, conditional on actual firmware and host: full blocks require about 1.004 MB/s per receiver / 5.02 MB/s five receivers, plus USB overhead and short-block effects. Raw snapshots may offer 16/40/80 MS/s in particular modes but actual RF bandwidth, sample continuity and transport rate are separate. At 2.4 GHz lambda ~12.5 cm, 1 m/s maximum bistatic Doppler magnitude ~16 Hz; 0.1 m/s ~1.6 Hz. A 5 Hz differential CFO is ~0.625 m/s bistatic path-rate error, not monostatic radial speed. Relative phase within a capture is not shared absolute phase across receivers. A sample clock calibration is not RF carrier phase coherence.

For independently identified transmitter a and receiver b, bistatic excess path d=||x-a||+||x-b||-||a-b||, but only use it if the actual reflected component, reference waveform, geometry and usable bandwidth/delay response are verified. Raw I/Q is not a range or angle measurement by itself. Use receiver-specific calibrated power/spectral variation or reference-assisted Doppler where demonstrably valid. Unknown illumination/gain cannot be treated as absence of motion. Never combine phase coherently across 2.4 and 24 GHz.

## 6. Hardware execution plan — start immediately with stage A

### A. Inventory, recovery and live capture bring-up (first physical deliverable)

1. Record OS, host specs, USB topology, board count, each device's chip/module/PCB revision, firmware version or build hash, power requirements, actual pinout and logic levels, cable/adapter labels and intended roles. Assign stable local sensor IDs (public IDs R1–R5/S1–S5, no hardware serial numbers in public logs). List ports with platform-appropriate noninvasive tools (e.g. lsusb, dmesg and serial port enumeration on Linux, Get-PnpDevice on Windows). Check access permissions and available drivers. Preserve firmware/config backups if authorized and possible; no destructive probes.
2. Connect one radar using correct voltage and documented debug command for its exact firmware. Read-only capture of serial bytes; do not guess mode-switch bytes. Verify framing, axis order with controlled range change, endian order and trailer, actual interframe intervals, overflow, reconnect and parser counters. Save 60 s empty-room capture locally, with original bytes, host read times and session manifest. Run actual captured data through debug-decoder; add synthetic tests for any discovered differences. If format differs from the vendor docs, version the parser and document it.
3. Bring up one ESP SDR on pinned verified build, receive only. Prefer non-destructive identification of current firmware before flashing. Verify read/USB transport and block parsing, inspect flags/sample counter discontinuities, and compare actual sample timeline against independent timing. A 60 s full-header recording and gap accounting is more useful than a visually exciting spectrum. If no compatible RX mode can be confirmed, stop SDR setup safely and continue radar.
4. Scale to five each only after single-node success. Concurrent capture soak (suggest 15 min first, then 60 min), p50/p95/p99 arrival interval, effective throughput, drop/gap/reconnect counts, CPU/RAM, USB load, device temperature within vendor ratings, queue depth and recovery. No claims of continuous acquisition from a few short bursts. Use bounded queues and preserve discontinuity metadata.
5. Produce sanitized inventory, exact reproduction instructions, live parser/transport test report, local capture format and known blockers. Commit code/aggregate metrics to hardware-validation branch. Report which boards actually worked, not just planned count.

### B. Radar calibration and sensor layout

- Survey room dimensions, coordinate origin, all poses (xyz, yaw/pitch/roll) and uncertainties using tape/laser/rig; avoid coplanarity. Initial illustrative layout R1–R4 near corners at ~1.1 m, R5 near wall midpoint elevated ~2.7 m, inward aimed. Adapt to actual height, visibility, mounting and measured antenna patterns; survey final coordinates and compare alternative elevated positions. Ensure all placements are safe and stable.
- Empty room, one active radar at a time and all five concurrently: repeated baseline sessions across power cycles and time, assess mutual interference and static drift. Estimate per-bin distribution, robust background and temporal stability; store calibration ID and conditions, do not treat background as universal.
- Known reflector at surveyed positions at multiple ranges, heights and azimuths, including center, near/far and edge coverage; collect repeated static frames at each. Estimate gate centers/offsets, empirical PSF, amplitude dependence, saturation, beam coverage, ghost returns and repeatability. Use independent held-out positions for prediction checks.
- Controlled motion inward/outward with independently timed position/velocity reference; estimate Doppler sign, zero index, bin spacing/leakage, latency, integration window and motion limits. Slow/stationary tests specifically. Do not inherit 0.2 m/s/bin or synthetic power thresholds without evidence.
- Check empty room after moving furniture; separate changed scene hypotheses from people. Test echoes and receiver interference using held-out sweeps; add artifact modeling only if stable predictive improvement at matched recall is established. Quantify blind zones, vertical ambiguity and alternative placements using real measured coverage.
- Fit simple empirical lookup/interpolation and separable templates before learned forward models. Keep calibration/validation captures separate.

### C. ESP SDR calibration (independent parallel track)

- Verify actual capture formats, center frequencies, occupied/usable bandwidth, sample rate, dynamic range, DC/image response, clipping, gain and gain changes, sustained transfer. Inspect upstream notes about forced gain reverting to AGC and post-gain noise. Use permitted independently characterized receive-only references or shielded conducted bench sources. Do not intentionally transmit using experimental ESP firmware.
- Independently time shared receive observations or known events; measure index-to-time drift, absolute and pairwise timing residuals, transport delay bounds under USB contention, reconnect epochs. Record fit/held-out sessions, actual uncertainty coverage and extrapolation horizon. Host receipt time alone cannot identify unknown constant delays. Keep RF carrier CFO/drift separate from sample-clock alignment.
- Identify usable authorized illumination, source identity where feasible, and reference availability/duty cycle. Preserve unknown source/missing reference as invalid evidence. Compare single-source vs multiple distinguishable sources only after proving distinction and adequate temporal overlap. A guard pass cannot prove a reference is uncontaminated. Test source-power changes with no targets, gain transitions, cochannel interference, traffic gaps, static and moving targets. No payload extraction.
- Gap-aware power and contiguous FFT tiles first. Measure reference stability, false alarms, motion contrast and source-dependent sensitivity in held-out sessions/positions; compare raw power, gain normalization and common-mode correction. Require preservation of genuine common motion. Add calibrated reference-assisted Doppler only when a reference is independently established. Keep actual feature quality, sample coverage, gain, band definitions, timing interval and invalid reasons.
- Gate: no SDR geometric or kinematic constraint unless its held-out incremental benefit and timing validity are demonstrated. No oracle bistatic path lengths. If not useful, maintain diagnostic SDR layer only.

### D. Live radar-only reconstruction and tracking

- Refactor existing parsers, backprojection, background subtraction, greedy sparse pursuit and causal tracker into reusable components accepting timestamped measured tensors. Keep synthetic simulator and frozen benchmarks intact. No ground truth into inference; all geometry and noise metadata from calibration. Candidate score not probability. Retain vertical alternatives and support masks. Avoid mandatory target count or forced body geometry.
- Baselines: raw 3D peak backprojection, height-column aggregation, background with zero Doppler retained, greedy sparse residual pursuit, pursuit + causal tracking. On identical held-out physical sequences compare each. Use true leave-one-receiver-out prediction (exclude receiver from entire candidate selection/fit); attach signed support as diagnostic rather than hard reject. Test adaptive sensor health using actual frame quality and independently calibrated noise, not residual alone.
- Separate render ticks, evidence arrival, acquisition and fusion epochs. Bounded single-use disjoint batches first, reject duplicates/out-of-order and unknown/stale observations; propagate acquisition interval, velocity/acceleration uncertainty to tracking. Explore per-node time-dependent likelihood accumulation only if it improves held-out results; never count repeated cache as new evidence.
- Track state: position, velocity, covariance with calibrated coverage where possible, identity, existence vs reporting eligibility, support IDs and timestamps. Explicitly label predictions and expire them; do not count missing coverage as negative observation. Preserve internal identity where possible through dropout; test entry/exit, crossing, close targets, all targets stationary, moved furniture, occlusion, partial/full loss and departures during outage.
- Distinguish person hypotheses from general RF reflectors. If physical evidence cannot distinguish them, report ambiguous object/motion, not a person count. Report measured spatial ambiguity rather than cosmetic improvement.

### E. Fusion and scientific validation

Collect consented reference datasets with known coordinates/trajectories and independent reference time. Use calibrated multi-camera/depth or surveyed target paths where available; document reference error, synchronization and visibility. Include multiple independent sessions, participants/layouts, empty/moved-furniture negative controls and stationary trials. Split by session/person/room/layout, never randomly by correlated frames. Predeclare evaluation thresholds and algorithm versions before held-out capture. Repeated trajectories/noise seeds alone are not independent physical layouts.

Compare frozen radar-only vs radar+SDR methods on exactly the same reference sequences. SDR only if physical feature/timing gates pass. Include shuffled-time/source labels, source-power changes and missing-SDR controls. Use explicit modality likelihood/feature reliability and abstention rather than concatenating uncalibrated streams. Report paired improvements with per-session confidence intervals where supported, matched coverage and invalid-window rate; a failed test is useful. If unreliable, revert to radar-only.

Report:
- TP/FP/FN, precision/recall/F1 at 0.75 and 1.25 m plus tighter tolerances supported by ground truth, localization errors (xy, z, 3D), velocity error, track identities/ID switches and confirmed vs predicted performance. State matching rules, conditional matched error vs missed targets, false alarms per minute in empty room, false coasting duration, coverage and abstention. Report changed-object confusion.
- Calibrated uncertainty coverage and reliability; include ambiguity/multiple hypotheses and failure maps, not just successful frames. Grid spacing != accuracy.
- Separately measured acquisition frequency, acquisition-to-host delay, cross-sensor timing uncertainty, reconstruction compute, queueing, serialization, LAN and TD cook/render latency (p50/p95/p99 as practical), end-to-end delay against independent physical event. Interpolation/render at 60 FPS is a target, not 60 physical measurements/s. Do not extrapolate prior loopback benchmark to full pipeline.
- Surface/mesh metrics only if independent 3D ground truth exists. Never compare a learned silhouette to its own prior or claim radar-measured anatomy. Retain data provenance and model version for every output.

### F. TouchDesigner and output contracts

Start with existing `scene_replay.py` / `td_adapter.py` localhost pull-based TCP replay, single latest full snapshot, bounded buffers, reconnect and stale state. It is an old synthetic-only schema; do not label it live. Run real TD adapter/graph smoke test on display PC while synthetic banner is visible. Derivative refs: https://docs.derivative.ca/TCP/IP_DAT , https://docs.derivative.ca/ScriptCHOP_Class , https://docs.derivative.ca/Geometry_COMP . Python receiver owns socket and never calls TD operators from worker thread; Script CHOP consumes latest snapshot and maps world x,y,z (z up) -> TD x,z,-y. Verify channel wiring, boundary clipping and teardown in installed version. Keep stream loopback or trusted authorized LAN only; no unauthenticated public listener. Benchmark LAN and actual render load with projectors/sound/sensors separately.

Design a new versioned live scene envelope containing session, sequence, clock identity, acquisition interval/uncertainty, arrival/fusion/render time, calibration IDs, room coordinates/units, available inputs, evidence IDs, score semantics, observed-vs-inferred-vs-predicted provenance, candidate and track state, valid/stale/unknown/empty flags. Track packet dependencies conservatively: touched bins or signed contribution do not prove independence from other selection inputs. Reconstruct from remaining fresh observations before dropping dependencies. Do not silently relabel old geometry as supported by fewer sensors. Use lossless sparse voxel candidates as reference; optional Gaussian primitives for display with explicit support, spread and no invented anatomy. Keep measured RF intensities distinct from derived spatial hypotheses and learned priors. Show status and age overlay. Render unknown space as unknown, not free.

### G. AI research after physical baseline

Only after a robust real capture/calibration/evaluation stack, compare a small causal state-space model (Mamba/SSM, GRU, causal convolution, optionally oscillatory spiking SSM) or learned residual against classical Kalman/IMM and sparse inversion, matched data and compute budgets. Test prefix invariance (same observation prefix, changed future -> identical causal outputs), elapsed time, missing sensors and uncertainty. Use GPU workstation for optional training/inference, keep ESPs focused on acquisition and preprocessing. Benchmark actual host. Train flow matching/diffusion or neural RF field only if held-out physical geometry/evidence improves; use one selected refinement model, not a stack of redundant generative models. Preserve measurement consistency and label predicted geometry as inferred. A dense point cloud is not dense sensing.

## 7. Literature and source discipline

Use dated reports in literature-audit for full citations, current audit status, negative results, code availability, measurement assumptions and falsification gates. Primary starting points:
- DART (CVPR 2024) https://wiselabcmu.github.io/dart/ — range-Doppler tomography; moving radar/static scene assumptions differ.
- RF4D https://zhan0618.github.io/RF4D/ — dynamic field and flow; richer angular inputs, scene fitting not automatically live.
- DiffRadar https://arxiv.org/abs/2607.12265 — differentiable Gaussian radar models; transfer to 1T1R power tensors is unproven.
- Radio Tomographic Imaging https://doi.org/10.1109/TMC.2009.174 and variance-based RTI https://arxiv.org/abs/0909.5417 — link attenuation/variation; source identity and measured sensitivity needed.
- SORT https://arxiv.org/abs/1602.00763 — classical causal association reference; not RF-specific proof.
- mmWaveFlow https://github.com/suchang-99/mmWaveFlow — geometric priors/refinement; richer sensor domain and paired data.
- Later candidate work on complex point splatting, artifact-aware rendering (ExRaGS), 4D point splatting, asynchronous radar, RaSTAR, RFspkSSM, CalibGS, Foresight and measurement geometry is indexed in dated audit reports. Verify exact titles, identifiers, publication versions, primary manuscript claims, code/license and input modality anew before reuse or publication. Earlier chat lists contained speculative or unverified references, and some citation/commit references may be stale; do not repeat unverified metrics as established literature. No obligation to implement every paper. Adopt only transferable mathematics that pass physical tests.

## 8. Required deliverables and progress protocol

Create a concise hardware-validation README under an integration-specific directory, an inventory template, actual transport collectors and replay tests, versioned calibration/scene contracts, sanitized experiment manifests and aggregate results, reproducible CLI commands, and a live TD integration guide. Keep raw data in a private local data directory (ensure .gitignore and staging review); provide content hashes and local session IDs where appropriate, not private files or identifying paths. If no hardware present yet, state exact blocker and advance the capture harness against synthetic fixtures. For each experiment log hypothesis, upstream/source SHAs, hardware/firmware revisions, commands, seed where relevant, environment, assumptions, calibration ID, training/held-out split, measured vs simulated status, exact metrics and negative findings.

First milestone is **one radar and one receive-only ESP capturing real data correctly with verified protocol, loss reporting and timing caveats**. Then five-radar calibration and physical tracking. Do not wait for all ten nodes or SDR fusion before producing a useful radar-only prototype. Propose a reviewable PR with reproducible tests before any merge. Notify the user concisely on meaningful progress or specific blockers, including commit/PR links. Continue iteratively until the user changes scope; no date-based stop. Maintain the research integrity and non-wearable, real-time visualization objective over superficial apparent resolution.
