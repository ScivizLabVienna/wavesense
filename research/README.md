# Research consolidation — 2026-12-11

This snapshot preserves five independently developed research tracks, their code, synthetic fixtures, reports, and negative results. It does not activate the experimental methods in the baseline. Each track continues on its own branch; these pinned revisions are the basis of this consolidation, not a claim that the branches have stopped advancing.

| Track | Pinned revision | Files |
|---|---|---:|
| [literature-audit](literature-audit/) | [3d29866d660b](https://github.com/ScivizLabVienna/wavesense/commit/3d29866d660bac594b539c11524febc39c862a9c) | 69 |
| [scene-visualization](scene-visualization/) | [4609876950e0](https://github.com/ScivizLabVienna/wavesense/commit/4609876950e0819c11cbef165afa3ca7ffbaf984) | 78 |
| [temporal-fusion](temporal-fusion/) | [fc4c027ade86](https://github.com/ScivizLabVienna/wavesense/commit/fc4c027ade862a4576018832542cbb0283bda07a) | 59 |
| [sdr-sensing](sdr-sensing/) | [5e1f7bd9072f](https://github.com/ScivizLabVienna/wavesense/commit/5e1f7bd9072f3badbe3c13621f44712d9d274fe7) | 59 |
| [radar-inversion](radar-inversion/) | [e455e9052ba1](https://github.com/ScivizLabVienna/wavesense/commit/e455e9052ba195b1771cb35e9c6a8f0d44045ec4) | 74 |

## Evidence and integration order

- Literature audit: reproduce and fix the finite range/Doppler interpolation boundary defect; distinguish invalid support from zero power; validate physical kernels before adoption.
- Radar inversion: reproduce calibrated nuisance diagnostics and reference-interference suppression; evaluate held-out reconstruction, calibration burden, and sensitivity tradeoffs.
- Temporal fusion: retain causal tensor-derived candidates, compare joint range association against the position-only baseline; quantify false positives and identity switches under dropout.
- SDR sensing: receive-only; preserve time uncertainty, calibration validity and revocation semantics; no geometric fusion until physical reference and timing gates pass.
- Scene visualization: retain evidence/support masks, unknown-space semantics and freshness; validate replay and aggregation before TouchDesigner deployment.

## Promotion gates

1. Reproduce each candidate with documented inputs, exact commands, seeds and metrics; keep synthetic, physical, and inferred data explicitly separated.
2. Run baseline and cross-track regression tests, then test on held-out physical captures. Do not equate simulation performance with localization accuracy or live throughput.
3. Preserve the existing baseline and reject incompatible interfaces until tested. The archived experiments are not an integrated runtime.
4. Keep raw recordings and personal data out of this public repository; no SDR transmission. The separate hardware-validation draft PR is not included in this snapshot.
5. Keep the hardware handover current. See [HANDOVER.md](../HANDOVER.md) and [main baseline](../README.md).

The consolidation was checked for additive, track-isolated file changes and exact subtree identity. The experiment suites have not been independently rerun as part of this archive operation.
