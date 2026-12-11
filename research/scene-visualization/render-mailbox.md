# Render mailbox — 2026-12-10

Reviewed current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md, experiments/room10m.mjs and experiments/render-room10m.mjs, plus the scene README, previous replay-session report/source, clock-pull, TD adapter and fresh-subset fixture. Prior scene head: f809952c54d5a2e2348a5b399726c48bbcfccd8b. Fixture blob: 9e616ea92b5b057d9ed44945287185809a10b9f8.

## Increment

A single worker owns replay_session.Latest; it polls outside the lock and publishes a frozen snapshot with immutable candidate tuples, sequence, evidence timing and status. The mailbox holds one value. A render cook reads it, samples the consumer monotonic clock, checks the same conservative age bound used in replay_session, and creates a fresh contiguous float32 array in channels-by-samples order. No socket calls on the render thread. Unknown, unavailable, stale, empty and worker failure/stopped states remain distinguishable; all disable the active instance channel. The worker does not infer extra points, interpolate or modify pursuit scores. Its stop method immediately closes the mailbox, so a late poll cannot republish into it. Join the worker before rearm; the replay client's epoch and sequence policy remains unchanged. The 50 ms default poll wait is a proposal, not measured optimum; each poll also takes its own time. Clock rate bound 100 ppm and TTL 300 ms remain synthetic assumptions.

## Tests and results

Python 3.13.5 / NumPy 2.3.5. Local Git network failed DNS resolution, but GitHub connector read the actual 64-frame fixture. Local tests used the exact 16-frame compact extract of scenes 917201 and 917503, preserving candidate coordinates and scores; evidence IDs/times reconstructed from the fixture's deterministic schedule (50 ms initial age, 25 ms integration, 250 ms publications, masks 31/30/29/25/7/3/0/31). No random draws. No raw RF or personal data. The committed code and test blob hashes were verified against locally executed files (d1288e36dde9ec76bdcb056f5b0f624e96d4b171 and 1c8c08bb1f6a011fbbcd07f27eb5635e079a6239).

Reproduce equivalent extract and test from repo root:

```sh
python -c "import json; d=json.load(open('research/scene-visualization/fresh-subset-results.json')); json.dump({'scene_frames':[f for f in d['scene_frames'] if f['seed'] in (917201,917503)]},open('scene-extract.json','w'))"
python research/scene-visualization/test_render_mailbox.py scene-extract.json
python research/scene-visualization/test_render_mailbox.py scene-extract.json
```

Both local runs gave identical counts:

| Metric | Value |
|---|---:|
| Assertions | 1039 |
| Frames / candidate instances | 16 / 16 |
| Render age/budget cases | 336 |
| Stale outcomes (including valid empty frames) | 132 |
| Candidate-bearing cases falsely visible with receipt-only TTL | 28 |
| Candidate-bearing cases falsely visible with conservative age bound | 0 |

Delays 0/10/100/249/250/400/1000 ms, render budgets 0/16.667/50 ms; zero simulated transport latency in this sweep. Baseline receipt-only counts delay <= TTL while physical evidence age including render budget exceeds TTL. The bound is conservative under the chosen clock assumptions, not a proof of real physical age. Actual threads with event-controlled mock polling verified startup during blocked poll, expiry while the next poll is blocked, transport failure invalidation, immediate stop, rejection of a late result after stop, and unexpected exception clearing. Candidate array mutation does not change frozen rows. All arrays preserve positions (x,z,-y), score and possible-input mask. This is a mock-client integration stress, not a new TCP benchmark; the previous increment separately tested real TCP. Full 64-frame test and combined real socket worker not run locally.

Separate CPU microbenchmark (uncontended, maximum 3 candidates in extract, fixed clock callback; 1000 warmups and 20,000 calls): median 2.554 us, p95 2.694 us. Includes mailbox read, age calculation and NumPy array creation only. Excludes real clock callback, contention, networking, sensors, reconstruction, GPU and TD. Reproduce in track directory with scene-extract.json there:

```python
import time, statistics
from test_render_mailbox import clients
from render_mailbox import Mailbox, freeze
s=max((freeze(c) for _,c in clients('scene-extract.json')),key=lambda s:len(s.rows))
m=Mailbox();m.publish(s);clock=lambda:s.received
for _ in range(1000): m.view(clock=clock)
a=[]
for _ in range(20000):
    t=time.perf_counter_ns();m.view(clock=clock);a.append(time.perf_counter_ns()-t)
print(statistics.median(a)/1000, sorted(a)[int(.95*len(a))]/1000)
```

## Proposed TD integration, not tested in TD

On component startup, load pinned bank with replay_session.load, create replay_session.Latest(bank, epoch, ppm) with the explicit server epoch and a justified clock bound, and create render_mailbox.Worker(client, ('127.0.0.1',9050)). Store worker on the component. Never call client from the main thread once ownership transfers. From continuously cooked Script CHOP callback:

```python
def onCook(scriptOp):
    worker = scriptOp.parent().fetch('wavesense_worker')
    status, age, arr = worker.mailbox.view(render_budget_us=16667)
    scriptOp.copyNumpyArray(arr, baseName='chan')
```

Budget 16667 us is illustrative; measure actual presentation latency. Route chan6 to Active and display status/age separately; never draw the inactive sentinel. Teardown: worker.stop() immediately disables future views; worker.join(timeout) must succeed before creating another worker. A timeout does not cancel socket I/O. No calls to TD operators from worker. Source reference already recorded in prior branch: https://docs.derivative.ca/ScriptCHOP_Class and https://docs.derivative.ca/Geometry_COMP; fresh web access to Derivative and Waveshare protocol pages failed this iteration. No new paper or hardware claims.

## Negative findings and next gate

A blocked network worker does not keep evidence fresh. But a **blocked render/cook thread can leave the previous framebuffer visible**: the age guard only executes on a subsequent cook and a snapshot read just before invalidation can still be displayed by that in-flight cook. No hard display-expiry guarantee until a renderer-level watchdog/independent blanking path and presentation latency are validated. Also, the mailbox is only a single-consumer display adapter, not an authenticated or general live ingest protocol. No calibrated probabilities, hardware throughput or reconstruction improvement. No SDR fusion or transmissions. Next test actual combined socket worker against complete fixture and measure presentation/cook watchdog behavior on the display workstation; do not mask stale scenes with interpolation. Main and other tracks untouched.
