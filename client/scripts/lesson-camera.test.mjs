import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Exercise the actual camera component callbacks without a webcam or network.
const harness={states:[],refs:[],callbacks:null,stopped:0,played:0,paused:0}
globalThis.__lessonCameraTest=harness
const previousNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator')
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){harness.stopped++}}],getVideoTracks:()=>[]})}}})
const vite=await createServer({cacheDir: "node_modules/.vite-tests/lesson-camera.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'camera-test-dependencies',enforce:'pre',
 resolveId(source,importer){
  if(!importer?.replaceAll('\\','/').endsWith('/LessonSignAnswer.jsx'))return
  if(['react','../auth','../data/hearts','../recognition/frameStream'].includes(source))return '\0camera-test:'+source
 },
 load(id){
  if(!id.startsWith('\0camera-test:'))return
  if(id.endsWith(':react'))return `
   const h=globalThis.__lessonCameraTest;
   export function useState(initial){const i=h.states.length;h.states.push(initial);return [initial,value=>{h.states[i]=typeof value==='function'?value(h.states[i]):value}]}
   export function useRef(initial){const ref={current:initial};h.refs.push(ref);return ref}
   export function useEffect(){}
   export function useCallback(callback){return callback}
  `
  if(id.endsWith(':../auth'))return 'export const accountHeaders=async()=>new Headers();export const api=async()=>({correct:true});'
  if(id.endsWith(':../data/hearts'))return 'export function updateHearts(){}'
  return `export function createFrameStream(video,callbacks){const h=globalThis.__lessonCameraTest;h.callbacks=callbacks;return {async start(){callbacks.onState('loading');callbacks.onState('ready')},stop(){}}}`
 }
}]})
try {
 const {default:Camera}=await vite.ssrLoadModule('/src/components/LessonSignAnswer.jsx')
 const tree=Camera({lessonId:'lesson',runId:'run',exercise:{id:'word',answer_type:'fingerspelling',target_word:'BOOK'},onSolved(){}})
 harness.refs[0].current={async play(){harness.played++},pause(){harness.paused++}}
 function findButton(element){
  if(!element||typeof element!=='object')return
  if(element.type==='button'&&element.props.onClick)return element
  for(const child of [element.props?.children].flat(Infinity)){const result=findButton(child);if(result)return result}
 }
 await findButton(tree).props.onClick()
 assert.equal(harness.played,1)
 assert.equal(harness.states[2],'ready','Connection status must not read a nonexistent recognition result')
 assert.equal(harness.states[4],'')
 harness.callbacks.onResult({spelling:'B',complete:false,label:'B'})
 assert.equal(harness.states[5],'B')
 harness.callbacks.onResult({spelling:'BO',complete:false,release_required:true})
 assert.match(harness.states[3],/Lower your hand/)
 harness.callbacks.onResult({spelling:'BOOK',complete:true})
 assert.equal(harness.states[6],true)
 assert.equal(harness.states[2],'captured')
 assert.equal(harness.paused,1)
 harness.callbacks.onState('error','Recognition unavailable')
 assert.equal(harness.states[2],'error')
 assert.equal(harness.states[4],'Recognition unavailable')
 assert.equal(harness.stopped,1)
 console.log('PASS word-camera startup, status callbacks, letter progress, repeated-letter feedback, capture and error cleanup')
} finally {
 await vite.close()
 delete globalThis.__lessonCameraTest
 if(previousNavigator)Object.defineProperty(globalThis,'navigator',previousNavigator)
 else delete globalThis.navigator
}
