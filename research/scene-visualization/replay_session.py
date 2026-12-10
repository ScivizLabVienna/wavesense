"""Pinned synthetic replay, not live acquisition. Python 3.10+ and NumPy."""
import argparse
import bisect
import hashlib
import json
from pathlib import Path
import socket
import socketserver
import statistics
import threading
import time
import uuid

import numpy as np

BLOB = '9e616ea92b5b057d9ed44945287185809a10b9f8'
TTL = 300_000  # provisional microseconds
PPM = 100  # illustrative clock-rate bound, not calibrated
LIMIT = 16_384
SCHEMA = 'synthetic-session-pull-v1'
CHANNELS = ('tx', 'ty', 'tz', 'score', 'mask', 'active')


def need(ok, message):
    if not ok:
        raise ValueError(message)


def now_us():
    return time.monotonic_ns() // 1000


def uint(x):
    return type(x) is int and 0 <= x < 2**53


def ident(x):
    return type(x) is str and len(x) == 32 and all(c in '0123456789abcdef' for c in x)


def pack(x):
    return json.dumps(x, separators=(',', ':'), sort_keys=True, allow_nan=False).encode('ascii') + b'\n'


def unpack(line):
    need(0 < len(line) <= LIMIT and line.endswith(b'\n') and all(32 <= x <= 126 for x in line[:-1]), 'framing')
    def unique(pairs):
        d = {}
        for k, v in pairs:
            need(k not in d, 'duplicate key')
            d[k] = v
        return d
    return json.loads(line, object_pairs_hook=unique)


def read_line(sock, deadline):
    buf = bytearray()
    while True:
        left = deadline - time.monotonic()
        if left <= 0:
            raise TimeoutError('deadline')
        sock.settimeout(left)
        chunk = sock.recv(min(4096, LIMIT + 1 - len(buf)))
        need(bool(chunk), 'partial reply')
        buf.extend(chunk)
        need(len(buf) <= LIMIT, 'oversize')
        if b'\n' in buf:
            need(buf.index(b'\n') == len(buf)-1, 'trailing data')
            return bytes(buf)


def load(path, local_extract=False):
    raw = Path(path).read_bytes()
    if not local_extract:
        need(hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest() == BLOB, 'fixture blob')
    banks = {}
    for f in json.loads(raw)['scene_frames']:
        need(f['source'] == 'synthetic_radar_inference' and f['acquisition_ns'] is None and f['calibration_id'] is None and f['sdr'] == 'not_used', 'provenance')
        mask = f['fresh_mask']
        e = [x for x in f['evidence'] if mask & (1 << x['sensor'])]
        need(len(e) == mask.bit_count(), 'dependencies')
        ids = sorted(x['id'] for x in e)
        need(all(c['possible_input_mask'] == mask and sorted(c['evidence_ids']) == ids and c['kind'] == 'synthetic_inferred_candidate' for c in f['candidates']), 'candidate provenance')
        need(all(0 <= f['simulation_time_us']-x['newest_us'] <= f['simulation_time_us']-x['oldest_us'] <= TTL for x in e), 'evidence age')
        p = dict(seed=f['seed'], seq=f['seq'], source_us=f['simulation_time_us'], mask=mask, status=f['status'], evidence=e, candidates=f['candidates'])
        banks.setdefault(f['seed'], []).append(p)
    for bank in banks.values():
        need([f['seq'] for f in bank] == list(range(len(bank))), 'sequence')
        need(all(a['source_us'] < b['source_us'] for a,b in zip(bank,bank[1:])), 'time order')
    return banks


def reply(bank, epoch, nonce, stamp):
    i = bisect.bisect_right([f['source_us'] for f in bank], stamp) - 1
    need(i >= 0 and uint(stamp) and ident(epoch) and ident(nonce), 'reply fields')
    return pack(dict(schema=SCHEMA, fixture_blob=BLOB, epoch=epoch, nonce=nonce, reply_us=stamp,
                     acquisition_ns=None, calibration_id=None, sdr='not_used', frame=bank[i]))


