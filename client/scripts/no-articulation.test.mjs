import assert from 'node:assert/strict'
import { createRecognitionEngine, hasNoArticulation } from '../src/recognition/recognitionEngine.js'

const body = [[.5,.3],[.5,.4],[.75,.5],[.25,.5],[.8,.8],[.2,.8],[.6,.3],[.4,.3]]
const hand = Array.from({length:21}, (_, i) => [.3+i*.005,.25+(i%4)*.008,0])
hand[4] = [.3,.3,0]
hand[8] = [.4,.3,0]
hand[12] = [.4,.32,0]
function sample(i, close, side = 0) {
 const points = hand.map(p => [...p])
 const amount = Math.min(i, 18) / 18
 if (close) for (const tip of [8,12]) points[tip][0] -= amount*.08
 // Large rigid entry motion is enough to trigger the whole-sign model.
 for (const p of points) p[1] += Math.min(i,18)*.04
 return {time:i*1000/15, hands:side ? [null,points] : [points,null]}
}
for (const side of [0,1]) {
 assert.equal(hasNoArticulation(Array.from({length:25},(_,i)=>sample(i,false,side))),false)
 assert.equal(hasNoArticulation(Array.from({length:25},(_,i)=>sample(i,true,side))),true)
}
for (const close of [false,true]) {
 const engine = createRecognitionEngine(async kind => kind==='static' ? ['N',.98] : ['NO',.99],null,15,true)
 const emitted = [], shown = []
 for (let i=0;i<65;i++) {
  const s = sample(i,close)
  const r = await engine.process({Left:s.hands[0]},s.time,body)
  emitted.push(...r.emissions.map(e=>e.label))
  if(r.dynamic?.stable) shown.push(r.dynamic.stable)
 }
 assert.equal(emitted.includes('NO'),close,'NO needs finger closure, including after the entry settles')
 assert.equal(shown.includes('NO'),close,'Rejected NO must not be displayed')
 if (!close) assert.ok(emitted.includes('N'),'Held N recovers after entry')
}
console.log('PASS translated N rejected as NO; finger closure accepted on either hand')
