import assert from 'node:assert/strict'
import { lessonDraft, lessonChanged, lessonErrors, withQuestionEditorKey, questionEditorKey, moveQuestionState } from '../src/data/lessonEditor.js'
import { withChoiceOrder } from '../src/data/choiceOrder.js'
const original={id:'q',options:[{id:'text',option_text:'A'},{id:'video',is_video:true,video_path:'a.mp4'}]}
const reordered=withChoiceOrder(original,['video','text'])
assert.deepEqual(reordered.options.map(o=>o.id),['video','text'])
assert.equal(reordered.options[0],original.options[1],'Media and identities travel with the displayed choice')
assert.deepEqual(original.options.map(o=>o.id),['text','video'],'Never mutate lesson authoring order')
assert.deepEqual(withChoiceOrder(original,['video','text']),reordered,'Refresh/resume order stays stable')
assert.equal(withChoiceOrder(original,undefined),original,'Older run responses remain usable')
const course={lessons:[{id:'one',sort_order:2,title:'Letters',content:'',xp_reward:10,sign_ids:['A'],exercises:[{prompt:'Choose A',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]}]}]}
const draft=lessonDraft(course,course.lessons[0]), baseline=JSON.stringify(draft)
assert.equal(lessonChanged(draft,baseline),false)
draft.exercises[0].options[0].option_text='Changed'
assert.equal(course.lessons[0].exercises[0].options[0].option_text,'A','Editing options never mutates the outline source')
assert.equal(lessonChanged(draft,baseline),true)
assert.equal(lessonDraft(course,null).sort_order,3)
assert.deepEqual(lessonErrors(lessonDraft(course,course.lessons[0])),{},'Written material is not required to save a draft')
const invalid={...lessonDraft(course,null),sort_order:0,xp_reward:'',content:'x'.repeat(6001)}
const errors=lessonErrors(invalid)
for(const name of ['title','sort_order','xp_reward','content'])assert.ok(errors[name])
const word={...lessonDraft(course,null),title:'Words',exercises:[{answer_type:'fingerspelling',prompt:'Spell BOOK',target_word:'BOOK',options:[]}]}
assert.deepEqual(lessonErrors(word,['B','O','K']),{})
assert.ok(lessonErrors(word,['B','O'])['exercises.0.target_word'])
assert.ok(lessonErrors({...word,exercises:[{...word.exercises[0],target_word:'JAZZ'}]})['exercises.0.target_word'])
const video={...word,sign_ids:['A'],exercises:[{answer_type:'video_choice',prompt:'Choose a sign',options:[{sign_id:'A',option_text:'Video 1',is_correct:true},{sign_id:'A',option_text:'Video 2',is_correct:false}]}]}
assert.ok(lessonErrors(video)['exercises.0.options.1.sign_id'],'Video choices must be distinct lesson signs')
 const mixed={...video,exercises:[{...video.exercises[0],answer_type:'choice',options:[{option_text:'Text',is_correct:false},{option_text:'Video 2',sign_id:'A',is_correct:true}]}]}
 assert.deepEqual(lessonErrors(mixed),{})
 assert.deepEqual(lessonErrors({...mixed,sign_ids:[]}),{},'Video choices need not belong to Lesson signs')
 const legacy=lessonDraft({lessons:[]},{...course.lessons[0],exercises:video.exercises})
 assert.equal(legacy.exercises[0].answer_type,'choice')
 assert.equal(legacy.exercises[0].options[0].sign_id,'A','Legacy video choices keep their sign references')
const first=withQuestionEditorKey({prompt:'First',options:[]}),second=withQuestionEditorKey({prompt:'Second',options:[]})
const source={exercises:[first,second]}
const moved=moveQuestionState(source,{'exercises.0.prompt':'First error','exercises.1.options.0.option_text':'Second error',title:'Title error'},[0],0,1)
assert.equal(moved.draft.exercises[1],first,'Move the original question without losing local identity')
assert.equal(moved.draft.exercises[1][questionEditorKey],first[questionEditorKey])
assert.equal(moved.errors['exercises.1.prompt'],'First error')
assert.equal(moved.errors['exercises.0.options.0.option_text'],'Second error')
assert.equal(moved.errors.title,'Title error')
assert.deepEqual(moved.collapsed,[1],'Collapsed state follows its question')
assert.equal(source.exercises[0],first,'Reordering does not mutate the original array')
assert.equal(JSON.stringify(moved.draft).includes(first[questionEditorKey]),false,'Editor keys never enter save payloads')
assert.equal(withQuestionEditorKey({...first,prompt:'Edited'})[questionEditorKey],first[questionEditorKey],'Edits retain stable identity')
assert.equal(moveQuestionState(source,{},[],0,-1),null)
assert.equal(moveQuestionState(source,{},[],1,1),null)
console.log('PASS lesson drafts, nested edit isolation, validation and question reorder identity/error/collapse preservation')
