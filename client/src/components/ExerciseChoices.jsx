import SignVideo from './SignVideo'
import { useState } from 'react'
import './ExerciseChoices.css'

export default function ExerciseChoices({ question, selected, disabled, onChoose }) {
 const [failed,setFailed]=useState({})
 const availability=(key,available)=>setFailed(current=>({...current,[key]:!available}))
 const unavailable=Object.values(failed).some(Boolean)||(question.answer_type==='watch_choice'&&!question.video_path)||(question.answer_type==='video_choice'&&question.options.some(option=>!option.video_path))
 return <div className="exercise-choices">
  {question.answer_type==='watch_choice'&&(question.video_path?<SignVideo path={question.video_path} label="Question video" onAvailabilityChange={available=>availability('question',available)}/>:<p role="alert">The question video is unavailable. Please retry the lesson later.</p>)}
  <div className={question.answer_type==='video_choice'?'exercise-video-grid':'exercise-text-choices'}>
   {question.options.map((option,index)=><div className="exercise-choice" key={option.id}>
    {question.answer_type==='video_choice'&&(option.video_path?<SignVideo path={option.video_path} label={`Choice ${index+1}`} onAvailabilityChange={available=>availability(option.id,available)}/>:<p role="alert">This choice video is unavailable.</p>)}
    <label><input type="radio" name={`answer-${question.id}`} checked={selected===option.id} disabled={disabled||unavailable} onChange={()=>onChoose(option.id)}/><span>{question.answer_type==='video_choice'?`Choose video ${index+1}`:option.option_text}</span></label>
   </div>)}
  </div>
 </div>
}
