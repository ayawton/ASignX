import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCurriculumClient } from '../src/data/curriculumClient.js'

test('guest validation rejection clears an old pending answer but preserves guest progress and other identities',async()=>{
 const rows=new Map(),storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}
 const run={id:'r',version:1,question:{id:'q'}}
 let mode='lost'
 const request=async()=>{if(mode==='lost')throw Error('lost reply');if(mode==='invalid')throw Object.assign(Error('Friendly message'),{code:'invalid_answer'});return {ok:true}}
 const client=createCurriculumClient({request,identity:'guest-a',storage,uuid:()=>crypto.randomUUID()})
 rows.set('asignx:curriculum-player:guest-a:lesson','r')
 rows.set('asignx:curriculum-pending:guest-b:answer:r','untouched')
 await assert.rejects(client.answer(run,{orderedItemIds:['bad']}))
 assert.ok(client.pendingAnswer('r'))
 mode='invalid';await assert.rejects(client.retryAnswer('r'),e=>e.answerRejected===true)
 assert.equal(client.pendingAnswer('r'),null)
 assert.equal(rows.get('asignx:curriculum-player:guest-a:lesson'),'r')
 assert.equal(rows.get('asignx:curriculum-pending:guest-b:answer:r'),'untouched')
 mode='ok';await client.answer(run,{orderedItemIds:['a']})
})
test('lost reply keeps submission identity across adapter recreation and isolates accounts', async () => {
 const rows = new Map(), bodies = []
 const storage = { getItem: key => rows.get(key), setItem: (key, value) => rows.set(key, value), removeItem: key => rows.delete(key) }
 let fail = true
 const request = async (_path, options) => { bodies.push(JSON.parse(options.body)); if (fail) { fail = false; throw new Error('lost reply') } return { duplicate: true } }
 const config = { request, identity: 'learner-a', storage, uuid: () => 'stable-id' }
 const run = { id: 'run', version: 3, question: { id: 'q' } }, answer = { selectedOptionId: 'a' }
 await assert.rejects(createCurriculumClient(config).answer(run, answer), /lost reply/)
 assert.equal(createCurriculumClient({ ...config, identity: 'guest-b' }).pendingAnswer('run'), null)
 await assert.rejects(createCurriculumClient(config).answer(run, { selectedOptionId: 'b' }), /pending submission/)
 await createCurriculumClient(config).answer(run, answer)
 assert.deepEqual(bodies[0], bodies[1])
 assert.equal(createCurriculumClient(config).pendingAnswer('run'), null)
})
test('pending recovery retries without requiring the current question to be delivered again',async()=>{
 const rows=new Map()
 const storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}
 let lost=true
 const request=async()=>{if(lost){lost=false;throw new Error('reply lost')}return {duplicate:true}}
 const client=createCurriculumClient({request,identity:'u',storage,uuid:()=> 'saved-id'})
 await assert.rejects(client.answer({id:'r',version:0,question:{id:'q'}},{selectedOptionId:'a'}))
 assert.deepEqual(await client.retryAnswer('r'),{duplicate:true})
 assert.equal(client.pendingAnswer('r'),null)
})
