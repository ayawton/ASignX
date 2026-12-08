import assert from 'node:assert/strict'
import {createServer} from 'vite'
const h={states:[],refs:[],effects:[],s:0,r:0};globalThis.__sequenceTest=h
const saved={document:globalThis.document,raf:globalThis.requestAnimationFrame}
globalThis.requestAnimationFrame=fn=>fn()
const vite=await createServer({cacheDir:'node_modules/.vite-tests/sequence-interaction',server:{middlewareMode:true},appType:'custom',plugins:[{name:'sequence-hooks',enforce:'pre',transform(code,id){if(id.replaceAll('\\','/').endsWith('/AlignedSequence.jsx'))return code.replace("from 'react'","from 'virtual:sequence-hooks'")},resolveId(source,importer){if(source==='virtual:sequence-hooks')return '\0sequence-hooks';if(importer?.replaceAll('\\','/').endsWith('/AlignedSequence.jsx')&&source==='react')return '\0sequence-hooks'},load(id){if(id==='\0sequence-hooks')return `const h=globalThis.__sequenceTest;export function useState(v){const i=h.s++;if(!(i in h.states))h.states[i]=typeof v==='function'?v():v;return[h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}export function useRef(v){return h.refs[h.r++]??={current:v}}export function useId(){return'fixture'}export function useEffect(fn){h.effects.push(fn)}`}}]})
function find(n,p){if(!n||typeof n!=='object')return;if(p(n))return n;for(const c of [n.props?.children].flat(Infinity)){const result=find(c,p);if(result)return result}}
try{
 const {default:Sequence}=await vite.ssrLoadModule('/src/components/AlignedSequence.jsx')
 for(const mode of ['signs_to_letters','letters_to_signs']){
  h.states=[];h.refs=[];let answer='initial',disabled=false,tree
  const q={id:'q',mode,items:[{id:'a',label:'A'},{id:'b',label:'B'}],itemIds:['a','b'],references:[{id:'r1',label:'A'},{id:'r2',label:'B'}]}
  const render=()=>{h.s=0;h.r=0;h.effects=[];tree=Sequence({question:q,disabled,onChange:v=>answer=v});h.effects.forEach(fn=>fn())}
  const button=id=>find(tree,n=>n.props?.['data-sequence-tile']===id)
  const slot=i=>find(tree,n=>n.type==='button'&&n.props?.['aria-label']===`Place selected tile in position ${i+1}`)
  render();assert.equal(answer,null)
  button('a').props.onClick();render();slot(0).props.onClick();render();assert.equal(answer,null)
  button('b').props.onClick();render();slot(1).props.onClick();render();assert.deepEqual(answer,{orderedItemIds:['a','b']})
  button('a').props.onClick();render();slot(1).props.onClick();render();assert.deepEqual(answer,{orderedItemIds:['b','a']})
  find(tree,n=>n.props?.['aria-label']==='Return tile from position 1 to bank').props.onClick();render();assert.equal(answer,null)
  find(tree,n=>n.type==='button'&&n.props['aria-label']==='Reset answer').props.onClick();render()
  // Pointer placement exercises the actual component handlers and the owning question guard.
  globalThis.document={elementFromPoint:()=>({closest:()=>({dataset:{sequenceOwner:'fixture',sequenceSlot:'0'}})})}
  const e={button:0,pointerId:1,clientX:0,clientY:0,currentTarget:{setPointerCapture(){}},preventDefault(){}}
  button('a').props.onPointerDown(e);button('a').props.onPointerMove({...e,clientX:30});button('a').props.onPointerUp({...e,clientX:30});render()
  assert.ok(find(tree,n=>n.props?.['data-sequence-slot']===0&&!!find(n,c=>c.props?.['data-sequence-tile']==='a')))
  await new Promise(r=>setTimeout(r,1))
  button('b').props.onPointerDown(e);button('b').props.onPointerMove({...e,clientX:30});globalThis.document={elementFromPoint:()=>({closest:()=>({dataset:{sequenceOwner:'other-question',sequenceSlot:'1'}})})};button('b').props.onPointerUp({...e,clientX:30});render();assert.equal(answer,null)
  disabled=true;render();assert.equal(button('b').props.disabled,true)
 }
 console.log('PASS both aligned player modes: select/place, complete-only answers, swap, return, reset, pointer drag and cross-question drop guard')
}finally{await vite.close();globalThis.document=saved.document;globalThis.requestAnimationFrame=saved.raf;delete globalThis.__sequenceTest}
