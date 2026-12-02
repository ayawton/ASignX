import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeCurriculumAnswer as grade, learnerQuestion } from '../dist/curriculumGrading.js';

test('server choice grading rejects invented options and client correctness claims', () => {
    const q = {id:'q', prompt:'Choose', type:'multiple_choice', options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctOptionId:'b'};
    assert.equal(grade(q,{selectedOptionId:'a'}),false);
    assert.equal(grade(q,{selectedOptionId:'b'}),true);
    assert.throws(()=>grade(q,{selectedOptionId:'invented'}),/invalid_answer/);
    assert.throws(()=>grade(q,{selectedOptionId:'b',correct:true}),/invalid_answer/);
    assert.equal('correctOptionId' in learnerQuestion(q),false);
});
test('matching requires a complete bijection and does not expose pair keys', () => {
    const q={id:'m',prompt:'Match',type:'matching',pairs:[{left:'l1',right:'r2'},{left:'l2',right:'r1'}]};
    assert.equal(grade(q,{pairs:[{left:'l2',right:'r1'},{left:'l1',right:'r2'}]}),true);
    assert.equal(grade(q,{pairs:[{left:'l1',right:'r1'},{left:'l2',right:'r2'}]}),false);
    assert.throws(()=>grade(q,{pairs:[{left:'l1',right:'r1'},{left:'l1',right:'r2'}]}),/invalid_answer/);
    assert.equal('pairs' in learnerQuestion(q),false);
});
test('sequence grades distinct tile instances and rejects duplicates', () => {
    const q={id:'s',prompt:'Arrange',type:'sequencing',orderedItemIds:['h','e','l1','l2','o']};
    assert.equal(grade(q,{orderedItemIds:['h','e','l1','l2','o']}),true);
    assert.equal(grade(q,{orderedItemIds:['o','e','l1','l2','h']}),false);
    assert.throws(()=>grade(q,{orderedItemIds:['h','e','l1','l1','o']}),/invalid_answer/);
    assert.equal('orderedItemIds' in learnerQuestion(q),false);
});
