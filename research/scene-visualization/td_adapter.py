"""Pure NumPy instancing adapter for synthetic scene replay, not a .toe project."""
from pathlib import Path
import numpy as np
from scene_replay import Latest, line_for, unpack


def instance_channels(view):
    """Rows: tx, ty, tz, sx, sy, sz, heuristic_score, active; float32.

    Unit cube instances are clipped to nominal room bounds. Unknown, stale and
    explicitly empty support all disable instances, but remain distinct in view.
    No alteration to the underlying replay snapshot.
    """
    scene = view['scene']
    if view['status'] != 'fresh' or scene is None or not scene[2]:
        return np.zeros((8, 1), dtype=np.float32)
    pts = np.asarray(scene[2], dtype=np.float64)
    xyz = pts[:, :3]
    lo = np.maximum(xyz - .175, [0, 0, -10])
    hi = np.minimum(xyz + .175, [10, 2.8, 0])
    extent = hi - lo
    return np.ascontiguousarray(np.vstack(((lo+hi).T/2, extent.T,
                                           pts[:, 3], np.ones(len(pts)))), dtype=np.float32)


if __name__ == '__main__':
    frame, pts = unpack(Path(__file__).with_name('frame.ndjson').read_bytes())
    latest = Latest()
    assert instance_channels(latest.view()).shape == (8, 1)
    assert not instance_channels(latest.view())[7, 0]
    latest.begin()
    latest.accept(line_for(frame))
    arr = instance_channels(latest.view())
    assert arr.shape == (8, 500) and arr.dtype == np.float32 and arr.flags.c_contiguous
    assert np.allclose(arr[6], [p[3] for p in pts]) and np.all(arr[7] == 1)
    assert np.all(arr[:3]-arr[3:6]/2 >= np.array([0, 0, -10])[:, None]-1e-6)
    assert np.all(arr[:3]+arr[3:6]/2 <= np.array([10, 2.8, 0])[:, None]+1e-6)
    assert np.all(arr[3:6] <= .35+1e-6) and np.all(arr[3:6] > 0)
    latest.accept(line_for(dict(frame, seq=frame['seq']+1, columns=[[28,28,128,1000]])))
    edge = instance_channels(latest.view())
    assert np.allclose(edge[:6,0], [9.9, 2.625, -9.9, .2, .35, .2])
    latest.end()
    assert latest.view()['status'] == 'stale' and not instance_channels(latest.view())[7,0]
    latest.begin()
    latest.accept(line_for(dict(frame, seq=0, columns=[])))
    assert latest.view()['status'] == 'fresh' and not instance_channels(latest.view())[7,0]
    print('PASS: 500 instances, score preservation, bounds, edge clipping, unknown/stale/empty visibility')
