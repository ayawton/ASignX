import assert from 'node:assert/strict'
import { createServer } from 'vite'

const h={states:[],refs:[],effects:[],s:0,r:0}
globalThis.__pickerTest=h
const previousDocument=globalThis.document
const previousWindow=globalThis.window
const vite=await createServer({server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'picker-interaction-test',enforce:'pre',
 resolveId(source,importer){if(importer?.replaceAll('\\','/').endsWith('/SignPicker.jsx')){if(source==='react')return '\0picker-react';if(source==='./SignPreview')return '\0picker-preview';if(source==='./signPreviewContext')return '\0picker-context'}},
 load(id){if(id==='\0picker-preview')return 'export default function Preview(){return null}';if(id==='\0picker-context')return 'export const useSignPreview=()=>({setActive(){}})';if(id==='\0picker-react')return `const h=globalThis.__pickerTest;export function useState(initial){const i=h.s++;if(!(i in h.states))h.states[i]=initial;return[h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}export function useRef(initial){return h.refs[h.r++]??={current:initial}}export function useId(){return'picker-test'}export function useEffect(fn){h.effects.push(fn)}`}
}]})
try{
 const {default:Picker,SignPickerPanel:Panel}=await vite.ssrLoadModule('/src/components/SignPicker.jsx')
 const signs=[{id:'A',gloss:'A',meaning:'Letter A'},{id:'B',gloss:'B',meaning:'Letter B',demo_path:'b.mp4'},{id:'hello',gloss:'HELLO',meaning:'A greeting'}]
 let selected='unchanged'
 function render(Component,props){h.s=0;h.r=0;h.effects=[];return Component(props)}
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const match=find(child,predicate);if(match)return match}}
 const props={signs,value:'A',anchor:{current:null},id:'panel',allowClear:true,onClose(){},onSelect:id=>{selected=id}}
 h.states=[];h.refs=[]
 let tree=render(Panel,props)
 assert.ok(find(tree,n=>n.props?.sign?.demo_path==='b.mp4'),'Picker rows use the shared sign preview control')
 assert.equal(selected,'unchanged','Rendering preview controls does not select a sign')
 find(tree,n=>n.type==='input').props.onChange({target:{value:'greeting'}})
 tree=render(Panel,props)
 assert.equal(find(tree,n=>n.props?.sign?.id==='B'),undefined,'Search unmounts nonmatching preview controls')
 h.refs[1].current={}
 let prevented=false
 tree.props.onKeyDown({key:'Enter',target:h.refs[1].current,preventDefault(){prevented=true}})
 assert.equal(prevented,true,'Enter in search never implicitly submits the lesson form')
 assert.equal(selected,'hello','Enter chooses the first matching sign')
 // Select the clear action independently of matching results.
 const clear=find(tree,n=>n.props?.['data-sign-choice']&&n.props?.['aria-pressed']===false&&find(n,c=>c.type==='span'&&c.props.children==='Text only'))
 clear.props.onClick();assert.equal(selected,null)
 // Check keyboard traversal independently of the browser's native dialog trap.
 globalThis.document={activeElement:null}
 const search={focus(){document.activeElement=search}}
 const rows=Array.from({length:3},()=>({focus(){document.activeElement=this}}))
 h.refs[1].current=search
 h.refs[2].current={querySelectorAll(){return rows}}
 const key=value=>tree.props.onKeyDown({key:value,target:document.activeElement,preventDefault(){}})
 search.focus();key('ArrowDown');assert.equal(document.activeElement,rows[0])
 key('ArrowDown');assert.equal(document.activeElement,rows[1])
 key('End');assert.equal(document.activeElement,rows[2])
 key('Home');assert.equal(document.activeElement,rows[0])
 key('ArrowUp');assert.equal(document.activeElement,search)
 h.states=[];h.refs=[]
 const pickerProps={signs,value:'A',onChange:id=>{selected=id}}
 tree=render(Picker,pickerProps)
 find(tree,n=>n.type==='button').props.onClick();tree=render(Picker,pickerProps)
 assert.equal(find(tree,n=>n.type==='button').props['aria-expanded'],true)
 find(tree,n=>n.type===Panel).props.onSelect('B');tree=render(Picker,pickerProps)
 assert.equal(selected,'B')
 assert.equal(find(tree,n=>n.type==='button').props['aria-expanded'],false,'Selecting closes the picker')
 const listeners=new Map()
 globalThis.document={activeElement:null,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)}
 globalThis.window={innerWidth:1200,innerHeight:800,addEventListener(){},removeEventListener(){}}
 let focused=0,closed=0
 const trigger={isConnected:true,focus(){focused++;document.activeElement=trigger},contains:target=>target===trigger,getBoundingClientRect:()=>({left:40,top:100,bottom:144,width:300})}
 h.refs[0].current=trigger
 const removeLabelHandler=h.effects[0]()
 let labelPrevented=false
 listeners.get('click')({target:{closest:selector=>selector==='label'?{control:trigger}:null},preventDefault(){labelPrevented=true}})
 assert.equal(labelPrevented,true,'Label activation is intercepted before it synthesizes a trigger click')
 assert.equal(focused,1,'Labels focus the picker trigger')
 assert.equal(find(tree,n=>n.type==='button').props['aria-expanded'],false,'Label clicks do not open the picker')
 removeLabelHandler()
 function mountPanel(){
  h.refs=[];h.states=[]
  const panel=render(Panel,{...props,anchor:{current:trigger},onClose(){closed++}})
  h.refs[0].current={style:{setProperty(){}},showPopover(){},hidePopover(){},matches(){return true},contains(){return false}}
  h.refs[1].current={focus(){}}
  h.effects[0]()
  return {panel,cleanup:h.effects[1]()}
 }
 focused=0
 let mounted=mountPanel()
 listeners.get('pointerdown')({target:{}})
 mounted.cleanup()
 assert.equal(closed,1)
 assert.equal(focused,0,'Outside clicks do not restore focus over the newly clicked control')
 mounted=mountPanel()
 mounted.panel.props.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){}})
 mounted.cleanup()
 assert.equal(focused,1,'Escape still returns focus to the picker trigger')
 console.log('PASS sign search, keyboard navigation, label focus without opening, outside-click focus transfer and Escape focus restoration')
}finally{globalThis.document=previousDocument;globalThis.window=previousWindow;delete globalThis.__pickerTest;await vite.close()}
