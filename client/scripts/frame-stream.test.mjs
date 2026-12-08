import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { createFrameStream } from '../src/recognition/frameStream.js'
import { createBrowserFrameStream, selectPrediction, videoAspectScale } from '../src/recognition/browserFrameStream.js'
import { bodyFeatures, bodyFrameVisible, bodySequence } from '../src/recognition/bodyFeatures.js'
import { createRecognitionEngine, staticFeatures } from '../src/recognition/recognitionEngine.js'

const id = 'a'.repeat(43)
const empty = { hands: [], readings: [], emissions: [], dynamic: null, moving: false }
function setup(override = {}) {
 const calls = [], states = [], results = [], queue = []
 let timestamp = 1000
 const video = { readyState: 4, paused: false, currentTime: 1, videoWidth: 1920, videoHeight: 1080 }
 const canvas = { getContext: () => ({ drawImage: target => assert.equal(target, video) }), toBlob: done => done(new Blob(['jpeg'], { type: 'image/jpeg' })) }
 const fetcher = async (url, options) => {
  calls.push({ url, options })
  if (override.fetcher) return override.fetcher(url, options)
  return Response.json(url.endsWith('/sessions') ? { session_id: id } : empty)
 }
 const stream = createFrameStream(video, { onState: (...args) => states.push(args), onResult: data => results.push(data), fetcher, canvasFactory: () => canvas, schedule: (fn, delay) => { const item = { fn, delay }; queue.push(item); return item }, cancel: item => { if (item) item.cancelled = true }, clock: () => timestamp += 100, visible: () => true })
 return { calls, states, results, video, canvas, queue, stream }
}
const test = setup()
await test.stream.start()
assert.equal(test.states.at(-1)[0], 'ready')
await test.queue.shift().fn()
assert.equal(test.results.length, 1)
assert.equal(test.canvas.width, 640); assert.equal(test.canvas.height, 360)
const request = test.calls.find(call => call.url.endsWith('/frames'))
assert.equal(request.options.headers['Content-Type'], 'image/jpeg')
assert.ok(request.options.body instanceof Blob, 'Only JPEG frames are uploaded')
assert.ok(!('Authorization' in request.options.headers), 'Internal service credentials never reach the browser')
test.stream.clear(); test.video.currentTime++
await test.queue.shift().fn()
assert.ok(test.calls.some(call => call.url.endsWith('/reset')))
test.stream.stop()
assert.equal(test.calls.at(-1).options.method, 'DELETE')
assert.ok(test.queue.at(-1).cancelled)
console.log('PASS JPEG resizing, session creation, reset, cleanup and same-origin transport')

let completeFrame
const pending = setup({ fetcher: async url => url.endsWith('/frames') ? new Promise(resolve => { completeFrame = resolve }) : Response.json({ session_id: id }) })
await pending.stream.start()
const inFlight = pending.queue.shift().fn()
for (let i = 0; i < 10 && !completeFrame; i++) await Promise.resolve()
assert.equal(pending.queue.length, 1, 'Capture continues while inference is in flight')
pending.video.currentTime++; await pending.queue.shift().fn()
pending.video.currentTime++; await pending.queue.shift().fn()
assert.equal(pending.calls.filter(call => call.url.endsWith('/frames')).length, 1, 'Only one inference request runs at a time')
pending.stream.clear()
completeFrame(Response.json({ ...empty, emissions: [{ label: 'A' }] }))
await inFlight
assert.equal(pending.results.length, 0, 'Clearing discards in-flight results')
pending.stream.stop()

const failure = setup({ fetcher: async () => Response.json({ error: 'Recognition is not permitted.' }, { status: 403 }) })
await failure.stream.start()
assert.equal(failure.states.at(-1)[0], 'error')
assert.equal(failure.queue.length, 0)
const busy = setup({ fetcher: async url => url.endsWith('/frames') ? Response.json({ error: 'Busy' }, { status: 429 }) : Response.json({ session_id: id }) })
await busy.stream.start(); await busy.queue.shift().fn()
assert.equal(busy.states.at(-1)[0], 'waiting'); assert.equal(busy.queue.at(-1).delay, 250)
busy.stream.stop()
const invalid = setup(); invalid.canvas.toBlob = done => done(null)
await invalid.stream.start(); await invalid.queue.shift().fn()
assert.equal(invalid.states.at(-1)[0], 'error')
assert.equal(invalid.calls.at(-1).options.method, 'DELETE')
console.log('PASS backpressure, stale-result rejection, busy retry, server failures and capture errors')

