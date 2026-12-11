# Unified research index — 2026-12-11 (review snapshot 2)

This proposed snapshot contains six isolated research tracks, not deployed algorithms. Base main: 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8. Exact main subtrees matched each source branch merge base; compare endpoints reported changes restricted to their respective research directories. No hardware branch, production activation, TX, raw personal data or runtime changes.

| Track | Pinned source revision | Exact subtree SHA | Files |
|---|---|---|---:|
| [radar-sdr-fusion](radar-sdr-fusion/) | [46bc647f293b](https://github.com/ScivizLabVienna/wavesense/commit/46bc647f293b154cca4506ff7b09780ff6380457) | `e13e6ea935f884b3a8b3a01c12e7efbd85b1f1a0` | 24 |
| [radar-inversion](radar-inversion/) | [4d3b8dab485b](https://github.com/ScivizLabVienna/wavesense/commit/4d3b8dab485b43f3476db8c6c9b6e0aade390337) | `e5d9dc73a2925d74cbbfb7a67646fddbb96b5566` | 98 |
| [temporal-fusion](temporal-fusion/) | [73d78f025915](https://github.com/ScivizLabVienna/wavesense/commit/73d78f0259157fa9a7be8bdb5e24b8cbd67acd29) | `3505d34b1873afe7f871f4162271bffc3612a70f` | 83 |
| [sdr-sensing](sdr-sensing/) | [9656197aca1a](https://github.com/ScivizLabVienna/wavesense/commit/9656197aca1a5b8215af2a3af4f569b68be4f13d) | `581a22b5552ce189c42e73a55c6127159b4084fc` | 65 |
| [scene-visualization](scene-visualization/) | [1b5267e382fb](https://github.com/ScivizLabVienna/wavesense/commit/1b5267e382fb0a5fa79be76ef91bd0e394b77e33) | `3e7dc3fe4a1f58b8ba35a90cad55b3bba20a20ca` | 100 |
| [literature-audit](literature-audit/) | [dc54b132d9f7](https://github.com/ScivizLabVienna/wavesense/commit/dc54b132d9f700868e170e3c86f712258f9dd06c) | `d90299eb66ece3858f5f9bb4ef3cb9fbb4aa1c7a` | 93 |

Six source histories are preserved as additional parents of this research-only integration snapshot. See [unified architecture](../docs/unified-sensing.md), [hardware issue #3](https://github.com/ScivizLabVienna/wavesense/issues/3) and [hardware draft PR #1](https://github.com/ScivizLabVienna/wavesense/pull/1). The hardware branch was reviewed but excluded; no verified radar UART or concurrent SDR acquisition.

Key results: regional mixed-IQ sensitivity certificates do not transfer under weak reflection; multipath can satisfy sensitivity while producing high contrast in every negative window. Radar frequency-resolved loss guard fails under receiver-specific gain; temporal interval support and SDR epoch warmup require independent acquisition metadata; visualization generation barriers cannot revoke remotely before any notification; literature nonlattice certification remains vulnerable to untested spatial variation. Exact radar fallback, unknown space and separate modality provenance remain mandatory. No production geometric SDR fusion. Cross-track snapshot identity check is not a combined runtime/regression test or scientific validation. Independent CLI reproduction and physical validation outstanding. Review required; do not auto-merge.

Prior index: [main pinned index](https://github.com/ScivizLabVienna/wavesense/blob/1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8/research/README.md).
