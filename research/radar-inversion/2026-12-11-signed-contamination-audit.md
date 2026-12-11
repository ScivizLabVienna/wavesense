# Signed low-rank interference covariance — 2026-12-11

Synthetic diagnostic only. Main README, research/acquisition/experiment docs, room simulator, radar track README and last local-contamination audit and implementation inspected. Main head initially 0e0b8c44c825c907d722a314da9c2ce59f094e4b; preceding track head 605db7f060937dc6b35972b5761b70895871914e. Changes only held-out scoring, not detection.

## Reproduce
```sh
node research/radar-inversion/signed-contamination.mjs --fixture-only
node research/radar-inversion/signed-contamination.mjs > /tmp/signed-contamination.json
```
[Code](signed-contamination.mjs) aa7e6fbca7fef81f7df0ab999d69e2d07e6448fe; [results](signed-contamination-results.json) 55623a9b98e5ef3d32eeb39410f8d44ea2524b14. Fixture twice with byte-identical JSON in JS runtime before commit; full suite once from fetched committed source (Node CLI wrapper not executed). 26 new assertions: analytical two-bin covariance, singleton, sign symmetry, transpose, cold parity, numerical normalization and marginal checks. Inherited iid parity verified in each scene fold. Dependency blobs in results.

## Model
Previous multiscale model couples residual magnitudes but has zero signed covariance. In each hot group use standardized covariance C=(1-rho)I+rho ss^T where s has entries +/-1. Actual covariance is V^(1/2) C V^(1/2) with V diagonal of the existing hot variance (signal variance plus (4 sigma)^2). Eigenvalues 1-rho (n-1 times) and 1+(n-1)rho (once); determinant and inverse follow directly, enabling exact linear-time group NLL. Cold group remains diagonal. Uniformly marginalize rho={.35,.8}, row/column and constant/alternating signs for axis families; 4x4 shifted constant-sign tiles for tile family; equal family weights. Hybrid is equal mixture with previous multiscale density. All models retain exact prior one-bin marginals; no post-hoc maximum over models or parameter fit from test residuals. Signed covariance is for background-subtracted real power residual, not RF complex phase. This is a fixed hypothesis, not learned nuisance separation or subtraction.

## Controlled fixture
Seed 26121106; 8 regimes x 120 tensors x 320 bins = 307,200 observations. Hot probability .15, SD multiplier 4; planted correlation .65 except weak row .12. Mean NLL per bin (lower is better):

| Generator | Independent | Prior multiscale | Signed | Hybrid |
|---|---:|---:|---:|---:|
| iid | 1.804 | 1.809 | 1.988 | 1.811 |
| unsigned tile | 1.780 | 1.663 | 1.673 | 1.664 |
| signed row | 1.821 | 1.792 | 1.604 | 1.606 |
| signed column | 1.809 | 1.785 | 1.614 | 1.616 |
| alternating row | 1.795 | 1.767 | 1.596 | 1.598 |
| signed tile | 1.804 | 1.675 | 1.622 | 1.624 |
| local sign break | 1.804 | 1.774 | 1.670 | 1.672 |
| weak signed row | 1.814 | 1.792 | 1.667 | 1.669 |

Signed Doppler-axis lag for signed row +.401, alternating row -.339, unsigned tile -.001; squared lag +.408, +.361, +.188 respectively. Report both signed and squared lag in physical calibration. The weak signed row fixture also has row-shared variance states; its gain cannot be attributed entirely to signed correlation because previous multiscale lacks a row-group family. No claim that these patterns occur in the sensor.

## Fresh scene check
Seed 26121201+139*layout, two fixed layout templates, new target/layout draws, mixed regime only; six synthetic scene observations and 18 target instances, 30 withheld receiver folds = 9,600 bins. Same simulator family, conditions share seeds, folds are dependent. Held-out receiver's live tensor excluded from mean fit. No signed interference explicitly planted in scene simulator. p=.05:

| Condition | Independent | Prior multiscale | Signed | Hybrid |
|---|---:|---:|---:|---:|
| nominal | -1.419 | -1.444 | -1.438 | -1.444 |
| noise_shift | -.580 | -.755 | -.713 | -.754 |
| aspect_shift | -.571 | -.749 | -.711 | -.749 |

Hybrid aspect shift improvement at p=.05 is only .0000045 NLL/bin; p=.15 minor improvement nominal and aspect shift, worse noise shift. No meaningful scene gain established. At 1.25m tolerance under noise shift, unchanged raw/column/background/pursuit/consistency F1=18.2/27.3/45.5/70.6/85.7%; only six target instances per condition. This is a smoke test, not a held-out room or generalization estimate.

## Decision and physical falsification
Keep previous multiscale reference and existing detector. Next isolate signed covariance from row-shared variance with matched zero-correlation row controls, then fit nuisance subspace only on independent empty-room sessions. Compare target retention as well as likelihood: subtraction/projection can erase stationary or moving targets whose response overlaps nuisance basis. Use repeated empty-room one-at-a-time and simultaneous radar sessions, independent moving reflector sessions and held-out room layout; compare signed/squared lag, residual spectra, rank stability, F1/recall, false alarms, and target attenuation. No actual measurements or SDR fusion. Keep raw recordings private.

Vendor source rechecked 2026-12-11: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor documents 16 range gates x 20 Doppler bins, four bytes squared amplitude per bin, Doppler-major wire order, framing AA BF 10 14 / FD FC FB FA. No measured firmware verification. No external paper performance claims in this increment; covariance formula derived directly above.
