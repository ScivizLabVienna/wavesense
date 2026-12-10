# Temporal fusion — causal tracking baseline (2026-12-10)

## Reproduce

From repository root on this branch:
```sh
node research/temporal-fusion/kalman-association.mjs > /tmp/kalman-association-results.json
```

[Committed results](kalman-association-results.json) were computed by executing the complete experiment in a JavaScript runtime. Five assertions passed (global assignment, tentative confirmation, prediction/covariance, expiry, out-of-order rejection). No external dependencies or downloaded training data. The forward model is adapted from main's temporal diagnostic (source blob SHA recorded in code); fixed seeds, settings, per-scene results and aggregated counts are included.

## Method

The first classical tracker consumes the same column detections as the untracked baseline. It maintains independent constant-velocity x/y Kalman states, two-hit confirmation, three-update coasting limit and 0.8 s expiry. A bounded exact assignment solver minimizes gated squared innovation cost with a miss penalty. Height remains a heuristic centroid/spread, not a resolved 3D Kalman state. The tracker sees current and prior detections/timestamps only; it receives no ground truth or known person count. Assignment uses no appearance embeddings. Covariance and confirmation are heuristic, not calibrated posterior probabilities. The illustrative nominal settings are position measurement sigma 0.55 m, acceleration sigma 1.2 m/s² per step and 1.5 m Euclidean gate. No claimed optimality. No Mamba or learned residual yet.

