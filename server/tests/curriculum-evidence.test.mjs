import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CurriculumEvidence,appendObservedLetter } from '../dist/curriculumEvidence.js';
test('private captures bind owner, question occurrence and lifetime',()=>{
 let now=0;const captures=new CurriculumEvidence(()=>now);
 const scope={userId:'u',runId:'r',questionId:'q',version:2};
 const id=captures.capture(scope,'PLEASE',0.95);
 assert.equal(captures.grade(id,scope,'HELLO'),false);
 assert.equal(captures.grade(id,scope,'PLEASE'),true);
 for(const field of ['userId','runId','questionId','version'])assert.throws(()=>captures.grade(id,{...scope,[field]:'other'},'PLEASE'),/invalid_evidence/);
 assert.throws(()=>captures.capture(scope,'HELLO',0.2),/invalid_evidence/);
 now=60001;assert.throws(()=>captures.grade(id,scope,'PLEASE'),/invalid_evidence/);
});
test('observed fingerspelling keeps wrong letters and requires repeated-letter release',()=>{
 let state={word:'',released:true};
 for(const letter of ['H','E','L','L'])state=appendObservedLetter(state,letter,false);
 assert.equal(state.word,'HEL');
 state=appendObservedLetter(state,null,true);
 state=appendObservedLetter(state,'L',false);
 state=appendObservedLetter(state,'X',false);
 assert.equal(state.word,'HELLX');
 assert.deepEqual(appendObservedLetter(state,'J',false),state);
});
