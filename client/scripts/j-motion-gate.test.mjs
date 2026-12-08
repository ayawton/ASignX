import assert from 'node:assert/strict'
import {createRecognitionEngine} from '../src/recognition/recognitionEngine.js'
const hand=Array.from({length:21},(_,i)=>[.3+i*.005,.25+(i%4)*.008,0])
const body=[[.5,.3],[.5,.4],[.75,.5],[.25,.5],[.8,.8],[.2,.8],[.6,.3],[.4,.3]]
async function run(allSigns,curve){const engine=createRecognitionEngine(async kind=>kind==='static'?['I',.98]:['J',.99],null,15,allSigns),emitted=[],shown=[];for(let i=0;i<65;i++){const n=Math.min(i,22),x=curve&&n>11?-.10*(n-11):0,y=.10*(curve?Math.min(n,11):n);const r=await engine.process({Left:hand.map(([a,b,z])=>[a+x,b+y,z])},i*1000/15,allSigns?body:undefined);emitted.push(...r.emissions.map(e=>e.label));if(r.dynamic?.stable)shown.push(r.dynamic.stable)}return{emitted,shown}}
for(const allSigns of [false,true]){const r=await run(allSigns,false);assert.ok(!r.emitted.includes('J')&&!r.shown.includes('J'),'Straight movement into I must not be accepted as a J stroke');assert.ok(r.emitted.includes('I'),'Held I must recover after movement ends');const j=await run(allSigns,true);assert.ok(j.emitted.includes('J'),'A clear down-and-hook trajectory can still be recognized as J')}
console.log('PASS held I and straight entry rejected as J; curved J remains available in both models')

