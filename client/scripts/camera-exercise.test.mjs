import assert from 'node:assert/strict'
import {createServer} from 'vite'
const h={states:[],refs:[],s:0,r:0,calls:[],submissions:[],version:0}
globalThis.__cameraExercise=h
const saved={navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator'),fetch:globalThis.fetch}
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){h.stopped=true}}],getVideoTracks:()=>[{addEventListener(){}}]})}}})
globalThis.fetch=async()=>Response.json({session_id:'fixture-session'})
const vite=await createServer({cacheDir:'node_modules/.vite-tests/camera-exercise',server:{middlewareMode:true},appType:'custom',plugins:[{
 name:'camera-fixtures',enforce:'pre',transform(code,id){if(id.replaceAll('\\','/').endsWith('/CameraExercise.jsx'))return code.replace("from 'react'","from 'virtual:camera-hooks'")},
 resolveId(source,importer){if(source==='virtual:camera-hooks')return '\0camera-hooks';if(importer?.replaceAll('\\','/').endsWith('/CameraExercise.jsx')){if(source==='../auth')return '\0camera-api';if(source==='../recognition/frameStream')return '\0camera-stream'}},
 load(id){
  if(id==='\0camera-hooks')return `const h=globalThis.__cameraExercise;export function useState(v){const i=h.s++;if(!(i in h.states))h.states[i]=v;return[h.states[i],v=>h.states[i]=v]}export function useRef(v){return h.refs[h.r++]??={current:v}}export function useEffect(){}`
  if(id==='\0camera-api')return `const h=globalThis.__cameraExercise;export async function accountHeaders(){return new Headers()}export async function api(path,options){h.calls.push({path,body:JSON.parse(options.body)});if(path.endsWith('/capture'))return new Promise(resolve=>h.capture=()=>resolve({evidence_id:'trusted',label:h.word}));h.word=JSON.parse(options.body).operation==='backspace'?h.word.slice(0,-1):'';return {label:h.word,edit_version:++h.version}}`
  if(id==='\0camera-stream')return `const h=globalThis.__cameraExercise;export function createFrameStream(video,options){h.stream=options;return {async start(){await options.fetcher('/api/recognition/sessions',{method:'POST'});options.onState('ready')},stop(){h.streamStopped=true}}}`
 }
}]})
function find(n,p){if(!n||typeof n!=='object')return;if(p(n))return n;for(const c of [n.props?.children].flat(Infinity)){const found=find(c,p);if(found)return found}}
try{
 const {default:Camera}=await vite.ssrLoadModule('/src/components/CameraExercise.jsx')
 for(const type of ['camera','fingerspelling']){
  h.states=[];h.refs=[];h.calls=[];h.submissions=[];h.version=0;let tree,disabled=false
  const render=()=>{h.s=0;h.r=0;tree=Camera({question:{type,target:type==='camera'?'A':'BOOK'},runId:'run',disabled,onSubmit:async answer=>h.submissions.push(answer)})}
  const button=text=>find(tree,n=>n.type==='button'&&(n.props.children===text||n.props['aria-label']===(text==='Reset'?'Reset answer':text==='Clear'?'Clear spelling':text)))
  render();assert.equal(button('Check answer').props.disabled,true)
  assert.ok(!button('Capture answer'))
  find(tree,n=>n.type==='video').props.ref.current={play:async()=>{}}
  await button('Start camera').props.onClick();render()
  h.word=type==='camera'?'A':'BOO';h.stream.onResult({label:h.word,edit_version:0});render()
  assert.equal(button('Check answer').props.disabled,type==='fingerspelling')
  if(type==='fingerspelling'){
   await button('Backspace').props.onClick();render();assert.equal(h.word,'BO')
   h.stream.onResult({label:'BOO',edit_version:0});render()
   assert.ok(find(tree,n=>n.props?.['aria-label']==='Your spelling: BO'),'stale response cannot restore deleted letter')
   await button('Clear').props.onClick();render();assert.equal(h.word,'')
   h.stream.onResult({sessionReset:true});render()
   h.word='BOOK';h.stream.onResult({label:'BOOK',edit_version:0});render()
   assert.ok(find(tree,n=>n.props?.['aria-label']==='Your spelling: BOOK'),'recovery accepts observations from a new session')
  }else{
   await button('Reset').props.onClick();render();assert.equal(h.word,'')
   h.word='A';h.stream.onResult({label:'A',edit_version:h.version});render()
  }
  disabled=true;render();assert.equal(button('Check answer').props.disabled,true)
  disabled=false;render();assert.equal(button('Check answer').props.disabled,false)
  const check=button('Check answer').props.onClick
  const submission=check();await check();assert.equal(h.calls.filter(c=>c.path.endsWith('/capture')).length,1,'double-click cannot duplicate capture')
  h.capture();await submission;render()
  assert.deepEqual(h.submissions,[{evidenceId:'trusted'}]);assert.ok(h.streamStopped)
 }
 console.log('PASS camera controls, spelling edits, stale response rejection, recovery, complete-only checking and one-step trusted submission')
}finally{await vite.close();globalThis.fetch=saved.fetch;if(saved.navigator)Object.defineProperty(globalThis,'navigator',saved.navigator);else delete globalThis.navigator;delete globalThis.__cameraExercise}
