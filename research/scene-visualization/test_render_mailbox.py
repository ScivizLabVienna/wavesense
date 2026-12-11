"""Deterministic render-age stress + controlled threaded stall tests."""
import argparse
import json
from pathlib import Path
import threading
import time
from types import SimpleNamespace
import numpy as np
from render_mailbox import Mailbox, Worker, freeze, render, TTL, now_us


def clients(path):
    for f in json.loads(Path(path).read_text())['scene_frames']:
        mask = f['fresh_mask']
        p = dict(status=f['status'], seq=f['seq'], candidates=f['candidates'],
                 evidence=[e for e in f['evidence'] if mask & (1 << e['sensor'])])
        yield f['seed'], SimpleNamespace(snapshot=(p,f['simulation_time_us'],1_000_000,1_000_000),
                                        ppm=100,seq=f['seq'],status=f['status'])


def run(path):
    checks = 0
    def ck(ok, msg):
        nonlocal checks
        if not ok: raise AssertionError(msg)
        checks += 1
    frames = list(clients(path))
    counts = dict(frames=len(frames), candidates=0, render_cases=0, stale=0,
                  false_visible_receipt_only=0, unsafe_visible=0)
    for seed, c in frames:
        s = freeze(c); m = Mailbox(); m.publish(s)
        ck(m.read() == s, 'publish')
        f = c.snapshot[0]
        counts['candidates'] += len(f['candidates'])
        for delay in (0,10_000,100_000,249_000,250_000,400_000,1_000_000):
            for budget in (0,16_667,50_000):
                at = s.received+delay
                status, age, arr = m.view(budget,lambda:at)
                counts['render_cases'] += 1
                ck(arr.dtype == np.float32 and arr.flags.c_contiguous, 'array')
                if s.oldest is None or f['status'] == 'unavailable_insufficient_fresh_nodes':
                    ck(status == 'unavailable_source' and not arr[-1].any(), 'unavailable')
                    continue
                true_age = s.stamp-s.oldest+delay+budget
                ck(age >= true_age, 'conservative age')
                counts['stale'] += status == 'stale_evidence'
                active = bool(arr[-1].any())
                counts['unsafe_visible'] += active and true_age > TTL
                counts['false_visible_receipt_only'] += bool(s.rows) and delay <= TTL and true_age > TTL
                ck(active == (bool(s.rows) and age <= TTL), 'visibility')
                if active:
                    ck(np.array_equal(arr,np.array(s.rows,dtype=np.float32).T), 'candidate parity')
        # Consumer cannot mutate the published immutable rows through its array.
        arr = render(s,s.received)[2]; arr[:] = 0
        ck(m.read() == s, 'array isolation')
    # Controlled blocked poll, failure, late completion after stop. No sleeps for ordering.
    src = next(c for _,c in frames if c.snapshot[0]['candidates'])
    f, stamp, _, _ = src.snapshot
    class Controlled:
        def __init__(self):
            self.snapshot = None; self.status = 'startup_unknown'; self.seq = -1; self.ppm = 100
            self.enter = [threading.Event() for _ in range(3)]
            self.release = [threading.Event() for _ in range(3)]
            self.i = 0
        def poll(self, address):
            i = self.i; self.i += 1
            self.enter[i].set()
            if not self.release[i].wait(2): raise RuntimeError('test timeout')
            if i == 1:
                self.snapshot = None; self.status = 'transport_unknown'
            else:
                t = now_us(); self.snapshot = (f,stamp,t,t); self.seq = f['seq']; self.status = f['status']
    c = Controlled(); w = Worker(c,('127.0.0.1',1),.001)
    try:
        ck(c.enter[0].wait(1), 'first poll')
        ck(w.mailbox.view()[0] == 'startup_unknown', 'startup during blocked poll')
        c.release[0].set(); ck(c.enter[1].wait(1), 'second poll')
        s = w.mailbox.read(); ck(bool(s.rows), 'first publication')
        ck(w.mailbox.view(clock=lambda:s.received)[0] == 'inferred_candidates', 'fresh')
        ck(w.mailbox.view(clock=lambda:s.received+TTL)[0] == 'stale_evidence', 'expiry during blocked poll')
        c.release[1].set(); ck(c.enter[2].wait(1), 'third poll')
        ck(w.mailbox.view()[0] == 'transport_unknown', 'failure invalidation')
        w.stop(); ck(w.mailbox.view()[0] == 'worker_stopped', 'stop during poll')
        c.release[2].set(); ck(w.join(1), 'join')
        ck(w.mailbox.view()[0] == 'worker_stopped', 'late completion cannot resurrect')
    finally:
        w.stop()
        for e in c.release: e.set()
        w.join(2)
    class Broken:
        def poll(self, address): raise RuntimeError('test worker failure')
    w = Worker(Broken(),('127.0.0.1',1))
    ck(w.join(1) and w.mailbox.view()[0] == 'worker_error', 'unexpected exception clears')
    w.stop()
    ck(counts['unsafe_visible'] == 0, 'no unsafe visible cases')
    return dict(checks=checks,**counts)


if __name__ == '__main__':
    p=argparse.ArgumentParser(); p.add_argument('fixture'); a=p.parse_args()
    print(json.dumps(run(a.fixture),indent=2))