async function scheduled(t, minimum, maximum = Infinity) {
 const index = t.queue.findIndex(item => !item.cancelled && item.delay >= minimum && item.delay <= maximum)
 assert.ok(index >= 0, `Expected scheduled work between ${minimum} and ${maximum}ms`)
 await t.queue.splice(index, 1)[0].fn()
 for(let i=0;i<40;i++)await Promise.resolve()
}
for(const kind of ['503','network','timeout']) {
 let requests=0
 const t=setup({fetcher:async url=>{
  if(url.endsWith('/frames')&&++requests===1){
   if(kind==='network')throw new TypeError('Failed to fetch')
   if(kind==='timeout')throw new DOMException('Timed out','AbortError')
   return Response.json({error:'Temporarily unavailable'},{status:503})
  }
  return Response.json(url.endsWith('/sessions')?{session_id:id}:empty)
 }})
 await t.stream.start();await scheduled(t,0,100)
 assert.equal(t.states.at(-1)[0],'waiting')
 t.video.currentTime++;await scheduled(t,0,100);await scheduled(t,500)
 assert.equal(t.states.at(-1)[0],'ready',`${kind} recovers without restarting the camera`)
 assert.equal(t.results.length,1);assert.ok(!t.calls.some(c=>c.options.method==='DELETE'))
 t.stream.stop()
}
let unavailableFrames=0
const persistent=setup({fetcher:async url=>{
 if(url.endsWith('/frames')){unavailableFrames++;return Response.json({error:'Service unavailable'},{status:503})}
 return Response.json({session_id:id})
}})
await persistent.stream.start();await scheduled(persistent,0,100)
for(let i=0;i<3;i++){persistent.video.currentTime++;await scheduled(persistent,0,100);await scheduled(persistent,500)}
assert.equal(unavailableFrames,4);assert.equal(persistent.states.at(-1)[0],'error','persistent outages stop after three retries')
let opens=0,expiredFrames=0
const expired=setup({fetcher:async(url,options)=>{
 if(options.method==='DELETE')return new Response(null,{status:204})
 if(url.endsWith('/sessions'))return Response.json({session_id:++opens===1?id:'b'.repeat(43)})
 if(++expiredFrames===1)return Response.json({error:'Camera session expired.'},{status:404})
 return Response.json({label:'A'})
}})
await expired.stream.start();await scheduled(expired,0,100)
assert.equal(expired.results.at(-1).sessionReset,true,'expired-session candidates are cleared')
expired.video.currentTime++;await scheduled(expired,0,100);await scheduled(expired,500)
assert.equal(opens,2);assert.equal(expired.results.at(-1).label,'A')
assert.ok(expired.calls.some(c=>c.url.includes('b'.repeat(43))&&c.url.endsWith('/frames')))
expired.stream.stop()
let startupCalls=0
const startup=setup({fetcher:async url=>{
 if(url.endsWith('/sessions')&&++startupCalls===1)return Response.json({error:'Starting up'},{status:503})
 return Response.json(url.endsWith('/sessions')?{session_id:id}:empty)
}})
await startup.stream.start();assert.equal(startup.states.at(-1)[0],'waiting')
await scheduled(startup,500);assert.equal(startup.states.at(-1)[0],'ready');startup.stream.stop()
const stopped=setup({fetcher:async()=>Response.json({error:'Starting up'},{status:503})})
await stopped.stream.start();stopped.stream.stop()
assert.ok(stopped.queue.every(item=>item.cancelled),'stopping cancels reconnection and capture timers')
console.log('PASS temporary service/network/timeout recovery, bounded retries, expired sessions, startup recovery and stop cleanup')

