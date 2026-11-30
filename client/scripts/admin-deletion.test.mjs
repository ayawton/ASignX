import assert from 'node:assert/strict'
import { createServer } from 'vite'
const state={values:[],i:0,calls:[],fail:false}
globalThis.__adminDeleteTest=state
globalThis.requestAnimationFrame=fn=>fn()
const vite=await createServer({cacheDir:'node_modules/.vite-tests/admin-deletion',server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'delete-state',enforce:'pre',
 resolveId(source,importer){
  if(!/Admin(Courses|Achievements)\.jsx$/.test(importer?.replaceAll('\\','/')||''))return
  if(source==='react')return '\0delete-hooks'
  if(source==='../auth')return '\0delete-api'
  if(source.startsWith('../components/'))return '\0delete-child'
 },
 load(id){
  if(id==='\0delete-hooks')return `const s=globalThis.__adminDeleteTest;export function useState(initial){const i=s.i++;if(!(i in s.values))s.values[i]=typeof initial==='function'?initial():initial;return[s.values[i],v=>s.values[i]=typeof v==='function'?v(s.values[i]):v]}export const useEffect=()=>{};export const useRef=()=>({current:null});`
  if(id==='\0delete-api')return `export async function api(path,options){const s=globalThis.__adminDeleteTest;s.calls.push({path,options});if(s.fail)throw Error('Deletion failed');return {deleted:true}}`
  if(id==='\0delete-child')return `export default function Child(){return null};export const achievementMetrics={completed_lessons:'Lessons completed'},statusLabels={published:'Published'};export function BadgeArt(){return null};export function BadgeCard(){return null};export function CourseGridSkeleton(){return null}`
 }
}]})
const find=(node,predicate)=>{if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const result=find(child,predicate);if(result)return result}}
try {
 const {default:Courses}=await vite.ssrLoadModule('/src/pages/AdminCourses.jsx')
 const render=()=>{state.i=0;return Courses()}
 let tree=render();const course={id:'course',title:'Alphabet',is_published:true};state.values[0]=[course]
 tree=render();let collection=find(tree,n=>n.props?.title==='Current courses');collection.props.onDelete(course)
 tree=render();let dialog=find(tree,n=>n.props?.confirmLabel==='Delete course')
 assert.equal(state.calls.length,0,'Opening a confirmation does not delete')
 dialog.props.onCancel();assert.ok(!find(render(),n=>n.props?.confirmLabel==='Delete course'))
 collection.props.onDelete(course);dialog=find(render(),n=>n.props?.confirmLabel==='Delete course')
 state.fail=true;await dialog.props.onConfirm();tree=render()
 assert.equal(find(tree,n=>n.props?.title==='Current courses').props.courses.length,1,'Failed deletion retains the record')
 assert.ok(find(tree,n=>n.props?.role==='alert'&&n.props.children==='Deletion failed'))
 state.fail=false;dialog=find(tree,n=>n.props?.confirmLabel==='Delete course');const pending=dialog.props.onConfirm()
 assert.equal(find(render(),n=>n.props?.confirmLabel==='Delete course').props.busy,true)
 await pending;tree=render();assert.equal(state.values[0].length,0);assert.ok(!find(tree,n=>n.props?.confirmLabel==='Delete course'))
 assert.equal(state.calls.at(-1).options.method,'DELETE')
 const {default:Badges}=await vite.ssrLoadModule('/src/pages/AdminAchievements.jsx')
 state.values=[];state.i=0;Badges();const badge={id:'badge',name:'First lesson',metric:'completed_lessons',threshold:1,status:'published'}
 state.values[0]=[badge];state.values[1]=badge;const renderBadge=()=>{state.i=0;return Badges()}
 tree=renderBadge();find(tree,n=>n.props?.title==='Delete achievement').props.onClick()
 dialog=find(renderBadge(),n=>n.props?.confirmLabel==='Delete achievement');assert.ok(dialog)
 await dialog.props.onConfirm();assert.equal(state.values[0].length,0);assert.equal(state.values[1],null)
 assert.equal(state.calls.at(-1).path,'/admin/achievements/badge')
 console.log('PASS delete confirmation, cancellation, busy/error states and successful course/achievement removal')
} finally { await vite.close();delete globalThis.__adminDeleteTest;delete globalThis.requestAnimationFrame }
