# Weak-reflection falsification of asymmetric room-motion fusion (2026-12-11)

Synthetic receive-only, no CSI, no transmit, no spatial geometry. Prior frozen model coefficients and asymmetric policy from 59dd6e4d2a7bebd556c3214994fce8307d476818; no fit on test or calibration banks. Verified vendor debug layout and gate spacing: https://www.waveshare.com/wiki/HMMD_mmWave_Sensor (20 Doppler by 16 range values, .7m nominal gates; physical cadence/scale unknown). Prior stress-group motivation: Sagawa et al., https://openreview.net/forum?id=ryxGuJrFvS . Finite synthetic stress screen, not formal DRO or a generalization guarantee.

Reproduce: node research/radar-sdr-fusion/weak-reflection-audit.mjs > /tmp/weak-reflection.json then diff against committed JSON. The core ran twice in V8 with exact JSON equality, 36.09 and 35.55 seconds (whole sandbox experiment, not frame timing); independent Node CLI not executed.

The only change within each paired session is target-reflected field amplitude multiplier [0,.1,.25,.5,1,1.5], corresponding to target echo power scales [0,.01,.0625,.25,1,2.25] before interference with direct paths. Zero is an extreme identifiability control, not a population assumption. All raw complex mixtures, quantization, radar tensors, alignment and invalidity rules derive from prior robust-motion generator; exact radar evidence checked across paired scales. Fresh seed 261212931; 96 tuning and 192 test underlying session IDs, six paired scale variants per ID, two windows per variant. Do not count variants as independent. Eight regimes and three labels including stationary and empty, which are negative motion not empty occupancy. Frozen radar, SDR, naive, prior full guard, prior asymmetric down-only policy; retune down weight among seven values using known tuning regime-scale cells, requiring no empirical Brier, FP, or FN increase in any cell. Zero always feasible. No nuisance labels at inference. Small group samples make this conservative and noisy; no simultaneous confidence bounds.

1152/2304 tuning/test windows; 16632 tensors, 12773376 complex samples, 741696 counted checks/run, 288 exact fallback checks. Counts across both banks except fallback test only. Paired scales share randomness intentionally. No independent hardware, reference extractor, acquisition clock fit, or improved radar spatial inversion.

| Arm | FP | FN | Brier | ECE | F1 |
|---|---:|---:|---:|---:|---:|
| radar | 192 | 360 | 0.16999 | 0.05263 | 0.59649 |
| sdr | 192 | 672 | 0.22184 | 0.08084 | 0.18182 |
| naive | 216 | 383 | 0.17298 | 0.03657 | 0.56245 |
| guarded | 402 | 339 | 0.25152 | 0.17838 | 0.53659 |
| frozen_asym | 132 | 438 | 0.16854 | 0.04863 | 0.53659 |
| retuned | 192 | 360 | 0.16999 | 0.05263 | 0.59649 |

| Echo field multiplier | Radar FN | Frozen asymmetric FN | Radar Brier | Asymmetric Brier | Retuned Brier |
|---|---:|---:|---:|---:|---:|
| 0 | 60 | 84 | 0.16999 | 0.19062 | 0.16999 |
| 1 | 60 | 60 | 0.16999 | 0.14458 | 0.16999 |
| 0.1 | 60 | 83 | 0.16999 | 0.18922 | 0.16999 |
| 0.25 | 60 | 80 | 0.16999 | 0.18131 | 0.16999 |
| 0.5 | 60 | 71 | 0.16999 | 0.16120 | 0.16999 |
| 1.5 | 60 | 60 | 0.16999 | 0.14433 | 0.16999 |

Retuned down weight: 0. Asymmetric suppression cannot increase positive classifications but can suppress real motion; low SDR return is not evidence of absence without independently established sensitivity. Do not promote this policy as safe on unprobed scenes. Geometry stays unknown in diagnostic output; no change to scene transport. Preserve original lease and generation on any future integration.

Cross-track pinned review: main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README/HANDOVER/index; radar 4764baf21ef30dc706b089fa240a9f21d2de8884 interval guard; SDR 9656197aca1a5b8215af2a3af4f569b68be4f13d receiver-local warmup; temporal b9b06a78c0b4f69df04bbca16e7a3398142fe6cc bounded edge audit (no clear gain); visualization 1b5267e382fb0a5fa79be76ef91bd0e394b77e33 control lane capacity tradeoffs; literature 237676c839e5c6969cf3eafa89583fcbb2c5f9ad GP residual probe-blind alias; hardware 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d synthetic paired metadata only, PR #1 remains USB bridge only. Issue #3 checked. Existing PR #5 is open on fusion branch and its description is stale relative to current head; no automatic merge. Next: region-local sensitivity calibration and independent validation, not a global SDR negative correction.