class Server(socketserver.TCPServer):
    allow_reuse_address = True
    request_queue_size = 1
    def __init__(self, bank, epoch, port=0, stamp_fn=None):
        self.bank, self.epoch = bank, epoch
        start = now_us()
        self.stamp = stamp_fn or (lambda: bank[0]['source_us'] + now_us()-start)
        super().__init__(('127.0.0.1', port), Handler)


class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            req = unpack(read_line(self.request, time.monotonic()+.5))
            need(type(req) is dict and req.keys() == {'nonce'} and ident(req['nonce']), 'request')
            s = self.server
            line = reply(s.bank, s.epoch, req['nonce'], s.stamp())
            self.request.settimeout(.5)
            self.request.sendall(line[:17]); self.request.sendall(line[17:])
        except (OSError, ValueError, RecursionError):
            pass


class Latest:
    """Explicit replay identity; one owner thread. Never poll inside a TD cook."""
    def __init__(self, bank, epoch, ppm=None):
        need(ident(epoch) and (ppm is None or type(ppm) is int and 0 <= ppm < 1_000_000), 'session')
        self.bank = {f['seq']: f for f in bank}
        self.epoch, self.ppm = epoch, ppm
        self.seq, self.last_stamp, self.snapshot = -1, -1, None
        self.status = 'startup_unknown'

    def fail(self):
        self.snapshot = None
        self.status = 'transport_unknown'

    def accept(self, line, nonce, sent, received):
        try:
            p = unpack(line)
            need(type(p) is dict and p.keys() == {'schema','fixture_blob','epoch','nonce','reply_us','acquisition_ns','calibration_id','sdr','frame'}, 'envelope')
            need(p['schema'] == SCHEMA and p['fixture_blob'] == BLOB and p['epoch'] == self.epoch and ident(nonce) and p['nonce'] == nonce and p['acquisition_ns'] is None and p['calibration_id'] is None and p['sdr'] == 'not_used', 'identity/provenance')
            f, stamp = p['frame'], p['reply_us']
            need(type(f) is dict and uint(f.get('seq')) and f['seq'] in self.bank and pack(f) == pack(self.bank[f['seq']]), 'pinned frame parity')
            need(all(uint(x) for x in (stamp,sent,received)) and sent <= received and stamp >= f['source_us'] and stamp >= self.last_stamp, 'clock order')
            need(f['seq'] >= self.seq, 'rollback')
            self.last_stamp = stamp
            if f['seq'] == self.seq:
                return False  # no refresh, no resurrection after failure
            self.seq = f['seq']
            self.snapshot = (f, stamp, sent, received)
            self.status = f['status']
            return True
        except (ValueError, KeyError, TypeError, RecursionError):
            self.fail()
            raise

    def poll(self, address):
        need(address[0] == '127.0.0.1', 'loopback only')
        nonce = uuid.uuid4().hex
        try:
            with socket.create_connection(address, timeout=.5) as sock:
                sent = now_us(); deadline = time.monotonic()+.5
                sock.sendall(pack({'nonce':nonce}))
                line = read_line(sock, deadline)
                return self.accept(line, nonce, sent, now_us())
        except (OSError, ValueError, KeyError, TypeError, RecursionError):
            self.fail()
            return False

    def view(self, at, render_budget_us=0):
        need(uint(at) and uint(render_budget_us), 'display clock')
        blank = np.zeros((len(CHANNELS), 1), dtype=np.float32)
        if self.snapshot is None:
            return self.status, None, blank
        f, stamp, sent, received = self.snapshot
        if at < received or self.ppm is None:
            return 'unknown_clock', None, blank
        if f['status'] == 'unavailable_insufficient_fresh_nodes':
            return 'unavailable_source', None, blank
        age = ((stamp-min(e['oldest_us'] for e in f['evidence'])+at-sent+2)*1_000_000 + (1_000_000-self.ppm)-1)//(1_000_000-self.ppm) + render_budget_us
        if age > TTL:
            return 'stale_evidence', age, blank
        if not f['candidates']:
            return 'valid_reconstruction_no_candidates', age, blank
        rows = [(c['p'][0], c['p'][2], -c['p'][1], c['pursuit_score'], c['possible_input_mask'], 1) for c in f['candidates']]
        return 'inferred_candidates', age, np.ascontiguousarray(np.array(rows,dtype=np.float32).T)


