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
 assert.ok(editor.includes('Fingerspell a word')&&!editor.includes('<select'),'Answer types use the shared custom dropdown')
 for(const type of ['watch_choice','video_choice'])assert.ok(!editor.includes(`value="${type}"`),'Legacy video types are folded into multiple choice')
 assert.ok(editor.includes('pattern="[A-IK-Y]{1,20}"'))
 const invalidEditor=renderToStaticMarkup(h(Editor,{question:{prompt:'',answer_type:'fingerspelling',target_word:'J',options:[]},index:0,signs:[],errors:{'exercises.0.prompt':'Enter the question text.','exercises.0.target_word':'Use supported letters.'},onChange(){},onRemove(){}}))
 assert.equal((invalidEditor.match(/aria-invalid="true"/g)||[]).length,2)
 assert.ok(invalidEditor.includes('aria-describedby="exercise-error-0-target_word"')&&invalidEditor.includes('Use supported letters.'))
 const collapsedEditor=renderToStaticMarkup(h(Editor,{question:{prompt:'Choose the letter A',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]},index:0,signs:[],expanded:false,onExpandedChange(){},onChange(){},onRemove(){}}))
 assert.ok(collapsedEditor.includes('aria-expanded="false"')&&collapsedEditor.includes('hidden=""'))
 assert.ok(collapsedEditor.includes('Choose the letter A')&&collapsedEditor.includes('value="B"'),'Collapsed questions retain their field values and expose a prompt summary')
 assert.ok(collapsedEditor.indexOf('aria-label="Preview question"')<collapsedEditor.indexOf('<fieldset'),'Collapsed questions keep the preview icon in the header')
 assert.equal((collapsedEditor.match(/aria-label="Preview question"/g)||[]).length,1,'Question preview is not duplicated at the bottom')
 for(const type of ['choice','watch_choice','video_choice','boolean','recognition','fingerspelling']){
  const camera=['recognition','fingerspelling'].includes(type)
  const markup=renderToStaticMarkup(h(Editor,{question:{prompt:'Question first',answer_type:type,target_word:'CAT',options:camera?[]:[{option_text:'True',is_correct:true},{option_text:'False',is_correct:false}]},index:0,signs:[],onChange(){},onRemove(){}}))
  assert.ok(markup.indexOf('Question text')<markup.indexOf('Answer type'),'Prompt precedes answer controls')
  assert.equal(markup.includes('Add choice'),!camera&&type!=='boolean',`${type} choice controls`)
  assert.equal(markup.includes('Correct answer'),!camera,`${type} answer selector`)
  assert.equal(markup.includes('Delete choice 1'),!camera&&type!=='boolean',`${type} choice deletion`)
  assert.ok(!markup.includes('type="radio"'),'Correct answers use a dropdown')
 }
 const readonly=renderToStaticMarkup(h(Editor,{question:{prompt:'Read only',answer_type:'choice',options:[{option_text:'A',is_correct:true},{option_text:'B',is_correct:false}]},index:0,signs:[],disabled:true,onChange(){},onRemove(){}}))
 assert.ok(!readonly.includes('Delete question')&&!readonly.includes('Delete choice'),'Read-only questions hide delete controls')
 const mixed=renderToStaticMarkup(h(Choices,{question:{id:'mixed',answer_type:'choice',options:[{id:'text',option_text:'Visible text'},{id:'video',sign_id:'A',option_text:'Hidden gloss',video_path:'signs/a.mp4'}]},onChoose(){}}))
 assert.ok(mixed.includes('Visible text')&&mixed.includes('Choose video 2')&&!mixed.includes('Hidden gloss'),'Each choice uses its own text or video presentation')
 const library=[{id:'A',gloss:'A',is_published:true},{id:'B',gloss:'B',is_published:true},{id:'hidden',gloss:'Hidden sign',is_published:false}]
 for(const type of ['choice','recognition']){
  const markup=renderToStaticMarkup(h(Editor,{question:{prompt:'Choose',answer_type:type,options:type==='choice'?[{sign_id:'B',option_text:'Video 1',is_correct:true},{option_text:'A',is_correct:false}]:[]},index:0,signs:library,lessonSignIds:['A'],supported:['A','B'],onChange(){},onRemove(){}}))
  assert.equal(markup.includes('>B</span>'),type==='choice','Video selections display in the searchable trigger while camera targets remain lesson-linked')
  assert.ok(!markup.includes('Hidden sign'),'Unpublished signs stay out of selectors')
 }
 const {SignPickerPanel,default:Picker}=await vite.ssrLoadModule('/src/components/SignPicker.jsx')
 const {filterSigns}=await vite.ssrLoadModule('/src/data/signPicker.js')
 const searchable=[{id:'A',gloss:'A',meaning:'Letter A',category:'Alphabet'},{id:'hello',gloss:'HELLO',meaning:'A greeting',category:'Everyday',demo_path:'signs/hello.mp4'}]
 assert.deepEqual(filterSigns(searchable,' GREET everyday ').map(s=>s.id),['hello'])
 assert.deepEqual(filterSigns(searchable,'letter a').map(s=>s.id),['A'])
 assert.equal(filterSigns(searchable,'no match').length,0)
 const picker=renderToStaticMarkup(h(Picker,{id:'picker',signs:searchable,value:'hello',onChange(){},'aria-invalid':true,'aria-describedby':'picker-error'}))
 assert.ok(picker.includes('HELLO · A greeting')&&picker.includes('aria-haspopup="dialog"')&&picker.includes('aria-describedby="picker-error"'))
 const panel=renderToStaticMarkup(h(SignPickerPanel,{id:'test-panel',signs:searchable,value:'A',allowClear:true,anchor:{current:null},onClose(){},onSelect(){}}))
 assert.ok(panel.includes('Search signs by name or meaning')&&panel.includes('Preview HELLO video')&&panel.includes('No video available')&&panel.includes('Text only'))
 assert.ok(!panel.includes('<video'),'Sign previews load only on request')
 const {default:Select}=await vite.ssrLoadModule('/src/components/CustomSelect.jsx')
 const select=renderToStaticMarkup(h(Select,{value:'b',disabled:true,'aria-label':'Test choices'},h('option',{value:'a'},'First'),h('option',{value:'b'},'Second')))
 assert.ok(select.includes('Second')&&select.includes('disabled=""')&&select.includes('aria-label="Test choices"')&&!select.includes('<select'),'Short dropdowns use the same accessible custom trigger')
 const shortPanel=renderToStaticMarkup(h(SignPickerPanel,{id:'short',signs:[{id:'a',gloss:'First'},{id:'b',gloss:'Second'}],value:'b',searchable:false,previews:false,anchor:{current:null},onClose(){},onSelect(){}}))
 assert.ok(shortPanel.includes('First')&&shortPanel.includes('Second')&&!shortPanel.includes('Search signs')&&!shortPanel.includes('Preview sign'),'Short option menus omit search and video actions')
 console.log('PASS visual answer labels, video error state, word camera initial state and new exercise editor choices')
} finally {await vite.close()}
