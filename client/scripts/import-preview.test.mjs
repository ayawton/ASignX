import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Drive the actual import form across renders with an isolated API and hook store.
const h={states:[],refs:[],stateIndex:0,refIndex:0,calls:0,fail:false}
globalThis.__importPreviewTest=h
const vite=await createServer({cacheDir: "node_modules/.vite-tests/import-preview.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react','react-router-dom'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'import-preview-test',enforce:'pre',
 resolveId(source,importer){
  if(importer?.replaceAll('\\','/').endsWith('/CourseImportOutline.jsx')&&source==='react')return '\0import-preview-memo'
  if(!importer?.replaceAll('\\','/').endsWith('/CourseTextImport.jsx'))return
  if(['../components/MarkdownContent','../components/CourseCover'].includes(source))return '\0import-preview-component'
  if(['react','react-router-dom','../auth','../useImportCardLayout'].includes(source))return '\0import-preview-test:'+source
 },
 load(id){
  if(id==='\0import-preview-memo')return `export const memo=component=>component`
  if(id==='\0import-preview-component')return `export default function PreviewContent(){return null}`
  if(!id.startsWith('\0import-preview-test:'))return
  if(id.endsWith(':react'))return `const h=globalThis.__importPreviewTest;
   export function useState(initial){const i=h.stateIndex++;if(!(i in h.states))h.states[i]=initial;return [h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}
   export function useRef(initial){const i=h.refIndex++;return h.refs[i]??=( {current:initial} )}
   export function useEffect(){}`
  if(id.endsWith(':react-router-dom'))return `export const Link='a';export const useNavigate=()=>()=>{};export const useParams=()=>({});`
  if(id.endsWith(':../useImportCardLayout'))return `export default ()=>({more:{source:false,preview:false}})`
  return `export async function api(){const h=globalThis.__importPreviewTest;h.calls++;if(h.fail)throw new Error('Preview failed');return {title:'Test',units:[],counts:{units:0,lessons:0,exercises:0,questions:0,xp:0}}}`
 }
}]})
try{
 const {default:Page}=await vite.ssrLoadModule('/src/pages/CourseTextImport.jsx')
 function render(){h.stateIndex=0;h.refIndex=0;const page=Page();return page.type(page.props)}
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const found=find(child,predicate);if(found)return found}}
 const button=tree=>find(tree,n=>n.type==='button'&&n.props.type==='submit')
 const submit=tree=>find(tree,n=>n.type==='form').props.onSubmit({preventDefault(){}})
 const edit=(tree,text)=>find(tree,n=>n.type==='textarea').props.onChange({target:{value:text}})
 let tree=render();edit(tree,'Course: Test');tree=render()
 assert.equal(button(tree).props.className,'btn')
 await submit(tree);tree=render()
 assert.equal(h.calls,1)
 assert.match(button(tree).props.className,/import-preview-current/)
 assert.equal(button(tree).props.disabled,false)
 await submit(tree);tree=render()
 assert.equal(h.calls,1,'An unchanged preview must not issue another request')
 edit(tree,'Course: Revised');tree=render()
 assert.equal(button(tree).props.className,'btn')
 assert.equal(find(tree,n=>n.type==='button'&&n.props.onClick&&n.props.children==='Create draft course').props.disabled,true)
 h.fail=true;await submit(tree);tree=render()
 assert.equal(button(tree).props.className,'btn','Failed preview stays blue')
 h.fail=false;await submit(tree);tree=render()
 assert.equal(h.calls,3,'Edited text can be previewed and failed requests retried')
 assert.match(button(tree).props.className,/import-preview-current/)
 console.log('PASS preview caching, current button state, edit invalidation, save guard and retry')
}finally{await vite.close();delete globalThis.__importPreviewTest}
