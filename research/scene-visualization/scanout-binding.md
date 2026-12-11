# Bind evidence lease to the actual output image (2026-12-10)

This increment follows display-lease.md and the frozen framebuffer test. Reviewed current main README, HANDOVER.md, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/render-room10m.mjs and room10m-results.json, and the scene branch README, display-lease.mjs, replay_session.py, clock_pull.py, render_mailbox.py, td_adapter.py and fresh-subset-results.json.

## Problem and design

A lease for newly admitted evidence must not authorize pixels from an older reconstruction that remains in a GPU/compositor queue or on a frozen display. A cook/submit acknowledgement does not establish that the submitted image is visible. Session-local sequence numbers also collide across replays.

Carry an immutable identity (unique replay epoch, scene seed, sequence, and in a future live implementation a unique immutable payload/render identity) together with the candidate buffer and its original deadline. At each independently gated output quantum, require that the actually selected buffer corresponds to the admitted identity and that the entire quantum is within its lease. Do not renew a lease on an acknowledgement, duplicate packet or heartbeat. An invalid or empty candidate state must not enable an old buffer. A gate that trusts an upstream identifier while unrelated pixels are already queued is not the proposed gate. In practice the gate must control selection and blanking atomically at the output, including scanout/display persistence; a software check followed by an unbounded swap is insufficient.

Primary implementation documentation checked 2026-12-10: [Derivative Window COMP](https://docs.derivative.ca/Window_COMP) distinguishes display updates/V-Sync from cooking statistics; [Cook](https://docs.derivative.ca/Cook) describes conditional operator computation; [Engine COMP](https://docs.derivative.ca/Engine_COMP) documents configurable output buffering. These support the need to distinguish computation, queueing and presentation, but do not establish an independent physical-output watchdog or a hard timing bound. No new paper claim or external code reused.

## Reproduce

```sh
node research/scene-visualization/scanout-binding.mjs
```

Source blob fec7a89a33e78278aae4008043d631ce6796545b, fixture blob 9e616ea92b5b057d9ed44945287185809a10b9f8. All 64 existing synthetic frames, inherited eight fixture seeds, no new random draws or invented geometry. Use 31 adjacent transitions with an old candidate (24 new candidate-bearing, seven new empty/unavailable), plus 30 cross-bank candidate-bearing pairs with reused sequence numbers under explicitly rearmed epochs. Assign 250 ms between old/new scene times even across restart. Old frame initially displayed, all cases start scoring at new receipt. Use the existing provisional TTL=300 ms, illustrative 100 ppm clock margin, identical actual nominal rates. Sweep outbound and inbound delay independently at 0/5/40 ms, submit delay at 0/20 ms, queue delay at 0/16.667/80/250 ms or indefinite freeze, output quantum at 8.333/16.667/33.333 ms, phase zero/half-period. Check quanta beginning within 400 ms of receipt; entire final quantum included. No light persistence after a quantum, exact independently enforced atomic buffer identity assumed, no additional blanking delay. New lease deadline uses previous conservative formula; latest admission replaces earlier lease even if older evidence could remain safe. The physical-time oracle scores old/new evidence expiry and current-image availability; no truth coordinates enter the gate.

## Results

32,940 transition/timing cases, 933,300 output quanta, 99,069 explicit checks per execution. Two identical in-memory runs, then two identical runs of the core function retrieved from the committed source. Results in scanout-binding-results.json. Local Node v22.16.0 exists but git ls-remote failed DNS resolution; exact CLI fixture file load and hash check were not independently executed.

| Policy | Stale cases / 12,960 same-session candidate transitions | Stale cases / 16,200 restart transitions |
|---|---:|---:|
| Latest lease only | 11,664 | 14,580 |
| Latest lease + submit acknowledgement | 10,152 | 12,690 |
| Actual scanout sequence only | 0 | 14,580 |
| Actual scanout full identity | 0 | 0 |

All 3,780 empty/unavailable transition cases blanked under all four policies by construction. Worst modeled stale exposure per transition was 241.657 ms for the failing policies; full identity had zero mismatched/stale quanta. All policies retained the same correct-current-image time, 89.559% of the oracle's whole-quantum current-image safe time (conditional on the new image actually being selected). This is not a percentage of wall-clock availability; it excludes frozen old images from the denominator. The gate does not improve localization or produce new geometry.

## Falsification / integration gate

On the target display, use replay images that carry visibly distinct frame identifiers together with the candidate image; measure actual output using an independently timed camera or photodiode with a changing marker. Deliberately stall after submit but before presentation, queue multiple frames, restart with reused sequence IDs, disconnect network, send empty/unavailable states, and stress the compositor. Compare captured output identity and expiry to the independently logged lease. A pixel identifier is a diagnostic only, not a guarantee of correct scanout; actual presentation/blanking latency must be independently measured and bounded. Reject if a stale image is ever enabled by the new lease or if output and metadata can diverge. Retain the previous independent watchdog timing requirement; both requirements are necessary. If actual identity cannot be established at the output, fail closed or explicitly mark stale-frame exposure unresolved. No live TouchDesigner, GPU, projector, compositor, RF or physical latency tests in this iteration. No raw recordings, SDR transmission or changes outside this branch.
