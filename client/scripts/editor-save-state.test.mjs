import assert from 'node:assert/strict'
import { createServer } from 'vite'
const h={states:[],refs:[],effects:[],r:0,i:0};globalThis.__editorStateTest=h
const vite=await createServer({cacheDir: "node_modules/.vite-tests/editor-save-state.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'editor-state-test',enforce:'pre',
 resolveId(source,importer){if(['ExerciseEditor.jsx','ExerciseChoices.jsx'].includes(importer?.replaceAll('\\','/').split('/').at(-1))&&(source==='react'||source.startsWith('./')))return '\0editor-state:'+source},
 load(id){if(!id.startsWith('\0editor-state:'))return;if(id.endsWith(':react'))return `const h=globalThis.__editorStateTest;export function useState(initial){const i=h.i++;if(!(i in h.states))h.states[i]=initial;return[h.states[i],v=>h.states[i]=typeof v==='function'?v(h.states[i]):v]}export function useEffect(fn){h.effects.push(fn)}export function useRef(value){return h.refs[h.r++]??={current:value}}export const useId=()=> 'question-test'`;if(id.endsWith(':./QuestionPreview'))return 'export function QuestionPreviewButton(){return null}';return 'export default function Child(){return null}'}
}]})
try{
 const {default:Editor}=await vite.ssrLoadModule('/src/components/ExerciseEditor.jsx')
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const match=find(child,predicate);if(match)return match}}
 const saved={id:'q',prompt:'Choose A',answer_type:'choice',options:[{id:'a',option_text:'A',is_correct:true},{id:'b',option_text:'B',is_correct:false},{option_text:'C',is_correct:false}]}
 let change=null,removed=0
 const props={question:saved,savedQuestion:structuredClone(saved),index:0,signs:[],onChange:value=>{change=value},onRemove:()=>removed++}
 function render(extra={}){h.i=0;h.r=0;return Editor({...props,...extra})}
 let tree=render();assert.equal(find(tree,n=>n.props?.status).props.status,'saved')
 assert.equal(find(tree,n=>n.props?.id==='exercise-0-sign_id'),undefined,'Text-only questions hide optional media initially')
 find(tree,n=>n.type==='button'&&n.props.children==='Add question video').props.onClick();tree=render()
 assert.ok(find(tree,n=>n.props?.id==='exercise-0-sign_id'),'Add video reveals the existing sign picker')
 find(tree,n=>n.type==='button'&&n.props.children==='Remove question video').props.onClick();tree=render()
 assert.deepEqual(change,{sign_id:null});change=null
 assert.equal(find(tree,n=>n.props?.id==='exercise-0-sign_id'),undefined)
 tree=render({question:{...saved,sign_id:'A'}})
 assert.ok(find(tree,n=>n.props?.id==='exercise-0-sign_id'),'Existing question videos reveal the selector')
 let videoDraft={...saved,sign_id:'A'}
 const videoProps={signs:[{id:'A',gloss:'A',is_published:true}],onChange:patch=>{videoDraft={...videoDraft,...patch}}}
 tree=render({...videoProps,question:videoDraft})
 find(tree,n=>n.type==='button'&&n.props.children==='Remove question video').props.onClick()
 assert.equal(videoDraft.sign_id,null,'Removal clears the payload reference immediately')
 tree=render({...videoProps,question:videoDraft})
 find(tree,n=>n.type==='button'&&n.props.children==='Add question video').props.onClick()
 assert.equal(videoDraft.sign_id,'A','Re-adding restores the locally remembered published video')
 tree=render({...videoProps,question:videoDraft})
 find(tree,n=>n.type==='button'&&n.props.children==='Remove question video').props.onClick()
 tree=render({...videoProps,signs:[],question:videoDraft})
 find(tree,n=>n.type==='button'&&n.props.children==='Add question video').props.onClick()
 assert.equal(videoDraft.sign_id,null,'A no-longer-published video is not silently restored')
 tree=render({question:{...saved,answer_type:'recognition',options:[]}})
 assert.ok(find(tree,n=>n.props?.id==='exercise-0-sign_id'),'Camera targets are always directly visible')
 tree=render()
 assert.equal(tree.props['data-invalid'],undefined)
 tree=render({errors:{'exercises.0.options.1.option_text':'Enter this answer choice.'}})
 assert.equal(tree.props['data-invalid'],true,'Any nested field error marks the entire question')
 assert.equal(find(tree,n=>n.props?.status).props.status,'error','Errors override the normal save indicator')
 assert.equal(find(tree,n=>n.props?.question&&n.props?.signs),undefined,'Invalid questions hide the preview action')
 tree=render({errors:{'exercises.1.prompt':'Enter the question text.'}})
 assert.equal(tree.props['data-invalid'],undefined,'Other questions do not mark this card invalid')
 assert.equal(find(tree,n=>n.props?.status).props.status,'saved','Normal save status returns when this question is valid')
 let cardFocus=0
 const card={focus(options){assert.equal(options.preventScroll,true);cardFocus++}}
 assert.equal(tree.props.tabIndex,-1,'Card clicks do not add extra keyboard stops')
 tree.props.onClick({target:{closest:()=>null},currentTarget:card})
 assert.equal(cardFocus,1,'Empty card space focuses the question')
 for(const control of ['input','label','button','video','popover']){
  tree.props.onClick({target:{closest:()=>({type:control})},currentTarget:card})
 }
 assert.equal(cardFocus,1,'Interactive descendants retain their own focus')
 tree=render({question:{...saved,prompt:'Edited'}});assert.equal(find(tree,n=>n.props?.status).props.status,'dirty')
 tree=render({question:{...saved,id:undefined}});assert.equal(find(tree,n=>n.props?.status).props.status,'new')
 tree=render();find(tree,n=>n.props?.['aria-label']==='Delete choice 1').props.onClick();tree=render()
 const confirmation=find(tree,n=>n.props?.title==='Delete saved choice?')
 assert.ok(confirmation);assert.equal(change,null)
 confirmation.props.onCancel();assert.equal(change,null,'Cancelling preserves saved choices')
 tree=render();find(tree,n=>n.props?.['aria-label']==='Delete choice 1').props.onClick();tree=render()
 find(tree,n=>n.props?.title==='Delete saved choice?').props.onConfirm()
 assert.equal(change.options.length,2);assert.ok(change.options.every(o=>!o.is_correct),'Deleting the correct answer does not silently assign another')
 tree=render();find(tree,n=>n.props?.['aria-label']==='Delete question 1').props.onClick();tree=render()
 assert.equal(removed,0);find(tree,n=>n.props?.title==='Delete question?').props.onConfirm();assert.equal(removed,1)
 tree=render({disabled:true});assert.equal(find(tree,n=>n.props?.['aria-label']==='Delete question 1'),undefined)
 assert.equal(find(tree,n=>n.props?.id==='exercise-0-prompt').props.disabled,true)
 let draft=structuredClone(saved)
 const switchType=next=>{
  tree=render({question:draft,onChange:patch=>{draft={...draft,...patch}}})
  find(tree,n=>n.props?.value===draft.answer_type&&n.props?.onChange).props.onChange({target:{value:next}})
 }
 switchType('boolean');assert.equal(draft.options[0].option_text,'True')
 draft.options[0].is_correct=false;draft.options[1].is_correct=true;draft.sign_id='question-video'
 switchType('fingerspelling');draft.target_word='HELLO'
 switchType('choice');assert.deepEqual(draft.options,saved.options,'Restores saved and unsaved choices without confirmation')
 switchType('boolean');assert.equal(draft.options[1].is_correct,true);assert.equal(draft.sign_id,'question-video')
 switchType('fingerspelling');assert.equal(draft.target_word,'HELLO')
 assert.equal('typeDrafts' in draft,false,'Alternate type drafts stay outside the save payload')
 let focusAfterMutation=0
 tree.props.ref.current={focus(options){assert.equal(options.preventScroll,true);focusAfterMutation++}}
 draft={...saved,options:Array.from({length:5},(_,i)=>({option_text:String(i),is_correct:i===0}))}
 tree=render({question:draft,onChange:patch=>{draft={...draft,...patch}}})
 find(tree,n=>n.type==='button'&&n.props?.children?.at?.(-1)==='Add choice').props.onClick()
 tree=render({question:draft});h.effects.at(-1)()
 assert.equal(focusAfterMutation,1,'Reaching the choice limit restores card focus')
 assert.equal(find(tree,n=>n.type==='button'&&n.props?.children?.at?.(-1)==='Add choice').props.disabled,true)
 find(tree,n=>n.props?.['aria-label']==='Delete choice 6').props.onClick()
 tree=render({question:{...draft,...change}});h.effects.at(-1)()
 assert.equal(focusAfterMutation,2,'Removing an unsaved choice restores card focus')
 let movement=0
 tree=render({index:0,onMove:offset=>{movement=offset},canMoveUp:false,canMoveDown:true})
 assert.equal(find(tree,n=>n.props?.['aria-label']==='Move question 1 up').props.disabled,true)
 find(tree,n=>n.props?.['aria-label']==='Move question 1 down').props.onClick()
 assert.equal(movement,1)
 tree=render({index:1,onMove(){},canMoveUp:true,canMoveDown:false});h.effects.at(-1)()
 assert.equal(focusAfterMutation,3,'Focus moves to the owning card after reordering')
 assert.equal(find(tree,n=>n.props?.['aria-label']==='Move question 2 down').props.disabled,true)
 tree=render({disabled:true,onMove(){},canMoveUp:true,canMoveDown:true})
 assert.equal(find(tree,n=>n.props?.['aria-label']?.startsWith('Move question')),undefined,'Read-only questions cannot reorder')
 const {default:Choices}=await vite.ssrLoadModule('/src/components/ExerciseChoices.jsx')
 h.states=[];h.i=0
 tree=Choices({question:{id:'q',answer_type:'choice',has_video:true,video_path:'question.mp4',options:[{id:'v',is_video:true,video_path:'answer.mp4'}]},onChoose(){}})
 const questionVideo=find(tree,n=>n.props?.path==='question.mp4'),answerVideo=find(tree,n=>n.props?.path==='answer.mp4')
 assert.ok(questionVideo.props.autoPlay&&questionVideo.props.loop&&answerVideo.props.autoPlay&&answerVideo.props.loop)
 assert.equal(questionVideo.props.playbackGroup,answerVideo.props.playbackGroup,'Question/choice videos share a concurrent playback group')
 console.log('PASS persisted/new/dirty indicators, saved choice/question confirmation, cancellation and read-only guards')
}finally{delete globalThis.__editorStateTest;await vite.close()}
