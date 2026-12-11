# Literature transfer audit 06 — correlated acquisition-time error (2026-12-10)

Read main README (blob 6e972a7407e46c03f75ed2b38453d55dfeeba2ec), docs/research.md, acquisition-calibration.md, experiment-log.md, experiments/observability.mjs and HANDOVER.md (06a5e51f6d72c78e438dccfd742fed3f56fb5644); own preceding asynchronous and stationary ambiguity audits and stationary-collision-audit.mjs. No change to main or other tracks.

## Source audit

- Xue, Chen, Li, Cao and Zhang, **Communication-Efficient Asynchronous Fusion for Multi-Radar Systems via State and Covariance Projection**, Electronics 15(2), 458, published 21 January 2026, [DOI 10.3390/electronics15020458](https://doi.org/10.3390/electronics15020458). Publisher HTML sections 7.2.2–7.2.5 and 7.2.7 inspected. Their simulated seven-dimensional tracking states include azimuth/elevation as well as range and radial velocity. Target 1 steady-state range RMSE reported as 0.2832 m vs average local radar 0.8529 m; radial velocity RMSE 0.5204 vs 0.7456 m/s. Not measured physical radar performance. Ablation finds that ignoring process covariance inflation can preserve similar RMSE while producing overconfident estimates; covariance intersection reduces overconfidence in their simulated correlated-track case. Transfer timestamped covariance propagation and consistency metrics, not individual radar angle-resolved local trackers or their numerical accuracy. No author implementation verified; no reproduction attempted.
- Eckrich et al., **Uncertainty-Aware Fusion for Resilient Distributed Radar Sensing**, [arXiv:2607.22357](https://arxiv.org/abs/2607.22357), submitted 24 July 2026. [Author institution report](https://www.etit.tu-darmstadt.de/rcs/fachgebiet_rcs/news_archive_rcs/news_details_304640.de.jsp), dated 9 November, confirms presentation at Asilomar 25–28 October 2026. Primary abstract describes Fisher-information fusion accounting for quantization and aging under limited link capacity; numerical simulations rather than reported physical validation. Full HTML was unavailable during this run; no numerical metrics, detailed assumptions, code or proceedings DOI verified. Candidate for later full-text audit; no formula imported.
- Recent search also surfaced [Sensing Downstream Uncertainty via Spectral-Adaptive Conformal Prediction](https://arxiv.org/abs/2612.07719), submitted 4 December 2026; abstract-only triage. Remote sensing classification under corruptions, not RF localization. Consider calibration strata only after verifying full text and exchangeability assumptions. No code or metrics audited. Recent ExRaGS/Foresight already covered. Vendor wiki fetch failed this run; earlier documented protocol audit remains conditional on actual firmware. No new sensor capability established.

## Executable diagnostic

```sh
node research/literature-audit/shared-clock-covariance-audit.mjs > /tmp/shared-clock-covariance-results.json
```

[Code](shared-clock-covariance-audit.mjs) and [results](shared-clock-covariance-results.json). Seed 2026121006. Exact function executed in available JS runtime, seven algebraic/finite-output assertions passed. Node CLI not independently run. Original synthetic diagnostic; not a reproduction of either paper.

Given a nominal reference location (4,5) m, use fixed unit direction rows H from each of five radar sites to reference. Simulate local displacement x in [-0.4,0.4]^2; linear pseudo-range observation y=Hx + Hv b + e, where v=(1.2,0.6) m/s is a fixed known nominal calibration-target velocity (not estimated from actual RF, not general human tracking), b is a common signed timing error in seconds, and e has independent zero-mean Gaussian components with sigma=sqrt(0.12^2+0.7^2/12)=0.235 m. This is a linearized Gaussian approximation, not an actual quantized 16x20 tensor. No noise dependence on range, beam, multipath, association, missing targets or independent timestamp jitter. Two predetermined 10m layouts. 12,000 independent trials per layout/regime, 72,000 total, paired observations across three estimators.

Compare generalized least squares with R = sigma^2 I (ignore clock), R = diag(C) (incorrect independent clock approximation), and R = C (explicit common clock), where C = sigma^2 I + tau^2 (Hv)(Hv)^T, tau=0.25 s. Three regimes: no timing error, shared zero-mean Gaussian timing error with assumed tau, and hidden deterministic +0.7 s timing offset outside the model. Estimators all use identical y, H and fixed nominal velocity; ground truth used only in simulation/evaluation. Nominal 95% ellipses use chi-square(2) quantile 5.99146. NEES is mean squared error in estimated covariance metric, ideal mean 2 under matched unbiased model.

| Regime / layout | Ignore clock coverage | Independent clock coverage | Common-clock coverage | Common-clock RMSE |
|---|---:|---:|---:|---:|
| No timing error A | 95.00% | 98.80% | 98.46% | .216 m |
| No timing error B | 95.05% | 98.73% | 98.43% | .213 m |
| Shared random A | 65.53% | 85.57% | 95.14% | .400 m |
| Shared random B | 59.97% | 83.27% | 94.94% | .397 m |
| Hidden fixed A | .05% | 2.35% | 30.06% | .963 m |
| Hidden fixed B | 0% | .18% | 23.43% | .964 m |

In shared-random case mean NEES improves from 6.20/7.64 (ignore) to 2.02/1.99 (common), but 95% ellipse areas increase from .426/.423 to .968/1.094 square metres. This is correct accounting for uncertainty, not improved localization. Exact algebra verifies full covariance equals independent-noise position covariance plus tau^2 vv^T, and the point estimate equals the naive estimate. Because Hv is in the column space of H, common timing bias is indistinguishable from position displacement v*b under this model; adding sensors alone does not remove it. Nominal coverage is recovered only when assumptions match. Fixed hidden timing bias leaves even the common-clock model grossly undercovered. Positive bias sign is a chosen convention. Broad uncertainty for no-clock-error case also demonstrates a cost to conservative inflation. This is not a real tracking/ellipse validation, no physically measured clocks, acquisition, radar/SDR fusion or live runtime claim.

## Ranked hardware handoff and falsification gates

1. **Independent shared timing reference:** hardware-validation branch should measure common epoch bias separately from relative offsets using authorized known physical events, across load/restarts and independent sessions. Measure bias, covariance, residual tails and clock validity interval. Never use host-arrival timestamp alone as acquisition epoch. Common clock offsets may evade cross-sensor consistency checks.
2. **Track covariance:** propagate measured timing uncertainty with local state velocity and cross-correlation, alongside process acceleration noise. Compare naive, marginal-independent and common-clock covariance models and a conservative unknown-correlation baseline on identical held-out physical sequences. Report NEES/coverage for independently referenced confirmed tracks, separately from prediction-only and association failures; evaluate region size, bias, precision, recall and conditional errors. Do not equate wider ellipses with better point localization. Reject any model if fixed bias/shift leads to unreported undercoverage.
3. **Do not duplicate shared information:** if fusing separately estimated tracks, covariance intersection may be useful when cross-correlations are unknown; test against centralized single-use raw evidence as baseline, not a substitute for calibration. Do not treat CI as correcting bias or proving measurement independence. For actual power tensors, linearization and association must be validated; common timing uncertainty may vary by observation and velocity.
4. **Quantization and rate only after measured bottleneck:** review full Eckrich manuscript and compare matched-latency lossless transport vs quantized summaries only if live profiling establishes a link bottleneck. Retain raw local recordings privately. No SDR geometry until actual waveform/reference and timing validated.

No raw recordings or personal data, no experimental SDR transmission. All changes isolated to literature-audit.
