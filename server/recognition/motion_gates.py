"""Motion evidence gates corresponding to the browser recognizer."""
import numpy as np

def segments(samples, side):
    result, current = [], []
    for sample in samples:
        if sample['hands'][side] is None or (current and sample['time']-current[-1]['time'] > 200):
            if current:
                result.append(current)
            current = []
        if sample['hands'][side] is not None:
            current.append(sample)
    if current:
        result.append(current)
    return result

def median(values):
    return sorted(values)[len(values)//2]

def accepted_motion(samples):
    for side in range(2):
        for part in segments(samples, side):
            if len(part) < 5:
                continue
            scale = median([np.linalg.norm(s['hands'][side][5,:2]-s['hands'][side][17,:2]) for s in part])
            if scale <= 1e-5:
                continue
            tips = np.array([s['hands'][side][[0,4,8,12,16,20],:2] for s in part])
            smooth = np.median(np.stack([tips[:-2],tips[1:-1],tips[2:]]),axis=0)
            excursion = np.linalg.norm(np.quantile(smooth,.95,axis=0)-np.quantile(smooth,.05,axis=0),axis=1).max()/scale
            times = np.array([s['time'] for s in part[1:-1]])/1000
            dt = np.diff(times)
            speeds = np.linalg.norm(np.diff(smooth,axis=0),axis=2).max(axis=1)/scale/np.maximum(dt,1e-9)
            if excursion >= .35 and dt[speeds >= .3].sum() >= .12:
                return True
    return False

def accepts_dynamic(label, samples):
    if label not in ('J','NO'):
        return True
    for side in range(2):
        for part in segments(samples,side):
            if len(part) < 7:
                continue
            if label == 'NO':
                apertures = []
                for s in part:
                    p = s['hands'][side]
                    scale = np.linalg.norm(p[5]-p[17])
                    if scale <= 1e-5:
                        break
                    apertures.append([np.linalg.norm(p[4]-p[i])/scale for i in (8,12)])
                if len(apertures) != len(part):
                    continue
                smooth = np.array([np.median(apertures[i:i+3],axis=0) for i in range(len(part)-2)])
                for start in range(len(smooth)-2):
                    for end in range(start+2,len(smooth)):
                        if part[end+1]['time']-part[start+1]['time'] >= 120 and np.all(smooth[start]-smooth[end] >= .2):
                            return True
            else:
                if part[-1]['time']-part[0]['time'] < 250:
                    continue
                scale = median([np.linalg.norm(s['hands'][side][5,:2]-s['hands'][side][17,:2]) for s in part])
                tips = np.array([s['hands'][side][20,:2] for s in part])
                tips = np.median(np.stack([tips[:-2],tips[1:-1],tips[2:]]),axis=0)
                delta = tips[-1]-tips[0]
                chord = np.linalg.norm(delta)
                if scale <= 1e-5 or chord < scale*.2:
                    continue
                rel = tips-tips[0]
                bend = np.abs(delta[0]*rel[:,1]-delta[1]*rel[:,0]).max()/chord
                if bend >= scale*.2 and accepted_motion(part):
                    return True
    return False
