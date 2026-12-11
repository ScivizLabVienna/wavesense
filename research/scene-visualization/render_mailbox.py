"""Latest-only render mailbox for pinned synthetic replay; not live RF."""
from dataclasses import dataclass
import threading
import time
import numpy as np

TTL = 300_000
CHANNELS = ('tx', 'ty', 'tz', 'score', 'mask', 'active')


def now_us():
    return time.monotonic_ns() // 1000


@dataclass(frozen=True)
class Snapshot:
    status: str
    seq: int
    oldest: int | None = None
    stamp: int | None = None
    sent: int | None = None
    received: int | None = None
    ppm: int | None = None
    rows: tuple = ()


def freeze(client):
    """Called only by the owner of replay_session.Latest, after poll returns."""
    if client.snapshot is None:
        return Snapshot(client.status, client.seq)
    f, stamp, sent, received = client.snapshot
    rows = tuple((c['p'][0], c['p'][2], -c['p'][1], c['pursuit_score'],
                  c['possible_input_mask'], 1) for c in f['candidates'])
    oldest = min((e['oldest_us'] for e in f['evidence']), default=None)
    return Snapshot(f['status'], f['seq'], oldest, stamp, sent, received, client.ppm, rows)


class Mailbox:
    def __init__(self):
        self._lock = threading.Lock()
        self._value = Snapshot('startup_unknown', -1)
        self._closed = False

    def publish(self, value):
        with self._lock:
            if not self._closed:
                self._value = value

    def close(self):
        with self._lock:
            self._closed = True
            self._value = Snapshot('worker_stopped', self._value.seq)

    def read(self):
        with self._lock:
            return self._value

    def view(self, render_budget_us=0, clock=now_us):
        # Read before sampling the render clock; never wait for network I/O.
        return render(self.read(), clock(), render_budget_us)


def render(s, at, budget=0):
    if type(at) is not int or at < 0 or type(budget) is not int or budget < 0:
        raise ValueError('render clock/budget')
    blank = np.zeros((len(CHANNELS), 1), dtype=np.float32)
    if s.received is None:
        return s.status, None, blank
    if s.ppm is None or at < s.received:
        return 'unknown_clock', None, blank
    if s.status == 'unavailable_insufficient_fresh_nodes':
        return 'unavailable_source', None, blank
    age = ((s.stamp-s.oldest+at-s.sent+2)*1_000_000 +
           (1_000_000-s.ppm)-1)//(1_000_000-s.ppm) + budget
    if age > TTL:
        return 'stale_evidence', age, blank
    if not s.rows:
        return 'valid_reconstruction_no_candidates', age, blank
    return 'inferred_candidates', age, np.ascontiguousarray(np.array(s.rows, dtype=np.float32).T)


class Worker:
    """One client, one poll thread, one slot. Create a new client to rearm."""
    def __init__(self, client, address, interval=.05):
        if interval <= 0 or address[0] != '127.0.0.1':
            raise ValueError('poll interval/address')
        self.mailbox = Mailbox()
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self._run, args=(client,address,interval), daemon=True)
        self.thread.start()

    def _run(self, client, address, interval):
        try:
            while not self.stop_event.is_set():
                client.poll(address)
                self.mailbox.publish(freeze(client))
                self.stop_event.wait(interval)
        except Exception:
            self.mailbox.publish(Snapshot('worker_error', -1))

    def stop(self):
        # Immediate invalidation even if an in-flight poll has not returned.
        self.mailbox.close()
        self.stop_event.set()

    def join(self, timeout=None):
        self.thread.join(timeout)
        return not self.thread.is_alive()
