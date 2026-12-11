# Independent display lease (2026-12-10)

Reviewed main README, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/render-room10m.mjs and room10m-results.json, and the scene branch README, render-mailbox source/report/test, replay_session.py, clock_pull.py, td_adapter.py and full fresh-subset fixture. This is a follow-up to the frozen-framebuffer limitation, not an actual compositor implementation.

## Contract

A display gate independent of the TouchDesigner cook must start blank and only enable a candidate scene on a valid lease. Using render_mailbox.py's existing upper-age formula without its separate render budget, let `s` be the consumer send timestamp (microseconds), `a` be producer reply timestamp minus oldest dependency timestamp, `T=300000` and `p=100` ppm. The last permissible consumer timestamp is

```
deadline = s + floor(T*(1000000-p)/1000000) - a - 2
```

This is the exact integer inversion of the previous bound. It presupposes a valid pinned session, bounded clock rates, monotonic clocks, and validated evidence dependencies. The clock-rate bound and TTL remain illustrative, not hardware calibrated. The lease must accompany the exact candidate snapshot, not an independent heartbeat; duplicates, invalid frames and stopped sessions must not renew it. A display-only timer cannot guarantee immediate invalidation on a failure it cannot observe.

If the independent gate checks at most every C microseconds and blanking becomes physically effective within B microseconds, only enable or keep displaying when `now + C + B <= deadline`. If the next check refuses the lease, blank within B; the last successful check guarantees this happens by deadline under the assumed bounds. Presentation must be gated at the actual output, not merely by a TD parameter updated by the frozen cook. A GPU/OS/display failure that also freezes the gate defeats this assumption. Check/blank bounds include scheduling, IPC and actual scanout/display persistence; do not use average latencies as bounds. For deployment, use an independently measured output path and fail-closed hardware or a separate compositor where applicable. No such output path is supplied or validated here.

## Deterministic stress test

```sh
node research/scene-visualization/display-lease.mjs
```

Fixture blob 9e616ea92b5b057d9ed44945287185809a10b9f8, all 64 frames, 39 candidate-bearing frames, 80 actual inferred candidate instances, inherited scene seeds from fixture (no new random draws). Coordinates and shapes are not regenerated. Candidate-free frames are counted but excluded from visible-duration stress; existing mailbox tests cover their inactive status. The simulation freezes each candidate-bearing cook for one second, assumes identical nominal producer/consumer clock rates, sweeps outbound and inbound latency independently (0, 5, 40 ms), independent gate period (5, 16.667, 50 ms), blanking delay (0, 5, 20 ms), and phase (0 or half period). Gate opens at a check with no added enable latency; extra enable latency would reduce availability, and must not extend a lease. No subsequent renewals, restart races, clock failures or live OS scheduling modeled. Physical-age oracle uses simulator time, only for evaluation. The conservative bound includes outbound delay twice, deliberately pessimistic.

| Gate | Cases with exposure after true expiry / 6318 | Worst stale exposure | Total safe visibility relative to oracle |
|---|---:|---:|---:|
| Cook only (frozen) | 6318 | 750 ms | 100% |
| Independent checks, no scheduling/blank margin | 3744 | 60 ms | 93.87% |
| Independent checks with C+B margin | 0 | 0 ms | 84.32% |
| Same guard, actual blanking 75 ms slower than advertised | 6006 | 73.337 ms | 97.12% |

25,417 explicit assertions; two in-memory runs gave identical numerical output, then the experiment function was executed again from the committed source (blob c3156509dec6a8bba472311d6421ebc206f17cd7) on the connector-read fixture. Results are in display-lease-results.json. Local git DNS resolution failed, so the Node CLI, file loading and Git hash check in the CLI wrapper were not independently executed. This is not a timing benchmark; all latency values are simulated. No live throughput or actual display guarantee.

## Negative finding and deployment gate

An independent timer without a proven check-and-blank bound is insufficient. Deliberately exceeding the assumed blanking delay by 75 ms breaks the guarded design in 6006 cases. Guarding costs about 15.68% of available safe display time in this specific sweep; do not regain it through extrapolation or false lease renewal. Before adopting this on the display PC, measure actual output blanking with a photodiode or independently timed camera while stalling TD, stressing GPU/CPU, killing the producer and disconnecting network; verify watchdog expiry with no valid updates and measure actual physical light output. Keep the screen explicitly labeled synthetic during replay. If an external gate cannot be proven independent of the stalled display path, report stale-frame exposure as unresolved.

No new paper claim. Primary implementation documentation https://docs.derivative.ca/Window_COMP and https://docs.derivative.ca/ScriptCHOP_Class and vendor https://www.waveshare.com/wiki/HMMD_mmWave_Sensor were inaccessible in this run. Actual radar protocol, display integration, clock calibration, combined real TCP worker and sensor acquisition are not validated here. No hardware data, raw recordings or SDR transmit. Only scene-visualization branch files added.
