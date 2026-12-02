import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCurriculumRevision as validate } from '../dist/curriculumValidation.js';
test('start rejects incomplete media interactions and malformed private keys',()=>{
 const choice={id:'q',prompt:'Choose',type:'multiple_choice',options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctOptionId:'a'};
 validate([choice]);
 assert.throws(()=>validate([{...choice,correctOptionId:'invented'}]),/invalid_revision/);
 assert.throws(()=>validate([choice,choice]),/invalid_revision/);
 const sequence={id:'s',prompt:'Arrange',type:'sequencing',orderedItemIds:['a','b'],items:[{id:'a',label:'A'},{id:'b',label:'B'}]};
 assert.throws(()=>validate([sequence]),/invalid_revision/);
 validate([{...sequence,promptVideoPath:'approved/fingerspelling.mp4'}]);
 assert.throws(()=>validate([{id:'f',prompt:'Spell',type:'fingerspelling',target:'JAZZ'}]),/invalid_revision/);
});
