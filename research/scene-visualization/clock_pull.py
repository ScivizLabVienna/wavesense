"""Synthetic fresh-subset pull transport; no hardware acquisition. Python 3.10+."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import socket
import socketserver
import statistics
import threading
import time

BLOB = '9e616ea92b5b057d9ed44945287185809a10b9f8'
TTL = 300_000
MAX_LINE = 32_000
PPM = 100  # illustrative bound, NOT measured
REQUEST = b'NEXT\n'


def need(ok, msg):
    if not ok:
        raise ValueError(msg)


def uint(x):
    return type(x) is int and 0 <= x < 2**53


def num(x):
    return type(x) in (int, float) and math.isfinite(x)


def keys(x, fields):
    return type(x) is dict and x.keys() == set(fields.split())


def validate(f):
    need(keys(f, 'seed seq source_us mask evidence candidates status'), 'frame fields')
    need(all(uint(f[k]) for k in ('seed', 'seq', 'source_us', 'mask')) and f['mask'] <= 31, 'frame integer')
    mask = f['mask']
    need(type(f['evidence']) is list and len(f['evidence']) == mask.bit_count(), 'evidence count')
    ids, seen = [], 0
    for e in f['evidence']:
        need(keys(e, 'id sensor oldest_us newest_us') and uint(e['sensor']) and e['sensor'] < 5, 'evidence fields')
        i = e['sensor']
        need(not seen & (1 << i) and e['id'] == f"{f['seed']}:{f['seq']}:{i}", 'evidence identity')
        need(uint(e['oldest_us']) and uint(e['newest_us']) and 0 <= f['source_us']-e['newest_us'] <= f['source_us']-e['oldest_us'] <= TTL, 'evidence timing')
        seen |= 1 << i
        ids.append(e['id'])
    need(seen == mask, 'mask')
    cs = f['candidates']
    need(type(cs) is list and len(cs) <= 8 and (mask.bit_count() >= 3 or not cs), 'candidates')
    expected = ('unavailable_insufficient_fresh_nodes' if mask.bit_count() < 3 else
                'inferred_candidates' if cs else 'valid_reconstruction_no_candidates')
    need(f['status'] == expected, 'status')
    for c in cs:
        need(keys(c, 'p pursuit_score kind possible_input_mask evidence_ids'), 'candidate fields')
        p = c['p']
        need(type(p) is list and len(p) == 3 and all(num(x) and 0 <= x <= b for x,b in zip(p,(10,10,2.8))), 'position')
        need(num(c['pursuit_score']) and c['pursuit_score'] >= 10 and c['kind'] == 'synthetic_inferred_candidate', 'score/kind')
        need(uint(c['possible_input_mask']) and c['possible_input_mask'] == mask and type(c['evidence_ids']) is list and all(type(i) is str for i in c['evidence_ids']) and sorted(c['evidence_ids']) == sorted(ids), 'dependencies')
    return f


def convert(f):
    return validate(dict(seed=f['seed'], seq=f['seq'], source_us=f['simulation_time_us'], mask=f['fresh_mask'],
                         evidence=[e for e in f['evidence'] if f['fresh_mask'] & (1 << e['sensor'])],
                         candidates=f['candidates'], status=f['status']))


def encode(f, stamp):
    need(uint(stamp) and stamp >= f['source_us'], 'reply clock')
    return json.dumps(dict(schema='synthetic-clock-pull-v1', fixture_blob=BLOB, acquisition_ns=None,
                           calibration_id=None, sdr='not_used', reply_us=stamp, frame=validate(f)),
                      separators=(',', ':'), allow_nan=False).encode('ascii') + b'\n'


def decode(line):
    need(0 < len(line) <= MAX_LINE and line.endswith(b'\n') and all(32 <= x <= 126 for x in line[:-1]), 'framing')
    def unique(pairs):
        d = {}
        for k,v in pairs:
            need(k not in d, 'duplicate key')
            d[k] = v
        return d
    p = json.loads(line, object_pairs_hook=unique)
    need(keys(p, 'schema fixture_blob acquisition_ns calibration_id sdr reply_us frame'), 'envelope')
    need(p['schema'] == 'synthetic-clock-pull-v1' and p['fixture_blob'] == BLOB and p['acquisition_ns'] is None and p['calibration_id'] is None and p['sdr'] == 'not_used', 'provenance')
    f = validate(p['frame'])
    need(uint(p['reply_us']) and p['reply_us'] >= f['source_us'], 'reply clock')
    return f,p['reply_us']


def now_us():
    return time.monotonic_ns() // 1000


def upper_age(oldest, stamp, sent, now, ppm):
    # Each clock's rate relative to real time lies in [1-r,1+r].
    # Add 1 us per elapsed interval for integer timestamp truncation.
    need(all(uint(x) for x in (oldest, stamp, sent, now)) and oldest <= stamp and sent <= now, 'clock order')
    need(type(ppm) is int and 0 <= ppm < 1_000_000, 'clock bound')
    return ((stamp-oldest + now-sent + 2)*1_000_000 + (1_000_000-ppm)-1)//(1_000_000-ppm)


def view(f, stamp, sent, now, ppm=None, render_budget_us=0):
    need(uint(render_budget_us), 'render budget')
    if ppm is None:
        return 'unknown_clock', (), None
    if f['status'] == 'unavailable_insufficient_fresh_nodes':
        return 'unavailable_source', (), None
    age = upper_age(min(e['oldest_us'] for e in f['evidence']), stamp, sent, now, ppm) + render_budget_us
    return ('stale_evidence', (), age) if age > TTL else (f['status'], tuple(f['candidates']), age)


def receive(sock, limit, deadline):
    data = bytearray()
    while True:
        left = deadline-time.monotonic()
        if left <= 0:
            raise TimeoutError('deadline')
        sock.settimeout(left)
        chunk = sock.recv(min(4096, limit+1-len(data)))
        if not chunk:
            raise EOFError('partial line')
        data.extend(chunk)
        need(len(data) <= limit, 'line too large')
        if b'\n' in data:
            need(data.index(b'\n') == len(data)-1, 'extra bytes')
            return bytes(data)


class Server(socketserver.TCPServer):
    allow_reuse_address = True
    request_queue_size = 1
    def __init__(self, bank):
        self.bank = bank
        self.start = now_us()
        super().__init__(('127.0.0.1', 0), Handler)


class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        try:
            need(receive(self.request, len(REQUEST), time.monotonic()+.5) == REQUEST, 'request')
            s = self.server
            stamp = s.bank[0]['source_us'] + now_us()-s.start
            f = max((x for x in s.bank if x['source_us'] <= stamp), key=lambda x:x['source_us'])
            line = encode(f,stamp)
            self.request.settimeout(.5)
            self.request.sendall(line[:17])
            self.request.sendall(line[17:])
        except (OSError, EOFError, ValueError):
            pass


def pull(address):
    # One request per connection. No queued historical frames or clock offset assumption.
    need(address[0] == '127.0.0.1', 'loopback only')
    with socket.create_connection(address, timeout=.5) as sock:
        sent = now_us()
        deadline = time.monotonic()+.5
        sock.sendall(REQUEST)
        f,stamp = decode(receive(sock,MAX_LINE,deadline))
        received = now_us()
        return f,stamp,sent,received


def test(bank):
    checks = 0
    def ck(ok,msg):
        nonlocal checks
        need(ok,msg)
        checks += 1
    f = next(x for x in bank if x['candidates'])
    stamp = f['source_us']+10_000
    wire = encode(f,stamp)
    ck(decode(wire) == (f,stamp), 'roundtrip')
    for bad in (wire.replace(b'"reply_us":',b'"reply_us":0,"reply_us":',1),wire[:-1],wire.replace(b'"not_used"',b'"fused"')):
        try:
            decode(bad)
        except ValueError:
            checks += 1
        else:
            raise AssertionError('malformed accepted')
    # Exact integer simulation: physical age, asymmetric link delays, independent clock rates/offsets.
    stats = dict(cases=0,unsafe_receipt=0,unsafe_bound=0,oracle_visible=0,bound_visible=0)
    for a in (50_000,200_000,260_000,310_000):
        for outbound in (0,10_000,100_000):
            for inbound in (0,10_000,100_000):
                for hold in (0,50_000,150_000):
                    for sp in (-100,0,100):
                        for cp in (-100,0,100):
                            s=lambda t: 9_000_000+t*(1_000_000+sp)//1_000_000
                            c=lambda t: 17_000_000+t*(1_000_000+cp)//1_000_000
                            event=1_000_000; reply=event+a; send=reply-outbound; render=reply+inbound+hold
                            truth=render-event
                            bound=upper_age(s(event),s(reply),c(send),c(render),PPM)
                            ck(bound>=truth,'age bound')
                            stats['cases']+=1
                            stats['oracle_visible']+=truth<=TTL
                            stats['bound_visible']+=bound<=TTL
                            stats['unsafe_receipt']+=hold<=TTL<truth
                            stats['unsafe_bound']+=bound<=TTL<truth
    ck(view(f,stamp,1_000_000,1_000_000)[0]=='unknown_clock','unknown clock')
    ck(view(f,stamp,1_000_000,1_000_000,PPM)[1]==tuple(f['candidates']),'candidate parity')
    ck(view(f,stamp,1_000_000,1_300_000,PPM)[0]=='stale_evidence','expiration')
    # Actual localhost TCP; same synthetic fixture, no live RF or TD.
    with Server([f]) as server:
        worker=threading.Thread(target=server.serve_forever,daemon=True)
        worker.start()
        try:
            rtts=[]
            for _ in range(30):
                frame,sent_stamp,t0,t1=pull(server.server_address)
                ck(frame==f,'TCP parity')
                rtts.append(t1-t0)
            ck(view(frame,sent_stamp,t0,t1+TTL,PPM)[0]=='stale_evidence','TCP expiry')
        finally:
            server.shutdown();worker.join()
    timings=[]
    for _ in range(300):
        t=time.perf_counter_ns();decode(encode(f,stamp));timings.append(time.perf_counter_ns()-t)
    return dict(checks=checks,wire_bytes=len(wire),clock_stress=stats,loopback_requests=len(rtts),
                loopback_median_us=statistics.median(rtts),codec_median_us=statistics.median(timings)/1000)


if __name__ == '__main__':
    p=argparse.ArgumentParser();p.add_argument('fixture',type=Path);p.add_argument('--local-extract',action='store_true');args=p.parse_args()
    raw=args.fixture.read_bytes()
    if not args.local_extract:
        need(hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==BLOB,'fixture blob')
    bank=[convert(f) for f in json.loads(raw)['scene_frames']]
    print(json.dumps(test(bank),indent=2))
