import assert from 'node:assert/strict'
import {liveOutputProcessing} from '../src/data/liveOutputProcessing.js'
const empty={pendingText:'',sentenceWords:[]},waiting={response:null,failed:false},done={response:{result:{}},failed:false},failed={response:null,failed:true}
assert.equal(liveOutputProcessing(empty,waiting,waiting),null,'idle is not processing')
assert.equal(liveOutputProcessing({...empty,pendingText:'HI'},waiting,waiting),'word')
assert.equal(liveOutputProcessing({...empty,pendingText:'HI'},done,waiting),null,'completed word response stops spinner')
assert.equal(liveOutputProcessing({...empty,pendingText:'HI'},failed,waiting),null,'failed word worker stops spinner')
const sentence={pendingText:'',sentenceWords:[{text:'HI'}]}
assert.equal(liveOutputProcessing(sentence,waiting,waiting),'sentence')
assert.equal(liveOutputProcessing(sentence,waiting,done),null)
assert.equal(liveOutputProcessing(sentence,waiting,failed),null)
assert.equal(liveOutputProcessing({...sentence,pendingText:'A'},done,waiting),null,'sentence worker is disabled while letters are pending')
assert.equal(liveOutputProcessing(sentence,waiting,{response:{error:'unavailable'},failed:false}),null,'error responses do not spin indefinitely')
console.log('PASS live word/sentence processing, idle, failure, response and disabled sentence states')
