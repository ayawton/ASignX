import assert from 'node:assert/strict'
import { createServer } from 'vite'

const h={states:[],refs:[],effects:[],s:0,r:0,id:'preview-A',active:null}
globalThis.__previewTest=h
const vite=await createServer({cacheDir: "node_modules/.vite-tests/content-preview.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'preview-interaction-test',enforce:'pre',
 resolveId(source,importer){
  const file=importer?.replaceAll('\\','/').split('/').at(-1)
  if(!['SignPreview.jsx','QuestionPreview.jsx','ContentPreviewModal.jsx','useModalDialog.js'].includes(file))return
  if(source==='react')return '\0preview-react'
  if(['./SignVideo','./SignMedia','./ExerciseChoices','./ContentPreviewModal','./useModalDialog'].includes(source))return '\0preview-child:'+source
  if(source==='./signPreviewContext')return '\0preview-context'
 },
 load(id){
  if(id.startsWith('\0preview-child:'))return 'export default function Child(){return null}'
  if(id==='\0preview-context')return 'export function useSignPreview(){const h=globalThis.__previewTest;return{active:h.active,setActive:value=>h.active=typeof value==="function"?value(h.active):value}}'
  if(id==='\0preview-react')return `const h=globalThis.__previewTest;export function useState(initial){const i=h.s++;if(!(i in h.states))h.states[i]=initial;return[h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}export function useRef(initial){return h.refs[h.r++]??={current:initial}}export function useId(){return h.id}export function useEffect(fn){h.effects.push(fn)}`
 }
}]})
const previousDocument=globalThis.document
try{
 const {default:SignPreview}=await vite.ssrLoadModule('/src/components/SignPreview.jsx')
 const {default:Question,QuestionPreviewButton}=await vite.ssrLoadModule('/src/components/QuestionPreview.jsx')
 const {default:Modal}=await vite.ssrLoadModule('/src/components/ContentPreviewModal.jsx')
 const {default:useModal}=await vite.ssrLoadModule('/src/components/useModalDialog.js')
 function render(Component,props){h.s=0;h.r=0;h.effects=[];return Component(props)}
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const match=find(child,predicate);if(match)return match}}
 const signA={id:'A',gloss:'A',demo_path:'a.mp4'},signB={id:'B',gloss:'B',demo_path:'b.mp4'}
 let tree=render(SignPreview,{sign:signA})
 assert.equal(find(tree,n=>n.props?.sign),undefined,'Selected signs do not load previews automatically')
 const cleanup=h.effects[0]()
 find(tree,n=>n.type==='button').props.onClick();tree=render(SignPreview,{sign:signA})
 const video=find(tree,n=>n.props?.sign?.demo_path==='a.mp4')
 assert.equal(video.props.autoPlay,true);assert.equal(video.props.loop,true)
 h.id='preview-B';tree=render(SignPreview,{sign:signB});find(tree,n=>n.type==='button').props.onClick()
 h.id='preview-A';tree=render(SignPreview,{sign:signA})
 assert.equal(find(tree,n=>n.props?.sign),undefined,'Another control closes the first preview')
 h.id='preview-B';tree=render(SignPreview,{sign:signB});find(tree,n=>n.type==='button').props.onClick()
 assert.equal(h.active,null,'Toggle closes playback')
 h.id='preview-A';tree=render(SignPreview,{sign:signA});find(tree,n=>n.type==='button').props.onClick()
 tree=render(SignPreview,{sign:signB});assert.equal(find(tree,n=>n.props?.sign),undefined,'Changing a selected sign hides its old preview')
 cleanup();assert.equal(h.active,null,'Changing/unmounting a control clears its ownership')
 tree=render(SignPreview,{sign:{id:'missing',gloss:'Missing'}})
 assert.equal(find(tree,n=>n.type==='button').props.disabled,true)
 h.states=[];const question={prompt:'Choose A',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]}
 const snapshot=JSON.stringify(question)
 tree=render(QuestionPreviewButton,{question,signs:[]})
 const previewButton=find(tree,n=>n.props?.['aria-label']==='Preview question')
 assert.equal(previewButton.props.className,'preview-icon-button')
 previewButton.props.onClick();tree=render(QuestionPreviewButton,{question,signs:[]})
 assert.ok(find(tree,n=>n.type===Question),'Header preview icon opens the question modal')
 h.states=[]
 tree=render(Question,{question,signs:[]})
 find(tree,n=>typeof n.props?.onChoose==='function').props.onChoose('1')
 tree=render(Question,{question,signs:[]})
 assert.equal(find(tree,n=>n.props?.role==='status').props.children,'Try another answer.')
 find(tree,n=>typeof n.props?.onChoose==='function').props.onChoose('0');tree=render(Question,{question,signs:[]})
 assert.equal(find(tree,n=>n.props?.role==='status').props.children,'Correct answer.')
 assert.equal(JSON.stringify(question),snapshot,'Preview feedback never changes the draft or submits attempts')
 tree=render(Question,{question:{prompt:'Spell CAT',answer_type:'fingerspelling',target_word:'CAT',options:[]},signs:[]})
 assert.equal(find(tree,n=>typeof n.props?.onChoose==='function'),undefined,'Camera previews do not render answer/camera capture components')
 let closed=0;tree=render(Modal,{title:'Preview',onClose:()=>closed++})
 tree.props.onCancel({preventDefault(){}});assert.equal(closed,1,'Escape closes the content modal')
 // Exercise the actual shared native-dialog lifecycle, including media teardown.
 h.refs=[];h.effects=[];h.r=0
 let paused=0,focused=0,shown=0,hidden=0
 globalThis.document={activeElement:{isConnected:true,focus(){focused++}}}
 function ModalHarness(){return useModal()}
 const ref=ModalHarness();ref.current={showModal(){shown++},close(){hidden++},querySelectorAll(){return[{pause(){paused++}}]}}
 const close=h.effects[0]();assert.equal(shown,1);close()
 assert.equal(paused,1);assert.equal(hidden,1);assert.equal(focused,1)
 console.log('PASS exclusive preview toggles, autoplay/loop, sign changes, local answer feedback, camera isolation and modal/media cleanup')
}finally{globalThis.document=previousDocument;delete globalThis.__previewTest;await vite.close()}
