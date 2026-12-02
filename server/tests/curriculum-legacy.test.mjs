import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importLegacyRun } from '../dist/curriculumLegacy.js';

const q=(id,correct)=>({id,xpValue:3,answer:correct===null?null:{id:'answer-'+id,correct,payloadDigest:'digest-'+id}});
test('active legacy mapping retains correct answers and appends mistakes without regrading',()=>{
    const input=[q('a',false),q('b',true),q('c',null),q('d',false)];
    const imported=importLegacyRun(input,false);
    assert.deepEqual(imported.state.queue,['c','a','d']);
    assert.deepEqual(imported.state.resolved,['b']);
    assert.equal(imported.state.events.length,3);
    assert.equal(imported.state.feedback,null);
    assert.deepEqual(imported.frozenQuestionXp,input.map(q=>({questionId:q.id,amount:3})));
    assert.deepEqual(importLegacyRun(input,false),imported,'mapping is deterministic');
});
test('completed legacy history remains complete even with wrong responses',()=>{
    const imported=importLegacyRun([q('a',false),q('b',true)],true);
    assert.equal(imported.state.completed,true);
    assert.deepEqual(imported.state.queue,[]);
    assert.equal(imported.state.events[0].correct,false);
});
test('material-only and inconsistent legacy rows require explicit reconciliation',()=>{
    assert.throws(()=>importLegacyRun([],true),/material_only/);
    assert.throws(()=>importLegacyRun([q('a',true)],false),/unfinalized/);
    assert.throws(()=>importLegacyRun([q('a',false),q('a',null)],false),/invalid_legacy/);
});
