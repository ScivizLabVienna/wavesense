# Scene visualization: lossless sparse support packet v1

2026-12-10. This increment uses the main branch's exported 500 highest-scoring candidate cells from the 10 x 10 x 2.8 m synthetic radar-only scene (source blob `8b8b8e02ae643721ff8b0f8160d9e58f459a1509`). It is not a full reconstruction, a measured room, or a calibrated occupancy posterior. No raw RF data, actual sensor provenance masks, or SDR constraints are available. Reference person and furniture coordinates are never serialized.

![Support projections](support-projections.svg)

## Representation and results

The wire format is one ASCII JSON object followed by LF. Each column is `[ix,iy,z_mask,score_milli,...]`. The eight-bit mask specifies exactly which vertical cells were exported. Scores appear in increasing z-index order. Centers are `(index+0.5)*grid_m` in the source coordinate system (x/y horizontal, z up). The fixed v1 grid is 29 x 29 x 8 at 0.35 m; the last horizontal cell center is 9.975 m and its nominal extent extends past the nominal room boundary, inherited from the source sampler. Do not interpret that extension as occupancy outside the room; clip display glyphs to the room bounds. Unknown cells are not negative evidence; score 0 if explicitly present is different from absence. Integer milliscoring is exactly reversible at the source's 0.001 precision, not lossless for arbitrary future floating-point observations. The format is intentionally restricted to this synthetic fixture; reject other source and value semantics rather than mislabeling them.

| Encoding | Payload bytes per frame |
|---|---:|
| Object JSON (same metadata) | 23,176 |
| Flat integer tuples | 6,983 |
| Masked columns | 3,215 |

500 samples in 87 xy columns; 74 contain multiple z layers and 5 have internal missing layers. The median evidence-weighted vertical display-kernel sigma is 0.805 m, maximum 1.108 m. These are descriptive spreads of the **truncated exported evidence**, including a uniform-cell variance term, not calibrated spatial errors or posterior covariance. The moments summarize each column into one diagonal Gaussian display primitive; they cannot resolve vertical multimodality and must not fill gaps or create new measured cells. For display, clip to the explicit support mask (or draw the exact sparse cubes); never threshold a smooth Gaussian to infer body surfaces. The horizontal sigma equals cell width / sqrt(12), a display kernel choice, not horizontal localization accuracy. No shape/identity prior.

At an assumed 10 frames/s, the compact encoding would use 32,150 B/s of application payload (not TCP overhead, not measured sensor cadence). On this run's JS execution environment, 500 iterations/stage after warm-up gave 0.828 ms mean encode+serialize, 0.192 ms parse+decode, 0.168 ms column moment construction, using coarse Date.now timing. These measurements exclude network, sensor acquisition, renderer, GPU, and TouchDesigner; not a real-time throughput claim. Re-run on the target host before adopting the budget. The packet carries sequence, explicit synthetic clock ID, null acquisition timestamp, source, modality and score semantics. Future real acquisition must use a separate validated schema carrying clock/time uncertainty, per-modality evidence and calibration identifiers.

## Reproduce from repository root

```sh
node research/scene-visualization/scene-packet.mjs --export
node research/scene-visualization/render-support.mjs
```

The test checks exact round-trip, fragmentation/coalescing of ASCII LF frames across synthetic TCP chunk boundaries, invalid mask/row/metadata rejection, duplicate sequence, oversized input and truth leakage. The packet is a full snapshot, not a delta. A dropped sequence does not imply the missing scene is empty. The export writes an optional local column-display.json (not required for the figure). See results.json for recorded timing and counters. No random seed is used by this deterministic representation; inherited simulation seed 93261. Timing is environment-specific.

## TouchDesigner integration proposal (not yet run in TouchDesigner)

Use TCP/IP DAT with One Per Line callback format for initial prototyping; Derivative explicitly documents that TCP read boundaries are arbitrary and that line mode waits for a delimiter. Decode and validate the bounded message before updating a latest-frame buffer; reset sequence state on reconnect and reject malformed frames. Do not accumulate an unbounded table of old messages. Use a Script CHOP or a table/instancing path to map x,y,z world to TouchDesigner x,z,-y (Y up, right-handed), with score and provenance as separate channels. Exact voxel instancing is the default; optional Gaussian view is display-only and must preserve the support mask. Render repeatedly from the latest complete scene while exposing age/staleness separately; do not generate new measurements from the render clock. On disconnect mark stale, not empty. A live TCP sender and actual TD network/cook benchmark remain future increments. Keep the stream on a trusted LAN/loopback; no public listening port.