for(const persistentFailure of [false,true]) {
 let time=0,calls=0,resets=0,closed=0
 const queue=[],states=[],results=[]
 const video={readyState:4,paused:false,currentTime:1}
 const stream=createBrowserFrameStream(video,{
  onState:state=>states.push(state),onResult:value=>results.push(value),
  recognizerFactory:async()=>({reset(){resets++},close(){closed++},async process(){if(++calls===1||persistentFailure)throw Error('bad frame');return empty}}),
  schedule:(fn,delay)=>{const item={fn,delay};queue.push(item);return item},cancel:item=>{if(item)item.cancelled=true},clock:()=>time+=100,visible:()=>true,
 })
 await stream.start();await queue.shift().fn();assert.equal(states.at(-1),'waiting');assert.equal(closed,0)
 video.currentTime++;await queue.shift().fn()
 if(persistentFailure){for(let i=0;i<2;i++){video.currentTime++;await queue.shift().fn()}assert.equal(states.at(-1),'error');assert.equal(closed,1)}
 else {assert.equal(states.at(-1),'ready');assert.equal(results.length,1);assert.equal(resets,0,'recovery preserves held-letter suppression');stream.stop();assert.equal(closed,1)}
}
console.log('PASS browser bad-frame recovery, held-letter state preservation, bounded failures and recognizer cleanup')

let releaseFirst
let frames = 0
const latest = setup({ fetcher: async url => {
 if (url.endsWith('/frames') && ++frames === 1) return new Promise(resolve => { releaseFirst = resolve })
 return Response.json(url.endsWith('/sessions') ? { session_id: id } : empty)
} })
await latest.stream.start()
const first = latest.queue.shift().fn()
for (let i = 0; i < 10 && !releaseFirst; i++) await Promise.resolve()
latest.video.currentTime++; await latest.queue.shift().fn()
latest.video.currentTime++; await latest.queue.shift().fn()
releaseFirst(Response.json(empty)); await first
for (let i = 0; i < 20; i++) await Promise.resolve()
const timestamps = latest.calls.filter(call => call.url.endsWith('/frames')).map(call => Number(call.options.headers['X-Frame-Timestamp']))
assert.deepEqual(timestamps, [1100, 1300], 'Intermediate waiting frames are replaced with the newest capture')
latest.stream.stop()

console.log('PASS latest-frame replacement')

const browserAssets = new Map([
 ['sign_classifier_canonical.onnx', 'asignx/sign_classifier_canonical.onnx'],
 ['sequence_classifier.onnx', 'asignx/sequence_classifier.onnx'],
 ['hand_landmarker.task', 'mediapipe/hand_landmarker.task'],
])
assert.deepEqual((await readdir(new URL('../public/recognition/', import.meta.url))).sort(),
 [...browserAssets.keys(), 'sign_classifier_canonical.json', 'sequence_classifier.json',
  'sequence_body_v3.json', 'sequence_body_v3.onnx', 'face_landmarker.task', 'pose_landmarker_lite.task'].sort())
for (const [name, source] of browserAssets) {
 const browser = await readFile(new URL('../public/recognition/' + name, import.meta.url))
 const server = await readFile(new URL('../../server/private/models/' + source, import.meta.url))
 assert.deepEqual(browser, server, name + ' matches the server model')
}
console.log('PASS browser recognition assets match the existing models')

const allSignsAsset = name => readFile(new URL('../public/recognition/sequence_body_v3.' + name, import.meta.url))
const metadata = JSON.parse(await allSignsAsset('json'))
assert.deepEqual(metadata.input_shape, ['batch_size', 30, 180])
assert.equal(createHash('sha256').update(await allSignsAsset('onnx')).digest('hex'), metadata.onnx_sha256)
const body = [[.5, .3], [.5, .4], [.75, .5], [.25, .5], [.8, .8], [.2, .8], [.6, .3], [.4, .3]]
const hand = Array.from({ length: 21 }, (_, i) => [.55 + i * .01, .3, 0])
const row = bodyFeatures([hand, null], body)
assert.ok(bodyFrameVisible(row))
assert.deepEqual(Array.from(row.slice(132, 138)), [.5, 0, 1, -.5, 0, 1])
assert.ok(Math.abs(row[156] + .25) < 1e-6)
assert.equal(row[158], 1)
assert.equal(row[170], 0)
assert.equal(bodySequence([row, row, ...Array(4).fill(null), ...Array(8).fill(row)], 30), null)
const engine = createRecognitionEngine(async (kind, input) => {
 if (kind === 'allSigns') {
  assert.equal(input.length, 30 * 180)
  return ['THANK YOU', .95]
 }
 return [null, 0]
}, null, 15, true)
for (const interval of [1000 / 15, 140]) {
 engine.reset()
 const emissions = []
 for (let i = 0; i < 40; i++) {
  const points = hand.map(([x, y, z]) => [x + .2 * Math.sin(i), y, z])
  const result = await engine.process({ Left: points }, i * interval, body)
  emissions.push(...result.emissions)
 }
 assert.deepEqual(emissions.map(item => item.label), ['THANK YOU'])
}
console.log('PASS extended input layout, tracking gaps and whole-sign emission')

