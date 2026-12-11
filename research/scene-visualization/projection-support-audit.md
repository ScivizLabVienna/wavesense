# World-space projection and screen-filter support audit — 2026-12-11

![Actual synthetic oblique projection and filtering counterexample](projection-support-audit.svg)

## Question and method

The previous vertical Gaussian audit showed that preserving total column weight is insufficient. Here we test an independent failure mode: even a correctly support-clipped world-space representation can show unsupported evidence after screen-space smoothing. Use the existing 500 synthetic voxel candidates in 87 xy columns (frame.ndjson blob 7616ec27b85c8f5e34aa94b3acbbf8057332ead0, inherited room10m seed 93261, separated scenario frame 5, radar-only range-Doppler mode). No new stochastic inputs, reference people, anatomical models, raw captures or SDR evidence. Source scores are heuristic, not calibrated probabilities. Unlisted cells remain unknown.

Main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b: README, all three docs, HANDOVER and room10m source/results reviewed; branch start 0335123d5580bb10ce565e6b6478b3274dd92b3f: own README, Gaussian audit/code and recent commits reviewed. All new files are within this track. No merge or rebase.

For an orthographic reference, each cell is a box clipped to the nominal 10 x 10 x 2.8 m room (three exported cells clipped). Uniform density is the original weight divided by clipped volume; this is a display convention preserving integrated score, not a physical density. Exact slab intersections compute line length per subsample. Integrate along rays, then approximate pixel area integral on an 80 x 80 grid (0.2 m screen pixel, padded 16 m field), with 4x4 and 8x8 midpoint subsamples. Top, side and oblique directions are fixed. The analytic top-view rectangle-overlap calculation is independent of ray quadrature. No depth occlusion, opacity, Gaussian shading or perspective.

Compare a separable screen convolution with coefficients [1,4,6,4,1]/16 along each axis and the same result masked by positive sampled reference and renormalized globally. To avoid calling a missed subpixel intersection unsupported, separately count weight outside the union of ALL projected voxel bounding rectangles (a conservative sufficient condition). This undercounts actual unsupported projected weight. A pixel with reference mass need not be fully supported, and support along a ray cannot distinguish unknown depth from occupied space.

## Results

| View | Definitely unsupported blur mass / reference | Blur mass at sampled-zero pixels / reference | Masked blur L1 / reference total |
|---|---:|---:|---:|
| Top | 7.443% | 9.445% | 14.932% |
| Side | 2.297% | 8.054% | 13.362% |
| Oblique | 1.736% | 2.147% | 14.212% |

385, 176 and 424 pixels respectively receive positive blur mass outside every bounding rectangle. Reference total source weight 340.925; top and side total agree to floating-point tolerance, oblique relative mass error -0.00224%. Oblique 4x4 vs 8x8 L1 difference 0.1413% of total. Top analytic vs ray projection L1 difference 4.77e-15 relative. These are representation error metrics, not localization, reconstruction accuracy or occupancy probability. Renormalized masking avoids sampled-zero pixels but changes the projected weights; L1 is sum of absolute differences divided by reference total (not fraction of pixels or mean error).

The SVG shows the actual oblique arrays at a common color scale, quantized for display. Dark grey means no projected contribution, not certified empty space. Orange is the conservative unsupported mass map. No claim about actual TouchDesigner anti-aliasing or GPU performance follows from this constructed 5-tap kernel.

## Reproduce

From the repository root on research/scene-visualization, Node.js:

```sh
node research/scene-visualization/projection-support-audit.mjs --export > /tmp/projection-support-audit-results.json
```

On Windows choose a writable path instead of /tmp. The wrapper checks the Git blob hash of the input; the core was executed twice before commit and twice again from connector-fetched committed source, with identical JSON and SVG strings and 4,199 explicit checks per execution. Connector fixture blob verified. Node v22.16.0 installed, but local git ls-remote failed DNS resolution for github.com, so CLI/hash/export wrapper and SVG rendering were not independently executed. No measured compute, serialization, GPU, sensor or live throughput timing in this increment. Code blob a52978a87afcf3dae0419bccdb1bdc7e7acde612; results blob 6deadc38c1169b8fb70769d382f9ef59e2b47749.

## TouchDesigner decision and falsification

Keep exact voxel values and world-space support authoritative. Optional Gaussian aesthetics and screen filtering must remain a separately labeled view, not a quantitative evidence map. Do not repair a quantitative view by simple screen-mask renormalization. For a quantitative integrated view, compare a GPU world-space ray or projected-cell integration against this CPU reference; export original score and support separately from visual alpha. Account for pixel footprints explicitly, including partial pixels; ordinary projected masks cannot preserve depth provenance. A projected positive pixel says only that some ray/subpixel intersects an exported candidate. Keep the existing immutable frame identity and expiration guards.

Derivative primary documentation https://docs.derivative.ca/GLSL_MAT and https://docs.derivative.ca/Render_TOP could not be retrieved during this run. No new paper-based claim; this is a numerical counterexample to postfilter support preservation. The preceding Gaussian audit already records the primary optical 3DGS source and transfer limits. Actual shader behavior and vendor radar protocol (16 x 20, ~0.7 m gates remain assumptions) still require physical validation. Next: test pixel-integrated support-preserving shader with fixed projection, followed by oblique and perspective views, independently capture the output, and measure GPU/cook/render times separately. A failure to match reference should disable the quantitative Gaussian view, not justify smoothing the evidence. No RF transmission or personal data.
