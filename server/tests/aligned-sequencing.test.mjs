import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gradeCurriculumAnswer,learnerQuestion} from '../dist/curriculumGrading.js';
import {validateCurriculumRevision} from '../dist/curriculumValidation.js';
import {parseCourseStructure} from '../dist/courseStructureImport.js';
const imageId='00000000-0000-4000-8000-000000000010',signId='00000000-0000-4000-8000-000000000020';
const image={imageId,imagePath:`signs/${signId}/${imageId}.png`};
function question(mode){
 const letters=['B','O','O','K'],keys=['z','a','b','c'];
 return {id:'question',type:'sequencing',mode,prompt:'Build BOOK',xpValue:2,
  items:letters.map((label,i)=>({id:keys[i],label,...(mode==='letters_to_signs'?i===0?image:{videoPath:`signs/${label}.mp4`}:{})})),
  references:letters.map((label,i)=>({id:'ref'+i,label,...(mode==='signs_to_letters'?i===0?image:{videoPath:`signs/${label}.mp4`}:{})})),orderedItemIds:keys};
}
test('aligned sequences grade repeated letters interchangeably while rejecting invented or reused tiles',()=>{
 for(const mode of ['signs_to_letters','letters_to_signs']){
  const q=question(mode);validateCurriculumRevision([q]);
  assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['z','b','a','c']}),true);
  assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['c','a','b','z']}),false);
  for(const ids of [['z','a','a','c'],['z','a','b','foreign'],['z','a','b']])assert.throws(()=>gradeCurriculumAnswer(q,{orderedItemIds:ids}),/invalid_answer/);
  assert.throws(()=>gradeCurriculumAnswer(q,{orderedItemIds:q.orderedItemIds,correct:true}),/invalid_answer/);
  const publicQ=learnerQuestion(q);assert.ok(!('orderedItemIds' in publicQ));assert.deepEqual(publicQ.itemIds,['a','b','c','z']);
  assert.deepEqual(publicQ.items.map(i=>i.id),publicQ.itemIds,'private authoring array order does not leak the key');
  assert.ok((mode==='letters_to_signs'?publicQ.items:publicQ.references).every(i=>/^Sign \d+$/.test(i.label)),'media labels conceal sign meanings');
 }
});
test('separated repeated letters match the visible references in either tile order',()=>{
 const q=question('letters_to_signs');
 q.items=[{id:'h',label:'H',videoPath:'h.mp4'},{id:'e1',label:'E',videoPath:'e.mp4'},{id:'l1',label:'L',videoPath:'l.mp4'},{id:'o',label:'O',videoPath:'o.mp4'},{id:'l2',label:'L',videoPath:'l.mp4'},{id:'e2',label:'E',videoPath:'e.mp4'}];
 q.references=['H','E','L','L','O','E'].map((label,i)=>({id:`ref${i}`,label}));
 q.orderedItemIds=['h','e1','l1','l2','o','e2'];
 validateCurriculumRevision([q]);
 assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['h','e2','l2','l1','o','e1']}),true);
 assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['h','e2','l2','o','l1','e1']}),false);
});
test('move up/down video ordering accepts repeated signs swapped between nonadjacent positions',()=>{
 const q={id:'move',type:'sequencing',mode:'free_order',prompt:'Arrange HELLO',
  items:[{id:'h',label:'Video 1',videoPath:'h.mp4'},{id:'e',label:'Video 2',videoPath:'e.mp4'},
   {id:'l1',label:'Video 3',videoPath:'l.mp4'},{id:'o',label:'Video 4',videoPath:'o.mp4'},
   {id:'l2',label:'Video 5',videoPath:'l.mp4'}],orderedItemIds:['h','e','l1','l2','o']};
 validateCurriculumRevision([q]);
 assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['h','e','l2','l1','o']}),true);
 assert.equal(gradeCurriculumAnswer(q,{orderedItemIds:['h','e','l2','o','l1']}),false);
 assert.throws(()=>gradeCurriculumAnswer(q,{orderedItemIds:['h','e','l1','l1','o']}),/invalid_answer/);
 const distinct={...q,items:q.items.map(i=>i.id==='l2'?{...i,videoPath:'different-l.mp4'}:i)};
 assert.equal(gradeCurriculumAnswer(distinct,{orderedItemIds:['h','e','l2','l1','o']}),false);
});
test('aligned validation rejects mismatched references, malformed image bindings and invalid presentation modes',()=>{
 const q=question('letters_to_signs');
 for(const bad of [{...q,references:q.references.slice(1)},{...q,mode:'unknown'},{...q,references:q.references.map((r,i)=>i? r:{...r,label:'A'})},
  {...q,items:q.items.map((r,i)=>i?r:{...r,imageId:'invalid'})}, {...q,items:q.items.map((r,i)=>i?r:{...r,videoPath:'also.mp4'})}])assert.throws(()=>validateCurriculumRevision([bad]),/invalid_revision/);
 const old={id:'old',type:'sequencing',prompt:'Order',items:[{id:'a',label:'A',videoPath:'a.mp4'},{id:'b',label:'B',videoPath:'b.mp4'}],orderedItemIds:['a','b']};
 validateCurriculumRevision([old]);assert.equal(gradeCurriculumAnswer(old,{orderedItemIds:['a','b']}),true);
});
test('text syntax supports both aligned modes with one reference per tile and mixed image/video signs',()=>{
 const prefix='Course: Trial\nUnit: One\nLesson: Learn\nContent: Material\nExercise: Practise\n';
 const text=prefix+'Question: sequencing | Match\nMode: signs_to_letters\nReference: image: A #1\nReference: video: B\nItem: text: B\nItem: text: A\nOrder: 2, 1';
 const q=parseCourseStructure(text).units[0].lessons[0].exercises[0].questions[0];assert.equal(q.mode,'signs_to_letters');assert.equal(q.references[0].kind,'image');
 const inverse=prefix+'Question: sequencing | Build AB\nMode: letters_to_signs\nReference: text: A\nReference: text: B\nItem: video: B\nItem: image: A #1\nOrder: 2, 1';assert.equal(parseCourseStructure(inverse).units[0].lessons[0].exercises[0].questions[0].mode,'letters_to_signs');
 for(const bad of [text.replace('Reference: video: B\n',''),text.replace('Mode: signs_to_letters\n',''),text.replace('Mode: signs_to_letters','Mode: surprise'),inverse.replace('Reference: text: A','Reference: text: AB')])assert.throws(()=>parseCourseStructure(bad),/Line \d+/);
});
