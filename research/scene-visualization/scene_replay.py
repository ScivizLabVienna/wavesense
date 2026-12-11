"""Synthetic v1 scene replay: bounded, one-request/one-snapshot TCP; Python 3.10+.
No RF acquisition, no occupancy probabilities, no TouchDesigner runtime dependency.
"""
import argparse
import json
from pathlib import Path
import socket
import socketserver
import sys
import threading
import time

MAX_LINE = 100_000
REQUEST = b'NEXT\n'
FIELDS = dict(version=1, clock='synthetic-replay', acquisition_ns=None,
              source='synthetic_radar_inference', modalities=['radar24_sim'],
              value='heuristic_evidence_milli', unknown='unlisted_cells_unknown',
              grid_m=0.35, dims=[29, 29, 8])


def need(ok, message):
    if not ok:
        raise ValueError(message)


def integer(x, lo, hi):
    return type(x) is int and lo <= x <= hi


def unpack(line):
    need(0 < len(line) <= MAX_LINE and line.endswith(b'\n'), 'line size')
    need(all(32 <= x <= 126 for x in line[:-1]), 'ASCII only')
    def unique(pairs):
        obj = {}
        for k, v in pairs:
            need(k not in obj, 'duplicate JSON key')
            obj[k] = v
        return obj
    f = json.loads(line.decode('ascii'), object_pairs_hook=unique)
    need(type(f) is dict and f.keys() == FIELDS.keys() | {'seq', 'columns'}, 'schema')
    need(all(type(f[k]) is type(v) and f[k] == v for k, v in FIELDS.items()), 'semantics')
    need(integer(f['seq'], 0, 2**53-1), 'sequence')
    cols = f['columns']
    need(type(cols) is list and len(cols) <= 841, 'columns')
    seen, points = set(), []
    for row in cols:
        need(type(row) is list and 4 <= len(row) <= 11, 'row length')
        ix, iy, mask, *scores = row
        need(integer(ix, 0, 28) and integer(iy, 0, 28) and integer(mask, 1, 255), 'row index')
        need((ix, iy) not in seen and len(scores) == mask.bit_count(), 'column or mask')
        seen.add((ix, iy))
        need(all(integer(s, 0, 1000) for s in scores), 'score')
        for iz, score in zip((z for z in range(8) if mask & (1 << z)), scores):
            # TD right-handed coordinates, Y up. Scores remain heuristic evidence.
            points.append(((ix+.5)*.35, (iz+.5)*.35, -(iy+.5)*.35, score/1000))
    return f, tuple(points)


def line_for(f):
    return json.dumps(f, separators=(',', ':'), ensure_ascii=True).encode('ascii') + b'\n'


def receive_line(sock, limit, timeout):
    """One response only; absolute deadline, no unbounded read buffer."""
    deadline = time.monotonic() + timeout
    data = bytearray()
    while True:
        left = deadline - time.monotonic()
        if left <= 0:
            raise TimeoutError('line deadline')
        sock.settimeout(left)
        chunk = sock.recv(min(4096, limit + 1 - len(data)))
        if not chunk:
            raise EOFError('peer closed')
        data.extend(chunk)
        need(len(data) <= limit, 'line too large')
        if b'\n' in data:
            need(data.index(b'\n') == len(data)-1, 'unexpected extra response bytes')
            return bytes(data)


class ReplayServer(socketserver.TCPServer):
    allow_reuse_address = True
    request_queue_size = 1
    def __init__(self, address, frame, hz=10, fragment=0):
        need(0 < hz <= 100, 'rate')
        need(address[0] == '127.0.0.1', 'loopback only')
        unpack(line_for(frame))
        self.frame, self.hz, self.fragment = frame, hz, fragment
        self.start = time.monotonic()
        super().__init__(address, ReplayHandler)


