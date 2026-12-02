import {useRef,useState} from 'react'
import {api} from '../auth'
import MarkdownEditor from './MarkdownEditor'
import {showSuccessToast} from '../data/successToast'
import LessonSigns from './LessonSigns'
import SignPreviewProvider from './SignPreviewProvider'

export default function CurriculumLessonEditor({lesson,signs=[],onDirty,onBusy,onSaved,onClose}){
 const [title,setTitle]=useState(lesson.title),[content,setContent]=useState(lesson.content||''),[xp,setXp]=useState(lesson.xp_reward)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const flight=useRef(false)
 const [signIds,setSignIds]=useState(lesson.sign_ids||[])
 const readOnly=lesson.is_published
 function change(set,value){set(value);onDirty(true)}
 async function save(event){
  event.preventDefault();if(flight.current||readOnly)return
  flight.current=true;setBusy(true);onBusy(true);setError('')
  try{
   await api(`/admin/curriculum/lessons/${lesson.id}`,{method:'PUT',body:JSON.stringify({title,content,sign_ids:signIds,xp_reward:Number(xp),expected:{title:lesson.title,content:lesson.content??null,xp_reward:lesson.xp_reward,sign_ids:lesson.sign_ids||[]}})})
   await onSaved();onDirty(false);onClose();showSuccessToast('Lesson material saved.')
  }catch(e){setError(e.message)}finally{flight.current=false;setBusy(false);onBusy(false)}
 }
 return <form className="studio-lesson-card admin-form" onSubmit={save}>
  <h2>Lesson material</h2>
  {readOnly&&<p>Archive this lesson in the structure controls before editing its material or XP budget.</p>}
  {error&&<p role="alert">{error}</p>}
  <fieldset disabled={busy||readOnly}>
   <label>Lesson title<input required maxLength={150} value={title} onChange={e=>change(setTitle,e.target.value)}/></label>
   <MarkdownEditor id="curriculum-lesson-material" label="Reading material" maxLength={100000} value={content} onChange={e=>change(setContent,e.target.value)}/>
   <h3>Lesson signs</h3><SignPreviewProvider><LessonSigns signs={signs} signIds={signIds} questions={[]} active readOnly={readOnly||busy} onChange={ids=>change(setSignIds,ids)}/></SignPreviewProvider>
   <label>Lesson XP budget<input required type="number" min="0" max="2147483647" value={xp} onChange={e=>change(setXp,e.target.value)}/></label>
   <p>Published exercise rewards must fit within this budget. Material-only lessons award this amount on first completion.</p>
  </fieldset>
  <div className="admin-actions"><button className="btn" disabled={busy||readOnly}>{busy?'Saving.':'Save lesson material'}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>{onDirty(false);onClose()}}>Close and discard edits</button></div>
 </form>
}
