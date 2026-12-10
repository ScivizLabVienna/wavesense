# Fresh-subset reconstruction and display dependencies — 2026-12-10

![Actual synthetic reconstruction candidates](fresh-subset.svg)

## Question and decision

Can a scene remain useful after some input evidence expires, without merely relabeling geometry computed using the expired sensors? Earlier signed-atom attribution showed that touched bins cannot justify removing possible selection dependencies. Recompute the entire shortlist, sparse pursuit and height centroid using only fresh inputs. Publish a new conservative dependency set for each reissued candidate. Keep unknown coverage distinct from a valid reconstruction with no candidates; neither demonstrates free space.

## Reproduce

From repository root on research/scene-visualization, with Node.js:

```sh
git fetch origin research/temporal-fusion
git cat-file -p e593aebc6a5dc6c43706bbbe85ce9c852f98cc65 > /tmp/wavesense-upstream-temporal.mjs
node research/scene-visualization/fresh-subset.mjs /tmp/wavesense-upstream-temporal.mjs --export > /tmp/fresh-subset-results.json
```

Use byte-preserving redirection and a writable path on Windows. The source is from temporal-fusion commit 870d384a87e3edfa48f29e053d2e9d7a023801a7, verified Git blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65. The exact core functions ran in a JavaScript isolate with the connector-fetched source, 318 assertions passed (mask, count, full parity, output dependency bookkeeping and matching invariants). Node CLI/hash/file wrapper and SVG rendering were not independently executed or visually inspected; the SVG was generated from the same computed candidates. No execution timing or acquisition/transport/render benchmarks in this increment. Main README (including handover link), research/calibration/experiment-log docs, main room10m experiment and the scene branch README, provenance replay, packet and latest atom-attribution report/code were reviewed. No external code or new paper claims. Vendor debug-mode page was inaccessible during this run; prior documented 16 x 20 format remains a working protocol assumption for actual boards.

## Paired synthetic design

Eight fresh seeds (917201, 917239, 917283, 917327, 917369, 917413, 917459, 917503), 8 frames each. Four regimes (moving, close crossing, stationary, changed empty room) with two independently seeded furniture/trajectory layouts each, fixed nominal sensor poses, 96 target instances. Inherited background calibration, dictionary and thresholds; three-node minimum inherited from the forward/backprojection and pursuit implementation. All five synthetic maps generated once per frame. The freshness mask schedule is [31,30,29,25,7,3,0,31]; synthetic acquisition-interval oldest age 50 ms for fresh nodes and 350 ms for stale nodes, 300 ms cutoff, deterministic, same across scenarios. This is a simulated validity policy on otherwise simultaneous tensors, NOT a dynamic asynchronous arrival simulation. No fresh age is measured, no real clock mappings and no hardware data. Stale arrays contain contemporaneous simulated target evidence, so the age-ignored reference is deliberately optimistic, not a causal stale-data baseline. No actual 2.4 GHz data or geometry.

Compare:
- age-ignored reference: use all five maps regardless of assigned age;
- conservative withhold: hide full reconstruction if any input expired;
- recompute: run estimator on fresh subset when >=3 nodes, otherwise abstain. Full parity when all fresh; candidate dependency mask includes ALL inputs supplied to recomputation, including possible selection dependencies. Output includes synthetic evidence IDs, no actual acquisition timestamp or calibration ID. No tracker or probability model added. Ground truth only enters simulation and scoring.

Report maximum-cardinality one-to-one matching, with minimum sum 3D distance as secondary criterion. All target instances including abstentions count in recall/F1. Matched-only localization error excludes misses. No uncertainty intervals or tuned threshold claims.

| Method | TP/FP/FN at 1.25 m | F1 1.25 m | F1 0.75 m |
|---|---:|---:|---:|
| Age-ignored reference (optimistic) | 96/19/0 | 91.0% | 88.2% |
| Withhold | 24/5/72 | 38.4% | 36.8% |
| Fresh-subset recompute | 72/8/24 | 81.8% | 75.0% |

32 partial-coverage frames with three or four fresh nodes; 25 contain at least one reissued candidate (includes possible false positives). At four fresh nodes, 23/24 targets matched at 0.75 m (2 FP); at three fresh nodes, 20/24 matched (6 FP). At 1.25 m both match 24/24 but matched mean error increases from 0.428 m for four fresh nodes to 0.523 m for three (different frame groups, not controlled causal comparison). Recompute emits 3 detections across 16 changed-empty frames vs 2 for withholding, so recovered availability has a real false-alarm cost. 16 frames have fewer than three fresh inputs and abstain. No claim that an empty candidate array means physical absence.

Full metrics, seeds, exact candidate coordinates and conservative dependencies in [fresh-subset-results.json](fresh-subset-results.json). The figure uses only actual selected candidate positions on a single preselected synthetic scene; no truth markers or reconstructed body shapes.

## Next falsification

Keep recompute as a candidate policy, not a validated production default. Compare against conservative withhold under genuinely asynchronous acquisition times and delays (with independently verified clock bounds), multiple independently perturbed sensor poses, narrow FOV and changed clutter; measure coverage/recall, ghost rate, uncertainty and end-to-end compute cost. Test all fresh masks rather than this fixed five-mask schedule. The dependency check is bookkeeping and source-path inspection, not formal information-flow verification. Track history dependencies remain separate and unimplemented. Do not refresh old candidate IDs or timestamps if the estimator did not actually rerun. Integrate with bounded latest-only streaming only after those checks; no changes to prior scene protocols, main, other tracks or hardware. No raw captures, transmissions or personal data.