class ReplayHandler(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            while True:
                need(receive_line(self.request, len(REQUEST), 1.0) == REQUEST, 'request')
                f = dict(self.server.frame, seq=int((time.monotonic()-self.server.start)*self.server.hz))
                line = line_for(f)
                need(len(line) <= MAX_LINE, 'response size')
                self.request.settimeout(.75)
                # Fragment option only for exercising the receiver in tests.
                n = self.server.fragment or len(line)
                for i in range(0, len(line), n):
                    self.request.sendall(line[i:i+n])
        except (OSError, EOFError, ValueError):
            return


class Latest:
    def __init__(self, stale_after=.3):
        self.lock = threading.Lock()
        self.stale_after = stale_after
        self.connected = False
        self.epoch = 0
        self.last = -1
        self.scene = None
        self.arrival = None
        self.gaps = self.duplicates = 0

    def begin(self):
        with self.lock:
            self.connected = True
            self.epoch += 1
            self.last = -1

    def end(self):
        with self.lock:
            self.connected = False

    def accept(self, line):
        f, points = unpack(line)
        with self.lock:
            need(self.connected and f['seq'] >= self.last, 'sequence rollback or disconnected')
            if f['seq'] == self.last:
                self.duplicates += 1
                return False
            if self.last >= 0:
                self.gaps += f['seq'] - self.last - 1
            self.last = f['seq']
            self.scene = (self.epoch, self.last, points)
            self.arrival = time.monotonic()
            return True

    def view(self):
        with self.lock:
            age = None if self.arrival is None else time.monotonic() - self.arrival
            status = 'unknown' if self.scene is None else ('fresh' if self.connected and
                self.scene[0] == self.epoch and age <= self.stale_after else 'stale')
            return dict(status=status, receipt_age_s=age, scene=self.scene,
                        gaps=self.gaps, duplicates=self.duplicates, connected=self.connected)


def pull(sock, latest, timeout=.75):
    sock.settimeout(timeout)
    sock.sendall(REQUEST)
    return latest.accept(receive_line(sock, MAX_LINE, timeout))


def receive_worker(stop, latest, address=('127.0.0.1', 8765), interval=.1):
    """Worker owns sockets; main/render thread reads Latest.view() only."""
    while not stop.is_set():
        try:
            with socket.create_connection(address, timeout=.75) as sock:
                latest.begin()
                while not stop.is_set():
                    pull(sock, latest)
                    stop.wait(interval)
        except (OSError, EOFError, ValueError):
            pass
        finally:
            latest.end()
        stop.wait(.25)


def selftest(frame):
    original, expected = unpack(line_for(frame))
    need(len(expected) == 500, 'expected repository fixture')
    latest = Latest(stale_after=.15)
    need(latest.view()['status'] == 'unknown', 'initial unknown')
    with ReplayServer(('127.0.0.1', 0), original, fragment=137) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with socket.create_connection(server.server_address, timeout=1) as sock:
                latest.begin()
                sock.settimeout(.03)
                try:
                    sock.recv(1)
                    raise AssertionError('unsolicited bytes')
                except socket.timeout:
                    pass
                sock.sendall(b'NE')
                sock.sendall(b'XT\n')
                line = receive_line(sock, MAX_LINE, .75)
                need(latest.accept(line), 'first frame')
                first = latest.view()
                need(first['scene'][2] == expected, 'exact 500-voxel replay')
                need(not latest.accept(line) and latest.view()['duplicates'] == 1, 'duplicate')
                time.sleep(.36)
                need(latest.view()['status'] == 'stale', 'staleness without pulls')
                need(pull(sock, latest), 'resume')
                after = latest.view()
                need(after['scene'][1] - first['scene'][1] >= 3 and after['gaps'] >= 2, 'latest not backlog')
                need(after['scene'][2] == expected and after['status'] == 'fresh', 'resume scene')
            latest.end()
            need(latest.view()['status'] == 'stale', 'disconnect preserves scene')
            # Real reconnect with a new connection epoch.
            with socket.create_connection(server.server_address, timeout=1) as sock:
                latest.begin()
                need(latest.view()['status'] == 'stale', 'new connection not yet fresh')
                need(pull(sock, latest), 'reconnect pull')
                need(latest.view()['scene'][0] == 2, 'new epoch')
            latest.end()
            # Actual background receiver against the same loopback server.
            stop = threading.Event()
            threaded = Latest(stale_after=.5)
            client = threading.Thread(target=receive_worker, args=(stop, threaded, server.server_address, .05))
            client.start()
            try:
                deadline = time.monotonic()+2
                while threaded.view()['status'] != 'fresh' and time.monotonic() < deadline:
                    time.sleep(.01)
                need(threaded.view()['scene'][2] == expected, 'worker scene')
            finally:
                stop.set()
                client.join(2)
            need(not client.is_alive() and threaded.view()['status'] == 'stale', 'worker stop')
        finally:
            server.shutdown()
            worker.join(2)
    latest.begin()
    empty = dict(original, seq=0, columns=[])
    need(latest.accept(line_for(empty)) and latest.view()['scene'][2] == (), 'empty support, not empty room')
    # Strictly reject unsupported measurement claims, invalid mask and rollback.
    rejected = 0
    for bad in (dict(original, source='measured'), dict(original, seq=True),
                dict(original, columns=[[0,0,3,200]]), dict(original, acquisition_ns='1')):
        try:
            unpack(line_for(bad))
        except ValueError:
            rejected += 1
    need(rejected == 4, 'invalid frames')
    latest.accept(line_for(dict(original, seq=3)))
    try:
        latest.accept(line_for(dict(original, seq=2)))
    except ValueError:
        rejected += 1
    need(rejected == 5, 'rollback rejection')
    a, b = socket.socketpair()
    with a, b:
        b.sendall(b'x'*17)
        try:
            receive_line(a, 16, .2)
        except ValueError:
            rejected += 1
    need(rejected == 6, 'oversize rejection')
    a, b = socket.socketpair()
    with a, b:
        b.sendall(b'partial')
        try:
            receive_line(a, MAX_LINE, .03)
        except TimeoutError:
            rejected += 1
    need(rejected == 7, 'partial response deadline')
    # Separate loopback round-trip benchmark; no fragmentation option or rate pacing.
    timings = []
    with ReplayServer(('127.0.0.1', 0), original) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with socket.create_connection(server.server_address, timeout=1) as sock:
                latest = Latest()
                latest.begin()
                for i in range(220):
                    t = time.perf_counter_ns()
                    pull(sock, latest)
                    if i >= 20:
                        timings.append((time.perf_counter_ns()-t)/1e6)
        finally:
            server.shutdown()
            worker.join(2)
    timings.sort()
    print(json.dumps(dict(loopback='pass', fixture_voxels=len(expected),
          frame_bytes=len(line_for(original)), skipped_on_pause=after['gaps'],
          reconnect='pass', worker='pass', empty_support='pass',
          invalid_cases_rejected=rejected, receipt_staleness='pass',
          benchmark=dict(pulls=200, warmup=20, scope='localhost TCP + JSON validation and decode; unpaced',
                         p50_ms=round((timings[99]+timings[100])/2, 4),
                         p95_ms=round(timings[189], 4), python=sys.version.split()[0])), indent=2))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('mode', choices=['serve', 'test'])
    ap.add_argument('--frame', type=Path, default=Path(__file__).with_name('frame.ndjson'))
    ap.add_argument('--port', type=int, default=8765)
    ap.add_argument('--hz', type=float, default=10)
    args = ap.parse_args()
    frame, _ = unpack(args.frame.read_bytes())
    if args.mode == 'test':
        selftest(frame)
    else:
        with ReplayServer(('127.0.0.1', args.port), frame, args.hz) as server:
            print('Synthetic replay on', server.server_address, flush=True)
            server.serve_forever()
