import assert from 'node:assert/strict'
import { createServer } from 'vite'

const h={states:[],refs:[],stateIndex:0,refIndex:0,calls:[],destination:null,failure:null,focused:false}
globalThis.__courseFormTest=h
const previousRaf=globalThis.requestAnimationFrame
globalThis.requestAnimationFrame=callback=>callback()
const vite=await createServer({cacheDir: "node_modules/.vite-tests/course-form.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react','react-router-dom'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'course-form-test',enforce:'pre',
 resolveId(source,importer){
  if(!importer?.replaceAll('\\','/').endsWith('/AdminCourseForm.jsx'))return
  if(['react','react-router-dom','../auth','../components/CourseCover','../components/CourseCard','../components/MarkdownEditor'].includes(source))return '\0course-form-test:'+source
 },
 load(id){
  if(!id.startsWith('\0course-form-test:'))return
  if(id.endsWith(':react'))return `const h=globalThis.__courseFormTest;
   export function useState(initial){const i=h.stateIndex++;if(!(i in h.states))h.states[i]=initial;return [h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}
   export function useRef(initial){const i=h.refIndex++;return h.refs[i]??={current:initial}}
   export function useEffect(){}`
  if(id.endsWith(':react-router-dom'))return `export const Link='a';export const useLocation=()=>({search:globalThis.__courseFormTest.search||''});export const useParams=()=>({id:globalThis.__courseFormTest.id});export const useNavigate=()=>value=>{globalThis.__courseFormTest.destination=value}`
  if(id.includes(':../components/'))return 'export default function Preview(){return null}'
  return `export async function api(path,options){const h=globalThis.__courseFormTest;h.calls.push({path,...options});if(h.failure)throw h.failure;return {id:'saved-course'}}`
 }
}]})
try{
 const {default:Page}=await vite.ssrLoadModule('/src/pages/AdminCourseForm.jsx')
 function render(){h.stateIndex=0;h.refIndex=0;const page=Page();return page.type(page.props)}
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const found=find(child,predicate);if(found)return found}}
 const input=(tree,name)=>find(tree,n=>n.props?.id===`course-field-${name}`)
 const submit=tree=>find(tree,n=>n.type==='form').props.onSubmit({preventDefault(){}})
 let tree=render()
 function collect(node,predicate){if(!node||typeof node!=='object')return [];return [...(predicate(node)?[node]:[]),...[node.props?.children].flat(Infinity).flatMap(child=>collect(child,predicate))]}
 assert.deepEqual(collect(tree,n=>n.type==='legend'&&n.props.className==='course-option-label').map(n=>n.props.children),['Graphic layout','Color palette','Font','Text weight'],'Designer group labels retain the markup required by their shared font-weight styling')
 assert.equal(find(tree,n=>n.type==='h2'&&n.props.className==='course-details-title').props.children,'Course details')
 const footer=find(tree,n=>n.type==='footer')
 assert.match(footer.props.className,/import-card-footer course-save-bar/,'Draft uses the shared sticky footer and fade')
 const actions=find(footer,n=>n.props?.className==='import-card-actions')
 assert.equal(actions.props.children[0].props.children.trim(),'Cancel','Cancel precedes Save in keyboard and visual order')
 assert.equal(find(footer,n=>n.props?.role==='img').props['aria-hidden'],true,'Arrow reserves its place but stays hidden without remaining content')
 find(tree,n=>n.type==='form').props.ref.current={querySelector:()=>({focus(){h.focused=true}})}
 await submit(tree);tree=render()
 assert.equal(h.calls.length,0,'Empty title must not reach the API')
 assert.equal(input(tree,'title').props['aria-invalid'],true)
 assert.equal(h.focused,true,'First invalid field receives focus')
 input(tree,'title').props.onChange({target:{value:'Fingerspelling basics'}});tree=render()
 assert.equal(input(tree,'title').props['aria-invalid'],false,'Editing clears the field error')
 const toggle=tree=>find(tree,n=>n.props?.className==='course-graphic-toggle')
 assert.equal(toggle(tree).props['aria-expanded'],false,'Graphic designer starts collapsed')
 toggle(tree).props.onClick();tree=render()
 input(tree,'cover_text').props.onFocus()
 input(tree,'cover_text').props.onChange({target:{value:'A'}})
 tree=render();input(tree,'cover_text').props.onChange({target:{value:'AB'}})
 input(tree,'cover_text').props.onBlur();tree=render()
 find(tree,n=>n.props?.['aria-label']==='Undo graphic change').props.onClick();tree=render()
 assert.equal(input(tree,'cover_text').props.value,'','Typing is undone as one edit')
 assert.equal(input(tree,'title').props.value,'Fingerspelling basics','Graphic undo preserves course title')
 find(tree,n=>n.props?.['aria-label']==='Redo graphic change').props.onClick();tree=render()
 assert.equal(input(tree,'cover_text').props.value,'AB')
 toggle(tree).props.onClick();tree=render()
 assert.equal(find(tree,n=>n.props?.id==='course-graphic-settings').props.hidden,true)
 assert.equal(find(tree,n=>n.props?.className==='graphic-random-actions').props.hidden,true,'History and Randomize controls collapse with customization')
 input(tree,'cover_text').props.onChange({target:{value:'x'.repeat(33)}});tree=render()
 await submit(tree);tree=render()
 assert.equal(toggle(tree).props['aria-expanded'],true,'Invalid graphic field reopens the designer')
 input(tree,'cover_text').props.onChange({target:{value:'AB'}});tree=render()
 input(tree,'description').props.onChange({target:{value:'x'.repeat(5001)}});tree=render()
 await submit(tree);tree=render()
 assert.equal(h.calls.length,0)
 assert.equal(input(tree,'description').props['aria-invalid'],true)
 input(tree,'description').props.onChange({target:{value:''}});tree=render()
 h.failure=Object.assign(new Error('Invalid title'),{fields:{title:'Choose another title.'}})
 await submit(tree);tree=render()
 assert.equal(input(tree,'title').props['aria-describedby'],'course-error-title','API field errors appear inline')
 h.failure=new Error('Service unavailable')
 await submit(tree);tree=render()
 assert.equal(find(tree,n=>n.props?.role==='alert').props.children,'Service unavailable','Connection failures remain general alerts')
 h.failure=null;await submit(tree)
 assert.equal(h.destination,'/dashboard/admin/courses/saved-course')
 assert.equal(JSON.parse(h.calls.at(-1).body).title,'Fingerspelling basics')
 h.id='course1';h.search='?from=lessons';tree=render()
 assert.equal(find(tree,n=>n.props?.className==='text-link editor-back-link').props.to,'/dashboard/admin/courses/course1')
 assert.equal(find(tree,n=>n.type==='a'&&n.props.children.trim?.()==='Cancel').props.to,'/dashboard/admin/courses/course1','Contextual Cancel returns to course lessons')
 h.search='';tree=render()
 assert.equal(find(tree,n=>n.props?.className==='text-link editor-back-link').props.to,'/dashboard/admin/courses','List-origin edits retain the list destination')
 console.log('PASS course title validation, optional description, first-error focus, API errors and draft saving')
}finally{await vite.close();delete globalThis.__courseFormTest;if(previousRaf)globalThis.requestAnimationFrame=previousRaf;else delete globalThis.requestAnimationFrame}
