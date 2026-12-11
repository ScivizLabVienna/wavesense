# Timestamp-aware mixed-IQ contrast: qualified negative result (2026-12-11)

## Decision

Do not promote this room-motion classifier or SDR geometry. Correctly reported tile times can rescue common-mode cancellation, but understated uncertainty or an incorrect clock mapping can produce catastrophic false motion. Nuisance-trained radar-only is the default. This is a follow-up to the previous mixed-IQ and temporal contrast audits, not a reconstruction, velocity or occupancy result.

## Reproduce

```sh
node research/radar-sdr-fusion/overlap-motion.mjs > /tmp/overlap-motion.json
diff -u research/radar-sdr-fusion/overlap-motion-results.json /tmp/overlap-motion.json
```

Seed 261211947. Original computational function executed twice in the available V8 JavaScript runtime; exact JSON match. Independent Node CLI/CI run not performed. First execution took approximately 40.8 s in that sandbox, including generation, fitting, exhaustive subset matching and scoring; not a per-frame host benchmark. 252 fitting, 252 tuning, 1,368 held-out sessions, two windows each; 17,784 radar tensors, 14,211,072 quantized complex samples, 717,118 counted assertions, 862 exact fallback checks. 804,896 candidate tile attempts and 660,032 matched tuples across all subset searches (not unique observations). No real RF captures or measurements.

## Changes and assumptions

Inherited from mixed-iq-motion.mjs at 592950b962c289e5f95d0bc0880105b0e6c07734: five simulated 20x16 radar power tensors and five single-mixture CS16 nodes, 10x10m room, two hypothetical ambient QPSK sources, independent random symbols per receiver, static and moving complex paths and gain/noise. No TX, no Wi-Fi CSI, no accessible reference channel or coherent clocks. 16 point-like reduced tiles, 48 synthetic symbol samples each, nominal separation 50 ms; not actual zsdr sample rate or a measured tile duration. Radar comparator retains simple positive background-subtracted off-zero Doppler energy, not the strongest radar inversion/tracker. Training and tuning use distinct seeds from held-out sessions, all arms fitted on same seven nuisance families (clean, weak radar, slow, two, synchronous common bursts, hidden gain, known time offsets). Other nuisance families held out. Logistic calibration and alpha blend inherited; tuning selects alpha=1 on Brier loss.

Common burst envelope now evaluated at actual simulated tile time. Shift starts by 0,25,50,75,100 ms; known-offset metadata reports the true shift, hidden-offset falsely reports no shift, uncertain-offset reports 35 ms uncertainty. Disjoint stress fixture shifts each successive node by 0.8 s. The alignment arm enumerates all subsets of >=3 eligible nodes, greedy monotone nearest-time matches with no within-subset tile reuse, rejects a tuple if its full reported timestamp uncertainty hull exceeds 10 ms, requires >=10 tuples, and selects largest group then most matched tuples. Center each node over only the matched tuples, subtract across-node median and estimate variance. The unaligned naive and SDR-only arms retain nominal tile-index features. Fixed group avoids contrast caused merely by membership changes. Metadata expiry/revocation and clipping gates inherited. Unknown radar remains unknown; insufficient SDR returns exact radar. Alignment counters count alternative subsets too, not independent samples. This is a near-time point-sample proxy, not a verified interval-overlap algorithm: actual integrate-start/end, clock fit, epoch boundaries and source burst bandwidth must be verified. No overlap mode intentionally includes samples outside the nominal common window and overlapping logical session epochs; it is a rejection stress test, not a chronological replay. The logical now/deadline is an inherited local fixture gate, not a tested acquisition-to-host or render clock. No network retraction, no renewal of leases, diagnostic-only replay example with geometry unknown.

## Held-out paired results

All four models evaluated on the same 2,592 radar-available frames (144 radar outage withheld by radar/fusion); SDR-only reports diagnostic in outage separately. Threshold .5, artificial one-third motion class; stationary and empty are negative motion labels, not occupancy. ECE uses five bins. Within-session windows correlated; no confidence intervals. Comparison is between different learned features, not a pure alignment-only ablation.

