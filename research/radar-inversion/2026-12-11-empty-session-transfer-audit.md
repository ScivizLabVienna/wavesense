# Empty-session transfer gate — 2026-12-11

**Decision:** retain sparse pursuit + receiver consistency (>=3) as the safe reference detector. A conditional soft nuisance profile is a candidate only after independently confirmed empty-room transfer validation. This is not an online drift detector, and no new hardware behavior is measured.

## Reproduce

From the repository root on research/radar-inversion:

```sh
node research/radar-inversion/empty-session-transfer.mjs > /tmp/empty-session-transfer.json
```

[Source](empty-session-transfer.mjs) (commit b0b75bcad73a9e4d8124d6344ffca39446af03ed, blob 11c860f37c08d1ee1605dec9d1a008e2a9b85a5f), [saved results](empty-session-transfer-results.json) (commit d2c8efa926826013f2773765ff512a9251020ad6). Inputs: cross-receiver-consistency.mjs blob b043b9322f3d986a6e966b55b4f348cd45589814; calibration-subspace.mjs blob ae3d389769e5f74cfcbf3f12d680c51f5575fe54; joint-nuisance-profile.mjs source blob is recorded in results JSON. Wrapper string markers fail if modified ambiguously; wrapper does not enforce blob hashes. Initial JS harness slice error was corrected before the successful run. Exact committed source functions were fetched and executed a second time: all compact saved JSON fields matched exactly (including gate decisions, metrics, and row-level counts/errors). Saved JSON removes per-row fit, gate, candidate support and candidate predictive detail to avoid redundancy, and adds source commit/parent blob provenance; CLI emits full rows. Node v22.16.0 is present in the local container, but git ls-remote failed with "Could not resolve host: github.com"; independent Node CLI execution is not verified. Both numerical runs used the tool JS runtime with the imported file content supplied explicitly.

Main README, research plan, relevant handover sections, main room simulation, radar branch README and preceding nuisance calibration/estimator implementation/audit were inspected. No main modifications.

## Method and assumptions

Fit rank-two orthonormal nuisance basis U_i and mean m_i from 48 empty frames per receiver. For each of 19 disjoint four-frame reference windows (76 additional empty frames, not used to fit U) and a later four-frame transfer window, compute per-receiver outside-subspace energy e=||y-m||^2-||U^T(y-m)||^2. Divide each receiver's window-averaged e by its training mean e (floored at 1e-12); take the maximum across the five receivers as a single joint nonconformity score. This catches local receiver drift without five independent threshold tests. Ties are conservative: p=(1+number of reference scores >= transfer score)/20. Bypass if p<=0.05, if any required frame is missing or invalid, or if normalized pooled nuisance energy capture is below 25% in the transfer window or the median reference window. The 25% utility rule, window size, global fallback and soft profile f=.5 are prespecified experimental choices, not hardware-calibrated. If accepted, select the existing soft-profile result with support>=3; otherwise select the unchanged consistency>=3 result. In this experiment both results are calculated for paired comparison; no speedup claimed. Missing receiver during the empty test disables profiling; a later occupied-frame dropout is handled by the existing masked dictionary, not by a new revalidation.

