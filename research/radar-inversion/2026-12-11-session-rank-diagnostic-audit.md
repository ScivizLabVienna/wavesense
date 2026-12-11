# Independent empty-session rank diagnostic — 2026-12-11

## Decision
Require reference sessions independent of the test session for any session-transfer rank interpretation. Do not replace the outside-energy detector with the naive joint maximum: it sacrifices substantial sensitivity to outside-subspace drift. Retain the reference consistency-filtered inversion, with no automatic occupied-room reweighting.

## Reproduce
`node research/radar-inversion/session-rank-diagnostic.mjs > /tmp/session-rank.json`

Source blob 311f5f7e4a04cb80b1a3b0bfecc725d204e699b0; results blob 0bee0cae233a4aca54673b2486dfa66c4c230f98. Two executions before commit and one after fetching the committed code reproduced the stored JSON exactly in a JavaScript runtime. No independent Node CLI execution claimed. 4,008 assertions per execution (rank bounds, tie handling, zero energy and paired counts). Seed 26121183, 1,000 independent Monte Carlo replicates, four paired test conditions each.

## Model
This isolates the statistical assumption in the existing [empty-session transfer gate](2026-12-11-empty-session-transfer-audit.md), not the full gate or forward solver. Five receivers, 12 signed residual coordinates per receiver (two known orthonormal nuisance directions and ten orthogonal directions), four frames/window. These are synthetic projected coordinates, NOT raw 16x20 power tensors. Fixed basis and fixed expected energy scales; no fitted basis, receiver dropout, target returns or hardware. Independent unit Gaussian session offsets persist across frames and windows; coefficients 1.2 inside and 0.8 outside, frame-noise SD 1 and 0.5 respectively. Compare 19 windows sharing one session offset against 19 independent sessions, each supplying one window. Test session has fresh offset. Paired methods share observations. The rank score is maximum receiver-normalized outside energy, or maximum of outside and inside energies; expected energy scaling is fixed from the simulator, not learned from test data. Rank p=(1+#reference>=test)/20; reject at .05. This compares rank rejection alone, not the existing utility/capture threshold or complete profile selection.

Null, outside shift (+1.3 to all ten outside coordinates at receiver 2), inside variance (additional independent SD 3 inside that receiver) and inside mean (+3 to its two inside coordinates). Alternative strengths and coordinate counts are experimental choices. All alternatives use the same test offset per replicate but independent frame noise. Wilson intervals in JSON describe Monte Carlo sampling precision, not physical uncertainty.

| Rejection rate | Shared-session outside | Independent-session outside | Independent-session joint |
|---|---:|---:|---:|
| Null | 23.7% | 5.2% | 4.5% |
| Outside mean shift | 92.0% | 80.7% | 24.2% |
| Inside variance increase | 24.3% | 6.2% | 62.1% |
| Inside mean shift | 25.1% | 5.9% | 59.5% |

Null Wilson 95% intervals: shared outside 21.17–26.43%; independent outside 3.99–6.76%; independent joint 3.38–5.97%. Shared-window calibration falsely rejects nearly one quarter of unchanged independent sessions under this particular dependence model. Naive max with expected-energy normalization puts the low-dimensional inside energy (higher variance) in competition with the outside statistic; despite sensitivity to inside changes, outside-shift rejection drops by 56.5 percentage points. Neither rejection nor acceptance proves interference harmful or safe to subtract. Changes within a nuisance subspace can be harmless, and outside changes could be moved furniture. No new reconstruction, layouts or baseline F1 results; previous scene metrics are unchanged, not evidence for this diagnostic. The independence design is a deliberately simplified scenario: independent sessions may still be nonexchangeable across temperature, time, configuration or rooms.

## Sources and next
Primary statistical reference: Angelopoulos, Barber, Bates, [Theoretical Foundations of Conformal Prediction](https://arxiv.org/abs/2411.11824), submitted 2024-11-18; abstract verified 2026-12-11. The rank test follows directly from exchangeability of the 20 scores and conservative ties, not from assumptions of independent individual frames. The specific simulated dependence and scores are original experimental choices.

Vendor [HMMD mmWave Sensor](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), checked 2026-12-11, documents Doppler-major 20 x 16 x 4-byte squared-amplitude payload and nominal 70 cm distance gates. This is documentation, not verification of the deployed board firmware. No physical data or throughput measured. No SDR transmission or raw recordings.

Next: normalize inside/outside scores using disjoint training sessions, then compare joint rank calibration at a common false-rejection rate on a new seed and an independently chosen shift grid. Require operator-verified vacant sessions; do not infer vacancy from motion absence. Use at least 19 independent reference sessions for the 5% rank resolution; session count alone does not ensure exchangeability. Validate eventual gate effect on stationary/moving targets and raw/column/inversion baselines on independent layouts before enabling it.
