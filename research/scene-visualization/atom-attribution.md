# Signed atom attribution and sensor omission — 2026-12-10

Synthetic only. This increment investigates whether the available-radar mask can safely be narrowed to the radar bins touched by a selected sparse-pursuit atom for visualization freshness. It cannot establish that equivalence. No changes to the existing wire format or freshness gate.

## Reproduce

From repository root on research/scene-visualization, with Node.js:

```sh
git fetch origin research/temporal-fusion
git cat-file -p e593aebc6a5dc6c43706bbbe85ce9c852f98cc65 > /tmp/wavesense-upstream-temporal.mjs
node research/scene-visualization/atom-attribution.mjs /tmp/wavesense-upstream-temporal.mjs
```

On Windows use a writable local file instead of /tmp (ensure the redirect does not transcode the bytes). The CLI checks the source and replay Git blob SHA-1 values. The pure JS experiment was executed with the connector-fetched exact source and fixture twice, including the final targeted omission; Node's filesystem/hash wrapper was not independently executed. Seed 561577; inherited 16-frame trajectory, 5 sensors, four available on each non-dropout frame. All 137 final checks passed. Candidate coordinates and pursuit scores match the pinned replay within 1e-10. No ground truth used by inference, only by the upstream simulator. The diagnostic applies no new score or threshold.

## Attribution math

For an atom a with amplitude alpha and residual r immediately before its subtraction, the per-sensor objective reduction is delta_i = sum over that sensor's touched bins of [2*r*(alpha*a) - (alpha*a)^2]. Sum over sensors must equal the selected atom's total reduction, checked at absolute tolerance 1e-6. A negative delta_i is possible: an otherwise beneficial joint atom can worsen a particular receiver's residual. This is not a detection probability, posterior covariance, causal responsibility, sensor health measurement, or an additive contribution to the returned height centroid.

Three distinct masks are needed: available inputs, touched bins in the selected atom, and conservative possible selection dependencies. The last remains equal to available inputs. The shortlist, velocity choice, prior residual updates, and height centroid depend on the broader reconstruction; a zero direct term is not proof of no dependency. Tracker updates also depend on associations and previous state. No per-track attribution is claimed.

## Results

- 39 candidate instances, 6 with one negative sensor term each.
- 38 of 39 touched every available radar; one touched a strict subset (frame 2 candidate 2, available mask 27, touched mask 26).
- 20 complete leave-one-radar-out reconstructions on frames 0, 2, 6, 10, 14; 60 original-candidate/omission comparisons. 20 had no resulting candidate within 0.75 m. Nearest-neighbor comparison is not one-to-one matching or ground-truth accuracy.
- In the sole sampled omission of an available radar not touched by the original selected atom, the original point was retained exactly. The two tested omissions with a negative direct term retained a nearby point. This does not establish general independence; the frame-2 case was deliberately included after identifying the untouched sensor, not an independent holdout.

See atom-attribution-results.json for all signed terms and counterfactual distances.

## Research decision and falsification

Keep the conservative all-possible-input freshness policy, even for an atom that touches fewer sensors. The local objective decomposition is useful diagnostic metadata but insufficient to reduce provenance dependencies. A candidate may be reissued based only on remaining fresh inputs if the estimator actually reruns on that subset and publishes a new evidence set (rather than relabeling the old point). Test that by injecting stale/unknown intervals, rerunning the inference on fresh subsets, and measuring candidate retention, precision/recall, localization and latency against the conservative withholding baseline over independent layouts. Track history and association dependencies need their own evidence IDs; do not infer them from nearest geometry.

No physical calibration, SDR contribution, hardware measurements, independent scene layouts, live TCP/TouchDesigner changes, serialization or compute throughput benchmarks in this increment. The previous synthetic freshness and replay packet benchmarks remain separate and unchanged. No new literature claims. No public raw recordings.
