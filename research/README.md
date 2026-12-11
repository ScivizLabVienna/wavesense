# Unified research index — 2026-12-11

One paired-node system, six parallel workstreams. See [unified architecture](../docs/unified-sensing.md) and [coordination issue #3](https://github.com/ScivizLabVienna/wavesense/issues/3). Snapshots preserve source histories and research artifacts, not deployed algorithms.

| Track | Pinned revision | Files |
|---|---|---:|
| [radar-sdr-fusion](radar-sdr-fusion/) | [71457a558fcb](https://github.com/ScivizLabVienna/wavesense/commit/71457a558fcb95351648050a43f7f1d311aa784f) | 3 |
| [radar-inversion](radar-inversion/) | [1110e92881c7](https://github.com/ScivizLabVienna/wavesense/commit/1110e92881c78a361fd95299e11d8b2136c9159c) | 77 |
| [sdr-sensing](sdr-sensing/) | [5e1f7bd9072f](https://github.com/ScivizLabVienna/wavesense/commit/5e1f7bd9072f3badbe3c13621f44712d9d274fe7) | 59 |
| [temporal-fusion](temporal-fusion/) | [ca787913f928](https://github.com/ScivizLabVienna/wavesense/commit/ca787913f928243116e10199a5ed508f14ba843e) | 62 |
| [scene-visualization](scene-visualization/) | [9f0852c7e7ba](https://github.com/ScivizLabVienna/wavesense/commit/9f0852c7e7ba1b490176bda9a6e30b943b43826c) | 81 |
| [literature-audit](literature-audit/) | [a648d9571bc7](https://github.com/ScivizLabVienna/wavesense/commit/a648d9571bc786032e153d1fc9c6be1be6330ca4) | 72 |

Fusion is the central integration target: [first noncoherent experiment](radar-sdr-fusion/README.md). Independently reproduce candidates and validate paired-node transport, time/gain/reference quality, joint reconstruction, tracking and visualization before production use. Synthetic fusion is encouraged; physical geometric claims require validation. Hardware validation PR remains separate. No experimental radiative TX or raw personal data.
