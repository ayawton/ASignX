"""Body model feature contract, matching client/recognition/bodyFeatures.js."""
import numpy as np

def body_landmarks(pose, face):
    body = [None] * 8
    for slot, index in [(0, 0), (2, 11), (3, 12), (4, 13), (5, 14)]:
        if pose and pose[index].visibility >= .5 and pose[index].presence >= .5:
            body[slot] = np.array([pose[index].x, pose[index].y])
    for slot, index in [(1, 152), (6, 127), (7, 356)]:
        if face:
            body[slot] = np.array([face[index].x, face[index].y])
    return body

def body_features(hands, body):
    row = np.zeros(180, np.float32)
    wrists = [None, None]
    for slot, points in enumerate(hands):
        if points is None:
            continue
        centered = points - points[0]
        radius = np.linalg.norm(centered, axis=1).max()
        if not np.isfinite(radius) or radius <= 1e-8:
            continue
        row[slot*63:(slot+1)*63] = (centered/radius).flatten()
        wrists[slot] = points[0]
    left, right = body[2:4]
    if left is None or right is None:
        return row
    width = np.linalg.norm(left-right)
    if not np.isfinite(width) or width < 1e-5:
        return row
    center = (left+right)/2
    def write(offset, point, origin, scale):
        if point is not None and np.isfinite(point[:2]).all():
            row[offset:offset+3] = [*(point[:2]-origin[:2])/scale, 1]
    for index, point in enumerate([*body[:6], *wrists, *body[6:8]]):
        write(126+index*3, point, center, width)
    if not row[152] or not row[155]:
        return row
    head_width = np.linalg.norm(body[6]-body[7])
    if head_width < 1e-5:
        row[150:156] = 0
        return row
    for slot, wrist in enumerate(wrists):
        if wrist is not None:
            for index, temple in enumerate(body[6:8]):
                write(156+slot*12+index*6, wrist, temple, head_width)
                write(159+slot*12+index*6, hands[slot][8], temple, head_width)
    return row

def visible(row):
    return bool(row[134] and row[137] and (row[146] or row[149]) and row[152] and row[155])

def body_sequence(rows, timestamps, length=30):
    known = [i for i, row in enumerate(rows) if visible(row)]
    if not known:
        return None
    first, last = known[0], known[-1]
    if last-first+1 < 5 or timestamps[last]-timestamps[first] < 350:
        return None
    rows, timestamps = rows[first:last+1], timestamps[first:last+1]
    gap = count = 0
    for row in rows:
        if visible(row):
            count += 1
            gap = 0
        else:
            gap += 1
            if gap > 3:
                return None
    if count/len(rows) < .65:
        return None
    out = np.zeros((length, 180), np.float32)
    for index, time in enumerate(np.linspace(timestamps[0], timestamps[-1], length)):
        high = min(int(np.searchsorted(timestamps, time)), len(rows)-1)
        low = high if timestamps[high] == time else high-1
        weight = 0 if high == low else (time-timestamps[low])/(timestamps[high]-timestamps[low])
        a, b = rows[low], rows[high]
        for start in [0, 63]:
            if a[start:start+63].any() and b[start:start+63].any():
                out[index,start:start+63] = a[start:start+63]+weight*(b[start:start+63]-a[start:start+63])
        for start in range(126, 180, 3):
            if a[start+2] and b[start+2]:
                out[index,start:start+2] = a[start:start+2]+weight*(b[start:start+2]-a[start:start+2])
                out[index,start+2] = 1
    return out