| Arm | FP | FN | F1 | Brier | ECE |
|---|---:|---:|---:|---:|---:|
| Radar |175|413|.6054|.1631|.0434|
| SDR-only |480|624|.3030|.2238|.0903|
| Naive |284|341|.6260|.1675|.0654|
| Timestamp-guarded |398|293|.6230|.1904|.1003|

| Regime (144 frames each) | Radar Brier | Naive Brier | Guard Brier | Radar/guard FP | Guard eligible |
|---|---:|---:|---:|---:|---:|
| Synchronous common burst |.1457|.1305|.0845|5/0|144|
| Known offset |.1494|.1863|.1026|5/0|144|
| Hidden offset |.1651|.2129|.6380|6/96|144|
| Reported uncertain offset |.1449|.1922|.1449|7/7|0|
| Disjoint times |.1572|.2031|.1572|6/6|0|
| Mixed offset + gain |.1407|.1805|.1427|4/4|2|
| Multipath |.2558|.2877|.4900|59/95|144|
| Hidden source movement |.1481|.1535|.3437|10/82|144|

Known-offset matches three receivers at 14 common tiles on average (versus 16 nominal tiles for hidden offset); its apparent improvement is conditional on truthful timestamps, point-sample model and familiar nuisance family. Hidden offset produces 96/96 negative-window false positives. Even with matched nuisance-trained radar comparator and a temporal gate, pooled guarded Brier worsens and FP rises 175 to 398. No geometry, stationary occupancy, independent SDR ranging or measured accuracy follows. Metadata alone cannot validate a clock model, and even true timing cannot identify moving source versus person. The next experiment should isolate raw variance vs aligned contrast in the same model family and use session-grouped worst-family tuning, with held-out nuisance families, rather than optimizing pooled tuning Brier. Add finite tile intervals, independently verified reference/gain/clock quality and support-conditioned abstention before spatial calibration probes. Do not select post-hoc alpha from test results.

## Integration and verification

Reviewed main README, HANDOVER and research index at 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8; own branch at 592950b962c289e5f95d0bc0880105b0e6c07734. Latest radar inversion 523e22d8164eede4706f95c57d282e11fa5fe5d0 (gain ambiguity and empty contrast); temporal fusion 833976f6b48473d80dc3fe95f1607de32931a1ea (timing contrast fragility); SDR sensing 3f29f29c7bdf02879347acdc1925287f0bee3bed (anonymous multisource hypotheses); scene visualization 1097e0e0c90b51f3ecb3b67fd19ab9cd5a9c8132 (queue pressure and nonpreemptive transport); literature audit 0e7a8b74a1779b1dc7d42dd124b641e9db3dd85f (reference health != spatial calibration); hardware PR #1 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d (synthetic paired host envelope, USB diagnostics only). Issue #3 reviewed. Hardware contract separately preserves node/boot, modality sequence, acquisition interval, clock uncertainty, reference/calibration epochs, gaps/overflow. Do not manufacture these from host receipt or shared node identity. Need independently measured pairwise timing residual/uncertainty coverage under concurrent UART+SDR and sanitized empty/stationary/moving aggregate tiles with common-burst timing. Queue pressure/expiry remain separate display requirements; no TD wire-compatible scene emitted.

Primary sources rechecked 2026-12-11: [Waveshare HMMD vendor documentation](https://www.waveshare.com/wiki/HMMD_mmWave_Sensor) documents 20x16 squared-amplitude debug words, 70 cm gates and default 115200 baud; actual board calibration and Doppler mapping unknown. [Wilson and Patwari author preprint](https://arxiv.org/abs/0909.5417) motivates link-power variance in a known wireless network; it does not validate our unknown mixed ambient emitters. No paper algorithm reproduced. No changes to main, no automatic merge, no raw personal data.
