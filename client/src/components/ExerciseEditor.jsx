import { useId, useState } from 'react'
import { ChevronDown, ChevronRight, Trash2, Plus } from 'lucide-react'
import AppDialog from './AppDialog'
import SignVideo from './SignVideo'
import ExerciseChoices from './ExerciseChoices'
import SignPicker from './SignPicker'

const types={choice:'Multiple choice',boolean:'True / false',recognition:'Sign with camera',fingerspelling:'Fingerspell a word'}
const required=<span className="field-required" role="img" aria-label="Required">*</span>
export default function ExerciseEditor({ question:q, index, signs, lessonSignIds=[], supported, recognitionError, errors={}, expanded, onExpandedChange, disabled=false, onChange, onRemove }) {
 const [preview,setPreview]=useState(false)
 const [localOpen,setLocalOpen]=useState(true)
 const [confirmDelete,setConfirmDelete]=useState(false)
 const panelId=useId()
 const open=expanded??localOpen
 const summary=(q.prompt||'').trim().replace(/\s+/g,' ')
 const errorKey=name=>`exercises.${index}.${name}`
 const invalid=name=>({id:`exercise-${index}-${name}`,'aria-invalid':Boolean(errors[errorKey(name)]),'aria-describedby':errors[errorKey(name)]?`exercise-error-${index}-${name}`:undefined})
 const fieldError=name=>errors[errorKey(name)]&&<span className="field-error" id={`exercise-error-${index}-${name}`}>{errors[errorKey(name)]}</span>
 const type=['watch_choice','video_choice'].includes(q.answer_type)?'choice':q.answer_type||'choice',camera=['recognition','fingerspelling'].includes(type)
 const videos=signs.filter(sign=>sign.is_published)
 const option=(choice,change)=>onChange({options:q.options.map((o,i)=>i===choice?{...o,...change}:o)})
 const media=signs.find(s=>s.id===q.sign_id)
 const previewQuestion={...q,id:`preview-${index}`,video_path:media?.demo_path,options:q.options.map((o,i)=>({...o,id:String(i),video_path:signs.find(s=>s.id===o.sign_id)?.demo_path}))}
 return <section className="exercise-editor-disclosure">
  {confirmDelete&&<AppDialog title="Delete question?" confirmLabel="Delete question" danger onCancel={()=>setConfirmDelete(false)} onConfirm={()=>{setConfirmDelete(false);onRemove()}}><p>This removes the question from this lesson draft. Save the lesson to apply the change.</p></AppDialog>}
  <div className="exercise-question-header"><h4 className="exercise-question-heading"><button id={`${panelId}-toggle`} className="exercise-question-toggle" type="button" aria-expanded={open} aria-controls={panelId} title={summary||'New question'} onClick={()=>onExpandedChange?onExpandedChange(!open):setLocalOpen(!open)}>
   {open?<ChevronDown size={18} aria-hidden="true"/>:<ChevronRight size={18} aria-hidden="true"/>}
   <span>Question {index+1}</span><span className="exercise-question-summary">{summary?summary.slice(0,90)+(summary.length>90?'…':''):'New question'}</span>
  </button></h4>{!disabled&&<button className="danger-icon-button" type="button" aria-label={`Delete question ${index+1}`} title="Delete question" onClick={()=>setConfirmDelete(true)}><Trash2 size={18} aria-hidden="true"/></button>}</div>
  <fieldset id={panelId} className="exercise-question-body" hidden={!open} disabled={disabled} aria-labelledby={`${panelId}-toggle`}>
  <label><span>Question text {required}</span><input {...invalid('prompt')} required maxLength={1000} value={q.prompt} onChange={e=>onChange({prompt:e.target.value})}/>{fieldError('prompt')}</label>
  <div className="exercise-answer-toolbar">
  <label><span>Answer type {required}</span><select value={type} onChange={event=>{const next=event.target.value;setPreview(false);onChange({answer_type:next,sign_id:null,target_word:null,options:['recognition','fingerspelling'].includes(next)?[]:next==='boolean'?[{option_text:'True',is_correct:true},{option_text:'False',is_correct:false}]:[{option_text:'',is_correct:true},{option_text:'',is_correct:false}]})}}>{Object.entries(types).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  {!camera&&<label><span>Correct answer {required}</span><select {...invalid('options')} required value={q.options.some(o=>o.is_correct)?String(q.options.findIndex(o=>o.is_correct)):''} onChange={e=>onChange({options:q.options.map((o,i)=>({...o,is_correct:String(i)===e.target.value}))})}><option value="">Choose an answer</option>{q.options.map((o,i)=><option key={i} value={String(i)}>{type==='boolean'?o.option_text:`Choice ${String.fromCharCode(65+i)}`}</option>)}</select>{fieldError('options')}</label>}
  {!camera&&type!=='boolean'&&<button type="button" className="btn btn-secondary" disabled={q.options.length>=6} onClick={()=>onChange({options:[...q.options,{option_text:'',is_correct:false}]})}><Plus size={17} aria-hidden="true"/>Add choice</button>}
  </div>
  {type==='fingerspelling'&&<><label><span>Target word {required}</span><input {...invalid('target_word')} required maxLength={20} pattern="[A-IK-Y]{1,20}" value={q.target_word||''} onChange={e=>onChange({target_word:e.target.value.toUpperCase()})}/>{fieldError('target_word')}</label><p>Use 1-20 letters, without spaces, J or Z. Every letter must be supported by the running model. Repeated letters require lowering the hand briefly.</p></>}
  {type!=='fingerspelling'&&<div className="exercise-media-field"><label htmlFor={`exercise-${index}-sign_id`}><span>{type==='recognition'?'Target sign':'Question video (optional)'} {type==='recognition'&&required}</span></label><SignPicker {...invalid('sign_id')} disabled={disabled} required={type==='recognition'} value={q.sign_id||''} onChange={id=>onChange({sign_id:id})} allowClear={!camera} placeholder={camera?'Choose a lesson sign':'Text only'} signs={type==='recognition'?signs.filter(s=>s.is_published&&lessonSignIds.includes(s.id)&&supported?.includes(s.gloss)):videos}/>{fieldError('sign_id')}{!camera&&media?.demo_path&&<SignVideo key={media.demo_path} path={media.demo_path} label="Question video preview"/>}</div>}
  {camera&&<p>{recognitionError||'Camera targets are checked against the running model when saving.'}</p>}
  {!camera&&type!=='boolean'&&q.options.map((o,choice)=><div className="exercise-choice-row" key={choice}>
   <label className="exercise-choice-format"><span>Format</span><select aria-label={`Choice ${choice+1} format`} value={o.sign_id!=null||q.answer_type==='video_choice'?'video':'text'} onChange={e=>option(choice,e.target.value==='video'?{sign_id:videos[0]?.id||'',option_text:`Video ${choice+1}`}:{sign_id:null,option_text:''})}><option value="text">Text</option><option value="video">Video</option></select></label>
   {o.sign_id!=null||q.answer_type==='video_choice'?<div className="exercise-media-field"><label htmlFor={`exercise-${index}-options.${choice}.sign_id`}><span>Choice {choice+1} sign {required}</span></label><SignPicker {...invalid(`options.${choice}.sign_id`)} required disabled={disabled} value={o.sign_id||''} signs={videos} onChange={id=>option(choice,{sign_id:id,option_text:`Video ${choice+1}`})}/>{fieldError(`options.${choice}.sign_id`)}{signs.find(s=>s.id===o.sign_id)?.demo_path&&<SignVideo key={o.sign_id} path={signs.find(s=>s.id===o.sign_id).demo_path} label={`Choice ${choice+1} preview`}/>}</div>:<label><span>Choice {choice+1} {required}</span><input {...invalid(`options.${choice}.option_text`)} required maxLength={500} value={o.option_text} onChange={e=>option(choice,{option_text:e.target.value})}/>{fieldError(`options.${choice}.option_text`)}</label>}
   {!disabled&&<button className="danger-icon-button" type="button" disabled={q.options.length<=2} aria-label={`Delete choice ${choice+1}`} title={q.options.length<=2?'Keep at least two choices':'Delete choice'} onClick={()=>onChange({options:q.options.filter((_,i)=>i!==choice)})}><Trash2 size={18} aria-hidden="true"/></button>}
  </div>)}
  <div className="admin-actions"><button type="button" className="text-link" onClick={()=>setPreview(value=>!value)}>{preview?'Hide preview':'Preview exercise'}</button></div>
  {preview&&<section className="studio-progress-panel"><h3>Learner preview</h3><p>{q.prompt}</p>{camera?<><p>{type==='fingerspelling'?`Fingerspell ${q.target_word||'…'}`:`Sign ${media?.gloss||'…'}`}</p><p>The learner starts their camera here. This preview does not submit answers.</p></>:<ExerciseChoices question={previewQuestion} disabled onChoose={()=>{}}/>}{type==='recognition'&&media?.demo_path&&<SignVideo path={media.demo_path} label="Target preview"/>}</section>}
 </fieldset></section>
}
