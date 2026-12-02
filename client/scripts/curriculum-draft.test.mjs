import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newCurriculumQuestion,moveCurriculumItem} from '../src/data/curriculumDraft.js'
test('question creation uses stable independent identities and shared choice formats',()=>{
 let id=0;const uuid=()=>`id-${++id}`
 const boolean=newCurriculumQuestion('boolean',uuid)
 assert.equal(boolean.type,'multiple_choice')
 assert.deepEqual(boolean.options.map(o=>o.text),['True','False'])
 const matching=newCurriculumQuestion('matching',uuid)
 assert.equal(new Set(matching.items.map(i=>i.id)).size,4)
 const sequence=newCurriculumQuestion('sequencing',uuid)
 const original=[...sequence.orderedItemIds]
 const moved=moveCurriculumItem(original,0,1)
 assert.equal(moved[1],original[0])
 assert.deepEqual(sequence.orderedItemIds,original)
 assert.deepEqual([...moved].sort(),[...original].sort())
 assert.equal(moveCurriculumItem(original,0,-1),original)
})
