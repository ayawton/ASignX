import assert from 'node:assert/strict'
import {signedSignVideo} from '../src/data/signVideo.js'
const calls=[]
let fail=false
const storage={from:bucket=>({createSignedUrl:async path=>{calls.push([bucket,path]);return fail&&bucket==='sign-videos'?{error:Error('not copied')}:{data:{signedUrl:bucket+'/'+path}}}})}
assert.equal(await signedSignVideo(storage,'signs/a.mp4'),'sign-videos/signs/a.mp4')
fail=true;assert.equal(await signedSignVideo(storage,'signs/a.mp4'),'learning-media/signs/a.mp4')
assert.deepEqual(calls.slice(-2).map(c=>c[0]),['sign-videos','learning-media'])
await signedSignVideo(storage,'signs/a.mp4',true);assert.equal(calls.at(-1)[0],'learning-media')
await assert.rejects(signedSignVideo({from:()=>({createSignedUrl:async()=>({error:Error('unavailable')})})},'missing'),/unavailable/)
console.log('PASS clearly named video storage, preserved paths, legacy playback fallback and missing-media failure')
