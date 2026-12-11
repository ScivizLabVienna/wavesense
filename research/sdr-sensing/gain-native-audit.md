# Native packed-rail and aligned gain-support gate — 2026-12-11

## Context and sources
Read current main README, HANDOVER, docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md and experiments/sdr-reference.mjs (main 0e0b8c44c825c907d722a314da9c2ce59f094e4b). Compared main to existing SDR branch, read branch README, gain-block-reduction.mjs, previous audit (f7ed43b535590f5d5cbf7f26bb06eb01f745bcf5) and gain-sidecar-audit.md. Branch was 37 commits ahead and 2 behind main; no merge or rebase.

Rechecked pinned upstream [sample chain](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/samples/chain.md) (blob d45180841bd218c47be58dcf627655768198665d): S3 Q bits 9:0 and I bits 19:10 are signed 10-bit according to upstream; candidate gain bits 27:20 remain unverified. [Ring feed](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/lib/zsdr/src/zsdr_ring.c#L969-L981) (blob f965e256f27a2706d8da4810e505710aa9e74057) loads before FIR stages. [Upstream benchmark](https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/apps/osmosdr/internals.md#L15) (blob 5271f3463c9c80f393ffd6c24d46c180a560d8ec) reports 12.7–13.3 of 15 CPU1 cycles/raw pair for its own 250 kS/s receiver run, not Wavesense throughput. Arithmetic headroom only 1.7–2.3 cycles/pair. No new paper claim.

## Increment
Original C11 host-testable kernel, no copied firmware or hardware commands. For each ten-bit lane, a rail (511 or 512) has exactly one adjacent-bit transition, at position 8. XOR word with its right shift, XOR expected pattern at bits 8 and 18, mask to two nine-bit fields. Test either field zero by ORing guard bits 9 and 19 and subtracting one in each lane. Guard bits prevent interlane borrow. Mask excludes boundary transitions between lanes and top metadata. ADC rail detection is NOT analog saturation detection.

Accumulate raw-word AND, OR and packed rail flag for 40/24-word sub-blocks; test candidate gain uniformity using only gain mask at finish, then check synthetic whitelist. Previous 1176-word conservative support model at D=64 retained. Aligned-block API intentionally simpler than previous arbitrary-chunk JS reference: all_present=0 invalidates whole block, not individual word; may overreject if a missing word was only in the excluded prefix of the oldest block. No partial chunks supported. Implicit gap and explicit reset invalidate history. Rollback, unaligned index and uint64 end overflow rejected; new epoch requires new Gate. Unknown certificate/metadata semantics can defeat this gate. State 64 bytes on tested x86_64 ABI, excluding buffers, not measured on ESP32.

## Reproduce (actual native CLI tests)
From repo root:
```sh
cd research/sdr-sensing
cc -std=c11 -O3 -Wall -Wextra -Werror gain-native.c -o /tmp/gain-native
/tmp/gain-native
cc -std=c11 -O1 -g -Wall -Wextra -Werror -fsanitize=undefined,address gain-native.c -o /tmp/gain-native-san
/tmp/gain-native-san
clang -std=c11 -O3 -Wall -Wextra -Werror gain-native.c -o /tmp/gain-native-clang
/tmp/gain-native-clang
```
GCC 14.2.0 and Clang 17.0.0, x86_64 Linux container. GCC optimized run repeated, GCC ASan/UBSan and Clang optimized run: same output, no sanitizer report. Seed 6121106. Local tested source SHA256 a7ad7a8dcafac9c25af639c60ec03e2a175758818131c4b2b524258e8ef9547f; committed source fetched and checked length 4722 bytes and FNV-1a 34c83b48 (not cryptographic proof of identity).

```
seed=6121106 rail_checks=1048576 outputs=32704 accepts=12977 false_accept=0 false_reject=0 state_bytes=64
```

All 1,048,576 combinations of low 20 I/Q bits compared against scalar rail check with pseudorandom top bits. 512 synthetic captures, 2,097,152 generated words plus rail tests; 32,704 output decisions compared against scalar full-support oracle including all 64 anomaly phases, signed nonrail samples, uncertified gain, block-level absent samples, implicit gap without force flag and explicit reset. 1,536 negative index assertions. Oracle uses same block-level validity contract and assumed support, not physical ground truth. 19,727 outputs abstained. No timing benchmark, no target compiler installed, no firmware build or hardware. C source-level branch-free expression does not guarantee branch-free or fast Xtensa code. No assertion that 1.7–2.3 cycles/pair suffices.

## Decision and falsification
Keep as candidate host-verified kernel, not integrated firmware. Next measure incremental cycles of an inline/fused variant at actual stage1_load on the target, inspect Xtensa disassembly, and compare per-block evidence against private raw snapshots. If measured CPU/loss budget fails, use independently verified fixed gain or abstain; do not undersample metadata and claim calibrated validity. Verify gain semantics, analog saturation, actual reset phase and clock first. SDR geometry remains disabled; no TX, Wi-Fi CSI, raw recordings or personal data. Radar protocol not re-audited in this SDR-only increment; working 16x20 hypothesis unchanged. Only research/sdr-sensing path/branch modified.
