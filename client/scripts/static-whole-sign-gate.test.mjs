import assert from 'node:assert/strict'
import {createRecognitionEngine} from '../src/recognition/recognitionEngine.js'
const body=[[.5,.3],[.5,.4],[.75,.5],[.25,.5],[.8,.8],[.2,.8],[.6,.3],[.4,.3]]
const hand=Array.from({length:21},(_,i)=>[.55+i*.01,.3,0])
let wholeCalls=0
const engine=createRecognitionEngine(async kind=>{if(kind==='allSigns'){wholeCalls++;return ['NO',.99]}return ['M',.95]},null,15,true)
const emissions=[],displayed=[]
for(let i=0;i<70;i++){
 const offset=i<35?(i%2?.019:-.019):0
 const r=await engine.process({Left:hand.map(([x,y,z])=>[x+offset,y,z])},i*1000/15,body)
 emissions.push(...r.emissions.map(e=>e.label));if(r.dynamic?.stable)displayed.push(r.dynamic.stable)
}
assert.equal(emissions.includes('NO'),false,'Small static-hold jitter must not emit a whole sign even if the model confidently guesses NO')
assert.equal(displayed.includes('NO'),false,'Rejected whole-sign guesses must not appear as the current sign')
assert.equal(wholeCalls,0,'The whole-sign model must require accepted motion before inference')
assert.ok(emissions.includes('M'),'The static letter must still be recognized once the hand settles')
console.log('PASS static-hold jitter cannot invoke or display NO whole-sign predictions; static recovery preserved')
