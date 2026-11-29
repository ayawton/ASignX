import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shuffled } from '../dist/exerciseOrder.js';
test('shuffle preserves exercise identities and XP without mutating the source',()=>{
 const items=[{id:'a',xp:3},{id:'b',xp:4},{id:'c',xp:5}];
 const result=shuffled(items,()=>0);
 assert.deepEqual(result.map(q=>q.id),['b','c','a']);
 assert.deepEqual(items.map(q=>q.id),['a','b','c']);
 assert.equal(result.reduce((sum,q)=>sum+q.xp,0),12);
 assert.deepEqual(shuffled([]),[]);
});
