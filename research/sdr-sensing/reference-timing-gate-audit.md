# Bench reference timing gate — 2026-12-11

## Context and primary sources
Read main README, HANDOVER (SDR calibration priorities), all three docs and experiments/sdr-reference.mjs; verified main head 0e0b8c44c825c907d722a314da9c2ce59f094e4b. Read SDR README, fixed-gain challenge audit/source, clock-interval, floor-bounded ratio and burst-reference audits. Starting SDR head 1d4d4f94c5513dffb57334540c81b2d9a9589074. No merge/rebase.
- [Pinned upstream wire protocol](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h), blob be2cad59edd1b75a5c44fbe17231503075523d8a: ordinary RX data use little-endian framed I/Q and local sample indices, not a synchronized external reference time. Prior decoder handles only ordinary RX.
- [Pinned upstream gain documentation](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#lost-forced-gain), blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa: fixed gain may be lost, force-register comparison insufficient. This is upstream observation under its own setup, not evidence that the effect occurs at a particular rate in our receive-only configuration. No new paper performance claim; the bound is elementary integration.

## Hypothesis
A stepped independent source monitor can itself cause spurious gain-fault diagnoses if it is compared to the wrong SDR measurement interval. Instead of assuming nominal timestamp equality, integrate the independently characterized monitor power over every feasible translated tile. For a piecewise-constant positive source P(t) and tile [a,b], let A(d)=integral(P(t),a+d,b+d)/(b-a), with a constant unknown shift d in [-r,r]. A is continuous piecewise linear in d, so its extrema occur at the endpoints or at a source breakpoint minus a or b. Evaluate those finite candidates; reject if any monitor data are missing over the union [a-r,b+r]. This is conservative; not all missing intervals would affect every offset. Under the assumed scalar constant-in-tile gain and bounded dB error E, receiver power y gives gain interval [10log10(y/max(A))-E, 10log10(y/min(A))+E]. Pass only when entire interval is inside +/-0.5 dB; fault only when disjoint; otherwise unknown. This is a conditional bound, not a statistical confidence interval or continuous gain certificate. It assumes equal known tile durations and a constant offset during a tile, exact monitor step times and powers, and positive reference power. General uncertain time warps, finite filter support, detector response and variable gain are not handled.

## Reproduce
Code commit ba16fa93da1107c513c5ef8d65616fee6b356e84, blob d0e9559050ac68067fb79a22c77643859c637e97. Results commit 42dee5fe78f4d244f1de219d27ddff4d55b28ade, blob 43acd095d07b4102df4ff86fc7e47ad21cd6097c.
From repository root:
```sh
node research/sdr-sensing/reference-timing-gate.mjs > /tmp/reference-timing.json
cmp /tmp/reference-timing.json research/sdr-sensing/reference-timing-gate-results.json
```
Seed 6121111, 320 synthetic trials, 32,000 tiles, 84,333 assertions per execution. Two JS runtime runs and two local Node v22.16.0 runs produced identical results. Local source and result git hash-object verified equal to remote blobs. For selected first-trial tiles, independently enumerate all 1201 integer-us offsets to check extrema. No target firmware execution.
Fixtures: random piecewise-constant levels -12,-8,-4,0 dB every 5 ms, 100 tiles of 1 ms per trial, 64 trials per scenario, uniform integer-us offset in +/-600 us, independently bounded +/-0.08 dB ratio error, actual gain 0 dB unless fault case (-2 dB every fourth tile). Hidden offset case adds 2 ms to the true shift; gap case removes every seventh monitor segment (starting at index 3); wrong scale case adds 1.5 dB to the monitor. Each scenario independently seeded by the same evolving PRNG. These numbers are constructed, not measured.

| Scenario | True fault tiles | Naive false faults | Bounded false faults | Bounded unknown | Bounded truth coverage / available |
|---|---:|---:|---:|---:|---:|
| Stable | 0 | 762 | 0 | 1855 | 6400/6400 |
| Gain fault | 1600 | 633 | 0 | 1701 | 6400/6400 |
| Hidden clock offset | 0 | 2303 | 2298 | 980 | 4017/6400 |
| Monitor gap | 0 | 697 | 0 | 2657 | 5056/5056 |
| Wrong monitor scale | 0 | 6300 | 5156 | 1244 | 1102/6400 |

Bounded gate detects 1313/1600 modeled gain-fault tiles; the other 287 are unknown, not passed. Naive point method passes 23 fault tiles. Stable bounded pass 4545/6400 (71.0%); do not conflate zero false alarms with full availability. Maximum interval width 10.120456 dB. Hidden clock offset and wrong monitor scale defeat the bound, demonstrating dependence on externally verified calibration. No hardware rates or sensitivity/specificity claimed.

## Physical handoff
Use independent authorized conducted/shielded reference and receiver-only build; no experimental TX. Verify monitor-to-receiver time mapping with independent timed events rather than USB arrival times, and measure uncertainty on held-out sessions including simultaneous USB load. Characterize monitor power calibration, bandwidth, detector averaging, group delay and SDR FIR support, and explicitly exclude transition/settling and uncertain/missing tiles. Use sufficiently long randomized level plateaus for gain-transfer calibration and separate constant-level recordings for transient stability. Do not infer fixed gain from a good average response or convert uncertain intervals to normal observations. The synthetic timing and error bounds are not deployment defaults. Preserve monitor and receiver clock/calibration IDs, time support, gap, clip and abstention metadata; store raw traces privately. With physical hardware unavailable, next research increment should focus on a replayable bench-calibration manifest and held-out acceptance report rather than further optimizing unverified firmware. No radar protocol change, no geometric SDR fusion, no raw recordings, no measured throughput, no changes to main or other tracks.
