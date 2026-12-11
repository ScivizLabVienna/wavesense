# Sparse raw snapshot audit — 2026-12-11

## Context and primary sources

Read current main README, HANDOVER, all three docs and SDR reference experiment/results at 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Inspected SDR branch README, fused-load and vector-extrema code/audits, starting head 70def78a6b0ab7bf6e9d96acd0428dd95eab21bc. No merge/rebase. This increment evaluates a fallback to the continuous gain-certificate kernel, not new radar protocol work.

- [Pinned S3 VITA documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/vrt_49_2/doc/s3.rst), blob 2ed0e7d8d23cd18a3561d5254914118b342d6a37: 1404 raw I/Q pairs at nominal 16 MS/s, example 0.204 MS/s average. The exported I/Q format is not a raw metadata-word export. The example's packet-gap counter is not sample-time coverage.
- [Snapshot implementation notes](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/snapshots.md), blob 633196904939e798415e178a066a1dd972677808: capture can stop early; first/last sentinel check, not a proof of all interior samples; upstream reports 1.2 ms cost for full-bank word checking. Snapshot CPU reads after capture; size range 256–16380. C6 triggered mode is not evidence of S3 trigger availability.
- [Raw callback API](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_rx.h#L168-L186), blob 677b3058cfa2fb1b071a928db6377c7c211a5abf: raw words valid during callback, radio locked, callback must not re-enter zsdr. Timestamp is documented as arming time on S3, not independently calibrated sample time.
- [Continuous RX upstream bench](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/apps/osmosdr/internals.md#L15), blob 5271f3463c9c80f393ffd6c24d46c180a560d8ec: 12.7–13.3 of 15 CPU cycles/input pair at 16 MS/s, D64. Snapshot-only calibration is an alternative experiment, not evidence that concurrent capture fits or that either mode shares identical gain behavior.

## Experiment

Synthetic discrete sample-time model: W=1404, P=round(W/0.01275), a regular snapshot schedule matching only the documented example's *average* sample rate. For an event of E samples and uniformly distributed phase, the fraction of phases with any overlap is min(1,(W+E-1)/P). Phase-locked repetitions share the same phase: their miss probability does not decay with repetition count. Independently randomized capture starts within each period break this aliasing in a constructed example with the event beginning 10000 samples into each period; edge effects handled by exact enumeration of allowed starts. Compare 100 repeated events, 10000 Monte Carlo sequences per short duration, seed 6121109. The 20 ms event exceeds one period; only the ideal periodic overlap calculation applies. No actual jitter schedule is claimed implementable, and mere overlap is an optimistic necessary condition, not sufficient for recognizing an anomaly. No event waveforms, noise or RF observations simulated.

The separate hypothetical FIR-support calculation uses the previous track's conservative 1176-word support and D64, not the VITA CIC filter. Enumerates all 64 grid alignments and compares two independent containment counts. A snapshot provides 3–4 fully contained output supports; it cannot certify unsampled intervals or a continuous ring acquired at other times. This comparison is illustrative only; no concurrent operation assumed.

## Reproduce

From repository root: `node research/sdr-sensing/gain-snapshot-coverage.mjs`.
The exact function body was executed twice in the tool's JavaScript runtime with identical JSON and 550736 assertions each. Results stored in gain-snapshot-coverage-results.json. Local git network DNS failed; independent Node CLI reproduction not performed in this run.

## Decision and limitations

Use sparse raw-word snapshots only as a separate RX calibration diagnostic. For recurring short events, randomizing the sampling schedule may improve anomaly discovery over phase-locked periodic sampling, but neither proves absence of anomalies in unsampled intervals. Even 100 repeats can all be missed if acquisition and event phase lock. Never propagate a snapshot gain certificate to a different capture or mode. On physical hardware, verify raw gain-code semantics, clipping/short-capture integrity, actual capture timestamps and timing distribution, and measure independent controlled gain/rail excursions in each intended mode. Measure the effect of callback work on capture cadence; export aggregate per-snapshot gain/rail counts and explicit observed intervals, not raw RF data. A verified fixed-gain continuous mode or continuous metadata validation remains required for calibrated continuous features; otherwise abstain. No new firmware, target timing, physical gain data, hardware throughput or geometric SDR fusion. No TX. Only SDR branch paths changed.
