# Logical vector extrema certificates — 2026-12-11

## Context
Read current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md and experiments/sdr-reference.mjs. Read previous SDR branch head b4b41eba29b69825a8a00fe7d317a4b5e5c61e55 (fused-load C and audit). No merge/rebase. This increment is restricted to RX metadata/ADC validity, not geometry or radar decoding.

## Primary source audit
- [zsdr pinned unpack kernel](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring_fir.S#L30-L71), blob 9c768cf1dfeb57ac163c0346afb7115bf0f6d7ef: aligned load/concatenate, two four-word logical vectors, packed signed lanes before unzip.
- [stage1_load](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring.c#L445-L471), blob f965e256f27a2706d8da4810e505710aa9e74057: scalar alignment/tail, reduces bulk count if lookahead would cross bank end. The model mirrors these bounds; it does not emulate instruction execution, DMA ownership, or actual FIR buffering.
- [Espressif instruction reference](https://github.com/espressif/esp-dl/blob/master/tools/agents/skills/esp32s3-pie-simd/references/pie_instruction_set.md), retrieved blob 52c7cf63bc1bbcd3d3353b467653df84a197fddb: ANDQ, ORQ, VMIN.S16, VMAX.S16 are documented. The [technical reference manual comparison table](https://documentation.espressif.com/esp32-s3_technical_reference_manual_en.pdf#page=61) was indexed, but full PDF access failed. No latency or throughput inference from instruction availability.
- [Sample-chain word layout](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md): candidate gain bits 27:20 remain unverified. No physical gain or clipping inference from synthetic code values.
- [Upstream conducted bench results](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/apps/osmosdr/internals.md#L15): reported filter cost 12.7–13.3 out of 15 cycles per raw pair at 16 MS/s, D=64, leaving arithmetic headroom 1.7–2.3 cycles/pair before additional work. Not a measurement on Wavesense.

## Increment and decision
Instead of four per-pair rail equalities, maintain signed lane extrema on the existing pre-unzip scaled samples. For signed 10-bit ADC values multiplied by 64, negative rail is -32768 and positive rail is 32704. The minimum/maximum of each lane detects either rail exactly. Reduce candidate metadata by raw-word AND/OR and mask only bits 27:20 at finalization. Both reductions must consume only logical reconstructed words, never the aligned prefix or lookahead. Scalar paths update equivalent accumulators. The test models the existing 64-sample output grid, previous conservative 1176-word filter support, and 40/24 tile split. It separately scans the full tile and its tail for simplicity; this is not the previous single-pass streaming gate or an optimized kernel.

Ideal full-vector inner update uses two bitwise and two signed-extrema vector operations per four input pairs (one extra vector operation per pair by count). Four persistent Q registers (64 bytes) plus existing unpack temporaries are required; the unchanged kernel already names all eight Q registers. This is not a register allocation or cycle proof: spilling, loading, final lane extraction, splitting at certificate boundaries and scalar handling may erase the theoretical benefit. Do not patch production firmware until a target schedule and actual target timing exist. An independently verified fixed-gain receive mode or sparse raw snapshots remains an alternative if continuous certificates do not fit. Do not silently drop metadata samples.

## Reproduce
Code commit 466cf914ec94ca0bf194f0ae5d0c67f4689531a7; local and remotely fetched Git blob ef29dc5d08e44246125880a6057f54d38bf60fea match. SHA256 8a5a6b0b8be20e50a5eb6d676016d5781c1dc5b8ccb53c35272335239254e340.

Actual commands in x86-64 Linux container:
```sh
cd research/sdr-sensing
cc -std=c11 -O3 -Wall -Wextra -Werror gain-vector-extrema.c -o /tmp/extrema
/tmp/extrema
/tmp/extrema
clang -std=c11 -O3 -Wall -Wextra -Werror gain-vector-extrema.c -o /tmp/extrema-clang
/tmp/extrema-clang
cc -std=c11 -O1 -g -Wall -Wextra -Werror -fsanitize=address,undefined gain-vector-extrema.c -o /tmp/extrema-san
/tmp/extrema-san
git hash-object gain-vector-extrema.c
sha256sum gain-vector-extrema.c
```
Four executions produced the same aggregate output, with no sanitizer report:
```
seed=6121108 exhaustive=1048576 tiles=24576 windows=32768 accepted=15321 logical_vectors=956672 scalar_words=642048 physical_loaded_words=4178560 poisoned_lookahead_counterexamples=4096 accumulator_bytes=64
```
1,048,576 exhaustive single-pair I/Q combinations; 24,576 tile cases (start offset, FIR alignment, length 1–128, bank-end guard, gain and rail perturbations); 512 full synthetic captures with 32,768 certificate decisions (15,321 accept, 17,447 abstain), zero oracle mismatches. The 4,096 counterexamples demonstrate that appending a deliberately invalid adjacent word changes an otherwise valid interval; not all these tiles use vector loads, so this is not an actual measured assembly false-rejection count. Physical loaded words are a model counter including overlap/duplicate loads, not memory-traffic measurement. The test uses two RNG calls in some C argument lists whose evaluation order is compiler-dependent; aggregate counts match, not necessarily every generated I/Q pair across compilers. All fixtures synthetic, gain whitelist assumed. No physical data, no actual vector assembly tests, no target timing, no TX. Git clone DNS failed; source read/write via connector verified. Radar protocol not re-audited here. SDR geometric fusion remains disabled.

## Next falsification
Design a register-pressure-aware aligned fast path or use separately characterized low-duty raw snapshots as a cheaper experimental baseline. On a receive-only physical board compare gain/rail certificates with private raw reference, then measure incremental cycle cost, USB delivery, dropped banks and time coverage. Reject continuous calibrated features if loss increases or gain semantics cannot be independently established.
