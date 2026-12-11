# Within-tile gain modulation invalidates common-scalar cancellation — 2026-12-10

Synthetic receive-only host experiment. No physical RF acquisition, transmissions, or participant recordings. Read main README, HANDOVER SDR requirements, research/acquisition-calibration/experiment-log docs and main SDR reference experiment at main 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Reviewed SDR branch README, prior burst, floor, gain calibration audits, spectral guard and integrated CS16 replay code. At start SDR was 27 commits ahead of main and two commits behind; only SDR path changes.

## Primary sources and limitations
Rechecked upstream at [pinned zsdr revision](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339):
- [Gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md), blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa: without RFTEST, receive uses hardware AGC; upstream reports quiet-band gain excursions and floor variation. Its measurements do not specify our AGC transition time, modulation waveform or usable band response. Do not enable RFTEST or transmit to obtain calibration.
- [Sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md), blob d45180841bd218c47be58dcf627655768198665d: upper raw sample-word bits have *unverified* gain metadata; ordinary packed CS16 is not a validated gain timeline.
- [Ordinary block protocol](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h#L411-L418), blob be2cad59edd1b75a5c44fbe17231503075523d8a: EBLK header does not carry a within-block gain trajectory.
No new paper-specific claims. The Fourier modulation argument is elementary; this is a falsification test rather than a model of measured ESP32 AGC.

## Model and experiment
A common positive *constant* amplitude gain in each FFT tile cancels in a power ratio after correct additive-floor treatment. For time-dependent gain, y[n]=g[n]x[n], Fourier multiplication becomes convolution; energy can move between bands. This can happen even with complete samples, no numeric clipping and a valid neighboring-band guard. Simultaneous capture alone does not ensure gain invariance.

Use the actual existing spectral guard (blob a7f550c2769302f8e1e3a519c8dd064476d386ba) and prior replay-style floor bounds [max(0,p-.0002), p+.0001], reference lower threshold .003, at least three eligible tiles per window, componentwise median of normalized ratio bounds. These are diagnostic intervals for post-gain band power; evaluate the *additional* claim that they cover the pre-gain tone-power ratio. No actual gain certificate is generated or bypassed. The extractor receives only CS16 data, never latent gain or true ratio.

Seed 6121021, nominal 125 kS/s, 256 samples per tile (~2.048 ms), eight tiles per window, 160 windows per scenario (80 unchanged, 80 -6.02 dB target-factor proxy); 960 windows, 7,680 tiles, 1,966,080 complex samples per run. Two artificial bin-centered complex tones at bins 30 and 40, amplitudes .3*sqrt(truth) and .1; random phase per window, common gain and bounded post-gain uniform additive noise +/- .0001 per component, signed 16-bit quantization. No separate physical noise floor or clipping/compression model. The six cases share deterministic noise/phases. Test constant gain 1; scalar .65 to 1 constant within each tile; sinusoidal amplitude gain .65 +/- .3 at one bin (~488 Hz); gain step from 1 to .12 at random sample 64–191; and stress-test modulation at ten bins (~4.883 kHz), with phase fixed across tiles or randomized. The modulation frequencies are deliberately selected relative to the synthetic tones, **not estimates of actual AGC bandwidth**. Guard covers only bins 35–37 and 43–45; signal 27–33, reference 38–42. All tiles are complete. No packet transport, radar, multi-node coherence, known real waveform, source identity or geometry is assumed.

## Reproduction
From root on SDR branch:
```sh
node research/sdr-sensing/intra-tile-gain.mjs
```
[JSON results](intra-tile-gain-results.json). Executed exact experiment and fetched spectral-guard function bodies twice, then read back committed source and results and repeated; all three final executions match numerically (830 assertions each). An initial overly strong assertion expecting all slow-modulation windows to pass failed; corrected to test coverage among eligible windows, retaining the actual 50 reference-threshold abstentions. Node v22.16.0 available locally, but git ls-remote failed DNS resolution for github.com, so independent Node CLI import execution remains unverified.

| Condition | Accepted /160 | Pre-gain ratio covered / accepted | Quiet false attenuation flags /80 | Guard-rejected tiles /1280 |
|---|---:|---:|---:|---:|
| Constant | 160 | 160/160 | 0 | 0 |
| Tile scalar | 160 | 160/160 | 0 | 0 |
| Slow modulation | 110 | 110/110 | 0 | 0 |
| Gain step | 120 | 76/120 | 0 | 673 |
| Cross-band modulation | 116 | 11/116 | 29 | 0 |
| Cross-band modulation, random phase | 158 | 10/158 | 29 | 0 |

In the last two scenarios 105/116 and 148/158 accepted intervals do not contain the pre-gain target proxy. The guard rejects zero tiles, yet the same -3 dB conditional flag would incorrectly label 29/80 unchanged windows in each case if interpreted as physical attenuation. This does not invalidate the post-gain arithmetic, only its pre-gain interpretation. Gain steps often trigger the guard, but 44/120 accepted windows still fail pre-gain coverage. Slow gain changes can preserve the ratio under the very favorable tone/band fixture but lower reference availability. Zero numerical clipping in all scenarios.

Analytic ambiguity: with two zero-relative-phase tones, gain .65+.3*cos(delta*n) produces central coefficients .65*.3+.15*.1 and .65*.1+.15*.3; ratio changes from 9 to 3.6446. A second world with constant gain and input x'=g*x produces exactly the same received samples, including sidebands. It permits a different pre-gain central-tone ratio when waveform is unknown. This is not a claim that arbitrary gain behavior is physically likely, nor a counterexample restricted to exactly two incident tones in both worlds. It establishes that no nontrivial universal gain-independent bound follows from these I/Q observations alone without further restrictions.

## Decision and physical falsification
Keep geometry and SDR target fusion disabled. Retain the prior fail-closed full-window calibration gate and post-gain-only diagnostic. Do not promote simultaneous bands, clean guard or full sample coverage to evidence of gain invariance. Before permitting any AGC-derived ratio, independently characterize effective time-varying gain and frequency-dependent response, including the decimator and filter, with authorized receive-only or shielded conducted observations. Use controlled stationary input, changing levels, multiple nearby tones, bursts, weak reference, and measured per-sample or per-segment gain if genuinely supported. Quantify worst-case in-band mixing and floor changes with held-out sessions, and bound accepted ratios accordingly. An expanded out-of-band guard may help but cannot identify source and gain separately with unknown illumination. Test reference availability and false flags unconditionally. No experimental transmission.

Next: investigate whether the raw sample-word metadata can be verified and preserved through receive-only sample packing without unsafe firmware changes, or design a safe independent reference-monitor calibration contract. Physical hardware and independent gain measurements remain required. No throughput benchmark, real localization or motion result.
