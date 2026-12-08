import assert from 'node:assert/strict'
import {transitionAuthForm} from '../src/data/authTransition.js'

let finish,options,keyframes
const calls=[],controller=new AbortController()
const form={animate(frames,settings){keyframes=frames;options=settings;return {finished:new Promise(resolve=>{finish=resolve}),cancel(){}}}}
const to='/register?next=%2Fdashboard%2Flearn'
const pending=transitionAuthForm({form,to,signal:controller.signal,reducedMotion:false,navigate:path=>calls.push(path),beforeNavigate:p=>calls.push(p)})
assert.equal(calls.length,0,'Navigation waits until the old form finishes leaving')
assert.equal(options.duration,140);assert.equal(keyframes[1].transform,'translateX(-12px)')
finish();await pending
assert.deepEqual(calls,[{path:'/register',direction:1,animate:true},to],'Safe return query stays intact')

let cancelled=false,rejectAnimation
const abort=new AbortController(),late=[]
const interrupted=transitionAuthForm({form:{animate(){return {finished:new Promise((_r,reject)=>{rejectAnimation=reject}),cancel(){cancelled=true;rejectAnimation(Error('cancelled'))}}}},to:'/login',signal:abort.signal,navigate:path=>late.push(path)})
abort.abort();await interrupted
assert.equal(cancelled,true);assert.deepEqual(late,[],'Unmount cannot cause late navigation')

const immediate=[]
await transitionAuthForm({form:{animate(){throw Error('Reduced motion must not animate')}},to:'/login',signal:new AbortController().signal,reducedMotion:true,navigate:p=>immediate.push(p)})
await transitionAuthForm({form:{},to:'/register',signal:new AbortController().signal,navigate:p=>immediate.push(p)})
assert.deepEqual(immediate,['/login','/register'],'Reduced motion and unsupported browsers retain navigation')
console.log('PASS auth transition ordering, preserved return destinations, cancellation, reduced motion and browser fallback')
