import { bodyFeatures, bodyFrameVisible, bodySequence } from './bodyFeatures.js'

const sides = ['Left', 'Right']
const windowSize = 30
const trackedTips = [0, 4, 8, 12, 16, 20]
const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]))
const distance2d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const radius = points => Math.max(...points.map(point => distance(point, points[0])))
const medianOf = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const quantile = (values, q) => {
 const sorted = [...values].sort((a, b) => a - b)
 const pos = (sorted.length - 1) * q
 const lo = Math.floor(pos)
 const hi = Math.ceil(pos)
 return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo])
}

function hasAcceptedMotion(samples, minExcursion = .35, minMotionSeconds = .12, minSpeed = .3) {
 for (let side = 0; side < 2; side++) {
  const segments = []
  let current = []
  for (const sample of samples) {
   const points = sample.hands[side]
   if (!points) {
    if (current.length) segments.push(current)
    current = []
    continue
   }
   if (current.length && sample.time - current.at(-1).time > 200) {
    segments.push(current)
    current = []
   }
   current.push({ time: sample.time, points })
  }
  if (current.length) segments.push(current)
  for (const segment of segments) {
   if (segment.length < 5) continue
   const scale = medianOf(segment.map(entry => distance2d(entry.points[5], entry.points[17])))
   if (!(scale > 1e-5) || !Number.isFinite(scale)) continue
   const smooth = []
   for (let i = 1; i < segment.length - 1; i++) {
    smooth.push({
     time: segment[i].time,
     tips: trackedTips.map(idx => [
      medianOf([segment[i - 1].points[idx][0], segment[i].points[idx][0], segment[i + 1].points[idx][0]]),
      medianOf([segment[i - 1].points[idx][1], segment[i].points[idx][1], segment[i + 1].points[idx][1]]),
     ]),
    })
   }
   let excursion = 0
   for (let j = 0; j < trackedTips.length; j++) {
    const xs = smooth.map(item => item.tips[j][0])
    const ys = smooth.map(item => item.tips[j][1])
    excursion = Math.max(excursion, Math.hypot(quantile(xs, .95) - quantile(xs, .05), quantile(ys, .95) - quantile(ys, .05)) / scale)
   }
   let duration = 0
   for (let i = 1; i < smooth.length; i++) {
    const dt = (smooth[i].time - smooth[i - 1].time) / 1000
    if (dt <= 0) continue
    let maxSpeed = 0
    for (let j = 0; j < trackedTips.length; j++) {
     maxSpeed = Math.max(maxSpeed, distance2d(smooth[i].tips[j], smooth[i - 1].tips[j]) / scale / dt)
    }
    if (maxSpeed >= minSpeed) duration += dt
   }
   if (excursion >= minExcursion && duration >= minMotionSeconds) return true
  }
 }
 return false
}

// J requires a curved little-finger stroke, not just a translated I handshape.
export function hasJStroke(samples) {
 for (let side = 0; side < 2; side++) {
  let segment = []
  const segments = []
  for (const sample of samples) {
   if (!sample.hands[side] || (segment.length && sample.time - segment.at(-1).time > 200)) {
    if (segment.length) segments.push(segment)
    segment = []
   }
   if (sample.hands[side]) segment.push(sample)
  }
  if (segment.length) segments.push(segment)
  for (const part of segments) {
   if (part.length < 7 || part.at(-1).time - part[0].time < 250) continue
   const scale = medianOf(part.map(s => distance2d(s.hands[side][5], s.hands[side][17])))
   if (!(scale > 1e-5)) continue
   const tips = part.slice(1, -1).map((s, i) => [0, 1].map(axis => medianOf([
    part[i].hands[side][20][axis], s.hands[side][20][axis], part[i + 2].hands[side][20][axis],
   ])))
   const start = tips[0], end = tips.at(-1)
   const dx = end[0] - start[0], dy = end[1] - start[1], chord = Math.hypot(dx, dy)
   if (chord < scale * .2) continue
   const bend = Math.max(...tips.map(p => Math.abs(dx * (p[1] - start[1]) - dy * (p[0] - start[0])) / chord))
   if (bend >= scale * .2 && hasAcceptedMotion(part)) return true
  }
 }
 return false
}