// Brief 3-frame whole-sign flicker during static transitions must not emit THANK YOU
let flickerCount = 0
const transitionEngine = createRecognitionEngine(async kind => {
 if (kind === 'allSigns') return flickerCount++ < 3 ? ['THANK YOU', .93] : [null, 0]
 return ['M', .95]
}, null, 15, true)
const transitionEmissions = []
for (let i = 0; i < 30; i++) {
 const points = hand.map(([x, y, z]) => [x + (i < 13 ? .2 * Math.sin(i) : 0), y, z])
 const result = await transitionEngine.process({ Left: points }, i * (1000 / 15), body)
 transitionEmissions.push(...result.emissions.map(item => item.label))
}
assert.equal(transitionEmissions.includes('THANK YOU'), false, 'Brief transition flickers must not emit whole signs')
assert.equal(transitionEmissions.includes('M'), true, 'Static letter still emits after transition')
console.log('PASS automatic suppression of brief dynamic transition flickers during static signing')

// Static hold before a dynamic gesture must trim stale pre-roll instead of keeping 2s of stillness
let sawTrimmedMotion = false
const prerollEngine = createRecognitionEngine(async (kind, input) => {
 if (kind === 'allSigns') {
  const firstStep = input.slice(0, 180)
  const lastStep = input.slice(29 * 180, 30 * 180)
  const wristShift = Math.hypot(lastStep[144] - firstStep[144], lastStep[145] - firstStep[145])
  if (wristShift > 0.5 && firstStep[144] > 0) sawTrimmedMotion = true
  return ['THANK YOU', .95]
 }
 return ['M', .95]
}, null, 15, true)
const staleHand = hand.map(([x, y, z]) => [x - 0.35, y, z])
for (let i = 0; i < 24; i++) {
 await prerollEngine.process({ Left: i < 10 ? staleHand : hand }, i * (1000 / 15), body)
}
const prerollEmissions = []
for (let i = 24; i < 40; i++) {
 const moved = hand.map(([x, y, z]) => [x, y + 0.07 * (i - 24), z])
 const result = await prerollEngine.process({ Left: moved }, i * (1000 / 15), body)
 prerollEmissions.push(...result.emissions.map(item => item.label))
}
assert.equal(sawTrimmedMotion, true, 'Dynamic window trims stale static pre-roll so movement spans the 30 steps')
assert.equal(prerollEmissions.includes('THANK YOU'), true, 'Dynamic gesture emits cleanly after a static hold')
console.log('PASS active-motion pre-roll trimming for dynamic gestures')

// Completed-take evaluation emits a crisp gesture once the hand settles, even without 4 mid-gesture frames >= 0.8
let sawCompletedTake = false
const completedEngine = createRecognitionEngine(async (kind, input) => {
 if (kind === 'allSigns') {
  const firstY = input[145]
  const lastY = input[29 * 180 + 145]
  if (lastY - firstY > 0.8) {
   sawCompletedTake = true
   return ['THANK YOU', .91]
  }
  return [null, 0]
 }
 return [null, 0]
}, null, 15, true)
const completedEmissions = []
for (let i = 0; i < 12; i++) {
 const moved = hand.map(([x, y, z]) => [x, y + 0.05 * i, z])
 const r = await completedEngine.process({ Left: moved }, i * (1000 / 15), body)
 completedEmissions.push(...r.emissions.map(e => e.label))
}
const endPose = hand.map(([x, y, z]) => [x, y + 0.05 * 11, z])
for (let i = 12; i < 18; i++) {
 const r = await completedEngine.process({ Left: endPose }, i * (1000 / 15), body)
 completedEmissions.push(...r.emissions.map(e => e.label))
}
assert.equal(sawCompletedTake, true)
assert.deepEqual(completedEmissions, ['THANK YOU'], 'Completed-take evaluation emits once on settle')
console.log('PASS completed-take dynamic emission and MotionAcceptance')

