# Passive USB serial capture/replay harness

This harness is intentionally passive and bounded. It does not enumerate, open,
configure, reset, or transmit to USB devices. Capture consumes bytes from stdin
(redirect an already-authorized serial reader into it); replay writes saved bytes
to stdout only. Hardware access and serial-port setup are deliberately outside
this tool.

## Limits and safety

Default and hard maxima are 1 MiB and 30 seconds. Capture fails rather than
overwriting a file, records SHA-256 and completion metadata in a neighboring
`.json` receipt, and writes only the selected output and receipt. Replay is
bounded to 1 MiB and does not interpret or execute captured data. Do not pipe
replay output to a live device.

## Use

From this directory:

```sh
python serial_capture.py capture capture.bin --max-bytes 65536 --duration 5 < authorized-reader.bin
python serial_capture.py replay capture.bin > replay.bin
python -m unittest -v
```

The input redirection example is a saved stream, not a device instruction.
Capture stops at EOF, byte limit, or deadline, whichever comes first. The
receipt's `complete` field is false when a configured bound is reached.

## Synthetic self-tests

Tests use in-memory streams, temporary files, a deterministic clock, and no
USB/serial modules or physical device. Run with Python 3.10+ standard library.