def run_tests(banks):
    epoch, nonce = 'a'*32, 'b'*32
    checks = count = candidate_count = 0
    durations = []
    states = {}
    def ck(ok, msg):
        nonlocal checks
        need(ok, msg); checks += 1
    for bank in banks.values():
        stamp = [bank[0]['source_us']]
        client = Latest(bank, epoch, PPM)
        ck(client.view(0)[0] == 'startup_unknown', 'startup')
        with Server(bank, epoch, stamp_fn=lambda:stamp[0]) as server:
            worker = threading.Thread(target=server.serve_forever, kwargs={'poll_interval':.01}, daemon=True)
            worker.start()
            try:
                for f in bank:
                    stamp[0] = f['source_us']
                    t = now_us(); ck(client.poll(server.server_address), 'TCP new'); durations.append(now_us()-t)
                    count += 1; candidate_count += len(f['candidates'])
                    status,age,arr = client.view(now_us())
                    expected = 'unavailable_source' if f['mask'].bit_count()<3 else f['status']
                    ck(status == expected, 'state'); states[status] = states.get(status,0)+1
                    ck(arr.dtype == np.float32 and arr.flags.c_contiguous, 'TD dtype/layout')
                    ck(int(arr[-1].sum()) == len(f['candidates']), 'active count')
                    for i,c in enumerate(f['candidates']):
                        ck(np.array_equal(arr[:,i], np.array([c['p'][0],c['p'][2],-c['p'][1],c['pursuit_score'],f['mask'],1],dtype=np.float32)), 'coordinate/score/mask parity')
                    ck(client.snapshot[0] == f, 'full candidate and dependency parity')
                    previous = client.snapshot
                    ck(not client.poll(server.server_address) and client.snapshot is previous, 'duplicate did not refresh')
                    if f['mask'].bit_count() >= 3:
                        ck(client.view(now_us()+TTL)[0] == 'stale_evidence', 'expiry')
                    if f['seq'] == 2:
                        client.fail()
                        ck(client.view(now_us())[0] == 'transport_unknown', 'disconnect clears')
                        ck(not client.poll(server.server_address) and client.snapshot is None, 'duplicate cannot resurrect')
                stamp[0] = bank[0]['source_us']
                ck(not client.poll(server.server_address) and client.snapshot is None, 'rollback rejected')
            finally:
                server.shutdown(); worker.join()
        f = bank[0]; sent=1_000_000
        other = Latest(bank, epoch, PPM)
        line=reply(bank,epoch,nonce,f['source_us'])
        ck(other.accept(line,nonce,sent,sent), 'explicit rearm')
        for invalid in (reply(bank,'c'*32,nonce,f['source_us']), reply(bank,epoch,'c'*32,f['source_us']), line.replace(b'"reply_us":',b'"reply_us":0,"reply_us":',1)):
            try:
                other.accept(invalid,nonce,sent,sent)
            except ValueError:
                ck(other.snapshot is None, 'invalid clears')
            else:
                raise AssertionError('invalid accepted')
        unknown = Latest(bank,epoch)
        unknown.accept(line,nonce,sent,sent)
        ck(unknown.view(sent)[0] == 'unknown_clock', 'unknown clock')
    return dict(checks=checks, scenes=len(banks), frames=count, candidates=candidate_count, states=states,
                tcp_new_poll_median_us=statistics.median(durations), tcp_new_poll_max_us=max(durations))


if __name__ == '__main__':
    p=argparse.ArgumentParser(); p.add_argument('fixture'); p.add_argument('--local-extract',action='store_true'); p.add_argument('--serve',type=int); p.add_argument('--epoch'); p.add_argument('--port',type=int,default=9050); a=p.parse_args()
    banks=load(a.fixture,a.local_extract)
    if a.serve is None:
        print(json.dumps(run_tests(banks),indent=2))
    else:
        need(ident(a.epoch), 'choose a new unique replay epoch')
        with Server(banks[a.serve],a.epoch,a.port) as s:
            print('Synthetic replay, loopback only:',s.server_address,flush=True); s.serve_forever()