// Translation alone cannot distinguish a held N from the closing motion of NO.
export function hasNoArticulation(samples) {
 for (let side = 0; side < 2; side++) {
  let segment = []
  const segments = []
  for (const sample of samples) {
   if (!sample.hands[side] || (segment.length && sample.time - segment.at(-1).time > 200)) {
    if (segment.length) segments.push(segment)
    segment = []
   }
   if (sample.hands[side]) segment.push(sample)
  }
  if (segment.length) segments.push(segment)
  for (const part of segments) {
   if (part.length < 7) continue
   const apertures = part.map(sample => {
    const p = sample.hands[side]
    const scale = distance(p[5], p[17])
    return scale > 1e-5 ? [8, 12].map(tip => distance(p[4], p[tip]) / scale) : null
   })
   if (apertures.some(value => !value)) continue
   const smooth = apertures.slice(1, -1).map((_, i) => [0, 1].map(finger =>
    medianOf(apertures.slice(i, i + 3).map(value => value[finger]))))
   // Both index and middle fingertips must approach the thumb over time.
   for (let start = 0; start < smooth.length - 2; start++) {
    for (let end = start + 2; end < smooth.length; end++) {
     if (part[end + 1].time - part[start + 1].time < 120) continue
     if ([0, 1].every(finger => smooth[start][finger] - smooth[end][finger] >= .2)) return true
    }
   }
  }
 }
 return false
}

function acceptsDynamic(label, samples) {
 return label === 'J' ? hasJStroke(samples) : label === 'NO' ? hasNoArticulation(samples) : true
}

export function sequenceFeatures(frames) {
 if (frames.length < 15 || frames.filter(frame => frame.some(Boolean)).length < frames.length / 2) return null
 const filled = frames.map(frame => [...frame])
 for (let hand = 0; hand < 2; hand++) {
  const known = frames.flatMap((frame, i) => frame[hand] ? [i] : [])
  if (!known.length) continue
  let gap = 0
  let next = 0
  for (let i = 0; i < frames.length; i++) {
   gap = frames[i][hand] ? 0 : gap + 1
   if (gap > 3) return null
   while (next < known.length && known[next] < i) next++
   const before = known[Math.max(0, next - 1)]
   const after = known[Math.min(next, known.length - 1)]
   const weight = before === after ? 0 : (i - before) / (after - before)
   filled[i][hand] ??= frames[before][hand].map((point, p) =>
    point.map((value, axis) => value + weight * (frames[after][hand][p][axis] - value)))
  }
 }
 const hands = filled.flat().filter(Boolean)
 const origin = hands[0][0]
 const radii = hands.map(radius).filter(value => value > 1e-8).sort((a, b) => a - b)
 if (!radii.length) return null
 const scale = (radii[Math.floor((radii.length - 1) / 2)] + radii[Math.floor(radii.length / 2)]) / 2
 const values = new Float32Array(windowSize * 126)
 filled.forEach((frame, i) => frame.forEach((points, hand) => {
  if (!points) return
  const offset = (windowSize - filled.length + i) * 126 + hand * 63
  points.forEach((point, p) => point.forEach((value, axis) => {
   values[offset + p * 3 + axis] = (value - origin[axis]) / scale
  }))
 }))
 return values
}

function stabilizer(required) {
 let candidate, count = 0, emitted, missingSince
 return (label, timestamp, minRequired = required) => {
  if (!label) {
   candidate = null
   count = 0
   missingSince ??= timestamp
  }
  if (missingSince != null && timestamp - missingSince >= 250) emitted = null
  if (!label) return [null, null]
  missingSince = null
  count = candidate === label ? count + 1 : 1
  candidate = label
  const stable = count >= minRequired ? label : null
  if (!stable || stable === emitted) return [stable, null]
  emitted = stable
  return [stable, emitted]
 }
}

export function staticFeatures(points, side, staticMode, aspectScale = 1) {
 const scaleX = Number.isFinite(aspectScale) && aspectScale > 0 ? aspectScale : 1
 const scaled = scaleX === 1 ? points : points.map(([x, y, z]) => [x * scaleX, y, z * scaleX])
 const scale = radius(scaled)
 if (!(scale > 1e-8) || !Number.isFinite(scale)) return null
 return Float32Array.from(scaled.flatMap(point => point.map((value, axis) =>
  (value - scaled[0][axis]) / scale * (axis === 0 && side === 'Left' && staticMode === 'left_x_reflection_v1' ? -1 : 1))))
}

