# Literature transfer audit 19 — signed Doppler and vertical velocity integrity (2026-12-11)

Read main tree 0e0b8c44c825c907d722a314da9c2ce59f094e4b, README, HANDOVER (mission and operating rules), three docs, room10m source and placement results; own consensus integrity, stationary ambiguity, posterior support, shared-clock, interference and transfer reports. Starting branch head bce3ef19240e446f9b8c5cc99fa562649f6fa777. No other track edited.

## Source audit

- Huang et al., [Multistatic UAV Detection, Localization, and Velocity Estimation from 5G Uplink Pilots](https://arxiv.org/abs/2612.13886), submitted 8 Dec 2026, [v1 HTML](https://arxiv.org/html/2612.13886v1), abstract and system overview inspected. FUSE assumes known uplink SRS, separable per-UE channel estimates from an array at one base station, and LOS referencing. Velocity uses angular rate to avoid reflected-path Doppler bias. Authors report 98/100 statistical-channel trials within 10 m and one false declaration in 100 target-free scenes; simulated urban digital twin median position and speed errors of 1.6 m and 1.6 m/s among 40/42 declared intervals. Simulations, not measured deployments; author code not verified. Transfer residual reference uncertainty and explicit Doppler reliability, not a claim that independent ESP raw I/Q receivers have per-UE pilot estimates, LOS references, angular rate or bistatic delay.
- Yang et al., [Observability Analysis for Fusion of Doppler Measurements in Multistatic Radar Near the Tx-Rx Baseline](https://arxiv.org/abs/2608.27838), 28 Aug 2026. Primary manuscript sections IV–V inspected. Simulated 2D bistatic trajectories, 100 Monte Carlo runs, 0.5 s sample spacing, 1 m/s Doppler error; weaker observability in mid-baseline configurations leads to ill-conditioned updates. No code verified. Transfer geometry-specific observability diagnostics, not the bistatic Jacobian or simulated ranges. Their future work explicitly includes 3D.
- Wang et al., [RaVF: Learning Radar Velocity Fields via Spatial-Doppler Guidance](https://shengpeng.wang/RaVF/), author project identifies NeurIPS 2026; two consecutive angle-resolved power cubes and folded Doppler maps, ego-motion and bidirectional flow. [OpenReview](https://openreview.net/forum?id=TMUEPGI01F) browser challenge blocked paper verification, [author code](https://github.com/MetaIoT-WHU/RaVF) inaccessible via web and 404 via connector. Exact publication date and paper metrics not verified. Transfer the need to model folding, but not angular inputs, supervised dense field accuracy, or causal latency. This is a candidate, not a reproduced implementation.

[Waveshare HMMD manufacturer protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) search-indexed page retrieved: 20 Doppler groups x 16 ranges x 4-byte squared amplitudes, 1288 bytes total, nominal 0.7 m gates. Does not establish signed Doppler mapping, spacing or ambiguity interval. Actual S3KM1110 firmware not tested. Prior 3DPS reference remains quarantined. No experimental SDR transmission or geometric SDR constraint.

## Reproduce

From repository root:
```sh
node research/literature-audit/doppler-calibration-audit.mjs > /tmp/doppler-calibration-results.json
diff -u research/literature-audit/doppler-calibration-results.json /tmp/doppler-calibration-results.json
```

[Source](doppler-calibration-audit.mjs), [results](doppler-calibration-results.json). Seed 26121110; two exact JavaScript runtime executions and a third execution of fetched committed source matched numerical JSON exactly. 400403 assertions per execution (mostly finite solves and assumed bin-domain checks, not independent performance observations). Node CLI not independently run.

Synthetic single scatterer with exactly known instantaneous position at z=1.1 m and x/y uniform 2–8 m. Two layouts: four corners at 1.1 m plus fifth at (5,0,2.7), versus moving corner (10,10) up to 2.7 m while retaining fifth. Assumed complete five-node visibility and correct peak association, independent Gaussian noise sigma 0.06 m/s, quantization 0.2 m/s and synthetic bin indexes -10..9 (not a decoded firmware axis). Each deployment assigns random per-node polarity, gain magnitude uniform 0.85–1.15, zero shift uniform ±0.15 m/s. Calibration uses 40 independent synthetic known radial speeds per node (0, ±0.5, ±1 m/s, 8 samples each), fits affine slope/intercept and separately zero-only calibration. Across layouts: 80 deployments, 400 receiver calibrations, 16,000 distinct held-out position/velocity states, 48,000 condition windows, 144,000 solves. The same observations are shared by all three estimators within each condition; noise differs across conditions and layouts. Horizontal speed uniform 0.3–1.2 m/s, direction uniform, vertical speed uniform ±0.3 m/s. Faults: fifth channel receives extra +0.2 in nominal raw speed-equivalent units, or fifth polarity flips after calibration. These are illustrative stress tests, not observed device behavior. No wrap, multipath, range uncertainty, clutter, time mismatch, actual tensor or SDR input.

Solve y=Hv with H rows equal to unit vectors from radar to known target. Ordinary least squares on nominal, zero-corrected or signed-affine-calibrated data. Diagnostic residual flag is L2 residual >0.25 m/s, fixed illustrative threshold, not calibrated; large error is vector error >0.5 m/s. Values below are fractions of ALL windows with large error AND no flag, not conditional failure rates.

| Condition (signed affine) | One elevated: RMSE m/s | Two elevated: RMSE m/s | One elevated: large error unflagged | Two elevated: large error unflagged |
|---|---:|---:|---:|---:|
| Stable | 0.377 | 0.274 | 16.46% | 6.01% |
| Fifth offset | 0.827 | 0.507 | 64.91% | 34.31% |
| Fifth sign flip | 3.938 | 2.312 | 90.93% | 25.05% |

Stable uncalibrated vector RMSE 2.640 / 1.859 m/s; zero-only 2.616 / 1.839. Signed-affine calibration recovers 400/400 simulated polarities, unsurprising for deliberately balanced strong known-motion samples and matching calibration model. Second elevated sensor reduces but does not eliminate false confidence. Nominal thresholds and unconstrained velocity estimates can yield physically unrealistic magnitudes; do not use RMSE as a forecast.

## Exact limitation and next physical tests

At z equal to four radar heights, their H rows have zero vertical component. Only fifth row constrains vertical velocity. Changing its radial speed by delta is exactly equivalent to changing vertical velocity by delta/H[4][2], leaving every residual unchanged. At (5,5,1.1), +0.2 m/s calibrated radial error produces -0.656 m/s vertical bias, with residual unchanged to floating-point tolerance. Dropping fifth yields rank deficiency. This is a structural counterexample for instantaneous known-position velocity, not a claim that off-plane points or independently verified temporal motion are equally ambiguous.

Ranked experimental hypotheses:
1. First recover actual signed bin axis: surveyed reflector with controlled inward/outward speeds, stationary captures, repeat across speed magnitudes, distances, power cycles and firmware modes. Check for wrapping, nonlinearity and sign reversal. Reject affine calibration if held-out mapping fails.
2. Compare one versus two elevated nodes, using actual coverage and independently measured target trajectories; retain a horizontal-only baseline. Report vertical and horizontal error separately, missing views, and per-axis observability. Falsify benefit if extra elevation reduces useful coverage enough to worsen held-out errors.
3. Inject a known one-bin shift and sign inversion in offline copies only; report both false rejection and undetected large errors. Require independent physical-reference checks even where fit residuals are small. A full-rank solve is not fault tolerance; label vertical velocity unknown when redundancy/calibration is insufficient. Temporal priors may improve tracking but must not be presented as independently measured motion.

No physical observation, throughput measurement, geometry benchmark or trained model in this increment. No changes to main, no merge.
