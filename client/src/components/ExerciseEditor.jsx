import { useState } from 'react'
import SignVideo from './SignVideo'
import ExerciseChoices from './ExerciseChoices'

const types={choice:'Single choice',boolean:'True / false',recognition:'Sign with camera',fingerspelling:'Fingerspell a word',watch_choice:'Watch and choose',video_choice:'Choose the correct video'}
const required=<span role="img" aria-label="Required" style={{color:'#a52b38'}}>*</span>
export default function ExerciseEditor({ question:q, index, signs, supported, recognitionError, onChange, onRemove }) {
 const [preview,setPreview]=useState(false)
 const type=q.answer_type||'choice',camera=['recognition','fingerspelling'].includes(type)
 const videos=signs.filter(sign=>sign.is_published)
 const option=(choice,change)=>onChange({options:q.options.map((o,i)=>i===choice?{...o,...change}:o)})
 const media=signs.find(s=>s.id===q.sign_id)
 const previewQuestion={...q,id:`preview-${index}`,video_path:media?.demo_path,options:q.options.map((o,i)=>({...o,id:String(i),video_path:signs.find(s=>s.id===o.sign_id)?.demo_path}))}
 return <fieldset className="admin-question"><legend>Question {index+1}</legend>
  <label><span>Answer type {required}</span><select value={type} onChange={event=>{const next=event.target.value;setPreview(false);onChange({answer_type:next,sign_id:null,target_word:null,options:['recognition','fingerspelling'].includes(next)?[]:next==='boolean'?[{option_text:'True',is_correct:true},{option_text:'False',is_correct:false}]:[{option_text:'',is_correct:true},{option_text:'',is_correct:false}]})}}>{Object.entries(types).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <label><span>Question text {required}</span><textarea required maxLength={1000} rows={2} value={q.prompt} onChange={e=>onChange({prompt:e.target.value})}/></label>
  {type==='fingerspelling'&&<><label><span>Target word {required}</span><input required maxLength={20} pattern="[A-IK-Y]{1,20}" value={q.target_word||''} onChange={e=>onChange({target_word:e.target.value.toUpperCase()})}/></label><p>Use 1–20 letters, without spaces, J or Z. Every letter must be supported by the running model. Repeated letters require lowering the hand briefly.</p></>}
  {['recognition','watch_choice'].includes(type)&&<label><span>{type==='recognition'?'Target sign':'Question sign (video used when available)'} {required}</span><select required value={q.sign_id||''} onChange={e=>onChange({sign_id:e.target.value})}><option value="">Choose a lesson sign</option>{(type==='recognition'?signs.filter(s=>s.is_published&&supported?.includes(s.gloss)):videos).map(sign=><option key={sign.id} value={sign.id}>{sign.gloss}</option>)}</select></label>}
  {camera&&<p>{recognitionError||'Camera targets are checked against the running model when saving.'}</p>}
  {!camera&&q.options.map((o,choice)=><div className="admin-option" key={choice}>
   <label className="admin-correct"><input type="radio" name={`correct-${index}`} checked={o.is_correct} onChange={()=>onChange({options:q.options.map((item,i)=>({...item,is_correct:i===choice}))})}/><span>Correct answer {choice+1}</span></label>
   {type==='video_choice'?<label><span>Choice {choice+1} sign {required}</span><select required value={o.sign_id||''} onChange={e=>option(choice,{sign_id:e.target.value,option_text:`Video ${choice+1}`})}><option value="">Choose a sign</option>{videos.map(sign=><option key={sign.id} value={sign.id}>{sign.gloss}</option>)}</select></label>:<label><span>Choice {choice+1} {required}</span><input required maxLength={500} readOnly={type==='boolean'} value={o.option_text} onChange={e=>option(choice,{option_text:e.target.value})}/></label>}
   {q.options.length>2&&<button className="text-link" type="button" onClick={()=>{const options=q.options.filter((_,i)=>i!==choice);if(!options.some(item=>item.is_correct))options[0]={...options[0],is_correct:true};onChange({options})}}>Remove choice {choice+1}</button>}
  </div>)}
  <div className="admin-actions">{!camera&&type!=='boolean'&&q.options.length<6&&<button type="button" className="text-link" onClick={()=>onChange({options:[...q.options,{option_text:'',is_correct:false}]})}>Add answer choice</button>}<button type="button" className="text-link" onClick={()=>setPreview(value=>!value)}>{preview?'Hide preview':'Preview exercise'}</button><button type="button" className="text-link" onClick={onRemove}>Remove question {index+1}</button></div>
  {preview&&<section className="studio-progress-panel"><h3>Learner preview</h3><p>{q.prompt}</p>{camera?<><p>{type==='fingerspelling'?`Fingerspell ${q.target_word||'…'}`:`Sign ${media?.gloss||'…'}`}</p><p>The learner starts their camera here. This preview does not submit answers.</p></>:<ExerciseChoices question={previewQuestion} disabled onChoose={()=>{}}/>}{type==='recognition'&&media?.demo_path&&<SignVideo path={media.demo_path} label="Target preview"/>}</section>}
 </fieldset>
}
