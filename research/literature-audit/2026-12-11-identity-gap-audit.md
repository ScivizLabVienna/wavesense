# Literature transfer audit 20 — identity ambiguity across a common observation gap (2026-12-11)

Read main README and three docs (research, acquisition-calibration, experiment-log), room10m and placement-diagnostic source at main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Read own prior transfer, stationary ambiguity, RD interference, consensus integrity, anchor height and Doppler calibration reports; confirmed existing track head e57ab916c091719b28573209f549b0595a4b3a7e. This increment extends the stationary permutation counterexample to moving identities and temporal gaps.

## Primary sources checked 11 Dec 2026

- He and Liu, [Unified Hypothesis-Driven Multi-Object Tracking and Point Cloud Segmentation for Asynchronous Automotive Radars](https://arxiv.org/abs/2612.12224), submitted 8 Dec 2026; [primary v1 HTML](https://arxiv.org/html/2612.12224v1), sections I and IV, Table II inspected. Uses automotive radar point detections with positions, line-of-sight Doppler, and known fields of view; shared track hypotheses and separate survival/report decisions. Author-reported test MOTA 0.698 and IDF1 0.764 on RadarScenes; on 1,827 mutually evaluable handovers identity retention 99.0% versus 96.9% for track-to-track, but over all 2,189 events 85.8% versus 84.0%, with reported interval including zero difference. Not independently reproduced; author code not located/verified. No direct input compatibility with our debug power tensors. Transfer acquisition-time updates, separation of hypothesis survival from identity reporting, and evaluation including all ambiguous/withheld events. No transfer of automotive tracking metrics.
- Qin et al., [Noncoherent Multisite Radar Systems for Multitarget Tracking and Identification Using Micro-Doppler Signatures](https://doi.org/10.1109/TRS.2026.3731845), published 8 Sep 2026; IEEE primary abstract rechecked (document 11683894). Already audited in first iteration, not a new paper. Two orthogonal MIMO radars and cross-view micro-Doppler kinematic events; author-reported ICA 94.0%, MOTA 94.35%. Full acquisition details/code not verified. Transfer event association only if actual 16x20 frames preserve distinguishable events. No claim that body identity is detectable.
- RD-DA, [DOI candidate 10.1109/TVT.2026.3756225](https://doi.org/10.1109/TVT.2026.3756225), surfaced in secondary index only; publication date, primary record, method, numerical metrics and code not verified. Quarantined; no results imported. Prior 3DPS reference still unresolved.
- [Waveshare HMMD protocol](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor), manufacturer search-indexed text retrieved: 20 Doppler groups x 16 range gates x four-byte squared amplitude, Doppler-major wire order, 1288 bytes total, nominal 0.7 m gates. Direct page open failed; actual module firmware, Doppler axis and timing remain unverified. Simulation internal indexing is range-major, not a wire decoder.

## Executable diagnostic

From repository root:
```sh
node research/literature-audit/identity-gap-audit.mjs > /tmp/identity-gap-results.json
diff -u research/literature-audit/identity-gap-results.json /tmp/identity-gap-results.json
```

[Source](identity-gap-audit.mjs), [results](identity-gap-results.json). Seed 26121111; two identical executions in the JS runtime and third execution of exact fetched committed code matched JSON. 12,821 assertions each; Node CLI not independently run. 400 random paired geometries (center x/y uniform 4–6 m, heading uniform over full circle), two identity worlds each, five observation conditions (4,000 world-condition evaluations, not independent samples). The two equal-strength point scatterers enter a four-second gap two meters apart. In the pass world they change sides, making a smooth opposite lateral detour to avoid collision; in the return world they approach then turn back. Same unordered positions and velocities before and after the gap. Outside gap, per-radar tensor templates are exactly invariant to identity permutation (checked at -3, -2, +2, +3 seconds; the algebra applies to all exterior times). No interior observations in gap arm. At its end both identity assignments are possible, even with exact endpoint positions and velocities.

The five simulated radar positions are (0,0,1.1), (10,0,1.1), (10,10,2.7), (0,10,1.1), (5,0,2.7) meters. Gaussian blobs (range width 0.55 bins, Doppler width 0.75 bins) on 16x20 synthetic maps; assumed 0.7m range and 0.2m/s Doppler spacing. Unit amplitudes independent of range and angle, additive scattering, full visibility, no clutter, independent Gaussian residual noise SD 0.22, with paired noise between worlds and conditions. Noise can produce negative residuals; not a model of raw unsigned power. The template classifier is deliberately oracle-like: it knows geometry and the two exact hypothetical interior paths; uses matched Gaussian likelihood, not a tracker that discovers trajectories. The late arm observes a time 1.5 s after midpoint but scores it against midpoint templates, intentionally severe timestamp mismatch, not measured hardware jitter. Equal-prior posterior threshold .90; strong-prior arm combines same likelihood with prior P(pass)=.95. All worlds have two targets throughout; occupancy is not the measured metric.

| Observation | Equal-prior template emitted / wrong | 95% prior emitted / wrong |
|---|---:|---:|
| Complete gap | 0 / 0 | 800 / 400 |
| One midpoint radar | 799 / 0 | 799 / 1 |
| Five midpoint radars | 800 / 0 | 800 / 0 |
| One late radar interpreted as midpoint | 754 / 277 | 742 / 289 |
| Five late radars interpreted as midpoint | 766 / 256 | 775 / 264 |

Denominator 800 for each row. Always-pass assigns identities in all cases and is wrong in exactly half (balanced paired design). Abstention is not correctness: it withholds identity, not occupancy. Even perfect exterior data or smoothing using only those data cannot resolve this constructed permutation. Timely interior observations are informative under a deliberately matched model. A wrong observation time makes the same matched-template inference confidently wrong in 256/800 cases even with all five sensors; illustrative adversarial mismatch, not a forecast of field error. Prior confidence is not observed identity.

## Ranked next hypotheses and falsification gates

1. Keep anonymous local track IDs, physical occupancy and continuity confidence distinct. After shared observation gaps, preserve competing associations or start fresh IDs rather than claim a confirmed identity. Render ambiguous associations without identity-specific trails; do not identify people biometrically. An association hypothesis may survive internally even when not reported.
2. Collect consented two-target crossing/turning trajectories with independent local reference and known timestamps, including simultaneous occlusion or offline masking of observations. Score identity continuity, identity switches, coverage and wrong confident assignments separately, including abstentions. Compare constant-velocity, multiple-hypothesis and identity-withholding baselines; falsify benefit if wrong confident assignments or false occupancy increase.
3. Test whether calibrated midpoint RD data actually distinguishes the alternatives, using held-out layouts and participants; compare correct acquisition timestamps versus controlled offline shifts. Add realistic gain, missing views, clutter, overlapping bins and unmodeled trajectories before interpreting any numerical benefit. Do not copy the oracle template or threshold into deployment.
4. Only after calibrated power/timing and classical association tests, test event features or a causal learned residual. Keep SDR geometry disabled until independently measured incremental utility exists.

No physical observations, no RF transmissions, no raw recordings, no measured throughput, no trained model or real tracker benchmark. No main/other-track edits or merge.