// Post-whole-sign static cooldown prevents HELP from emitting trailing A while settling
const helpCooldownEngine = createRecognitionEngine(async kind => {
 if (kind === 'allSigns') return ['HELP', .96]
 return ['A', .95]
}, null, 15, true)
const helpEmissions = []
for (let i = 0; i < 12; i++) {
 const moved = hand.map(([x, y, z]) => [x, y + 0.05 * i, z])
 const r = await helpCooldownEngine.process({ Left: moved }, i * (1000 / 15), body)
 helpEmissions.push(...r.emissions.map(e => e.label))
}
const helpEndPose = hand.map(([x, y, z]) => [x, y + 0.05 * 11, z])
for (let i = 12; i < 20; i++) {
 const r = await helpCooldownEngine.process({ Left: helpEndPose }, i * (1000 / 15), body)
 helpEmissions.push(...r.emissions.map(e => e.label))
}
assert.deepEqual(helpEmissions, ['HELP'], 'Trailing A-fist settle right after HELP must not emit A')
for (let i = 20; i < 35; i++) {
 const r = await helpCooldownEngine.process({ Left: helpEndPose }, i * (1000 / 15), body)
 helpEmissions.push(...r.emissions.map(e => e.label))
}
assert.deepEqual(helpEmissions, ['HELP', 'A'], 'Intentional static letter emits normally after cooldown')
console.log('PASS post-whole-sign static cooldown suppresses trailing handshape artifacts')

// Recognition engine preserves per-letter confidence and runner-up alternatives on static readings & emissions
let staticFrames = 0
const altEngine = createRecognitionEngine(async kind => {
 if (kind === 'static') {
  staticFrames++
  return ['A', 0.62, [{ label: 'S', confidence: 0.34 }]]
 }
 return [null, 0]
}, null, 15, false)
let altEmission = null
let altReading = null
for (let i = 0; i < 10; i++) {
 const r = await altEngine.process({ Left: hand }, i * (1000 / 15), body)
 if (!altReading && r.readings.length) altReading = r.readings[0]
 if (r.emissions.length) altEmission = r.emissions[0]
}
assert.ok(staticFrames >= 4)
assert.deepEqual(altReading?.alternatives, [{ label: 'S', confidence: 0.34 }])
assert.equal(altEmission?.label, 'A')
assert.equal(altEmission?.confidence, 0.62)
assert.deepEqual(altEmission?.alternatives, [{ label: 'S', confidence: 0.34 }])
console.log('PASS recognition engine forwards static letter alternatives and confidence')

// Aspect-ratio correction maps 4:3, 16:9, and 9:16 cameras into identical 4:3 static hand geometry
assert.equal(videoAspectScale({ videoWidth: 640, videoHeight: 480 }), 1)
assert.ok(Math.abs(videoAspectScale({ videoWidth: 1280, videoHeight: 720 }) - 4 / 3) < 1e-6)
assert.ok(Math.abs(videoAspectScale({ videoWidth: 720, videoHeight: 1280 }) - 27 / 64) < 1e-6)
assert.equal(videoAspectScale({ videoWidth: 0, videoHeight: 0 }), 1)
const base4x3 = Array.from({ length: 21 }, (_, i) => [0.2 + i * 0.015, 0.3 + i * 0.01, -0.005 * i])
const expected4x3 = staticFeatures(base4x3, 'Right', 'left_x_reflection_v1', 1)
for (const [w, h] of [[1280, 720], [720, 1280]]) {
 const scale = videoAspectScale({ videoWidth: w, videoHeight: h })
 const distorted = base4x3.map(([x, y, z]) => [x / scale, y, z / scale])
 const restored = staticFeatures(distorted, 'Right', 'left_x_reflection_v1', scale)
 for (let i = 0; i < expected4x3.length; i++) {
  assert.ok(Math.abs(restored[i] - expected4x3[i]) < 1e-5, `Mismatch at ${i} for ${w}x${h}`)
 }
}
console.log('PASS 4:3 static aspect-ratio correction across 4:3, 16:9, and 9:16 cameras')

