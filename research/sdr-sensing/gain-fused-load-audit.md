# Fused-load reference and arbitrary chunk boundaries — 2026-12-11

## Context
Read main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md and experiments/sdr-reference.mjs (main 0e0b8c44c825c907d722a314da9c2ce59f094e4b); inspected existing SDR branch README, gain-native.c, gain-native-audit.md and gain-block-reduction-audit.md at starting head 178c675e285bdadf3c73ce057c631f37802473be. No merge or rebase.

## Primary source audit
Pinned upstream [zsdr 25f7c167bd8878c2453559e6fe7dffbefbfb4339](https://github.com/cyber-murmel/zsdr/commit/25f7c167bd8878c2453559e6fe7dffbefbfb4339). [stage1_load](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring.c#L445-L471) has scalar head/tail and an eight-pair vector bulk path; [unit_begin](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring.c#L1080-L1117) skips to the decimation grid and resets both filters after discontinuity. Same source blob f965e256f27a2706d8da4810e505710aa9e74057. [Vector unpack assembly](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring_fir.S#L30-L71) blob 9c768cf1dfeb57ac163c0346afb7115bf0f6d7ef uses q0 through q7 and reads four lookahead words for alignment. Therefore adding metadata to the scalar unpack alone misses bulk samples; accumulating all physically loaded words would include lookahead and could misattribute gain changes to the wrong interval. Fusing requires a vector-kernel redesign (or additional pass), not a trivial C hook. Register use is a source observation, not a proof of simultaneous liveness or spill cost.

[Sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md) documents low Q and high I; the assembly names its lanes oppositely and the FIR caller swaps on sink emit. The prototype outputs physical I/Q order with no mixing or rotation; it is not a drop-in replacement for the existing swapped buffers. Any rail check on unpacked values must occur before optional rotation (in particular negation of the negative signed rail). Candidate gain bits 27:20 and whitelist semantics remain synthetic/unverified. [Upstream benchmark](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/apps/osmosdr/internals.md#L15) still leaves only an arithmetic 1.7–2.3 cycles/raw pair at D=64, not guaranteed target headroom.

## Increment
Original portable C11 reference combines signed unpack and validity reduction in one logical input pass. Four independent logical lanes accumulate AND, OR and raw ADC rail predicates; horizontal reduction at 40/64 boundaries preserves the 1176-word conservative filter support. Unlike the preceding aligned-block reference, arbitrary contiguous chunk boundaries (including single words) are accepted. Caller supplies aligned post-skip reset starts, exact contiguous indices and sufficient output arrays; invalid input or insufficient certificate capacity is rejected before state mutation. Omitted blocks reset history; this prototype does not accept a missing-word mask inside a supplied chunk. Gain codes and support are retained from previous synthetic contract. State size includes lane accumulators, not buffers. No SIMD assembly, actual filtering, sidecar transport or firmware is implemented here.

## Reproduce
From repository root, actual native CLI commands (GCC 14.2.0, Clang 17.0.0, x86-64 Linux):
```sh
cd research/sdr-sensing
cc -std=c11 -O3 -Wall -Wextra -Werror gain-fused-load.c -o /tmp/fused
/tmp/fused
/tmp/fused
clang -std=c11 -O3 -Wall -Wextra -Werror gain-fused-load.c -o /tmp/fused-clang
/tmp/fused-clang
cc -std=c11 -O1 -g -Wall -Wextra -Werror -fsanitize=address,undefined gain-fused-load.c -o /tmp/fused-san
/tmp/fused-san
sha256sum gain-fused-load.c
git hash-object gain-fused-load.c
```
All four executions returned the same output with no sanitizer report:
```
seed=6121107 words=3137536 chunks=540970 outputs=49024 accepts=22234 restarts=256 state_bytes=128
```
Local SHA256 c721a6146928fa6a6de1e7331701af1347533d050b0cd6a4db28029fc049d013; tested Git blob 48864688a1fb1510a45bba515324a672e8e334dd, exactly matches uploaded blob SHA. Seed 6121107, 768 synthetic captures, 3,137,536 consumed words, 540,970 chunks, 6,275,072 individual signed unpack comparisons, 49,024 certificate decisions, 22,234 accepted, 26,790 abstained, zero mismatches against scalar full-support oracle. Swept 64 phases for injected gain/rail/uncertified-code anomalies and stable-code transition. Explicit reset, forward gap, random and single-word chunks, high sample indices, rejected rollback/unaligned reset/overflow, insufficient capacity with unchanged state. Four poisoned words beyond final input are excluded by scalar bounds; this does NOT test actual assembly lookahead, target register scheduling or bank wrap. No speed claim: a logical single-pass C reference can compile to different machine memory traffic. No target build/compiler, board or measurements available. Local git clone blocked by DNS; connector used for source reads and branch write. No paper-specific new claim.

## Next decision and falsification
Keep the upstream optimized unpack unchanged for now. A target implementation must handle both scalar and vector paths, exact logical support rather than fetched lookahead, actual output-index association, and ring abandon/reset. Measure cycle cost and drop rate with/without sidecar on a receive-only physical board, compare private raw reference snapshots, and validate independent gain semantics and actual rail response. If the measured headroom is insufficient, choose independently verified fixed gain or abstain rather than discard metadata samples. SDR geometric fusion remains disabled; no TX, Wi-Fi CSI, raw recordings or personal data. Radar protocol not re-audited in this SDR-only increment. Only research/sdr-sensing paths modified.
