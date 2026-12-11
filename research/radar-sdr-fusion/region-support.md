# Simultaneous motion-region support calibration — 2026-12-11

## Goal
Previous regional sensitivity audit omitted at least one true region in 52/352 available motion windows using a heuristic 85%-of-maximum threshold. This experiment calibrates a set-valued radar candidate support before asking whether SDR suppression can safely modify the room-motion probability. No SDR geometry is inferred. Primary sources checked: Angelopoulos and Bates, https://arxiv.org/abs/2107.07511 (split conformal rank under exchangeability); Waveshare HMMD https://www.waveshare.com/wiki/HMMD_mmWave_Sensor (documented 20 Doppler x 16 range squared-amplitude debug tensor). Neither validates physical geometry. No CSI, TX, identifiers, private data or hardware measurements.

## Reproduction
`node research/radar-sdr-fusion/region-support.mjs > /tmp/region-support.json` then diff against committed JSON. Standalone generator copied from 46bc647f293b154cca4506ff7b09780ff6380457 regional-sensitivity.mjs with fresh seed 261213981, normalized radar region scores and hidden receiver gain stress (two receivers 1.8x and others .70x after independent background calibration). Frozen previous logistic maps, five paired nodes, mixed quantized IQ and synthetic debug tensors, one window per session. 96 moving sessions per each of five calibration regimes, fixed region allocation, separate from evaluation. Known regimes clean, weak radar, two targets, dropout and multipath; other conditions are transfer tests. Test 24 each empty/stationary/moving per condition. Clean and weak echo pair share radar evidence and IDs; not independent. Distinct test IDs 936, 1008 windows. 6912 tensors and 5584896 complex samples total. 334720 counted checks, 864 exact invalid fallback checks, 72 paired radar checks. Executed twice in V8 with identical JSON, first 19.75s (whole experiment; not latency or hardware speed). CLI independently unverified.

## Method
Each quadrant maximum divided by global maximum gives heuristic score s in [0,1]. For one moving scene nonconformity is max(1-s) across all true regions, rather than one point per target. Calibrate q at rank ceil((n+1)*.9), include every region where 1-s <= q. Unknown when radar unavailable; coverage conditional on radar availability and moving scenes. Clean-only q=0.099943, pooled q=0.265843, worst-group max q=0.416833. Worst-group includes each regime-specific set; not a universal distribution-shift guarantee. Fixed region allocation and synthetic pseudorandom bank mean formal iid/exchangeability not demonstrated. Negative/stationary scenes need no true motion regions; report set sizes, not occupancy or specificity of spatial reconstruction. SDR-only, naive, previous guarded and negative-only regional arms compare frozen maps. Negative-only gates use the OLD clean-only map [true,true,false,false] from previous independent study; NOT certified safe. No new sensitivity map or specificity certificate. Production exact radar fallback. Missing SDR or radar is not empty. Replay retains radar receiver provenance and explicit unknown acquisition/clock/reference fields, no live eligibility or claimed TouchDesigner schema compatibility.

## Results
- heuristic: 51/312 moving-scene omissions, mean 2.106 of four regions; 41 full-room sets, 24 unknown.
- clean: 72/312 moving-scene omissions, mean 1.654 of four regions; 13 full-room sets, 24 unknown.
- pooled: 12/312 moving-scene omissions, mean 2.994 of four regions; 130 full-room sets, 24 unknown.
- worst_group: 2/312 moving-scene omissions, mean 3.756 of four regions; 252 full-room sets, 24 unknown.
- all: 0/312 moving-scene omissions, mean 4.000 of four regions; 312 full-room sets, 24 unknown.
- radar: FP 104, FN 136, new misses 0, Brier 0.20390, changed 0, unknown 72
- sdr: FP 48, FN 312, new misses 162, Brier 0.21331, changed 1008, unknown 0
- naive: FP 109, FN 137, new misses 10, Brier 0.20309, changed 864, unknown 72
- guarded: FP 197, FN 114, new misses 24, Brier 0.26568, changed 732, unknown 72
- old_regional: FP 103, FN 143, new misses 7, Brier 0.20553, changed 64, unknown 72
- clean_support: FP 103, FN 143, new misses 7, Brier 0.20511, changed 106, unknown 72
- pooled_support: FP 104, FN 139, new misses 3, Brier 0.20478, changed 12, unknown 72
- worst_group_support: FP 104, FN 137, new misses 1, Brier 0.20416, changed 1, unknown 72
- production_fallback: FP 104, FN 136, new misses 0, Brier 0.20390, changed 0, unknown 72

Report all regime-specific metrics in JSON, including unseen receiver gain shift. The four quadrants are coarse 5x5m possible regions, not voxel geometry, point localization or calibrated probabilities. Their center-biased synthetic targets, simple background model, two height slices, assumed gate widths and synthetic echo strengths are not hardware specifications. A broad set is honest uncertainty, not improved resolution. Calibration excludes radar outages and does not infer presence. Conditional coverage and false negatives at deployment require independent surveyed samples and trustworthy gain, timing, filter and reference incarnation metadata. Next: joint spatial fingerprint likelihood with independent negative controls and held-out nonlattice spatial probes, candidate support calibrated for all true targets and known metadata states, no claim of improvement unless paired risk and coverage gates pass.

## Coordination
Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, HANDOVER and index reviewed. Radar 170c492738de0068cecb63f2b9f2c2a377660654 signed response results; temporal 7b69638882cca6da30479da0a978b08b94a2c352 complex FIR ambiguity and zero SDR weight; SDR 84f63b8381e5a5fee3025f32843b56361b642a46 full frequency support and hidden curvature/offset failures; scene 57cb09b0f29ce73ce646d63eeae2a153b607e918 reference incarnation rejoin; literature 802925a492b119bf203cbd3f45481cdb9779aab1 spatial validation and narrow bump failures; hardware 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d synthetic paired contract only; issue #3, PR #1 and draft #6 checked. Prior integration snapshot open; no new integration merge, no main modifications. Only own research subtree.