// Metadata-driven OOD cosine gate and BACKGROUND filtering
const baseMeta = { labels: ['A', 'B', 'BACKGROUND'] }
assert.equal(selectPrediction([5, 0, 0], baseMeta, 'static')[0], 'A')
assert.equal(selectPrediction([0, 0, 5], baseMeta, 'static')[0], null)
const gatedMeta = { labels: ['A', 'B', 'BACKGROUND'], cosine_scale: 16, min_cosine: 0.9 }
assert.equal(selectPrediction([15.0, 0, 0], gatedMeta, 'static')[0], 'A')
assert.equal(selectPrediction([13.5, 0, 0], gatedMeta, 'static')[0], null, 'Low cosine score rejected even with high softmax confidence')
const [gatedLabel, , gatedAlts] = selectPrediction([15.0, 12.5, 13.0], gatedMeta, 'static')
assert.equal(gatedLabel, 'A')
assert.equal(gatedAlts[0]?.label, 'B', 'BACKGROUND is never suggested as a runner-up alternative')
console.log('PASS metadata-driven cosine gate and BACKGROUND filtering')

// Upper-body-distance normal-speed dynamic signs trigger motion without triggering on static jitter
const distantHand = Array.from({ length: 21 }, (_, i) => [.55 + i * .005, .45, 0])
const distantEngine = createRecognitionEngine(async kind => {
 if (kind === 'allSigns') return ['PLEASE', .92]
 return ['B', .95]
}, null, 15, true)
const distantEmissions = []
for (let i = 0; i < 12; i++) {
 // Gentle 0.014/frame (~0.21 frame-widths/sec, well below old 0.45 threshold)
 const moved = distantHand.map(([x, y, z]) => [x + 0.014 * i, y, z])
 const r = await distantEngine.process({ Left: moved }, i * (1000 / 15), body)
 distantEmissions.push(...r.emissions.map(e => e.label))
}
const distantEnd = distantHand.map(([x, y, z]) => [x + 0.014 * 11, y, z])
for (let i = 12; i < 18; i++) {
 const r = await distantEngine.process({ Left: distantEnd }, i * (1000 / 15), body)
 distantEmissions.push(...r.emissions.map(e => e.label))
}
assert.equal(distantEmissions.includes('PLEASE'), true, 'Normal-speed upper-body dynamic sign must trigger motion and emit')
assert.equal(distantEmissions.includes('B'), false, 'Static letter must stay suppressed during gentle dynamic sign')

// Stationary upper-body hand with realistic MediaPipe jitter stays static
const jitterEngine = createRecognitionEngine(async kind => {
 if (kind === 'allSigns') return ['PLEASE', .92]
 return ['B', .95]
}, null, 15, true)
const jitterEmissions = []
for (let i = 0; i < 10; i++) {
 const dx = (i % 2 === 0 ? 1 : -1) * 0.0015
 const jittered = distantHand.map(([x, y, z]) => [x + dx, y - dx, z])
 const r = await jitterEngine.process({ Left: jittered }, i * (1000 / 15), body)
 jitterEmissions.push(...r.emissions.map(e => e.label))
}
assert.deepEqual(jitterEmissions, ['B'], 'Stationary hand jitter must not trigger false motion')

// Dynamic sign still evaluates and emits when the hand exits the frame right after finishing
let exitEvalCalls = 0
const exitEngine = createRecognitionEngine(async (kind, input) => {
 if (kind === 'allSigns') {
  exitEvalCalls++
  const firstY = input[145]
  const lastY = input[29 * 180 + 145]
  return lastY - firstY > 0.3 ? ['HELLO', .93] : [null, 0]
 }
 return [null, 0]
}, null, 15, true)
const exitEmissions = []
let exitDynamic = null
for (let i = 0; i < 10; i++) {
 const moved = distantHand.map(([x, y, z]) => [x, y + 0.02 * i, z])
 const r = await exitEngine.process({ Left: moved }, i * (1000 / 15), body)
 exitEmissions.push(...r.emissions.map(e => e.label))
}
const exitResult = await exitEngine.process({}, 10 * (1000 / 15), body)
exitEmissions.push(...exitResult.emissions.map(e => e.label))
exitDynamic = exitResult.dynamic
assert.ok(exitEvalCalls > 0)
assert.deepEqual(exitEmissions, ['HELLO'], 'Hand exiting frame after dynamic sign must still evaluate and emit')
assert.equal(exitDynamic?.stable, 'HELLO')

// Crisp 400ms gesture passes bodySequence
const crispRows = Array.from({ length: 7 }, () => row)
const crispTimes = crispRows.map((_, i) => i * (400 / 6))
assert.ok(bodySequence(crispRows, 30, crispTimes) instanceof Float32Array, 'Crisp 400ms dynamic gesture passes bodySequence')
console.log('PASS upper-body motion sensitivity, jitter immunity, hand-exit evaluation, and crisp duration')
