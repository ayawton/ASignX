import MarkdownContent from './MarkdownContent'
import SignVideo from './SignVideo'
import LearningImage from './LearningImage'
import { useId, useState } from 'react'
import './ExerciseChoices.css'

export default function ExerciseChoices({ question, selected, disabled, onChoose }) {
 const [failed,setFailed]=useState({})
 const playbackGroup=useId()
 const availability=(key,available)=>setFailed(current=>({...current,[key]:!available}))
 const videoChoice=option=>Boolean(option.is_video||option.sign_id||option.video_path)||question.answer_type==='video_choice'
 const questionVideo=Boolean(question.has_video||question.sign_id||question.video_path)||question.answer_type==='watch_choice'
 const unavailable=Object.values(failed).some(Boolean)||(questionVideo&&!question.video_path)||question.options.some(option=>videoChoice(option)&&!option.video_path)
 return <div className="exercise-choices">
  {questionVideo&&(question.video_path?<SignVideo autoPlay loop playbackGroup={playbackGroup} path={question.video_path} label="Question video" onAvailabilityChange={available=>availability('question',available)}/>:<p role="alert">The question video is unavailable. Please retry the lesson later.</p>)}
  <div className={question.options.some(option=>videoChoice(option)||option.image_path)?'exercise-video-grid':'exercise-text-choices'}>
   {question.options.map((option,index)=><div className={`exercise-choice${selected===option.id?' is-selected':''}`} key={option.id} onClick={event=>{
    if(disabled||unavailable||event.target.closest('button,a,input,select,textarea'))return
    onChoose(option.id)
   }}>
    {option.image_path&&<LearningImage path={option.image_path} label={`Sign image choice ${index+1}`} onAvailabilityChange={available=>availability(option.id,available)}/>}
    {videoChoice(option)&&(option.video_path?<SignVideo choiceControls autoPlay loop playbackGroup={playbackGroup} path={option.video_path} label={`Choice ${index+1}`} onAvailabilityChange={available=>availability(option.id,available)}/>:<p role="alert">This choice video is unavailable.</p>)}
    <button type="button" className="exercise-choice-button" aria-pressed={selected===option.id} disabled={disabled||unavailable} onClick={()=>onChoose(option.id)}><span>{option.image_path?`Choose image ${index+1}`:videoChoice(option)?`Choose video ${index+1}`:<MarkdownContent variant="inline">{option.option_text}</MarkdownContent>}</span></button>
   </div>)}
  </div>
 </div>
}
