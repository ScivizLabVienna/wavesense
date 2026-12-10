# Iteration 7 — receiver-floor bounds and censored band ratios

2026-12-10. Synthetic feature-level diagnostic only; no RF control, hardware capture, participant recordings or measured acquisition/processing throughput.

## Starting point and primary evidence

Read current main README, research/acquisition-calibration/experiment-log docs and main SDR reference experiment at main 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed SDR README, decoder, clock-interval, power-confounding, spectral-gap-guard and burst-reference-availability audits, and previous burst experiment source. At start the SDR branch was 18 commits ahead and two handover commits behind main; no main changes made. This follows the previous audit's proposed floor sensitivity/censoring experiment.

Rechecked primary upstream [receive gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md) at pinned commit 25f7c167bd8878c2453559e6fe7dffbefbfb4339 (blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa). Its November 2026 upstream S3 bench reports a post-gain receiver floor and loss of forced gain, with substantial AGC changes. These are upstream observations under their own setup, not Wavesense measurements. Fixed-gain control on S3 depends on RFTEST; do not enable experimental transmission to obtain calibration. No new paper performance claim is used; the interval construction is elementary monotonic arithmetic.

## Method and estimand

For observed power y = P + F + e, assume nonnegative latent band power P, independently bounded additive floor F in [L,U] and measurement error |e| <= E. Then P lies in [max(0,y-E-U), y+E-L], provided the upper endpoint is nonnegative. A negative upper endpoint contradicts the assumed calibration; reject the window. With simultaneous signal and reference intervals [sL,sU], [rL,rU] and rL > 0, the normalized latent band ratio lies in [sL/rU, sU/rL] / (S0/R0). The componentwise medians bound the median latent ratio across the retained reference-active tiles by monotonicity. These are conditional deterministic bounds, **not confidence intervals**, and require correct floor/error bounds. A zero lower endpoint means no positive lower bound, not observed zero signal. No logarithm of zero is taken. Bounds do not extend to missing or guard-rejected tiles, nor to the ratio of sums.

Require at least 16 complete guard-passing tiles and 8 reference tiles with corrected lower power >= .012. Retain all such reference tiles even if the signal cannot be distinguished from its floor. Compare a previous-style point estimator subtracting a nominal floor .005 and requiring both signal >= .08 and reference >= .012, >=8 joint tiles and Jaccard overlap >= .7. This comparator adapts the previous method to this fixture's different nominal baseline and floor; not a replay of the previous experiment. The interval deliberately relaxes signal occupancy: it can express deep fades but also source-off observations. Neither method verifies a shared or stable source. The output is conditional_band_ratio_interval, not motion evidence. An illustrative attenuation flag requires upper endpoint <= 10^(-3/10) for the interval or point <= the same threshold for the comparator.

## Reproduce

From repository root:
```sh
node research/sdr-sensing/floor-bounded-ratio.mjs
```

[Results](floor-bounded-ratio-results.json). The exact experiment function was executed twice in a JavaScript runtime; all 15 assertions passed and JSON results were identical. The Node CLI wrapper was not independently run. Seed 6121018; 240 windows x 64 tiles x eight scenarios = 1,920 windows, 122,880 synthetic tiles. Alternating 120 quiet and 120 attenuated truth windows per case. Signal/reference nominal powers 1/.025, independent tile floors uniform [.002,.008], independent uniform errors +/- .0005, common receiver gain uniform +/-3 dB, perfectly paired Bernoulli .45 source bursts and 6% independent missing tiles. The normal target factor is -6 dB, deep fade -27 dB. Weak reference scales reference by .2; source-off suppresses signal illumination during attenuated windows; relative-source-change reduces quiet-window signal by .25; high-floor case adds .02 to both floors outside the assumed interval; low-floor case sets both to .0001; selective-loss case loses 80% of illuminated tiles in active windows. Fixture constants are arbitrary, not fitted to ADC samples. Guard always passes in fixtures; failure checked separately. No actual FFT, I/Q stream, source separation, motion trajectory, multi-node synchronization, spatial propagation or RF geometry implemented.

| Condition | Point active accepted /120 | Interval active accepted /120 | Interval latent ratio covered / accepted (all windows) | Interval quiet attenuation flags /120 |
|---|---:|---:|---:|---:|
| Matched floor | 120 | 120 | 240/240 | 0 |
| Weak reference | 0 | 0 | 0/0 (unavailable) | 0 |
| Deep fade | 0 | 120 | 240/240 | 0 |
| Signal source off | 0 | 120 | 240/240 | 0 |
| Relative source change | 120 | 120 | 240/240 | 120 |
| High unmodeled floor | 0 | 120 | 0/240 | 115 |
| Low unmodeled floor | 105 | 0 | 0/0 (contradiction) | 0 |
| Selective loss | 23 | 13 | 133/133 | 0 |

All 120 deep-fade active intervals flag a band-ratio reduction; 118 of those windows have zero lower endpoint (the quiet windows have positive lower endpoints). The source-off case also flags all 120 active windows but fails to cover their simulated target attenuation factor: true target factor differs from observed band-ratio factor. Relative source power changes likewise cause 120/120 quiet false attenuation flags if interpreted as target change. High unmodeled floors make absent bursts appear reference-active, causing 0/240 latent coverage despite apparently narrow intervals (median linear width .02179 versus .11963 matched); underestimated calibration error can produce spurious confidence. The low-floor contradiction is detected on every window here, but this is not a general drift detector. Selective loss still removes most active observations, and accepted-only coverage says nothing about unobserved tiles. Matched-case coverage follows from the construction and favorable constant latent ratio, not a physical validation. No target-detection sensitivity or specificity is claimed.

## Physical falsification and decision

1. Keep SDR fusion disabled. Preserve conditional linear intervals, band powers, calibration IDs, complete/reference counts and explicit missing/contradiction states in diagnostic metadata. Do not equate reference-active with signal-on or infer source identity from the ratio. If the illumination cannot be independently verified, a censored signal band is compatible with source-off, attenuation, receiver drift and other causes.
2. On the hardware agent's authorized receive-only or shielded conducted setup, establish per-band floor/error envelopes versus gain state, tuning, bandwidth, temperature, boot/reconnect and time. Use independent held-out calibration sessions and characterize AGC changes and post-gain floor. Do not reuse a single observed min/max as a guaranteed bound or assume this synthetic normalized power scale. Confirm no experimental TX.
3. Independently monitor source on/off state and reference contamination. Test known attenuation, deep fades, source-off, cochannel/source-power changes, gain transitions, selective capture loss and no-target controls. Compare matched vs shifted calibration. Score unconditional availability and bound coverage, stratified by source/attenuation condition, alongside false-change rates. If actual errors exceed bounds, mark uncalibrated; never make a narrow inferred interval appear reliable.
4. Only after validated source and floor calibration, test interval-valued likelihoods against the radar-only baseline on held-out sessions. Do not turn a censored interval into a zero-valued observation, a geometric constraint or a Doppler estimate. Next increment: implement an end-to-end replay contract connecting actual decoded synthetic CS16 blocks to spectral tiles and conditional validity metadata, or evaluate measured sanitized calibration metadata if available. Preserve gap/configuration/session boundaries.

No main or other tracks edited. No actual USB, RF, TouchDesigner or runtime benchmark.
