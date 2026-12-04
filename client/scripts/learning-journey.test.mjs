import assert from 'node:assert/strict'
import {createElement as h} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from 'vite'
const vite=await createServer({cacheDir:'node_modules/.vite-tests/learning-journey',server:{middlewareMode:true},appType:'custom'})
try{
 const {default:Journey}=await vite.ssrLoadModule('/src/components/LearningJourney.jsx')
 const {default:Invitation}=await vite.ssrLoadModule('/src/components/LearningInvitation.jsx')
 const lessons=[{id:'one',title:'Meet your first signs',complete:true,available:true},{id:'two',title:'Practise handshapes',complete:false,available:true,sessions:[{started:true}]},{id:'three',title:'Put signs together',complete:false,available:false}]
 const coverage={units:[{id:'unit',title:'First signs',lessons}],completed_lessons:1,total_lessons:3}
 const render=node=>renderToStaticMarkup(h(MemoryRouter,{initialEntries:['/dashboard/learn']},node))
 const html=render(h(Journey,{coverage}))
 assert.ok(html.includes('One sign at a time.')&&html.includes('First signs'))
 assert.ok(html.includes('aria-current="step"')&&html.includes('Up next'))
 assert.ok(html.includes('/dashboard/learn/lessons/two')&&html.includes('Continue lesson'))
 assert.ok(!html.includes('href="/dashboard/learn/lessons/three"'),'locked lessons have no start link')
 assert.ok(html.includes('completed')&&html.includes('locked')&&html.includes('aria-expanded'))
 const empty=render(h(Journey,{coverage:{units:[],completed_lessons:0,total_lessons:0}}))
 assert.ok(empty.includes('No lessons are available yet')&&!empty.includes('Start lesson'))
 const course={id:'course',title:'ASL Alphabet',total_lessons:3,units:coverage.units}
 const guest=render(h(Invitation,{courses:[course],guest:true,onEnrolled(){}}))
 assert.ok(guest.includes('Try this course')&&guest.includes('Guest progress is temporary'))
 const member=render(h(Invitation,{courses:[{...course,enrollment_id:'enrolled'}],guest:false,onEnrolled(){}}))
 assert.ok(member.includes('Continue learning')&&member.includes('ASL Alphabet')&&member.includes('lesson completion'))
 assert.ok(render(h(Invitation,{courses:[],guest:true,onEnrolled(){}})).includes('Ready to learn a new sign?'))
 const complete=render(h(Invitation,{courses:[{...course,enrollment_id:'enrolled',complete:true,completed_lessons:3}],guest:false,onEnrolled(){}}))
 assert.ok(complete.includes('Review course')&&complete.includes('3 of 3 lessons completed'))
 assert.equal((member.match(/<h1/g)||[]).length,1)
 console.log('PASS journey states, locked destinations, next lesson, empty courses and guest invitation')
}finally{await vite.close()}
