import assert from 'node:assert/strict'
import { apiRequest } from '../src/data/apiRequest.js'
const original = globalThis.fetch
let calls = [], release
globalThis.fetch = (path, options) => new Promise(resolve => { calls.push({path,options,resolve}); release=resolve })
const headers = token => ({Authorization:`Bearer ${token}`})
try {
    const a=apiRequest('/api/admin/courses',{headers:headers('one')})
    const b=apiRequest('/api/admin/courses',{headers:headers('one')})
    assert.equal(calls.length,1,'StrictMode/concurrent consumers share one network read')
    release(Response.json([{title:'Course'}]))
    const [first,second]=await Promise.all([a,b]);first.body[0].title='Changed'
    assert.equal(second.body[0].title,'Course','Consumers receive isolated JSON values')
    const c=apiRequest('/api/admin/courses',{headers:headers('one')})
    assert.equal(calls.length,2,'Completed reads are never cached')
    release(Response.json([]));await c
    calls=[]
    const isolated=[apiRequest('/api/me/profile',{headers:headers('one')}),apiRequest('/api/me/profile',{headers:headers('two')})]
    assert.equal(calls.length,2,'Accounts and guest credentials cannot share responses')
    calls.forEach(call=>call.resolve(Response.json({})));await Promise.all(isolated)
    calls=[]
    const signal=new AbortController().signal
    const abortable=[apiRequest('/api/admin/courses',{headers:headers('one'),signal}),apiRequest('/api/admin/courses',{headers:headers('one'),signal})]
    assert.equal(calls.length,2,'Abortable reads retain their independent lifetimes')
    calls.forEach(call=>call.resolve(Response.json([])));await Promise.all(abortable)
    calls=[]
    const before=apiRequest('/api/admin/courses',{headers:headers('one')})
    const write=apiRequest('/api/admin/courses',{method:'POST',headers:headers('one'),body:'{}'})
    const after=apiRequest('/api/admin/courses',{headers:headers('one')})
    assert.equal(calls.length,3,'Writes invalidate pending-read reuse')
    calls.forEach(call=>call.resolve(Response.json({})));await Promise.all([before,write,after])
    calls=[]
    const failed=apiRequest('/api/admin/courses',{headers:headers('one')})
    release(Response.json({error:'Unavailable'},{status:503}));assert.equal((await failed).ok,false)
    const retry=apiRequest('/api/admin/courses',{headers:headers('one')})
    assert.equal(calls.length,2,'Failed responses do not block retries')
    release(Response.json([]));await retry
    console.log('PASS simultaneous GET deduplication, account isolation, independent results, abort lifetime, writes and retries')
} finally {globalThis.fetch=original}
