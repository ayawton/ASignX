import assert from 'node:assert/strict'
import { createBrowserFrameStream } from '../src/recognition/browserFrameStream.js'

const queue = [], overlays = [], predictions = []
const video = { readyState: 4, paused: false, currentTime: 1 }
const landmarks = [{ handedness: 'Right', points: [[0.25, 0.75]] }]
let publish, finish
const stream = createBrowserFrameStream(video, {
 onState() {}, onLandmarks: value => overlays.push(value), onResult: value => predictions.push(value),
 recognizerFactory: async ({ onLandmarks }) => {
  publish = onLandmarks
  return { reset() {}, close() {}, process() {
   publish(landmarks)
   return new Promise(resolve => { finish = resolve })
  } }
 },
 schedule: fn => { queue.push(fn); return fn }, cancel() {}, clock: () => 1000, visible: () => true,
})
await stream.start()
const processing = queue.shift()()
assert.deepEqual(overlays, [landmarks], 'Tracking reaches the overlay while classification is still running')
assert.equal(predictions.length, 0)
finish({ landmarks, emissions: [] })
await processing
assert.equal(predictions.length, 1)
stream.setPaused(true)
publish(landmarks)
assert.equal(overlays.length, 1, 'Paused tracking cannot update the overlay')
stream.stop()
publish(landmarks)
assert.equal(overlays.length, 1, 'Stopped camera callbacks are ignored')
console.log('PASS early landmark delivery and paused/stopped overlay isolation')