Primary statistical reference: Angelopoulos, Barber and Bates, [Theoretical Foundations of Conformal Prediction](https://arxiv.org/abs/2411.11824), originally submitted November 18, 2024, sections 2 and 3.4, reverified December 11, 2026. A frozen score and exchangeable reference/test windows imply at most 1/20 marginal rank-test rejection under the null. This does not imply conditional coverage, guarantee 95% safety, or control the separate utility rejection. Physical time windows may not be exchangeable, particularly across sessions and gain/temperature changes. The test only checks unusually large residual energy, not arbitrary distribution change. Its rank is not a probability that the model is correct.

## Controlled tests

200 independent simulated replicates per condition, seed 26121601, five receivers with four-dimensional signed Gaussian residual vectors and a fixed one-dimensional nuisance direction. Each replicate uses independent training/reference/test draws, reference reused across three paired test conditions. 600 transfer decisions; seven analytical/invalid-input checks, 600 rank-bound checks and 48 scene fallback checks (655 gate assertions), plus 81 previous-model assertions. Not 600 physical sessions.

| Condition | Rank rejection | Profile enabled |
|---|---:|---:|
| Unchanged | 10/200 | 189/200 |
| Orthogonal mean shift at one receiver | 185/200 | 15/200 |
| Fourfold nuisance SD increase entirely within basis | 11/200 | 189/200 |

The gate missed 7.5% of the deliberately shifted single-receiver cases and cannot detect changes confined to the learned nuisance subspace. The latter is not necessarily detrimental to profiling, but acceptance does not establish stability. No claim of detection of general distribution drift.

## New paired reconstruction scenes

24 frames across three nuisance conditions, eight per condition (two layouts per four regimes: mixed, stationary, changed empty room, dropout). Layouts are the prior two geometry families with fresh target/furniture seeds 26121631+180*regime_index+43*layout. One occupied/changed-empty frame per scene, 54 target instances including 30 stationary. 48 fit + 76 reference + 4 transfer five-receiver empty frames per scene = 15,360 synthetic empty receiver tensors (128*24*5), excluding the final frames. They are simulated in chronological order, transfer after planted interference/furniture change and before target entry; no occupied target labels or positions are used to choose the method. Empty status is assumed externally known. Scoring uses no oracle in occupied inference. Shared paired seeds are not 24 independent layouts. The prior 0.5 m grid, thresholds, candidate shortlist and point response remain unchanged.

| F1 at 1.25m / 0.75m | Nominal | Stable interference | Shifted interference |
|---|---:|---:|---:|
| Raw | 12.2/7.3 | 14.6/4.9 | 12.2/4.9 |
| Height column | 31.7/12.7 | 23.4/7.8 | 22.0/15.0 |
| Background | 45.6/31.6 | 49.1/31.6 | 32.8/26.9 |
| Consistency >=3 | 84.2/73.7 | 66.7/46.2 | 61.9/33.3 |
| Consistency >=4 | 83.9/71.0 | 69.0/55.2 | 60.0/26.7 |
| Always soft profile + >=3 | 84.2/73.7 | 78.9/63.2 | 47.8/30.4 |
| Always hard profile + >=3 | 84.2/73.7 | 88.9/55.6 | 51.1/34.0 |
| Gated soft profile + >=3 | 84.2/73.7 | 78.9/63.2 | 61.9/33.3 |

Gate accepted 0/8 nominal, 7/8 stable and 0/8 shifted cases. In nominal cases, six low-capture rejections and two furniture-drift rank rejections occurred. The stable rejection was a changed-empty-room case; the other changed-empty-room case passed, so furniture-change detection is incomplete. In the shifted regime, stationary matches at 1.25m were 9/10 for gate and unchanged baseline, 7/10 for always-soft profiling. At .75m all three matched just 4/10 stationary instances. The gate restores the reference detector when the shifted model fails; it does not itself improve the reference detector or solve interference in the rejected condition. Hard profile scored better at 1.25m in stable interference, but worse at .75m, so do not retune on these same test scenes. Ghost counts are still high in the shifted condition (11 false positives at 1.25m for gated/unchanged method). No population uncertainty interval or generalization claim.

## Physical falsification and next step

Record independent, operator-verified empty sessions across warmup, days, receiver combinations and furniture changes. Freeze U, scales and the rank threshold on separate sessions; evaluate session-level false rejection and missed shifts, not randomly split adjacent frames. Do not treat low motion or zero Doppler as proof of vacancy. Keep raw recordings private. Measure known stationary/moving reflectors and test deliberately overlapping nuisance directions. A later occupied interval can develop new interference, gain or calibration drift without a new empty window. Test delayed-onset drift, within-subspace changes and isolated receiver corruption; a future candidate should flag suspicious receiver residuals without erasing stationary targets or estimating empty backgrounds from occupied samples. Validate timestamps, expiry and receiver configuration metadata before enabling any physical profile. For malformed/sparse arrays, caller must provide dense, finite, shape-validated tensors and orthonormal bases; the current research wrapper is not a production input validator.

[Waveshare HMMD vendor wiki](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), Module Report Data / Debug Mode, reverified December 11, 2026: 20 Doppler by 16 range gates, four-byte squared amplitude, range-fast transmission. Actual firmware, range-gate calibration (~0.7m hypothesis), Doppler sign/spacing, gain, timing, inter-radar interference and throughput remain unmeasured. No SDR fusion, experimental transmission, private recordings, or real-time performance claim.
