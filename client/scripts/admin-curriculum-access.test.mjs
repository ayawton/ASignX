import assert from 'node:assert/strict'
import {createElement as h} from 'react'
import {renderToString} from 'react-dom/server'
import {MemoryRouter,Routes,Route,Outlet} from 'react-router-dom'
import {createServer} from 'vite'

// Supabase's token role is not the application's database profile role.
globalThis.__curriculumAccessUser={id:'admin-user',role:'authenticated'}
const vite=await createServer({cacheDir:'node_modules/.vite-tests/admin-curriculum-access',server:{middlewareMode:true},appType:'custom',plugins:[{
 name:'access-auth-fixture',enforce:'pre',
 resolveId(source){if(source==='../auth')return '\0access-auth-fixture'},
 load(id){if(id==='\0access-auth-fixture')return `export const useAuth=()=>({user:globalThis.__curriculumAccessUser});export const supabase=null;export const api=async()=>{throw Error('SSR must not request data')};export const accountHeaders=async h=>h;`},
}]})
try{
 const {default:AdminCurriculum}=await vite.ssrLoadModule('/src/pages/AdminCurriculum.jsx')
 function render(context){return renderToString(h(MemoryRouter,{initialEntries:['/admin/course-id']},h(Routes,null,
  h(Route,{path:'/admin',element:h(Outlet,{context})},h(Route,{path:':id',element:h(AdminCurriculum)}))))) }
 const allowed=render({isAdmin:true,userId:'admin-user'})
 assert.ok(allowed.includes('Course editor'))
 assert.ok(!allowed.includes('Administrator access required'),'verified profile admin can open content with Supabase authenticated role')
 assert.ok(render({isAdmin:false,userId:'admin-user'}).includes('Administrator access required'),'verified non-admin stays blocked')
 assert.ok(render({isAdmin:true,userId:'different-user'}).includes('Administrator access required'),'stale profile from a different account grants no access')
 globalThis.__curriculumAccessUser={id:'admin-user',role:'admin'}
 assert.ok(render({isAdmin:false,userId:'admin-user'}).includes('Administrator access required'),'session role cannot override the verified profile')
 console.log('PASS profile-verified admin content access, authenticated sessions and account isolation')
}finally{delete globalThis.__curriculumAccessUser;await vite.close()}
