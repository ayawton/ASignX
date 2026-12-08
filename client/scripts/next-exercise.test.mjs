import assert from 'node:assert/strict'
import {nextExercise} from '../src/data/nextExercise.js'
const session=(id,available=true)=>({id,available})
const path={units:[{lessons:[{id:'l1',sessions:[session('a'),session('b')]},{id:'reading',sessions:[]},{id:'l2',sessions:[session('c')]}]},{lessons:[{id:'l3',sessions:[session('d'),session('locked',false)]}]}]}
assert.equal(nextExercise(path,'a').id,'b')
assert.equal(nextExercise(path,'b').lessonId,'l2')
assert.equal(nextExercise(path,'c').lessonId,'l3')
assert.equal(nextExercise(path,'d'),null)
assert.equal(nextExercise(path,'locked'),null)
assert.equal(nextExercise(path,'missing'),null)
assert.equal(nextExercise({units:[]},'a'),null)
console.log('Next exercise navigation checks passed.')