Method reference: Bewley et al., [Simple Online and Realtime Tracking](https://arxiv.org/abs/1602.00763), 2016, DOI 10.1109/ICIP.2016.7533003. The paper concerns video bounding-box tracking; this implementation only draws on its classical predict/associate/update pattern. It is not the original SORT code or its benchmark, and uses an exact small assignment DP instead of Hungarian assignment. The source paper's reported runtime and accuracy do not transfer to radar.

## Evaluation

Twelve new seeded scenes with randomized furniture/trajectory parameters, 22 frames each, 264 frames and 792 target instances. Three scenes each for crossing, movement-to-stop, dropout, and separated trajectories. Variable synthetic intervals 0.15–0.25 s; dropout scenes lose one radar at a time and all five for three consecutive frames. Same forward model family as main; new scene seeds do not constitute independent physical validation. All methods use identical simulated frames. Settings frozen before executing this bank; use fresh scenes for further selection/testing. Matching is one-to-one, maximizing matches and then minimizing 3D position distance, independently at 0.75 m and 1.25 m tolerance.

| Method | Tolerance | TP | FP | Recall | Precision | F1 |
|---|---:|---:|---:|---:|---:|---:|
| Raw maxima | 0.75 m | 417 | 1623 | 52.7% | 20.4% | 29.4% |
| Column | 0.75 m | 450 | 391 | 56.8% | 53.5% | 55.1% |
| Tracker | 0.75 m | 489 | 394 | 61.7% | 55.4% | 58.4% |
| Raw maxima | 1.25 m | 632 | 1408 | 79.8% | 31.0% | 44.6% |
| Column | 1.25 m | 509 | 332 | 64.3% | 60.5% | 62.3% |
| Tracker | 1.25 m | 559 | 324 | 70.6% | 63.3% | 66.7% |

At 1.25 m the tracker matches 16 of 27 target instances during complete sensor loss (59.3%), compared with zero for instantaneous baselines. These are **predictions**, not observations. It matches 7 of 41 stationary target instances (17.1%); the detector's zero-Doppler suppression remains the dominant limitation. At 0.75 m tracking emits three more false detections than column-only, despite improving recall and precision, so this is not a robust ghost-elimination result. Conditional matched 3D mean error increases from 0.523 to 0.535 m at 1.25 m. At that tolerance, 18 changes of track ID occur between consecutive matched observations of a given true target (including gaps); not official MOT IDSW or IDF1. Conditional matched xy 95% ellipse coverage is 99.6%, not evidence of calibration: selection bias and conservative covariance are likely. No claim that height uncertainty is Gaussian or that a position tolerance measures spatial resolution.

## Hardware and next steps

The parallel [radar protocol audit](https://github.com/ScivizLabVienna/wavesense/blob/research/radar-inversion/research/radar-inversion/README.md) records vendor documentation for 16 range × 20 Doppler power words, 0.7 m gates and default ±45° detection envelope. The direct vendor URL was inaccessible during this run; protocol details are attributed to that audit, not independently reverified here. This simulation adopts a ±45° azimuth hard cutoff for sensitivity, which is not a calibrated beam model, and retains the hypothetical 0.2 m/s Doppler spacing. At default UART rate a documented frame would take about 112 ms; variable simulation update times do not establish actual throughput or timing. Sensor positions fixed, three targets per scene, no empty-room scenes or coherent multipath. No actual asynchronous per-node observations or SDR fusion yet; timestamp jitter is only on complete reconstructed frames. No real data.

Next: pair the radar branch's independently collected synthetic empty-room subtraction with this tracker on fresh scenes, explicitly compare background-only, tracker-only and joint effects. Add empty and changed-clutter scenes, variable target counts and entry/exit. Evaluate identity continuity and prediction-only false alarms, velocity error and calibrated uncertainty; introduce timestamp uncertainty and delayed per-node observations only after that comparison. Do not select neural residuals before a strong classical baseline.


## Iteration 2 — paired background/pursuit detection and tracking (2026-12-10)

Reproduce from repository root: `node research/temporal-fusion/background-pursuit-tracking.mjs > /tmp/background-pursuit-tracking-results.json`. [Full metrics and per-scene counts](background-pursuit-tracking-results.json). Executed the full script in a JS runtime; five original tracker assertions, sparse residual energy identity checks and aggregate count invariants passed. Exact source blob SHAs in results. Reuses the tracker and simulation from this branch and the stricter pursuit stop of 10 from radar inversion (blob 9961929b7fc8545a0db57813bc4aa6a0b0f71475), with no retuning on this bank. The previous tracker follows the classical predict/associate pattern of [SORT](https://arxiv.org/abs/1602.00763) (primary author abstract rechecked 2026-12-10), not the camera detector or published benchmark. Pursuit is the prior branch's heuristic adaptation of [matching pursuits](https://doi.org/10.1109/78.258082); publisher page was inaccessible on this run and the method is reused from the prior audited implementation, not independently reproduced from the paper.

Paired detector/track inputs on 12 fresh seeded layouts, 16 frames each (192 frames, 318 target instances, 19 stationary, 76 empty frames, 18 target instances during complete sensor loss). Two scenes each for empty, empty with moved furniture, entry/exit, crossing, stop, and dropout. Initial twelve empty reference observations per layout; move furniture at frame 4 in empty_drift. Entry/exit is abrupt appearance/disappearance at synthetic positions, not a physical doorway trajectory. Three independent instances of the unchanged Kalman tracker process columns, background columns and sparse pursuit. The background variant replaces near-DC suppression and fixed floor with subtraction and .04 floor; this is a combined change. Pursuit candidates get placeholder zstd .8 solely to satisfy the tracker interface (not calibrated). Same nominal additive-power simulation family, sensor poses fixed, no perturbation or real SDR. All algorithms see the identical synthetic observation arrays in a scene. Ground truth only enters generation and evaluation.

| Method | TP/FP/FN (1.25 m) | F1 (1.25 m) | F1 (0.75 m) |
|---|---:|---:|---:|
| Raw maxima | 213/964/105 | 28.5% | 17.9% |
| Column | 153/162/165 | 48.3% | 40.8% |
| Column + tracker | 177/136/141 | 56.1% | 40.3% |
| Background column | 197/169/121 | 57.6% | 51.2% |
| Background column + tracker | 208/138/110 | 62.7% | 47.3% |
| Sparse pursuit | 291/19/27 | 92.7% | 83.8% |
| Sparse pursuit + tracker | 290/12/28 | 93.5% | 85.5% |

At 1.25 m, sparse pursuit + tracker yields 91.2% recall, 96.0% precision, 19/19 stationary matches and 18/18 complete-dropout matches (predictions, not measurements); at .75 m, 15/18 dropout matches. Six changes of matched track ID (nonstandard continuity metric) occur, all in dropout scenes. Matched-only mean xy velocity error is .325 m/s at 1.25 m, not a population-wide accuracy estimate. Compared with pursuit alone, tracking reduces 19 false detections to 12, but introduces entry/exit errors: eight false detections in empty frames after simulated departures, four missed entry/exit instances, and 12 false coasting detections overall. Two moved-clutter false peaks from pursuit are suppressed by confirmation in this small bank. It does NOT prove robust clutter handling.

The principal improvement comes from better detection (pursuit), not tracking; tracking actually degrades background-column F1 at .75 m. Do not compare this bank directly with the more challenging perturbed radar-inversion suite: only nominal forward model, 19 stationary instances (a single target stopping in two scenes), limited crowd density, ideal empty calibration, and no coherent multipath. High synthetic F1 is not real accuracy. Next isolate observed vs predicted outputs and distinguish absent detections during known sensor outages from negative observations when sensors are available; test entry/exit persistence and delayed/asynchronous timestamp association on fresh scenes, including sensor-model perturbations. Keep Mamba deferred.


## Iteration 3 — distinguish observation opportunities from outages (2026-12-10)

Reproduce from repository root with Node.js: `node research/temporal-fusion/coverage-aware-tracking.mjs > /tmp/coverage-aware-tracking-results.json`. [Committed metrics](coverage-aware-tracking-results.json), [implementation](coverage-aware-tracking.mjs). Full source executed in a V8 JavaScript runtime (not a local Node timing benchmark); 12 tracker assertions plus residual-energy and aggregate invariants passed. The committed JSON retains all aggregate metrics, with per-scene rows for raw, column, pursuit and the two pursuit trackers; the command emits all eight methods' rows. Fourteen fresh fixed seeds (listed in code/results), 224 frames, 414 target instances, 76 empty frames, 19 stationary instances; two layouts per regime (empty, changed furniture, entry/exit, crossing, stop, total dropout, partial loss). In the new partial regime two radar maps are masked on three frames. Same forward model and nominal fixed sensor poses as iteration 2. Source blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65. The classical SORT reference [author abstract](https://arxiv.org/abs/1602.00763) was rechecked; the coverage policy is our own heuristic, not a claim about SORT. Vendor wiki was inaccessible again, so protocol and beam assumptions remain inherited rather than independently verified in this iteration.

The baseline coasts up to three missed updates / 0.8 seconds whether radar is absent or fails to detect a target. New policy: count available nominally visible radars at the predicted position (using current map validity and the same nominal beam/range geometry). On an unmatched update with at least three, withhold the predicted output until reacquisition; preserve the internal state and old expiry rules to allow ID continuity. With fewer than three, allow normal coasting unless a previous eligible negative observation has already suppressed output. This distinguishes observation opportunity from no coverage; it does not prove absence, and three visible radars do not guarantee detector success. The threshold is chosen from the existing detector's minimum visible support, not tuned to this bank. No truth, known count or future data enters tracking. Detector and other tracker parameters unchanged.

| Method | TP/FP/FN (1.25 m) | F1 (1.25 m) | F1 (0.75 m) |
|---|---:|---:|---:|
| Raw maxima | 315/1005/99 | 36.3% | 19.8% |
| Column | 260/152/154 | 63.0% | 58.4% |
| Pursuit | 386/25/28 | 93.6% | 84.1% |
| Pursuit + baseline tracker | 385/24/29 | 93.6% | 87.7% |
| Pursuit + coverage-aware tracker | 383/7/31 | 95.3% | 89.3% |

At 1.25 m false outputs decline 24 to 7, false coasting 17 to 0, and empty-frame false detections 15 to 5. Entry/exit false detections decline 12 to 0, but five moved-furniture false detections remain. Recall 93.0% to 92.5%, precision 94.1% to 98.2%; partial-loss matches decline 18/18 to 16/18 (a real tradeoff), complete-loss matches remain 18/18 (predictions, not measurements), stationary matches remain 19/19, nonstandard ID changes remain four. At tighter 0.75 m, two false coasting predictions remain. The output-only intervention leaves internal state/association unchanged. It is not a person classifier or proof that negative evidence is trustworthy. New scenes use the same simulation family, only two layouts per regime, abrupt departures, ideal calibration and no true asynchronous timing, hardware measurements, coherent multipath or SDR. In particular nominal coverage and detector misses can be correlated with pose errors, weak targets, interference and clutter; suppressing a real target too early is possible. Next falsify with perturbed physical/beam models and delayed/aged frame metadata; distinguish fresh frames, stale frames and true negative evidence before adding learned residuals.


## Iteration 4 — independent node captures, freshness and first-order range alignment (2026-12-10)

Reproduce from repository root: `node research/temporal-fusion/async-tensor-tracking.mjs > /tmp/async-tensor-tracking-results.json`. [Full executable](async-tensor-tracking.mjs), [complete results with per-seed metrics](async-tensor-tracking-results.json). The exact committed script ran in a V8 JS runtime, 14 explicit unit assertions plus residual-energy and metric invariants passed; Node invocation itself and hardware throughput were not measured. Derived from coverage-aware-tracking.mjs blob 6444328c5827ff5e4d02990f52217c0d4bdb6461; no new dependencies. The [SORT author abstract](https://arxiv.org/abs/1602.00763) (2016; ICIP DOI 10.1109/ICIP.2016.7533003) was checked again on 2026-12-10, solely for the inherited classical tracking pattern. The asynchronous methods here are our own experiments.

### Setup and causal contract

Fourteen new fixed seeds (two per earlier regime), 12 fusion ticks per scene at 0.25 s spacing. Unlike prior experiments the simulator generates each radar's tensor at a separate physical simulation time, with its own sequence and period 0.16–0.24 s, ±10% interval jitter; 13% of packets have 0.30–0.48 s transport delays rather than 0.015–0.080 s. The clock-center error is a constant per sensor within ±25 ms, with a stated ±30 ms interval; 4% unknown-clock metadata. All chosen timing distributions are unmeasured assumptions. The capture outage interval is 1.25–2.05 s in dropout/partial regimes. Sort by arrival time; inference receives only arrivals at or before current tick, never true capture time, target count or target locations. Synthetic source sequence numbers are not a documented radar device clock or sequence counter. Vendor protocol context is inherited from the [radar branch audit](https://github.com/ScivizLabVienna/wavesense/blob/research/radar-inversion/research/radar-inversion/README.md): 16×20 debug power words, ~0.7 m gates, UART serialization ceiling ~8.94 frames/s at 115200 baud. Actual firmware, clock and physical timing not independently verified this run. No SDR.

Compare identical input packets across (1) naive latest cache, deliberately reusing old observations and ignoring acquisition timestamp, including outages; (2) strict fresh-only snapshot, each sequence usable once, rejecting unknown clock and worst-case age >0.32 s; (3) same snapshot with time-aware range hypothesis. Drop older out-of-order sequences in all modes. If multiple sequences arrive between ticks, only latest is retained; not a full asynchronous event filter. A snapshot with fewer than three nodes yields no reconstruction. Coverage-aware tracking receives the corresponding map mask, so negative evidence in the strict policy is not based on already-consumed frames. A bounded interval is used only for rejection, not propagated into Kalman covariance.

For alignment, at query time t with velocity hypothesis v and nominal unit line of sight u_i, a sample of age a_i is predicted to have range r_i(t)-a_i(u_i dot v). Evaluate this shifted range in both initial backprojection and pursuit templates. Age estimate is max(0,t-estimated capture center), not true time. Doppler, visibility and gain stay at query-time geometry. This is a first-order constant velocity approximation, not measured motion compensation. All detector thresholds and tracker settings unchanged. No tuning on this bank. The fresh-only policy combines age rejection with one-use enforcement, so their separate causal effects are not isolated.

### Results

168 fusion ticks, 314 target instances (16 stationary), 1041 generated node packets, 1014 arrivals by end of runs, 111 superseded out-of-order packets dropped. Out of 836 latest-cache node slots, strict policy retained 665; 113 slots would repeat prior sequences, 28 rejected on age bounds, 30 on unknown clock. 13 ticks had fewer than three eligible nodes. One-to-one 3D matching as in previous iterations.

| Method | TP/FP/FN (1.25 m) | F1 (1.25 m) | F1 (0.75 m) |
|---|---:|---:|---:|
| Naive cached pursuit | 296/24/18 | 93.4% | 81.4% |
| Naive cached tracker | 271/11/43 | 90.9% | 81.2% |
| Strict fresh pursuit | 241/33/73 | 82.0% | 71.1% |
| Strict fresh tracker | 239/15/75 | 84.2% | 73.6% |
| Aligned fresh pursuit | 243/29/71 | 82.9% | 72.0% |
| Aligned fresh tracker | 245/15/69 | 85.4% | 72.8% |

The naive baseline wins overall F1 but is methodologically invalid as a source of fresh evidence. It matches all 24 target instances during the configured capture-outage interval, with zero outputs flagged as coasted over the entire suite: it can repeatedly update using pre-outage stale tensors. Some in-flight observations can still arrive during this interval; it is not an interval of guaranteed zero arrivals. Strict and aligned trackers each match 17/24 during this interval (mixture of predictions and arrival-supported positions, not all predictions); fresh pursuit without tracker matches only four. Both strict trackers match 16/16 stationary instances at 1.25 m. At that tolerance alignment reduces nonstandard matched-ID changes from 18 to 12 relative to strict unaligned tracking; in crossing scenes F1 improves 85.1%→88.1%. At .75 m overall aligned tracking is worse (73.6%→72.8%), false predictions increase 10→13, so no robust benefit established. At 1.25 m recall rises 76.1%→78.0%, precision 94.1%→94.2%. Conditional mean matched error changes 0.496→0.491 m. Entry/exit F1 worsens 66.7%→63.6%.

### Decision and falsification

Do not deploy naive cached updates merely because their F1 is higher; they violate observation independence and provenance. Do not select alignment as default on this bank either. Strict one-use batching wastes legitimate time-separated observations and can make triangulation unavailable, while the unchanged two-hit confirmation and three-miss logic was designed for complete frames. Next compare a bounded event-time accumulator or per-node likelihood update that consumes each measurement once while preserving its likelihood over a short window, explicit prediction states, coverage uncertainty and held-out clocks/poses/velocity-model mismatch. Test departures during total sensor outage, accelerating/turning trajectories, erroneous interval bounds and varying update rates. Report age-stratified metrics, observed vs predicted matches and identity recovery. This test remains an additive-power synthetic model with fixed sensor poses, small seed bank, hypothetical Doppler scaling, no actual radar/SDR data, no physical uncertainty calibration and no latency claim.


## Iteration 5 — disjoint buffered batches and prediction-only render ticks (2026-12-10)

Reproduce: `node research/temporal-fusion/buffered-event-tracking.mjs > /tmp/buffered-event-tracking-results.json`. [Executable](buffered-event-tracking.mjs), [complete results and seeds](buffered-event-tracking-results.json). The exact committed script executed in a V8 runtime: 14 inherited and 24 new explicit assertions passed, plus residual-energy, metric and packet-accounting invariants. Node CLI itself not independently invoked; no runtime/throughput benchmark. Source derived from previous async experiment (blob recorded in header). Current main README, research plan and temporal diagnostic, plus this branch's prior README and asynchronous code reviewed. The [SORT primary abstract](https://arxiv.org/abs/1602.00763) (2016; DOI 10.1109/ICIP.2016.7533003) was rechecked; the buffering and prediction policy is our own ablation, not a result of SORT.

### Hardware audit update

The [Waveshare HMMD vendor wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) was accessible and checked on 2026-12-10. It describes 16 range gates per Doppler index, 20 Doppler indices, four bytes per squared-amplitude value, little-endian protocol, debug header AA BF 10 14 and trailer FD FC FB FA; nominal gate spacing 70 cm and default serial 115200 baud. Thus 1288 bytes at 8N1 requires at least 111.8 ms serialization (~8.94 frames/s theoretical ceiling with no gaps). The wiki's 100 ms refresh specification is not proof of debug-mode delivered rate. The module page identifies the SXKMXXX0 family rather than guaranteeing the installed chip and firmware. Actual device framing, capture timing, value scaling, Doppler mapping/sign, quantization and frame delivery remain unmeasured. No SDR data, no SDR transmit.

### Hypothesis and experiment

Separate a render/prediction tick from a genuine multi-node reconstruction opportunity. Compare three trackers with identical detector, thresholds, first-order time alignment, observations, scene and evaluation times:
1. Strict legacy: consume latest eligible sequences at each tick, discard partial batches; all ticks count as tracker updates.
2. Strict prediction: same batches, but ticks with fewer than three eligible nodes propagate state without counting as missed updates or breaking tentative consecutive hits.
3. Buffered prediction: retain at most one latest unconsumed packet per node across ticks, discard superseded and expired packets; consume a disjoint batch only when at least three eligible distinct nodes are present. Same prediction-only behavior as 2.

All methods reject superseded out-of-order sequences and unknown-clock/over-age frames using the inherited 320 ms upper age bound. Buffer never reuses a consumed sequence; per-scene packet conservation asserts arrivals equal out-of-order + superseded + unknown + stale + consumed + still pending. On a valid batch the original two-hit confirmation and three-miss logic still applies. No-batch ticks propagate covariance/velocity; the existing 0.8 s expiry remains. Previously suppressed tracks stay suppressed until reacquisition. Track output age is since last successful **fusion update**, not acquisition; raw evidence can be older by its batch age. Do not treat this age as physical observation freshness or the covariance as calibrated. Repeated outputs during prediction are not additional independent measurements. This is bounded disjoint batching, not a per-node Bayesian likelihood accumulator.

Fourteen fresh seeds, 224 render ticks (0.15 s cadence, 16 per scene), 476 truth instances, seven regimes with two independently seeded furniture/trajectory layouts each: changed furniture with no people, entry/exit, crossing, all targets stopping, full outage, partial outage with acceleration, and all targets departing during outage. Synthetic radar period 0.19–0.31 s plus jitter, lag mixture and clock intervals inherited. Outage 1.05–1.85 s, departure at 1.35 s. Fixed nominal sensor poses, forward model family and detector as previous iteration; truth used only for simulation and scoring. Different scene bank/cadence means compare methods within this iteration, not across iterations. Chosen stress conditions and batching thresholds are not fitted to the physical setup.

| Method | TP/FP/FN (1.25 m) | Precision | Recall | F1 (1.25 m) | F1 (0.75 m) |
|---|---:|---:|---:|---:|---:|
| Strict legacy | 115/4/361 | 96.6% | 24.2% | 38.7% | 33.9% |
| Strict prediction | 303/27/173 | 91.8% | 63.7% | 75.2% | 62.0% |
| Buffered prediction | 337/22/139 | 93.9% | 70.8% | 80.7% | 67.5% |

624 generated packets, 591 arrived by final ticks. Strict consumed 337 nodes in 98 usable batches and discarded 162 otherwise eligible partial-batch nodes; buffer consumed 418 nodes in 113 usable batches (+15.3% batches), holding partial evidence on 84 ticks. The buffer dropped 59 out-of-order, 51 superseded, 27 stale and 24 unknown-clock packets; 12 still pending at final ticks. Mean used estimated center age rises from 115.1 to 130.3 ms; this is synthetic acquisition-to-fusion age, not execution latency. The large improvement over strict legacy is mostly removing artificial missed updates at faster render ticks; incremental buffering gain versus strict prediction is 5.5 percentage points F1 at both tolerances (rounded). At 1.25 m: crossing matches 72→77/96, stationary 49→50/60, full capture-outage regime 32→35/36 during outage, partial/acceleration 74→75/96 across all ticks. The full-outage interval may include in-flight pre-outage observations, not guaranteed zero arrivals. Some matches are predicted. False coasting drops 24→19 overall but empty-frame false outputs increase 14→17. Matched-ID changes increase 6→9 (nonstandard gap-inclusive metric; not MOT identity score). Especially problematic: in departure-during-outage scenes, buffer emits 15 false detections in empty frames vs 12 for strict prediction. All 15 are false coasted outputs. No algorithm can observe the departures through complete loss; prediction retention creates a real tradeoff. Conditional matched mean error is 0.528→0.526 m, excludes misses.

### Decision

Retain the separation of render ticks and evidence updates as an explicit contract; keep buffered batching as a candidate, not deployed default. Falsify with independently perturbed poses, clock bounds, clutter, varying capture rates and long outage/exit cases. Next propagate evidence acquisition intervals and age into state covariance and test adaptive prediction visibility/expiry using held-out scenes, separating confirmed observed matches from predicted matches. Consider direct per-node likelihoods only after this baseline. No learned residual, physical calibration, SDR fusion, actual sensor data or live throughput claimed.


## Iteration 6 — evidence-age-aware prediction visibility (2026-12-10)

Reproduce from repository root: `node research/temporal-fusion/evidence-age-tracking.mjs > /tmp/evidence-age-tracking-results.json`. [Executable](evidence-age-tracking.mjs), [complete results with per-seed metrics](evidence-age-tracking-results.json). The exact committed script executed in a V8 runtime: 14 inherited, 24 buffering/prediction and 14 new expiry assertions passed (52 total), plus residual-energy, metric and packet-accounting invariants. Node CLI not independently run. Derived from buffered-event-tracking.mjs blob 330f73e4f836232a9d5e2be8034eccc04e06787e; no external code copied. Reviewed current main README, research plan, acquisition/calibration contract, experiment log and temporal-diagnostic code, and this branch's prior README/code. The primary [SORT abstract](https://arxiv.org/abs/1602.00763) (2016; DOI 10.1109/ICIP.2016.7533003) was rechecked on December 10, 2026 for classical tracking context; the output policy here is original, not a result of SORT. Vendor [Waveshare HMMD wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor#Debug_Mode) was inaccessible during this iteration; retain previously verified documentation (16x20 squared-amplitude words, 0.7 m gates and ~8.94 Hz UART ceiling at 115200 baud) as documentation only, not hardware observations.

### Hypothesis and experiment

The age since a successful tracker update understates the age of RF evidence that produced the reconstruction. Record the conservative upper age of the **most recent contributing batch** as max_i(t_fusion - estimated_capture_center_i + stated_half_interval_i) across all used inputs; at display time add elapsed time since last successful association. This is not a bound on the age of all historical state/association dependencies, and is only valid for correctly bounded acquisition intervals. It cannot repair an unknown constant clock bias. All batched candidate inputs are conservatively included; a candidate need not have used every node directly. Require known source interval in production (this standalone synthetic tracker inherits a default zero for missing sourceAge in legacy test fixtures). Prediction-only output is separately identified; observed below means observation-updated inferred track, NOT measured geometry.

Compare five **output-only** views of the exact same buffered detector and internal Kalman/assignment state:
- legacy: inherited 0.8 s fusion-age internal expiry;
- fusion_600: withhold coasted output after 0.6 s fusion age;
- evidence_800 / evidence_600: withhold coasted output when upper source age exceeds 0.8 / 0.6 s;
- evidence_800_spread: additionally withhold when sqrt(sum of increases in predicted x/y position variances since last update) > 0.75 m. This is a heuristic spread-growth indicator, not calibrated posterior radius; no timestamp uncertainty is added to the filter measurement covariance. Fresh matched outputs are unaffected by all policies. The 0.8 s limit is inherited; 0.6 s and 0.75 m are selected illustrative controls, not physical thresholds.

14 fresh fixed seeds (listed in code/results), two scenes per regime (empty drift, entry/exit, crossing, stop, full dropout, partial dropout/acceleration and departure during dropout), 224 render ticks at 0.15 s cadence, 476 truth instances. Wider synthetic capture period range 0.15–0.35 s, fixed sensor clock-center errors within +/-45 ms, reported +/-50 ms intervals and a longer 0.95–2.10 s capture outage. Unknown clocks and delay mixture inherited. These are assumed timing conditions, not measured firmware behavior. Departure at 1.35 s. Fixed nominal sensor geometry and forward model family, independently seeded furniture/trajectories, no oracle capture time or truth in detector/tracker. 578 generated packets, 557 arrivals, 388 single-use node inputs, 105 reconstruction batches; packet conservation checked. Compare within this iteration, not across scene banks.

### Results

| Policy | TP/FP/FN (1.25 m) | Precision | Recall | F1 (1.25 m) | F1 (0.75 m) | Predicted TP/FP (1.25 m) | Empty-frame FP (1.25 m) |
|---|---:|---:|---:|---:|---:|---:|---:|
| legacy | 321/30/155 | 91.5% | 67.4% | 77.6% | 65.1% | 164/21 | 22 |
| fusion_600 | 313/25/163 | 92.6% | 65.8% | 76.9% | 65.1% | 156/16 | 17 |
| evidence_800 | 307/20/169 | 93.9% | 64.5% | 76.5% | 65.0% | 150/11 | 12 |
| evidence_600 | 278/19/198 | 93.6% | 58.4% | 71.9% | 62.9% | 121/10 | 12 |
| evidence_800_spread | 280/18/196 | 94.0% | 58.8% | 72.4% | 62.0% | 123/9 | 12 |

All five views have identical observation-updated matches (157 TP, 9 FP at 1.25 m; 138 TP, 28 FP at 0.75 m). Compared with legacy, evidence_800 reduces prediction FP 21→11 (47.6%) while losing 14 predicted matches, reduces empty-frame FP 22→12 and preserves 58/60 stationary matches at 1.25 m. At 0.75 m it reduces prediction FP 54→38 while losing 8 predicted matches; overall F1 is virtually unchanged. In the two departure-during-outage scenes it removes all 10 false coasts without losing matches, but in the two continued-presence full-dropout scenes it loses 8 of 45 matches and removes no FP. This is not proof of departure detection. Crossing matches remain 78/96, nonstandard matched-ID changes remain 5 overall at 1.25 m. Internal IDs are identical by construction; scoring output changes can still change measured ID-switch counts. More aggressive expiry and spread gating sacrifice recall; evidence_800_spread loses 27 additional TP relative to evidence_800 to remove only 2 FP at 1.25 m. Do not select thresholds from these scenes as deployment values.

### Decision

Retain separate fusion age, conservative recent-batch source age, and observation-updated/predicted status in the scene contract. Use evidence-age reporting as a candidate, not an unconditional hard default; expose withheld/stale status and keep internal state distinct. No method can infer an unobserved exit through complete sensor loss. The covariance-growth gate fails to establish incremental benefit here. Next: propagate acquisition-time intervals (including correlated clock uncertainty and velocity uncertainty) into reconstruction/measurement covariance; validate coverage on new layouts and deliberate clock-bound violations, then compare adaptive visibility on held-out physical sessions. The experiment does not model all historical provenance, calibrate uncertainty, test actual hardware or SDR, or benchmark live throughput. Main, handover and all other tracks untouched.
