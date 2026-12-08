import assert from 'node:assert/strict'
import {createElement as h} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from 'vite'
const vite=await createServer({cacheDir:'node_modules/.vite-tests/exercise-toolbar',server:{middlewareMode:true},appType:'custom'})
try{
 const {default:Toolbar}=await vite.ssrLoadModule('/src/components/ExerciseToolbar.jsx')
 const render=(hearts,path='/dashboard/learn/lessons/lesson')=>renderToStaticMarkup(h(MemoryRouter,{initialEntries:[path]},h(Toolbar,{courseId:'course',resolved:2,total:5,hearts})))
 for(const count of [0,1,2,3]){
  const html=render(count)
  assert.equal((html.match(/class="[^"]*is-filled[^"]*"/g)||[]).length,count)
  assert.equal((html.match(/class="[^"]*is-lost[^"]*"/g)||[]).length,3-count)
  assert.ok(html.includes(`aria-label="${count} of 3 hearts remaining"`))
  assert.ok(html.includes('href="/dashboard/learn/courses/course"'))
  assert.ok(html.includes('aria-label="Return to course"'))
  assert.ok(html.includes('value="2"')&&html.includes('max="5"'))
 }
 assert.ok(render(null).includes('Loading hearts.'))
 assert.ok(!render(null).includes('hearts remaining'),'Loading does not invent a balance')
 assert.ok(render(2,'/learn/lessons/lesson').includes('href="/learn/courses/course"'))
 console.log('PASS all heart balances, loading, progress values and workspace-aware return navigation')
}finally{await vite.close()}
