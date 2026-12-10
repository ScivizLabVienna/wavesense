# Literature transfer audit 09 — posterior support and generative completion (2026-12-10)

Read main README (blob 6e972a7407e46c03f75ed2b38453d55dfeeba2ec), docs/research.md, acquisition-calibration.md, experiment-log.md, room10m.mjs and placement-diagnostic.mjs; prior branch's transfer, artifact, known illumination, asynchronous, stationary ambiguity, shared clock, session conformal and interference audits. This is a separate synthetic stress test of prior support, not a reconstruction benchmark.

## Primary sources checked 10 December 2026

- Blechschmidt et al., [Flow Matching for Fast Posterior Sampling in Bayesian Inverse Problems](https://arxiv.org/abs/2610.02377), submitted 1 Oct 2026. Primary manuscript as served (dated 5 Oct), sections 3–4.2 and Table 2 inspected. PDE diffusion, electrical impedance tomography and stochastic population model, not RF sensing. Their concentrated diffusion case (256 observations) has minimum coefficient ESS of 97 to 24,846 across four ground truths for plain MLP flow-IMH, out of 1 million consecutive samples. The atypical observation has acceptance 4.65% even for their Gaussian/weighted variant (2400 hidden width), versus 39.85–51.63% on other examples. The authors note concentration and training-support limitations; code promised upon acceptance, not located or reproduced. The revision-specific HTML endpoints were inaccessible. Transfer reference posterior comparisons, support diagnostics and likelihood-based correction, not the numerical results or guaranteed deployment speed.
- Shoushtari et al., [Fast and Faithful: Principled Conditional Flow Matching for Inverse Problems](https://arxiv.org/abs/2609.12953), submitted 11 Sep 2026. Primary manuscript sections 3–4 and appendix E inspected. Known linear measurement operators and optical image restoration, not nonlinear scattering with unknown calibration. Appendix Table 9 random inpainting at two Euler steps: 35.03 dB PSNR with operator-embedded solver versus 34.54 dB without; the former uses five inner network calls per Euler step, so equal step count is not equal compute. Transfer explicit measurement consistency, not optical priors or a 50x radar throughput claim. Author code not verified; no paper implementation executed.
- Recent search also surfaced ExRaGS (2 Dec 2026), already audited in audit 03; Physically Admissible Generative Flow Matching for Sparse Flow Reconstruction ([arXiv:2611.22549](https://arxiv.org/abs/2611.22549), 17 Nov), abstract-only triage: fluid conservation constraints, not radar. Do not equate physical admissibility with identifiability. No numerical results imported from this third paper.

## Independent protocol/source finding

[Waveshare HMMD documentation](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), retrieved today, documents 20 Doppler groups each containing 16 ranges, four bytes squared amplitude per cell, 1288-byte complete frame including framing, nominal 0.7 m gates and 115200 baud. This implies wire order d*16+r rather than the main simulator's internal r*20+d; explicitly transpose upon decode after checking actual firmware. 8N1 requires 111.8 ms/frame; at most 8.94 frames/s absent other traffic. Vendor names SXKMXXX0, not proof of exact S3KM1110 firmware. No velocity sign/spacing established.
The independently published [hmmd_mmwave_sensor_async 0.1.0 documentation](https://docs.rs/crate/hmmd_mmwave_sensor_async/0.1.0) (release listed 13 Sep 2026) explicitly warns that its debug parser still expects a command ID where there is none, and has no timeout. The source file could not be retrieved here, so this is the author's documented limitation, not an independently reproduced bug. The documented 100 ms refresh is not proof of sustained 10 Hz debug output. Do not adopt untested driver as a working decoder. Verify known reflector range and signed motion, frame order and cadence, including payloads containing header-like bytes and serial byte loss. No hardware commands sent.

## Executable diagnostic

```sh
node research/literature-audit/posterior-support-audit.mjs > /tmp/posterior-support-results.json
diff -u research/literature-audit/posterior-support-results.json /tmp/posterior-support-results.json
```

[Code](posterior-support-audit.mjs), [results](posterior-support-results.json). Seed 2026121011. Identical core function executed twice in available JS runtime, 8017 assertions each, exact JSON match; Node CLI/diff not independently executed. 500 on-grid one-point scenes (250 per layout); 500 candidate positions in 10x10m, five heights 0.5–2.5 m, 1 m horizontal spacing. Two layouts differ in horizontal placement AND fifth elevation, so comparison does not isolate elevation. Known one target, ideal single range-bin observation per radar, 0.7m gate, r>10m missing category 16, illustrative independent categorical error: 90% correct, 4% each neighboring bin (clamped), 2% uniform over 17 categories. No real RD tensor, amplitude, FoV, clutter, angle, motion, SDR or hardware noise. Inverse-crime-like matched model, uniform true prior, exact finite reference posterior p. Truth used only to generate/evaluate observations.

Synthetic proposals q are deliberately constructed from p as a controlled diagnostic: soft prior downweights z<=1m by 100x; hard prior excludes it; defensive proposal mixes hard with 10% uniform grid. These are NOT trained flow outputs. Exact reweighting on available support is contrasted with self-normalized importance sampling of 128 and 2048 draws from each proposal. Report total variation (TV) against p, empirical 90%-mass highest-density set coverage (include ties, hence conservative), low-height posterior mass error, fraction ESS and absent sampled low mode when p(low)>0.1. ESS is the observed importance-weight diagnostic, not true number of independent posterior draws.

| Metric | Layout A | Layout B |
|---|---:|---:|
| Exact reference coverage | 98.0% | 98.4% |
| Hard proposal coverage | 52.0% | 65.6% |
| Hard proposal low-height coverage | 0/116 | 0/85 |
| Hard proposal TV after exact support-limited correction | .4024 | .3807 |
| Hard proposal sampled ESS fraction | 1.0 | 1.0 |
| Soft proposal misses low mode, 128 draws | 82/250 | 64/250 |
| Soft proposal misses low mode, 2048 draws | 0/250 | 0/250 |
| Soft weighted low-mass absolute error, 128 / 2048 | .1955 / .0487 | .1598 / .0392 |
| Defensive weighted low-mass error, 128 / 2048 | .4047 / .2250 | .3858 / .2240 |

Hard-support proposal has deceptively perfect ESS: all sampled weights are constant because it is exactly the reference conditioned on its restricted support. Neither increasing draws nor exact reweighting can recover excluded states. Full-support soft/defensive proposals can be corrected in exact enumeration; finite-sample errors persist, especially uniform defensive draws landing in irrelevant locations. The soft proposal ESS fraction falls with sample count as rare high-weight states become represented; this is not proof that more draws worsen accuracy. Exact posterior coverage exceeds 90% largely because of discrete ties; not a measured physical uncertainty calibration. No neural or timing claims.

## Ranked follow-ups and falsification gates

1. **High: physical observation likelihood and wire-order gate.** Test actual firmware with surveyed range and signed motion, save decoded aggregate calibration and synthetic parser fixtures only. Verify each radar in isolation and all five together. Do not train on an unverified axis map or nominal acquisition rate.
2. **High: support-sensitive posterior diagnostics.** On small calibrated grids use exact enumeration or independently mixed MCMC, compare TV/mode mass, credible-set coverage, low-height and rare-object strata and sensor-prediction residuals. Use independently surveyed reference positions and session splits. Reject candidate sampler if it omits reference modes or prior-filled geometry masquerades as evidence, even if ESS or PSNR is high.
3. **Conditional: learned amortized proposals.** Only after calibration and classical baseline: compare a compact flow proposal against sparse classical multi-hypothesis inference at identical observation inputs, compute budgets and held-out layouts. Include shifted priors, floor-level/unknown objects, zero targets, crossing, dropout, multipath, changed furniture. Require support-preserving proposals and report finite-sample convergence, mode coverage and localization separately. No proof that adding a uniform mixture alone is sufficient.
4. Defer rendering dense inferred geometry until independent geometry validation; no SDR geometry without reference and calibration gates. Existing unresolved 3DPS citation remains unverified. No new physical performance or transmission.

Main and other research tracks read only. Only synthetic code, aggregate output and this source audit committed.
