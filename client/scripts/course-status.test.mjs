import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { courseDetailsBack } from '../src/data/courseNavigation.js'

assert.deepEqual(courseDetailsBack('course1','?from=lessons'),{to:'/dashboard/admin/courses/course1',label:'Back to course lessons'})
assert.equal(courseDetailsBack('course1','').to,'/dashboard/admin/courses')
assert.equal(courseDetailsBack(undefined,'?from=lessons').to,'/dashboard/admin/courses')
assert.equal(courseDetailsBack('course1','?from=https://example.com').to,'/dashboard/admin/courses','Only a known return context is accepted')
const vite=await createServer({cacheDir: "node_modules/.vite-tests/course-status.test", server:{middlewareMode:true},appType:'custom'})
try{
 const {default:Status}=await vite.ssrLoadModule('/src/components/CourseStatus.jsx')
 for(const [key,label,course] of [['draft','Draft',{}],['published','Published',{is_published:true}],['archived','Archived',{is_archived:true,is_published:true}]]){
  const markup=renderToStaticMarkup(h(Status,{course}))
  assert.ok(markup.includes(`status-${key}`)&&markup.includes(label))
  assert.ok(markup.includes('aria-hidden="true"'),'Decorative icon does not duplicate the status name')
  assert.ok(renderToStaticMarkup(h(Status,{course,compact:true})).includes(`aria-label="${label}"`),'Icon-only status has an accessible name')
 }
 console.log('PASS semantic course statuses, archived precedence, compact accessible labels and safe return context')
}finally{await vite.close()}
