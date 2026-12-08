import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToString, renderToPipeableStream } from 'react-dom/server'
import { PassThrough } from 'node:stream'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
const store = new Map()
globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
const vite = await createServer({cacheDir: "node_modules/.vite-tests/smoke",  server: { middlewareMode: true }, appType: 'custom' })
try {
 const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
 const { AuthProvider, internalPath } = await vite.ssrLoadModule('/src/auth.jsx')
 const render = path => new Promise((resolve,reject)=>{
  const output=new PassThrough();let html=''
  output.on('data',chunk=>{html+=chunk}).on('end',()=>resolve(html)).on('error',reject)
  const stream=renderToPipeableStream(h(MemoryRouter,{initialEntries:[path]},h(AuthProvider,null,h(App))),{onAllReady(){stream.pipe(output)},onError:reject})
 })
 for (const [path, text] of [['/', 'Connection'], ['/learn', 'Try your first ASL lesson.'], ['/learn/courses', 'Choose your learning journey'], ['/live', 'Practise fingerspelling and supported signs.'], ['/login', 'Good to see you'], ['/guest', 'Continue as guest'], ['/register', 'Create your account'], ['/auth/callback', 'Confirming your email'], ['/forgot-password', 'Forgot password?'], ['/reset-password', 'Choose a new password'], ['/about', 'Understanding'], ['/learn/lesson/1', 'Meet the letter A'], ['/missing', 'Let’s find your way']]) {
  const html = await render(path)
  assert.ok(html.includes(text), `${path}: expected content`)
  assert.equal((html.match(/<main/g) || []).length, 1)
  assert.equal((html.match(/<h1/g) || []).length, 1)
  console.log(`PASS public route ${path}`)
 }
 const live = await render('/live')
 assert.ok(live.includes('Automatic word recognition') && live.includes('Sentence assembly'), 'Live exposes both automatic pipeline stages')
 assert.ok(!live.includes('Finish word') && !live.includes('Select a word'), 'Word selection is not required')
 assert.ok(!(await render('/dashboard')).includes('Your hands have'), 'Guest dashboard is protected')
 assert.equal(internalPath(null), '/dashboard')
 for (const path of ['/dashboard/admin/courses/00000000-0000-4000-8000-000000000010', '/dashboard/admin', '/dashboard/admin/courses/import', '/dashboard/admin/courses/00000000-0000-4000-8000-000000000010/import', '/dashboard', '/dashboard/live', '/dashboard/learn', '/dashboard/learn/lessons/00000000-0000-4000-8000-000000000031', '/dashboard/learn/courses/00000000-0000-4000-8000-000000000010', '/dashboard/profile', '/dashboard/progress', '/dashboard/heart-practice']) {
  const html = await render(path)
  assert.ok(!html.includes('site-header') && !html.includes('site-footer'), 'Workspace excludes public navigation and footer')
  assert.ok(!html.includes('live-workspace'), 'Guest workspace is protected')
 }
 const { default: DashboardLayout } = await vite.ssrLoadModule('/src/components/DashboardLayout.jsx')
 const shell = renderToString(h(MemoryRouter, { initialEntries: ['/dashboard'] }, h(AuthProvider, null, h(DashboardLayout))))
 assert.ok(shell.includes('href="/dashboard/live"') && shell.includes('href="/dashboard/learn"'))
 assert.ok(!shell.includes('href="/"') && !shell.includes('href="/about"'), 'Workspace has no Home or Our Story links')
 const { default: CourseTextImport } = await vite.ssrLoadModule('/src/pages/CourseTextImport.jsx')
 const importer = renderToString(h(MemoryRouter, null, h(CourseTextImport)))
 assert.ok(importer.includes('Create a course from text') && importer.includes('Preview structure'))
 assert.ok(importer.includes('asignx-course-template.txt') && importer.includes('text/plain') && importer.includes('accept=".txt,.md,text/plain,text/markdown"'))
 assert.match(importer, /<button[^>]*disabled=""[^>]*>Create draft course<\/button>/, 'Save stays visible but disabled before a successful preview')
 assert.equal((importer.match(/>Preview structure<\/button>/g)||[]).length,1,'Import actions are not duplicated at the panel bottoms')
 const sourceCard=importer.match(/<form id="course-import-source"[\s\S]*?<\/form>/)?.[0]||''
 const previewCard=importer.slice(importer.indexOf('aria-label="Import preview"'))
 assert.ok(sourceCard.includes('Preview structure')&&!sourceCard.includes('Create draft course'),'Preview structure belongs to the source card')
 assert.ok(previewCard.includes('Create draft course')&&previewCard.includes('>Cancel<')&&!previewCard.includes('>Preview structure<'),'Save and Cancel belong to the preview card')
 assert.equal((importer.match(/class="import-card-footer"/g)||[]).length,2,'Each card owns a sticky action footer')
 assert.ok(sourceCard.indexOf('import-card-footer')>sourceCard.indexOf('</textarea>'),'Preview action follows the source content')
 assert.ok(previewCard.indexOf('import-card-footer')>previewCard.indexOf('import-preview-content'),'Save actions follow preview content')
 assert.ok(!importer.includes('course-import-actions'),'No shared action bar outside the cards')
 assert.ok(shell.includes('workspace-navigation-panel')&&shell.includes('aria-controls="workspace-navigation-panel"'),'Collapsed navigation has an accessible toggle')
 const { default: WorkspaceLink } = await vite.ssrLoadModule('/src/components/WorkspaceLink.jsx')
 for (const path of ['/learn', '/live', '/learn/courses', '/learn/courses/00000000-0000-4000-8000-000000000010', '/learn/lesson/1', '/learn/arcade', '/profile', '/progress', '/learn/practice']) {
  const link = location => renderToString(h(MemoryRouter, { initialEntries: [location] }, h(WorkspaceLink, { to: path }, 'Open')))
  assert.ok(link('/dashboard').includes(`href="/dashboard${path}"`), 'Workspace links remain in workspace')
  assert.ok(link('/learn').includes(`href="${path}"`), 'Public links retain public destinations')
 }
 assert.ok(!(await render('/profile')).includes('Make yourself at home'), 'Guest profile is protected')
 assert.ok(!(await render('/progress')).includes('Verified XP'), 'Guest progress is protected')
 for (const unsafe of ['https://evil.example', '//evil.example', '/\\evil.example', '/login', '/auth/callback', '/\n/evil']) assert.equal(internalPath(unsafe), '/dashboard')
 assert.equal(internalPath('/learn/courses?filter=available'), '/learn/courses?filter=available')
 const { completeLesson, loadProgress, lessons } = await vite.ssrLoadModule('/src/data/learning.js')
 store.set('asignx-progress', '[1,2,3]')
 assert.deepEqual(loadProgress(), [], 'Legacy progress is not an account record')
 completeLesson(1); completeLesson(1); completeLesson(2)
 assert.deepEqual(loadProgress(), [1, 2])
 assert.ok(Object.values(lessons).every(lesson => !('correct' in lesson)), 'No answer keys shipped')
 store.set('asignx-guest-practice', '{broken')
 assert.deepEqual(loadProgress(), [])
 console.log('PASS personal route guards, internal redirects, isolated guest practice, and answer-key exclusion')
} finally { await vite.close() }
