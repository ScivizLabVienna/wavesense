# Gain/calibration applicability gate — 2026-12-10

Synthetic only. No boards connected, no real RF recordings, no transmission. Starting main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b; SDR head 7e5787e4138fdd5693c99742e2fd686a70dcd125. Read main README, HANDOVER SDR requirements, all three docs, main SDR reference experiment, SDR branch README, current replay and decoder, previous clock, burst and power-confounding audits.

## Primary source audit
- [Pinned protocol header](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h#L411-L418): ordinary EBLK header contains magic, flags, sample count and sample index, not per-sample gain. The separate zsdr_state struct (lines 257–276) has gain/config fields; it does not certify their applicability throughout an earlier sample window. The distinct gapless segment format has a gain field (lines 458–476), which can indicate automatic gain; it is not the ordinary CS16 mode and is not supported by our strict decoder.
- [Pinned receive gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#L47-L60): fixed gain on S3 depends on RFTEST; upstream says without RFTEST the receiver uses hardware AGC. Quiet-band AGC excursions and lost forced gain are documented separately. Do not enable RFTEST or any TX to obtain calibration. Independent receive-only verification remains required.
- [Pinned osmosdr documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst): setting changes can restart ring and indices can jump. An index-contiguous block is not proof of constant gain. No new paper performance claim.

## Increment
Add a standalone fail-closed wrapper for the prior replay output, without modifying its existing API. It preserves the provisional diagnostic interval but withholds a separate conditional calibration-covered interval unless one independently validated certificate covers the full half-open sample window and matches session, clock, firmware, config and calibration IDs. Any conflicting or unverified overlapping certificate for the same session and clock rejects. Certificates from other sessions/clocks cannot supply coverage. Exact decimal-string BigInt indices avoid >2^53 truncation; duplicate full certificates reject. No automatic certificate creation, trust signature, live adapter or hardware register polling is implemented. Context and certificate identity are caller-supplied; the hardware adapter must bind them to the actual captured bytes and validate the claimed provenance. The flag independentlyValidated is a contract assertion, NOT proof. Geometry, source verification and clock calibration are not enabled. The wrapper is intentionally conservative across configuration boundaries; later tile-wise recalibration would need the original tile features and measured per-state calibration.

## Reproduce
From repository root: `node research/sdr-sensing/gain-calibration-coverage.mjs`

Committed source read back; re-executed exact function bodies and matched committed JSON. Two initial executions matched exactly; 3860 assertions. Container has Node v22.16.0 but DNS resolution for github.com failed, so the complete Node CLI import wrapper was not independently run. Seed 6121020; 240 windows per condition, 8 feature-level tiles per window, 1920 windows total (paired deterministic noise across conditions). Nominal 2048 samples/window, 256/tile. No raw I/Q or FFT generated in this increment. Alternate latent ratios .5 and 1; nominal powers .09*ratio and .01, shared power gain 1 vs .04, additive floor .0001 vs .001, bounded uniform noise +/- .00002. Interval uses fixed nominal floor .0001 and absolute power error .0001, median of eight tile bounds. These are deliberately chosen illustrative values, not the physical gain curve or exact previous replay fixture calibration. No source interference or actual sample loss; certificate gaps represent missing calibration evidence, not missing raw samples. Compare unchanged replay-style ratio, weak comparator accepting equal polled configuration at both boundaries, and full-window certificate gate. No oracle latent target ratio enters guard; synthetic certificates are scenario-provided external evidence.

| Scenario | Raw covered/240 | Endpoint accepted / covered | Gate accepted / covered |
|---|---:|---:|---:|
| Stable | 240 | 240 / 240 | 240 / 240 |
| Known transition | 0 | 0 / 0 | 0 / 0 |
| Hidden return to initial state | 0 | 240 / 0 | 0 / 0 |
| Unknown AGC | 0 | 240 / 0 | 0 / 0 |
| Missing certificate (stable physical fixture) | 240 | 0 / 0 | 0 / 0 |
| Wrong configuration ID (stable physical fixture) | 240 | 0 / 0 | 0 / 0 |
| False full-window certificate | 0 | 240 / 0 | 240 / 0 |
| Transition outside window | 240 | 240 / 240 | 240 / 240 |

[Machine-readable results](gain-calibration-coverage-results.json). The certificate model catches uncertain epochs by construction; it does not detect hidden transitions directly from RF. A false certificate defeats it completely. The cost of safety is losing all otherwise valid intervals in the missing/stale metadata cases. The interval is not a calibrated probability or verified attenuation measurement. Numerical validity and calibrated applicability are distinct. No real-time or acquisition benchmark.

## Hardware falsification and decision
1. Keep fusion disabled. Preserve ordinary spectral diagnostic output while withholding calibration-covered evidence on RX-only AGC unless independently validated calibration applicability can be established. Do not promote start/end GET_STATE agreement to a certificate.
2. On the permitted receive-only setup, independently characterize floor, gain, digital scaling, ADC saturation, compression and frequency dependence with controlled input and known sample-index/timing uncertainty. Check stable input with source duty changes and gain excursions; do not assume power changes reveal gain rather than motion.
3. Establish whether firmware can expose trustworthy gain metadata with actual effective sample boundaries without changing RX-only safety or causing gaps. Unknown gain can only be accepted if a physically validated uncertainty model covers the entire allowed state range. Check resets, retunes, mixed configurations and contradictory metadata. If none is possible, retain uncalibrated power diagnostics only.
4. Validate across sessions, report both coverage and rejection; compare against an independent reference, including intentionally withheld gain evidence and known short gain excursions. Never upload real RF. Next: derive calibrated range of gain-dependent floor bounds or evaluate gain-state observability with actual metadata once available.

Only SDR track files added; no main edits or merge.