Primary implementation references checked:
- [Derivative TCP/IP DAT](https://docs.derivative.ca/TCP/IP_DAT) — LF row framing and arbitrary raw TCP read boundaries.
- [Derivative Script CHOP](https://docs.derivative.ca/Script_CHOP) — Python and NumPy channel generation.
- [Derivative instancing](https://docs.derivative.ca/Instance) — per-sample CHOP geometry instances.

## Next increment

Implement a replay sender with explicit latest-only backpressure and a tested receiver adapter, then exercise loopback fragmentation, reconnect, empty versus unknown support, stale-frame handling and actual TouchDesigner cook time. Compare optional display-kernel approximation against exact voxel support; keep separate from detection accuracy. No modifications to main.


## Increment 2 — bounded local replay and instancing adapter (2026-12-10)

The earlier push-stream proposal has been replaced for this prototype by a **single-client, pull-based TCP replay**. The client sends the fixed ASCII request `NEXT\n`, then receives exactly one complete v1 scene line. No next request until the prior reply has been consumed. The server computes the current synthetic publication sequence on demand from its monotonic clock (default 10 Hz), rather than generating a backlog. This repeats the same stored 500-voxel radar-only fixture; sequence advances are replay ticks, not acquisitions or moving-person evidence. Source fixture blob SHA: `7616ec27b85c8f5e34aa94b3acbbf8057332ead0`. No truth geometry or raw RF content is sent.

The server deliberately binds only IPv4 loopback, serves one client at a time, and has bounded line length (100,000 bytes), one-second request timeout, 0.75-second normal reply/read timeout. The cooperating client keeps one immutable latest scene plus a single in-flight response; OS socket buffers still exist. It drops intermediate replay ticks intentionally, rejects sequence rollback, does not refresh receipt age for duplicates, and starts a new local connection epoch on reconnect. A stale snapshot is retained in memory but disabled for instancing. Unknown at startup, stale on disconnect/timeout, and fresh empty exported support are different states. None implies an empty physical room. The default 300 ms staleness limit concerns time since **local receipt of a new replay sequence**, not acquisition age or a guarantee of transport latency. Do not mix with live acquisition until its clock and provenance schema is implemented. No exposure to untrusted networks; protocol is neither authenticated nor hardened against hostile clients.

### Reproduce

From repository root, Python 3.10+ and NumPy (adapter only):

```sh
python research/scene-visualization/scene_replay.py test
python research/scene-visualization/td_adapter.py
python research/scene-visualization/scene_replay.py serve --port 8765 --hz 10
```

Local test execution in Python 3.13.5 against the actual committed fixture passed. The repository code blobs were checked against the tested local files. All 500 scores and transformed cell positions survived the TCP round trip. In a 360 ms consumer pause, two intermediate sequence ticks were skipped rather than queued (exact count may vary by scheduling). Separate checks covered split writes, no unsolicited bytes, duplicate sequence handling, receipt staleness, reconnect with a new epoch, real background receiver, empty support, malformed provenance/mask, boolean sequence, rollback, oversize line and partial-response deadline. Split writes do not guarantee distinct TCP reads; the prior JS fixture also explicitly tests arbitrary chunk boundaries. Manual reconnect and worker lifecycle were tested, not a long-duration automatic reconnect soak.

| Loopback measurement | Value |
|---|---:|
| Fixture (sequence zero) | 3,215 bytes |
| Requests after 20 warmups | 200 |
| Median round trip | 0.5235 ms |
| 95th percentile round trip | 0.6607 ms |

This unpaced localhost benchmark includes server serialization, TCP request/response, Python JSON validation, decode and latest-state logic. It permits duplicate replay sequences and is **not** a fresh-frame throughput, remote LAN, sensor, GPU, end-to-end or TouchDesigner cook benchmark. See [replay-results.json](replay-results.json). No random seed beyond the existing simulation fixture.

### TouchDesigner wiring (proposed; adapter tested outside TouchDesigner)

Use `scene_replay.py` and `td_adapter.py` in the same importable directory on the TouchDesigner machine. This supersedes the earlier TCP/IP DAT push-stream suggestion for now: the standard-library Python receiver worker owns the socket and never calls TD operators. From a project startup/explicit start action on the main thread (not per cook), create a `Latest` and start the worker once:

```python
import threading
from scene_replay import Latest, receive_worker
latest = Latest(stale_after=.3)
stop = threading.Event()
worker = threading.Thread(target=receive_worker,
                          args=(stop, latest, ('127.0.0.1', 8765), .1),
                          daemon=True)
worker.start()
```

Retain these objects for the lifetime of the component; signal `stop.set()` on teardown and join before restarting or unloading the module. Never create a worker per frame. In the Script CHOP callback DAT, retrieve the retained latest object (for example via parent component storage set by the startup action):

```python
from td_adapter import instance_channels

def onCook(scriptOp):
    latest = scriptOp.parent().fetch('wavesense_latest')
    view = latest.view()
    scriptOp.copyNumpyArray(instance_channels(view), baseName='v')
```

Store `latest` with `component.store('wavesense_latest', latest)` on the Script CHOP's parent, and configure the graph to cook the Script CHOP continuously while the display is active. Verify the callback in the installed TD version. Use a unit cube SOP centered at the origin, Geometry COMP instancing with Instance OP(s) Length, Default Instance OP = Script CHOP, translate channels v1–v3, scale v4–v6, score v7 (color/opacity by heuristic evidence only), Active v8. The adapter returns 8 x N contiguous float32 values, x/z/−y coordinates, and clips cube extents to the nominal 10 x 10 x 2.8 m room (display centers near room edges may shift; original samples are unchanged). For unknown/stale/empty support it returns one disabled dummy sample so no geometry is rendered. Show a separate status overlay from `view['status']`, `view['receipt_age_s']`, and the point count when fresh; explicitly label "SYNTHETIC REPLAY — NOT SENSOR DATA". A zero instance count or inactive sample is not a negative occupancy observation.

The NumPy test passed on all 500 candidates, including score preservation, exact boundary clipping at the corner, and inactive states. No TouchDesigner executable was available, so .toe construction, callback wiring, GPU instancing and cook timing are **not tested**. Derivative's current docs describe Script CHOP float32 channel arrays and Geometry COMP active-channel instancing:
- https://docs.derivative.ca/ScriptCHOP_Class
- https://docs.derivative.ca/Geometry_COMP
- https://docs.derivative.ca/TCP/IP_DAT (earlier alternative; TCP read boundaries are not packet boundaries).

Next: run this graph on the dedicated display PC; record render/cook time separately from loopback transport, verify reconnect under long soak, and design a new explicitly provenance-aware live packet (acquisition time/clock uncertainty, sensor evidence and inferred tracking states) rather than silently promoting synthetic v1 to live.
