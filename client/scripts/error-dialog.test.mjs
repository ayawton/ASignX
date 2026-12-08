import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { showErrorDialog } from '../src/data/errorDialog.js'

const original={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame}
const h={states:[],refs:[],effects:[],s:0,r:0}
globalThis.__errorDialogTest=h
const listeners=new Map(), frames=[]
let focused=0,retried=0
globalThis.window=new EventTarget()
window.location={pathname:'/dashboard/admin/courses'}
const field={isConnected:true,focus(){focused++}}
globalThis.document={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name),querySelector:()=>field}
globalThis.requestAnimationFrame=fn=>frames.push(fn)
globalThis.cancelAnimationFrame=()=>{}
const vite=await createServer({cacheDir: "node_modules/.vite-tests/error-dialog.test", envPrefix:'ERROR_DIALOG_TEST_',server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react','react-router-dom'],external:['react/jsx-runtime','react/jsx-dev-runtime']},plugins:[{
 name:'error-dialog-test',enforce:'pre',
 resolveId(source,importer){
  if(!['ErrorDialog.jsx','ErrorDialogHost.jsx','auth.jsx'].includes(importer?.replaceAll('\\','/').split('/').at(-1)))return
  if(source==='react')return '\0error-react'
  if(source==='react-router-dom')return '\0error-router'
  if(source==='./useModalDialog')return '\0error-modal'
 },
 load(id){
  if(id==='\0error-react')return `const h=globalThis.__errorDialogTest;export function useState(initial){const i=h.s++;if(!(i in h.states))h.states[i]=initial;return[h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}export function useRef(initial){return h.refs[h.r++]??={current:initial}}export function useEffect(fn){h.effects.push(fn)}export const useId=()=> 'error-dialog-test';export const createContext=()=>({});export const Fragment='fragment';export const useCallback=fn=>fn;export const useContext=()=>null`
  if(id==='\0error-router')return `export const Navigate=()=>null;export const useLocation=()=>({pathname:window.location.pathname})`
  if(id==='\0error-modal')return 'export default ()=>({current:null})'
 }
}]})
try{
 const {default:Host}=await vite.ssrLoadModule('/src/components/ErrorDialogHost.jsx')
 const {default:Dialog}=await vite.ssrLoadModule('/src/components/ErrorDialog.jsx')
 for (const pathname of ['/', '/about', '/learn', '/learn/courses', '/live', '/dashboard-other']) {
  window.location.pathname=pathname
  assert.equal(Host(),null,`${pathname}: public pages do not mount shared popup listeners`)
 }
 for (const pathname of ['/login', '/register', '/forgot-password', '/reset-password', '/auth/callback', '/guest', '/dashboard', '/dashboard/admin/courses', '/dashboard/profile', '/profile', '/progress']) {
  window.location.pathname=pathname
  assert.ok(Host(),`${pathname}: workspace and account actions retain error dialogs`)
 }
 window.location.pathname='/dashboard/admin/courses'
 const Session=Host().type
 function render(){h.s=0;h.r=0;h.effects=[];return Session()}
 assert.equal(render(),null)
 const cleanup=h.effects[0]()
 showErrorDialog({fields:{'exercises.0.prompt':'Required'}})
 let tree=render()
 assert.equal(tree.props.error.validation,true)
 assert.equal(tree.props.error.title,'Some fields need attention')
 showErrorDialog({message:'Another request failed'})
 tree=render();assert.equal(tree.props.error.validation,true,'Parallel failures do not replace the active validation dialog')
 tree.props.onAction();assert.equal(focused,0,'Review waits until the modal has closed')
 assert.equal(render(),null)
 frames.shift()();assert.equal(focused,1)
 showErrorDialog({title:'Unable to save',message:'Connection unavailable'})
 tree=render();assert.equal(tree.props.error.onRetry,undefined,'Writes have no implicit replay')
 tree.props.onClose();assert.equal(render(),null)
 showErrorDialog({message:'Guest session unavailable',onRetry:()=>retried++})
 tree=render();tree.props.onAction();render();frames.shift()();assert.equal(retried,1)
 let prevented=false
 const native={matches:()=>true,setAttribute(){},removeAttribute(){},dataset:{},validity:{valid:false},validationMessage:'Enter an email address.'}
 listeners.get('invalid')({target:native,preventDefault(){prevented=true}})
 tree=render();assert.equal(prevented,true);assert.equal(tree.props.error.focusTarget,native)
 native.validity.valid=true;listeners.get('input')({target:native});assert.equal(native.dataset.dialogInvalid,undefined)
 h.s=0;h.r=0
 const dialog=Dialog({error:{title:'Some fields need attention',message:'Review the fields.',validation:true},onClose(){},onAction(){}})
 assert.equal(dialog.props.role,'alertdialog');assert.ok(dialog.props['aria-describedby'])
 let dismissed=0
 h.s=0;h.r=0
 Dialog({error:{title:'Error',message:'Try later'},onClose(){dismissed++}}).props.onCancel({preventDefault(){}})
 assert.equal(dismissed,1,'Escape dismisses the error dialog')
 tree=render();tree.props.onClose();render()
 const {api}=await vite.ssrLoadModule('/src/auth.jsx')
 let exerciseEvents=0
 const onExercise=()=>exerciseEvents++
 window.addEventListener('asignx-learning-activity',onExercise)
 globalThis.fetch=async()=>Response.json({run_id:'exercise-run',resumed:false,hearts:3})
 await api('/me/curriculum/sessions/exercise-id/start',{method:'POST',body:'{}'})
 assert.equal(exerciseEvents,1,'confirmed exercise starts refresh streak achievements immediately')
 globalThis.fetch=async()=>Response.json({error:'exercise_locked'},{status:409})
 await assert.rejects(api('/me/curriculum/sessions/exercise-id/start',{method:'POST',body:'{}',silentErrorDialog:true}))
 assert.equal(exerciseEvents,1,'rejected exercise starts do not announce activity')
 assert.equal(render(),null,'silent API delivery lets Practice show exactly one universal dialog')
 window.removeEventListener('asignx-learning-activity',onExercise)
 globalThis.fetch=async()=>Response.json({error:'Check choices',fields:{'exercises.0.prompt':'Required'}},{status:400})
 await assert.rejects(api('/admin/courses/course/lessons',{method:'POST'}),error=>error.fields['exercises.0.prompt']==='Required')
 tree=render();assert.equal(tree.props.error.validation,true,'Shared API reports field validation without swallowing rejection')
 tree.props.onClose();render()
 globalThis.fetch=async()=>{throw new DOMException('Cancelled','AbortError')}
 await assert.rejects(api('/me/profile'),{name:'AbortError'})
 assert.equal(render(),null,'Cancelled requests do not open error dialogs')
 globalThis.fetch=async()=>{throw new TypeError('Failed to fetch')}
 await assert.rejects(api('/me/profile'))
 tree=render();assert.match(tree.props.error.message,/could not reach the data service/)
 assert.equal(tree.props.error.onRetry,undefined,'Shared API never automatically retries a write or read')
 tree.props.onClose();render()
 globalThis.fetch=async()=>{window.location.pathname='/elsewhere';throw new Error('Old page failed')}
 await assert.rejects(api('/me/profile'))
 assert.equal(render(),null,'Failures from a page left behind do not interrupt the next page')
 cleanup();assert.equal(listeners.size,0)
 console.log('PASS shared error delivery, validation review focus, parallel failure coalescing, safe explicit retry, native validation and dismissal')
}finally{await vite.close();Object.assign(globalThis,original);delete globalThis.__errorDialogTest}
