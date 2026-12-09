# Experiment log: room-scale baseline and causal evidence

Synthetic only. Three noise seeds, same four trajectories/scenarios, 40 frames per seed. The 1.25 m matching radius is generous; this is not fine-geometry accuracy or independent scene validation. No real SDR fusion, no trained model.

| Method | Matched / 360 | False detections | Recall | Precision | F1 |
|---|---:|---:|---:|---:|---:|
| Raw 3D maxima | 328 | 632 | 91.1% | 34.2% | 49.7% |
| Height-column aggregation | 285 | 127 | 79.2% | 69.2% | 73.8% |
| Causal column accumulation | 222 | 61 | 61.7% | 78.4% | 69.1% |

Column aggregation combines close-scoring vertical hypotheses into a weighted height centroid/spread and performs xy suppression. This does not resolve height ambiguity; its spread is heuristic. Temporal mode carries nearby past scores forward; initialization and the threshold reduce recall. Keep column-only as the stronger F1 baseline until independent evaluation; use temporal mode as a diagnostic, not a selected production tracker.

Results: [temporal-results.json](../experiments/temporal-results.json). Earlier threshold tuning and xy suppression with raw peak height were inadequate; averaging the plausible heights is a separate change. Because thresholds were selected without independent scenes, these comparisons may be optimistic.

The repository's SVG shows the original unfiltered voxel field; it deliberately does not render these improved candidate detections as denser geometry. The top projection is a maximum over height.

Next:
1. Refactor simulation into reusable forward model; separate independent trajectories, layouts, calibration perturbations and noise seeds.
2. Fit multi-target association and uncertainty propagation; compare against column baseline with fixed hyperparameters on held-out scenes.
3. Add empty-room subtraction and newly stationary target tests.
4. Implement receiver-specific SDR feature interfaces after capture validation; never use oracle path lengths as demonstrated measurements.
