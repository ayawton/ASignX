import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite=await createServer({server:{middlewareMode:true},appType:'custom'})
try {
 const {default:Choices}=await vite.ssrLoadModule('/src/components/ExerciseChoices.jsx')
 const question={id:'question',answer_type:'video_choice',options:[{id:'one',option_text:'Secret answer gloss',video_path:'signs/one/video.mp4'},{id:'two',option_text:'Other gloss',video_path:'signs/two/video.mp4'}]}
 const videos=renderToStaticMarkup(h(Choices,{question,selected:'one',onChoose(){}}))
 assert.ok(videos.includes('Choose video 1')&&videos.includes('Choose video 2'))
 assert.ok(!videos.includes('Secret answer gloss')&&!videos.includes('Other gloss'))
 assert.equal((videos.match(/type="radio"/g)||[]).length,2)
 assert.ok(videos.includes('checked=""'))
 const missing=renderToStaticMarkup(h(Choices,{question:{...question,answer_type:'watch_choice'},onChoose(){}}))
 assert.ok(missing.includes('question video is unavailable'))
 const {default:Camera}=await vite.ssrLoadModule('/src/components/LessonSignAnswer.jsx')
 const word=renderToStaticMarkup(h(Camera,{lessonId:'lesson',runId:'run',exercise:{id:'word',answer_type:'fingerspelling',target_word:'BOOK'},onSolved(){}}))
 assert.ok(word.includes('Fingerspell BOOK')&&word.includes('0 of 4 letters captured'))
 assert.ok(!word.includes('Submit spelling'))
 const {default:Editor}=await vite.ssrLoadModule('/src/components/ExerciseEditor.jsx')
 const editor=renderToStaticMarkup(h(Editor,{question:{prompt:'Spell CAT',answer_type:'fingerspelling',target_word:'CAT',options:[]},index:0,signs:[],onChange(){},onRemove(){}}))
 for(const type of ['fingerspelling','watch_choice','video_choice'])assert.ok(editor.includes(`value="${type}"`))
 assert.ok(editor.includes('pattern="[A-IK-Y]{1,20}"'))
 const invalidEditor=renderToStaticMarkup(h(Editor,{question:{prompt:'',answer_type:'fingerspelling',target_word:'J',options:[]},index:0,signs:[],errors:{'exercises.0.prompt':'Enter the question text.','exercises.0.target_word':'Use supported letters.'},onChange(){},onRemove(){}}))
 assert.equal((invalidEditor.match(/aria-invalid="true"/g)||[]).length,2)
 assert.ok(invalidEditor.includes('aria-describedby="exercise-error-0-target_word"')&&invalidEditor.includes('Use supported letters.'))
 const collapsedEditor=renderToStaticMarkup(h(Editor,{question:{prompt:'Choose the letter A',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]},index:0,signs:[],expanded:false,onExpandedChange(){},onChange(){},onRemove(){}}))
 assert.ok(collapsedEditor.includes('aria-expanded="false"')&&collapsedEditor.includes('hidden=""'))
 assert.ok(collapsedEditor.includes('Choose the letter A')&&collapsedEditor.includes('value="B"'),'Collapsed questions retain their field values and expose a prompt summary')
 for(const type of ['choice','watch_choice','video_choice','boolean','recognition','fingerspelling']){
  const camera=['recognition','fingerspelling'].includes(type)
  const markup=renderToStaticMarkup(h(Editor,{question:{prompt:'Question first',answer_type:type,target_word:'CAT',options:camera?[]:[{option_text:'True',is_correct:true},{option_text:'False',is_correct:false}]},index:0,signs:[],onChange(){},onRemove(){}}))
  assert.ok(markup.indexOf('Question text')<markup.indexOf('Answer type'),'Prompt precedes answer controls')
  assert.equal(markup.includes('Add choice'),!camera&&type!=='boolean',`${type} choice controls`)
  assert.equal(markup.includes('Choose an answer'),!camera,`${type} answer selector`)
  assert.equal(markup.includes('Delete choice 1'),!camera&&type!=='boolean',`${type} choice deletion`)
  assert.ok(!markup.includes('type="radio"'),'Correct answers use a dropdown')
 }
 const readonly=renderToStaticMarkup(h(Editor,{question:{prompt:'Read only',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]},index:0,signs:[],disabled:true,onChange(){},onRemove(){}}))
 assert.ok(!readonly.includes('Delete question')&&!readonly.includes('Delete choice'),'Read-only questions hide delete controls')
 console.log('PASS visual answer labels, video error state, word camera initial state and new exercise editor choices')
} finally {await vite.close()}
