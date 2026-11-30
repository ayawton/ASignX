import assert from 'node:assert/strict'
import { createServer } from 'vite'
const fixture={id:'course',title:'Fingerspelling',description:'Build your skills.',is_published:false,is_archived:false,lessons:[1,2].map(n=>({id:`lesson${n}`,title:`Lesson ${n}`,content:'Written material',sort_order:n,xp_reward:10,sign_ids:[],exercises:[],locked:false}))}
const h={states:[],refs:[],effects:[],stateIndex:0,refIndex:0,calls:[],allowDiscard:false,confirms:0,failure:null,fixture}
globalThis.__contentTest=h
const oldWindow=globalThis.window,oldDocument=globalThis.document,oldRaf=globalThis.requestAnimationFrame
const listeners=new Map()
globalThis.window={location:{href:'https://asignx.test/dashboard/admin/courses/course',pathname:'/dashboard/admin/courses/course',search:''},addEventListener:(type,callback)=>listeners.set(type,callback),removeEventListener:type=>listeners.delete(type),confirm(){h.confirms++;return h.allowDiscard}}
globalThis.document={addEventListener:(type,callback)=>listeners.set(type,callback),removeEventListener:type=>listeners.delete(type)}
globalThis.requestAnimationFrame=callback=>callback()
const vite=await createServer({cacheDir: "node_modules/.vite-tests/course-content.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react','react-router-dom'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'content-test',enforce:'pre',
 resolveId(source,importer){
  if(!importer?.replaceAll('\\','/').endsWith('/AdminCourse.jsx'))return
  if(['../components/MarkdownContent','../components/MarkdownEditor'].includes(source))return '\0content-test:'+source
  if(['react','react-router-dom','../auth','../components/CourseLifecycle','../components/ExerciseEditor','../components/LessonSigns','../components/SignPreview','../components/SignPreviewProvider','../components/SaveState','../components/CustomSelect','../components/AppDialog','../useFormScrollCue'].includes(source))return '\0content-test:'+source
 },
 load(id){
  if(!id.startsWith('\0content-test:'))return
  if(id.endsWith(':react'))return `const h=globalThis.__contentTest;
   export function useState(initial){const i=h.stateIndex++;if(!(i in h.states))h.states[i]=initial;return [h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}
   export function useRef(initial){const i=h.refIndex++;return h.refs[i]??={current:initial}}
   export function useEffect(callback){h.effects.push(callback)}`
  if(id.endsWith(':react-router-dom'))return `export const Link='a';export const useParams=()=>({id:'course'});`
  if(id.endsWith(':../auth'))return `export const useAuth=()=>({user:{id:'admin'}});export async function api(path,options){const h=globalThis.__contentTest;h.calls.push({path,...options});if(options){if(h.failure)throw h.failure;return {id:'saved'}}return path.endsWith('recognition-signs')?{labels:['A','B','C']}:path.endsWith('/signs')?[]:structuredClone(h.fixture)}`
  if(id.endsWith(':../useFormScrollCue'))return 'export default ()=>false'
  return 'export default function Child(){return null}'
 }
}]})
try{
 const {default:Page}=await vite.ssrLoadModule('/src/pages/AdminCourse.jsx')
 function render(){h.stateIndex=0;h.refIndex=0;h.effects=[];const page=Page();return page.type(page.props)}
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const found=find(child,predicate);if(found)return found}}
 const input=(tree,name)=>find(tree,n=>n.props?.id===`lesson-${name}`)
 const lesson=(tree,n)=>find(find(tree,node=>node.props?.className==='course-lesson-list').props.children[n],node=>node.type==='button')
 const submit=tree=>find(tree,n=>n.type==='form').props.onSubmit({preventDefault(){}})
 async function mount(course){h.states=[];h.refs=[];h.fixture=course;render();h.effects[0]();h.effects[1]();await new Promise(resolve=>setTimeout(resolve,0));return render()}
 let tree=await mount(fixture)
 assert.ok(find(find(tree,n=>n.props?.className==='course-content-toolbar'),n=>n.props?.className?.includes('course-publish-button')),'Publish stays in the bottom header action row')
 assert.equal(find(tree,n=>n.props?.className==='course-more-actions'),undefined,'Lifecycle actions are no longer hidden in a dropdown')
 assert.ok(find(find(tree,n=>n.props?.className==='course-content-tools'),n=>n.props?.course?.id==='course'),'Lifecycle actions appear directly beside course details')
 assert.equal(find(find(tree,n=>n.props?.className==='course-outline-heading'),n=>n.props?.['aria-label']==='Import lessons').props.to,'/dashboard/admin/courses/course/import','Import icon belongs to the outline heading')
 find(tree,n=>n.props?.className?.includes('course-publish-button')).props.onClick();tree=render()
 assert.ok(find(tree,n=>n.props?.className?.includes('course-publish-confirm')),'Publish opens confirmation when the editor is closed')
 assert.equal(find(tree,n=>n.type==='a'&&[n.props.children].flat().some(child=>typeof child==='string'&&child.trim()==='Edit course details')).props.to,'/dashboard/admin/courses/course/edit?from=lessons')
 lesson(tree,0).props.onClick();tree=render()
 assert.equal(find(tree,n=>n.props?.['aria-controls']==='lesson-sign-settings').props['aria-expanded'],false,'Saved lessons start with signs collapsed')
 const publishButton=find(tree,n=>n.props?.className?.includes('course-publish-button'))
 assert.equal(publishButton.props.className,'btn course-publish-button','Publish keeps its primary appearance while editing')
 assert.equal(publishButton.props['aria-describedby'],undefined)
 assert.equal(publishButton.props.disabled,false)
 publishButton.props.onClick();tree=render()
 assert.equal(find(tree,n=>n.props?.title==='Finish editing this lesson').props.confirmLabel,'Got it')
 find(tree,n=>n.props?.title==='Finish editing this lesson').props.onConfirm();tree=render()
 assert.equal(find(tree,n=>n.props?.className?.includes('course-publish-confirm')),undefined,'An open lesson cannot start publication')
 assert.equal(find(tree,n=>n.props?.id==='course-publish-help'),undefined,'Opening a lesson does not insert helper text in the header')
 assert.equal(input(tree,'title').props.value,'Lesson 1')
 input(tree,'title').props.onChange({target:{value:'Revised'}});tree=render()
 assert.equal(find(tree,n=>n.props?.id==='course-publish-help'),undefined,'Dirty edits do not add header content either')
 assert.ok(find(tree,n=>n.props?.className==='course-unsaved'))
 const cleanup=h.effects[3]()
 let prevented=false
 listeners.get('click')({button:0,target:{closest:()=>({href:'https://asignx.test/dashboard/admin/courses',target:'',hasAttribute:()=>false})},preventDefault(){prevented=true},stopPropagation(){}})
 assert.equal(prevented,true,'Declining a page-link discard prevents navigation')
 tree=render();find(tree,n=>n.props?.title==='Discard unsaved changes?').props.onCancel();tree=render()
 let unloadPrevented=false
 listeners.get('beforeunload')({preventDefault(){unloadPrevented=true}})
 assert.equal(unloadPrevented,true,'Refresh/tab-close warning is registered while dirty')
 cleanup();h.confirms=0
 lesson(tree,1).props.onClick();tree=render()
 assert.equal(input(tree,'title').props.value,'Revised','Declining discard keeps the current edits')
 find(tree,n=>n.props?.title==='Discard unsaved changes?').props.onCancel();tree=render()
 lesson(tree,1).props.onClick();tree=render()
 find(tree,n=>n.props?.title==='Discard unsaved changes?').props.onConfirm();tree=render()
 assert.equal(input(tree,'title').props.value,'Lesson 2')
 input(tree,'title').props.onChange({target:{value:' '}});tree=render()
 await submit(tree);tree=render()
 assert.equal(input(tree,'title').props['aria-invalid'],true)
 assert.equal(h.calls.filter(call=>call.method==='POST').length,0)
 input(tree,'title').props.onChange({target:{value:'Saved lesson'}});tree=render()
 assert.equal(input(tree,'sort_order'),undefined,'Order is managed through outline arrows')
 find(tree,n=>n.type==='button'&&Array.isArray(n.props.children)&&n.props.children.at(-1)==='Add question').props.onClick();tree=render()
 assert.ok(find(tree,n=>n.props?.id==='lesson-question-types'),'Add question first presents types')
 find(tree,n=>n.type==='button'&&n.props.children==='Multiple choice').props.onClick();tree=render()
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.expanded,true,'New questions start expanded')
 find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.onExpandedChange(false);tree=render()
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.expanded,false,'Questions collapse without removing their data')
 assert.equal(find(tree,n=>n.props?.['aria-controls']==='lesson-question-settings'),undefined,'Knowledge check has no section toggle')
 await submit(tree);tree=render()
 assert.ok(!find(tree,n=>n.props?.id==='lesson-question-settings').props.hidden,'Knowledge check stays visible')
 const exercise=find(tree,n=>Boolean(n.props?.question)&&n.props.index===0)
 assert.equal(exercise.props.expanded,true,'Invalid question itself reopens before field focus')
 assert.equal(exercise.props.errors['exercises.0.prompt'],'Enter the question text.')
 const editedOptions=exercise.props.question.options.map((option,index)=>index===0?{...option,option_text:'A'}:option)
 exercise.props.onChange({options:editedOptions});tree=render()
 const partlyFixed=find(tree,n=>Boolean(n.props?.question)&&n.props.index===0)
 assert.equal(partlyFixed.props.errors['exercises.0.options.0.option_text'],undefined,'Corrected choice clears its own error')
 assert.equal(partlyFixed.props.errors['exercises.0.options.1.option_text'],'Enter this answer choice.','Other empty choices stay invalid')
 assert.equal(partlyFixed.props.errors['exercises.0.prompt'],'Enter the question text.','Choice edits preserve prompt errors')
 partlyFixed.props.onChange({prompt:'Choose A',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]});tree=render()
 h.failure=new Error('Data service unavailable');await submit(tree);tree=render()
 assert.equal(find(tree,n=>n.props?.role==='alert').props.children,'Data service unavailable')
 assert.ok(find(tree,n=>n.props?.className==='course-unsaved'),'Failed saves retain the unsaved indicator')
 h.failure=null;await submit(tree)
 assert.equal(JSON.parse(h.calls.at(-1).body).title,'Saved lesson')
 tree=await mount({...fixture,is_published:true})
 lesson(tree,0).props.onClick();tree=render()
 assert.equal(input(tree,'title').props.disabled,true,'Published lesson fields remain read only while disclosure controls stay usable')
 assert.equal(find(find(tree,n=>n.type==='form'),n=>n.type==='fieldset').props.disabled,false,'Read-only review can still expand and collapse sections')
 assert.equal(find(tree,n=>n.type==='button'&&n.props.children==='Save lesson'),undefined)
 tree=await mount({...fixture,is_archived:true})
 lesson(tree,0).props.onClick();tree=render()
 assert.equal(input(tree,'title').props.disabled,true,'Archived lesson editing stays locked')
 tree=await mount({...fixture,lessons:[{...fixture.lessons[0],exercises:[{prompt:'Saved question',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]}]}]})
 lesson(tree,0).props.onClick();tree=render()
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.expanded,false,'Saved questions start collapsed')
 find(tree,n=>n.type==='button'&&Array.isArray(n.props.children)&&n.props.children.at(-1)==='Add question').props.onClick();tree=render()
 find(tree,n=>n.type==='button'&&n.props.children==='Multiple choice').props.onClick();tree=render()
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.expanded,false,'Adding a question preserves saved question collapse')
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===1).props.expanded,true,'Added question opens beside collapsed saved questions')
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===1).props.focusOnAdd,true,'Newly added question receives focus')
 assert.equal(find(tree,n=>Boolean(n.props?.question)&&n.props.index===0).props.focusOnAdd,false,'Existing questions do not take focus')
 h.allowDiscard=true
 find(tree,n=>n.type==='button'&&n.props?.className?.includes('course-add-lesson')).props.onClick();tree=render()
 find(tree,n=>n.props?.title==='Discard unsaved changes?').props.onConfirm();tree=render()
 assert.equal(find(tree,n=>n.props?.['aria-controls']==='lesson-sign-settings').props['aria-expanded'],true,'New lessons start with signs expanded')
 tree=await mount({...fixture,lessons:[{...fixture.lessons[0],sign_ids:['A'],exercises:[{prompt:'Sign A',answer_type:'recognition',sign_id:'A',options:[]}]}]})
 lesson(tree,0).props.onClick();tree=render()
 find(tree,n=>Array.isArray(n.props?.signIds)).props.onChange([]);tree=render()
 let removal=find(tree,n=>n.props?.title==='Remove sign link?')
 assert.ok(removal,'Saved sign removal requires confirmation')
 assert.ok(JSON.stringify(removal.props.children).includes('Question 1'),'Removal identifies the camera question using the link')
 assert.deepEqual(find(tree,n=>Array.isArray(n.props?.signIds)).props.signIds,['A'],'Pending removal does not change the draft')
 removal.props.onCancel();tree=render()
 assert.deepEqual(find(tree,n=>Array.isArray(n.props?.signIds)).props.signIds,['A'],'Cancellation preserves links')
 find(tree,n=>Array.isArray(n.props?.signIds)).props.onChange([]);tree=render()
 find(tree,n=>n.props?.title==='Remove sign link?').props.onConfirm();tree=render()
 assert.deepEqual(find(tree,n=>Array.isArray(n.props?.signIds)).props.signIds,[])
 assert.equal(find(tree,n=>n.props?.question).props.question.sign_id,'A','Removing a link never silently changes its question')
 await submit(tree);tree=render()
 assert.ok(find(tree,n=>n.props?.question).props.errors['exercises.0.sign_id'],'Camera target must be replaced before saving')
 const options=[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]
 tree=await mount({...fixture,lessons:[{...fixture.lessons[0],exercises:[{id:'first',prompt:'First',answer_type:'choice',options},{id:'second',prompt:'Second',answer_type:'choice',options}]}]})
 lesson(tree,0).props.onClick();tree=render()
 let firstQuestion=find(tree,n=>n.props?.question?.id==='first')
 const stableKey=firstQuestion.key
 firstQuestion.props.onExpandedChange(true);tree=render()
 const beforeMove=h.calls.length
 find(tree,n=>n.props?.question?.id==='first').props.onMove(1);tree=render()
 firstQuestion=find(tree,n=>n.props?.question?.id==='first')
 assert.equal(firstQuestion.props.index,1)
 assert.equal(firstQuestion.props.expanded,true)
 assert.equal(firstQuestion.key,stableKey,'The question component stays mounted under its stable key')
 assert.equal(h.calls.length,beforeMove,'Reorder does not write to the database')
 await submit(tree)
 assert.deepEqual(JSON.parse(h.calls.at(-1).body).exercises.map(q=>q.id),['second','first'],'Save persists the authoring order')
 tree=await mount(fixture)
 const initialCalls=h.calls.length
 find(tree,n=>n.props?.['aria-label']==='Move Lesson 1 down').props.onClick();tree=render()
 assert.equal(h.calls.length,initialCalls,'Outline arrows do not write until saved')
 assert.ok(find(tree,n=>n.props?.className?.includes('course-publish-button')).props.disabled,'Publication waits for the order to be saved')
 await find(tree,n=>n.type==='button'&&n.props.children==='Save lesson order').props.onClick();tree=render()
 assert.deepEqual(JSON.parse(h.calls.at(-1).body),{lesson_ids:['lesson2','lesson1'],expected_ids:['lesson1','lesson2']})
 assert.equal(find(tree,n=>n.props?.className==='course-order-actions'),undefined)
 console.log('PASS lesson selection, discard protection, inline validation, service errors, saving, type picker, explicit outline order save and published locks')
}finally{await vite.close();delete globalThis.__contentTest;if(oldWindow)globalThis.window=oldWindow;else delete globalThis.window;if(oldDocument)globalThis.document=oldDocument;else delete globalThis.document;if(oldRaf)globalThis.requestAnimationFrame=oldRaf;else delete globalThis.requestAnimationFrame}
