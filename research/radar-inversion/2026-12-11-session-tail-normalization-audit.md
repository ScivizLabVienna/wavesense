# Disjoint-session tail normalization — 2026-12-11

## Decision
Retain reference sparse inversion and outside-only empty-session diagnostic; robust log-energy maximum is a candidate complementary drift score, not a deployment decision. It restores most outside-shift sensitivity versus the naive maximum while sacrificing some inside-shift sensitivity. Empirical tail rank saturates at the largest training observation and is conservative under ties; reject it at this training size. Neither score measures occupied-room detection quality or establishes that subtraction is safe.

## Reproduce
`node research/radar-inversion/session-tail-normalization.mjs > /tmp/session-tail-normalization.json`

Source blob 0ea1281d33fd592cd9e8b96dce7351e9c7dbd303, result blob 567ad78873e8611e8019778171b21d22bcc9e953. Three runs in the tool JavaScript runtime, including one reading back committed code, returned identical JSON (8,011 assertions each). Independent Node CLI execution not performed. Source and result commits 8811dc35f020f3e356a60727b89a3090b340e382 and 424400fe13b4ba92a43166dda061f1f667c0456d. Main README, acquisition/calibration docs, experiment log, research plan, room10m experiment, track README and previous session-transfer/rank audit and implementation inspected.

## Model
Fresh seed 26121197; 1,000 independent Monte Carlo replicates. Each has 79 independent training sessions, 39 independent calibration sessions, eight independent condition-specific test sessions. Each session has four frames and five receivers, 12 signed projected residual coordinates (two inside frozen orthonormal nuisance basis, ten outside). Same simplified Gaussian offset and frame noise model as previous session rank audit. These are not 16x20 raw tensors. All methods share the same training, calibration and test sessions per replicate and condition; different conditions have independent test draws. No target returns, layout changes, fitted basis, receiver dropout, real RF or new reconstruction benchmarks. Expected energy scaling uses known simulator variance; in practice must estimate from separate training data. Inside/outside energies take maximum over receivers separately. For robust score, log each energy with floor 1e-12, subtract training median and divide by training interquartile range (floor 1e-9); maximum across channels. Empirical tail variant uses negative minimum of the two training upper-tail rank p-values. All methods use a separate calibration set for final rank p=(1+#cal>=test)/40; reject p<=.05, conservative ties. Training size and shift strengths selected experimentally, not physical measurements. Null exchangeability is conditional on frozen training, not guaranteed by independence alone. Under exchangeability, the test has marginal null rejection at most 5%; no guarantee under nonexchangeable temperature/gain/session effects or adaptive repeated testing.

| Rejection (%) | Outside only | Inside only | Naive max | Robust log max | Empirical tail max |
|---|---:|---:|---:|---:|---:|
| null | 5.5 | 4.8 | 4.8 | 5.5 | 4.0 |
| outside_weak | 26.4 | 4.9 | 6.2 | 21.5 | 14.4 |
| outside_strong | 95.1 | 4.3 | 41.7 | 93.2 | 66.6 |
| inside_variance_weak | 5.1 | 11.1 | 11.1 | 8.2 | 5.8 |
| inside_variance_strong | 3.9 | 78.1 | 78.1 | 67.8 | 50.1 |
| inside_mean_weak | 5.6 | 13.7 | 13.7 | 10.7 | 8.3 |
| inside_mean_strong | 5.7 | 78.5 | 78.5 | 69.2 | 52.1 |
| mixed | 29.2 | 27.3 | 27.5 | 35.1 | 24.4 |

Wilson intervals in JSON describe Monte Carlo sampling precision; paired counts permit comparisons. Robust score rejects 93.2% of strong outside shifts vs 41.7% naive and 95.1% outside-only, at 5.5% null rejection vs 4.8% naive (95% Wilson intervals overlap 5%). Strong inside variance sensitivity falls from 78.1% to 67.8%; strong inside mean from 78.5% to 69.2%. Mixed sensitivity improves from 27.5% to 35.1%. Weak shifts often missed. Empirical tail approach loses power, with finite training rank ties limiting extrapolation. These are marginal comparisons at common nominal alpha, not exactly matched empirical false alarm rates. 79+39 reference sessions are expensive; next test small-sample training and calibration, distribution shift and repeated sequential tests. Do not equate p-values with safety probability.

## Sources and limits
Angelopoulos, Barber and Bates, [Theoretical Foundations of Conformal Prediction](https://arxiv.org/abs/2411.11824v5), revised 2026-03-06, abstract verified 2026-12-11. The rank reasoning follows symmetry of exchangeable calibration/test scores; the particular energy normalization is our experimental choice. Vendor [HMMD mmWave Sensor](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) was inaccessible during this run; refer to previously verified protocol audit in track README for documented Doppler-major 20x16 squared-amplitude words and nominal 0.7m gates. No hardware verification, SDR transmission or raw recordings. Next validate gate utility on independent multi-target layouts before changing reconstruction; raw and height-column baselines remain unchanged and were not rerun here.
