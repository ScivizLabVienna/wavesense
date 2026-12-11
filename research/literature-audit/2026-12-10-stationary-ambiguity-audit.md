# Literature transfer audit 05 — exact multi-target ambiguity (2026-12-10)

Read main README and docs/research.md, acquisition-calibration.md, experiment-log.md, experiments/room10m.mjs, placement-diagnostic.mjs and sdr-reference.mjs; prior branch's transfer, illumination, artifact and asynchronous audits. Main SHA 3efda8f044debbe084c0c3d35eeb414593bced9f; branch starting SHA 884fe820ef18f036f88b371fcbf7ccebf599d803. No changes outside this track.

## Primary sources checked 10 December 2026

- Wang, **CalibGS**, [arXiv:2612.03163](https://arxiv.org/abs/2612.03163), submitted 2 Dec 2026. Sections 3–4: optical camera multiview triangulation, reprojection and planar evidence; separate calibration split for an early damage proxy, not a direct probability of correct final geometry. Authors report 31.4% Chamfer-distance improvement relative to GaussianPro on DTU at matched 200k primitive budget (0.694 mm absolute Chamfer), and calibration-split ECE 0.024. The claimed [author repository](https://github.com/zqeslwyz/CalibGS) returned 404 through GitHub and was inaccessible in web lookup; code not verified. Transfer selective abstention and independent final geometry assessment, not the optical inputs, millimeter accuracy or learned candidate-risk values.
- Galappaththige et al., **Foresight**, [arXiv:2611.41353](https://arxiv.org/abs/2611.41353), submitted 30 Nov 2026. Primary manuscript and [author project](https://chumsy0725.github.io/foresight/) inspected. Frozen dynamic optical Gaussian models, training-image residuals, leverage and held-out-camera calibration. Authors report 11–35% reduction in AUSE (error localization metric) relative to strongest adapted static baseline across five settings and view PSNR estimation MAE 0.61–2.03 dB. Project explicitly says code coming soon. This measures rendering-error uncertainty, not physical geometry accuracy. Transfer observability-sensitive display uncertainty and separation of measured/predicted content, not numerical results.
- Jin, Li and Li, **Measurement Geometry and Design for Trustworthy Generative Inverse Problems**, [arXiv:2606.02309](https://arxiv.org/abs/2606.02309), submitted 1 Jun 2026. Primary manuscript inspected, including measurement-manifold compatibility and worst-direction analysis; experiments use row sampling, tomography and MRI, not radar. No runnable author implementation verified; no paper numerical metrics imported. Transfer the distinction between identifiable and prior-filled directions; the local theorem is not a guarantee for our nonlinear quantized measurement operator.

These preprints are not verified peer-reviewed publications. Focused recent search also returned ExRaGS, already covered in audit 03. No new primary source validates our radar protocol; 3DPS (prior main citation) remains unresolved and should not be used as evidence.

## New executable counterexample search

Run from repository root:

```sh
node research/literature-audit/stationary-collision-audit.mjs > /tmp/stationary-collision-results.json
diff -u research/literature-audit/stationary-collision-results.json /tmp/stationary-collision-results.json
```

The exact same JavaScript function was executed in the available JS runtime, including bin boundary fixtures, collision key equality, partition counts, ordering of ambiguity metrics, and monotonic reduction after adding a measurement. The Node CLI wrapper and diff command were not executed here. No random seed: deterministic exhaustive enumeration. [Results](stationary-collision-results.json).

500 candidate positions on a 1 m horizontal and 0.5 m vertical grid (x,y=0.5..9.5 m, z=0.5..2.5 m). Enumerate all 115,200 unordered two-position scenes with at least 1.5 m horizontal separation. Two deliberately distinct fixed layouts, both tested on the same scenes. Four coplanar receivers at height 1.1 m and a fifth at either 1.1 or 2.7 m. A uses corner sensors and a fifth edge midpoint; B shifts the four edge receivers and uses another fifth edge midpoint. No claim of optimal placement.

Assume two stationary equally bright scatterers, isotropic visibility up to 10 m, range gate floor(r/0.7), absent sentinel 16, exact count per occupied bin, common stationary Doppler bin. Signature is the concatenation of sorted pair of bins for each radar (base-17 packing); equivalent to ideal count histograms including absent returns given known count=2. This deliberately discards calibrated amplitude and sub-bin responses, angular information, noise, clutter, multipath, target extent and SDR. Real power measurements can distinguish some collisions or introduce new ambiguity. The two-target count is a restriction on the enumerated alternatives, not an inference result.

For each scene, group by identical signature and find whether ANY alternative has optimal permutation-matched maximum target distance strictly greater than 1.25 m, either in 3D or in horizontal projection. This is the prevalence of an ambiguity witness within the finite model, NOT the probability that a detector is wrong. It is not a lower bound of 1.25 m on individual localization error: a midpoint estimate might lie within tolerance of both hypotheses.

| Layout | Configuration | Distinct signatures | Scenes with >1.25m 3D alternative | Scenes with >1.25m horizontal alternative |
|---|---|---:|---:|---:|
| A | Four | 11572 | 90604/115200 | 4136 |
| A | Five coplanar | 13008 | 86060/115200 | 0 |
| A | Fifth elevated | 20230 | 63694/115200 | 66 |
| B | Four | 13530 | 86396/115200 | 1024 |
| B | Five coplanar | 15243 | 79262/115200 | 0 |
| B | Fifth elevated | 23397 | 53539/115200 | 6 |

Elevation reduces large 3D ambiguities substantially relative to coplanar fifth (A: 74.7% to 55.3%; B: 68.8% to 46.5%) but does not remove them. In this specific discrete model the low fifth better separates the rare large horizontal ambiguities, a tradeoff to revisit with finer off-grid simulations. Zero horizontal witnesses does NOT mean perfect horizontal localization: 1 m grid, 1.25 m threshold, assumed count and ideal bins all limit the search. Removing the fifth measurement exactly returns the four-radar case. Worst group size for all five elevated is 25 distinct scenes in either layout.

Concrete collision with all five elevated, layout A: scene A [[0.5,4.5,0.5],[5.5,1.5,2.5]], scene B [[1.5,5.5,2.5],[4.5,0.5,1]], identical signature 110,135,237,135,43, optimal maximum 3D displacement 2.449 m and horizontal 1.414 m. A more confident generative prior cannot distinguish these observations by itself.

## Ranked follow-ups and falsification gates

1. **High priority: retain competing geometry hypotheses.** Re-run with off-grid points, measured bin-integrated kernels, gain uncertainty, actual FoV and actual tensor layout. Use calibrated per-receiver held-out predictive residual distributions, not hard-bin counts, to test whether witness scenes are distinguishable. If different scenes remain within repeat measurement variability, expose ambiguity rather than densifying the selected hypothesis.
2. **High priority: placement tradeoff.** Repeat with independently surveyed layouts, random dropouts, realistic clutter and moving/stationary mixtures; compare 3D and horizontal metrics separately. Reject a universal elevated placement recommendation if calibrated held-out horizontal performance degrades unacceptably or coverage decreases.
3. **Conditional: selective completion.** A synthetic range-Doppler likelihood and held-out sensor alone do not validate geometry. Calibrate risk against independent surveyed target positions in separate sessions, not residual proxy alone. Compare point, multimodal voxel regions and optional Gaussian representation with identical measurements; reject neural completion if held-out geometry error or calibration deteriorates. Never label prior-filled shape as measured.
4. SDR geometric fusion remains gated on repeatable reference availability and receive-only physical calibration, unchanged.

No physical measurements, live rate, raw recordings, transmitted SDR signals or production code changes. 