export function createRecognitionEngine(predict, staticMode, samplingFps, allSigns = false) {
 const interval = 1000 / samplingFps
 const motionThreshold = allSigns ? .015 : .045
 let stable, motion, frames, bodyFrames, nextSample, lastMotion, motionStart, takeEvaluated, emittedInTake, suppressStaticUntil, dynamic, stabilizeMotion
 function reset() {
  stable = sides.map(() => stabilizer(5))
  motion = sides.map(() => [])
  frames = []
  bodyFrames = []
  nextSample = null
  lastMotion = -Infinity
  motionStart = null
  takeEvaluated = false
  emittedInTake = false
  suppressStaticUntil = -Infinity
  dynamic = null
  stabilizeMotion = stabilizer(3)
 }
 reset()
 function isMoving(history, points, timestamp) {
  if (history.length && timestamp - history.at(-1).time > 500) history.length = 0
  const tips = trackedTips.map(i => points[i])
  const palm = distance2d(points[5], points[17])
  const handRadius = radius(points)
  const scale = palm > 1e-5 && Number.isFinite(palm) ? palm : (handRadius > 1e-5 && Number.isFinite(handRadius) ? handRadius * 0.5 : 0)
  history.push({ time: timestamp, tips, scale })
  while (history.length > 2 && timestamp - history[0].time > 7000 / 30) history.shift()
  if (history.length < 2) return false
  const dt = (timestamp - history[0].time) / 1000
  if (dt <= 0) return false
  const travel = history.slice(1).reduce((sum, sample, i) =>
   sum + sample.tips.reduce((total, tip, j) => total + distance(tip, history[i].tips[j]), 0) / 6, 0)
  if (travel / (30 * dt) >= motionThreshold) return true
  if (!allSigns) return false
  const scales = history.map(sample => sample.scale).filter(value => value > 1e-5)
  if (!scales.length) return false
  const medianScale = medianOf(scales)
  const first = history[0].tips
  const last = history.at(-1).tips
  let maxNetSpeed = 0
  for (let j = 0; j < trackedTips.length; j++) {
   maxNetSpeed = Math.max(maxNetSpeed, distance2d(last[j], first[j]) / medianScale / dt)
  }
  return maxNetSpeed >= 1.15
 }
 function append(frame) {
  frames.push(frame)
  if (frames.length > windowSize) frames.shift()
  nextSample += interval
 }
 return {
  reset,
  async process(detected, timestamp, body, aspectScale = 1) {
   const frame = sides.map(side => detected[side] ?? null)
   const readings = [], emissions = []
   let anyMoving = false
   for (const [i, side] of sides.entries()) {
    const points = frame[i]
    const features = points && staticFeatures(points, side, staticMode, aspectScale)
    if (!features) {
     frame[i] = null
     motion[i].length = 0
     stable[i](null, timestamp)
     continue
    }
    const moving = isMoving(motion[i], points, timestamp)
    if (moving) {
     lastMotion = timestamp
     anyMoving = true
    }
    const [label, confidence, alternatives] = await predict('static', features)
    readings.push({ hand: side, label: moving ? null : label, confidence, ...(alternatives?.length ? { alternatives } : {}) })
   }
   async function evaluateTake(samples) {
    if (!hasAcceptedMotion(samples)) return [null, 0]
    const features = bodySequence(samples.map(sample => sample.features), windowSize, samples.map(sample => sample.time))
    if (!features) return [null, 0]
    const [predicted, confidence] = await predict('allSigns', features)
    return [acceptsDynamic(predicted, samples) ? predicted : null, confidence]
   }
   const bodyFrame = allSigns && bodyFeatures(frame, body)
   const visible = bodyFrameVisible(bodyFrame)
   const active = readings.length > 0 && timestamp - lastMotion <= (visible ? 650 : 350)
   if (allSigns) {
    if (timestamp - (bodyFrames.at(-1)?.time ?? timestamp) > 400) bodyFrames = []
    if (anyMoving && (motionStart == null || (takeEvaluated && !emittedInTake))) {
     motionStart = timestamp - 200
     takeEvaluated = false
     emittedInTake = false
    } else if (anyMoving) {
     takeEvaluated = false
    }
    bodyFrames.push({ time: timestamp, features: bodyFrame, hands: frame })
    const windowCutoff = timestamp - (motionStart != null ? 4000 : interval * windowSize)
    const cutoff = motionStart != null ? Math.max(windowCutoff, motionStart) : windowCutoff
    while (bodyFrames.length && bodyFrames[0].time < cutoff) bodyFrames.shift()
   }
   let completedEmitted = false
   const handExited = readings.length === 0
   const completedReady = allSigns && motionStart != null && !takeEvaluated && !emittedInTake &&
    (handExited || (!anyMoving && timestamp - lastMotion >= 150))
   nextSample ??= timestamp
   const sampled = timestamp + 1e-5 >= nextSample
   if (completedReady && (sampled || handExited)) {
    takeEvaluated = true
    const takeFrames = bodyFrames.filter(sample => sample.time <= lastMotion + 100)
    let [label, confidence] = await evaluateTake(takeFrames)
    if (!label && takeFrames.length >= 10 && takeFrames.at(-1).time - takeFrames[0].time > 1600) {
     const recentFrames = takeFrames.filter(sample => sample.time >= lastMotion - 1300)
     if (recentFrames.length >= 5) [label, confidence] = await evaluateTake(recentFrames)
    }
    if (label) {
     emittedInTake = true
     completedEmitted = true
     dynamic = { hand: 'Motion', label, confidence, stable: label }
     emissions.push({ hand: 'Motion', label, confidence })
     if (label.length > 1) {
      suppressStaticUntil = timestamp + 500
      stable.forEach(fn => fn(null, timestamp))
     }
    }
   }
   if (sampled) {
    if (timestamp - nextSample > interval * 3) {
     frames = []
     nextSample = timestamp
    }
    while (timestamp - nextSample >= interval - 1e-5) append([null, null])
    append(frame)
    if (!emittedInTake) {
     // Static-hold jitter can open the low-threshold tracking window; it must not
     // invoke whole-sign inference without the same motion evidence as a completed take.
     const extended = active && visible && hasAcceptedMotion(bodyFrames) && bodySequence(bodyFrames.map(sample => sample.features), windowSize,
      bodyFrames.map(sample => sample.time))
     const handSamples = frames.map((hands, i) => ({ hands, time: timestamp - (frames.length - 1 - i) * interval }))
     const legacy = active && !visible && hasAcceptedMotion(handSamples) && sequenceFeatures(frames)
     const [predicted, confidence] = extended ? await predict('allSigns', extended) :
      legacy ? await predict('sequence', legacy) : [null, 0]
     const label = acceptsDynamic(predicted, extended ? bodyFrames : handSamples) ? predicted : null
     const [steady, emitted] = stabilizeMotion(label, timestamp, label && label.length > 1 ? 4 : 3)
     dynamic = active ? { hand: 'Motion', label, confidence, stable: steady } : null
     if (emitted) {
      emittedInTake = true
      emissions.push({ hand: 'Motion', label: emitted, confidence })
      if (emitted.length > 1) {
       suppressStaticUntil = timestamp + 500
       stable.forEach(fn => fn(null, timestamp))
      }
     }
    }
   }
   if (allSigns && !active) {
    motionStart = null
    takeEvaluated = false
    emittedInTake = false
   }
   let staticStable = false
   const suppressStatic = active || timestamp < suppressStaticUntil
   for (const reading of readings) {
    const [steady, emitted] = stable[sides.indexOf(reading.hand)](suppressStatic ? null : reading.label, timestamp)
    reading.stable = steady
    if (steady) staticStable = true
    if (emitted) emissions.push({ hand: reading.hand, label: emitted, confidence: reading.confidence, ...(reading.alternatives?.length ? { alternatives: reading.alternatives } : {}) })
   }
   if (staticStable) stabilizeMotion(null, timestamp)
   return {
    hands: readings.map(({ hand }) => ({ handedness: hand })),
    allSigns, bodyVisible: visible,
    readings, emissions, dynamic: active || completedEmitted ? dynamic : null, moving: active,
   }
  },
 }
}
