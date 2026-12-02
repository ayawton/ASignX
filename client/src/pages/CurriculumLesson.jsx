import { useEffect,useMemo,useRef,useState } from 'react'
import { api,useAuth } from '../auth'
import { createCurriculumClient } from '../data/curriculumClient'
import { LessonSkeleton } from '../components/Skeleton'
import MarkdownContent from '../components/MarkdownContent'
import ExerciseChoices from '../components/ExerciseChoices'
import Link from '../components/WorkspaceLink'
import { updateHearts } from '../data/hearts'
import CurriculumAnswer from '../components/CurriculumAnswer'
import SignVideo from '../components/SignVideo'

export default function CurriculumLesson({id}) {
 const {user}=useAuth()
 const restoreKey=`asignx:curriculum-player:${user.id}:${id}`
 const client=useMemo(()=>createCurriculumClient({request:api,identity:user.id,storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)}}),[user.id])
 const [lesson,setLesson]=useState(null),[sessions,setSessions]=useState([]),[run,setRun]=useState(null),[hearts,setHearts]=useState(null)
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(null),[retry,setRetry]=useState(0)
 const [materialOnly,setMaterialOnly]=useState(false)
 const flight=useRef(false)
 useEffect(()=>{
  let active=true
  Promise.all([api(`/me/lessons/${id}`),client.lesson(id),api('/me/hearts')]).then(async([material,list,account])=>{
   const saved=list.sessions.find(s=>s.active_run_id)
   const savedId=saved?.active_run_id||localStorage.getItem(restoreKey)
   const restored=savedId?await client.run(savedId):null
   if(active){setLesson(material);setSessions(list.sessions);setMaterialOnly(list.material_only===true);setHearts(account);setRun(restored);setError('')}
  }).catch(e=>{if(active)setError(e.message)})
  return()=>{active=false}
 },[id,client,retry,restoreKey])
 useEffect(()=>{if(run?.id){try{localStorage.setItem(restoreKey,run.id)}catch{setError('Browser storage is unavailable. Keep this page open until your answer is confirmed.')}}},[run?.id,restoreKey])
 async function action(work){
  if(flight.current)return
  flight.current=true;setBusy(true);setError('')
  try{await work();setSelected(null);const account=await api('/me/hearts');setHearts(account);updateHearts(account)}catch(e){setError(e.message)}finally{flight.current=false;setBusy(false)}
 }
 const pending=run?client.pendingAnswer(run.id):null
 const question=run?.question
 const choice=question?.type==='multiple_choice'?{id:question.id,answer_type:'choice',video_path:question.videoPath,has_video:Boolean(question.videoPath),options:question.options.map(o=>({id:o.id,option_text:o.text,video_path:o.videoPath,sign_id:o.signId,image_path:o.imagePath}))}:null
 return <section className="container studio-section studio-page lesson-experience account-lesson">
  {error&&<div role="alert"><p>{error}</p><button className="btn btn-secondary" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Reload saved progress</button></div>}
  {!lesson?(!error&&<LessonSkeleton label="Loading lesson."/>):<>
   <Link className="text-link" to={`/learn/courses/${lesson.course_id}`}>Back to {lesson.course_title}</Link>
   <div className="page-heading"><div><h1>{lesson.title}</h1><p>{user.role==='guest'?'Progress is saved for this guest session.':'Your answers are saved after each submission.'}</p></div></div>
   <article className="studio-lesson-card">
    {!run?<><h2>Lesson material</h2><MarkdownContent>{lesson.content||'Review this lesson before starting.'}</MarkdownContent>
     {lesson.signs?.length>0&&<section><h3>Lesson signs</h3>{lesson.signs.map(sign=><article key={sign.id}><h4>{sign.gloss}</h4><MarkdownContent>{sign.meaning}</MarkdownContent><SignVideo path={sign.demo_path} label={sign.gloss}/>{sign.instructions&&<MarkdownContent>{sign.instructions}</MarkdownContent>}</article>)}</section>}
     {sessions.map(s=><div className="lesson-navigation" key={s.id}><h3>{s.title}</h3><button className="btn" disabled={busy} onClick={()=>action(async()=>{const started=await client.start(s.id);localStorage.setItem(restoreKey,started.run_id);setRun(await client.run(started.run_id))})}>{s.active_run_id?'Continue exercise':'Start exercise'}</button></div>)}
     {!sessions.length&&!materialOnly&&<div role="status"><h3>Exercises are not available yet</h3><p>You can review the lesson material. Return when exercises have been published.</p></div>}
     {materialOnly&&<button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.material(id);setRetry(v=>v+1)})}>Mark material complete</button>}
    </>:<>
     <p>{run.resolved_count} of {run.total_questions} questions resolved</p><progress className="lesson-question-progress" value={run.resolved_count} max={run.total_questions||1} aria-label="Resolved questions"/>
     {pending?<><p>An answer is awaiting confirmation. Retry it before continuing.</p><button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.retryAnswer(run.id);setRun(await client.run(run.id))})}>Retry saving answer</button></>:run.feedback?<div className="lesson-answer-feedback" role="status"><p>{run.feedback.correct?'Correct.':'Not quite. One heart used; this question returns at the end.'}</p><button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.continue(run);setRun(await client.run(run.id))})}>Continue</button></div>:run.completed?<><h2>Exercise complete</h2><p>{run.accuracy.firstCorrect} of {run.accuracy.firstAnswered} first answers correct.</p><button className="btn btn-secondary" onClick={()=>{localStorage.removeItem(restoreKey);setRun(null);setRetry(v=>v+1)}}>Back to lesson</button></>:question?<>
      <MarkdownContent variant="prompt">{question.prompt}</MarkdownContent>
      {choice?<ExerciseChoices question={choice} selected={selected} disabled={busy||hearts?.hearts===0} onChoose={setSelected}/>:<CurriculumAnswer key={`${run.id}:${run.version}`} question={question} runId={run.id} disabled={busy||hearts?.hearts===0} onChange={setSelected}/>}
      <button className="btn" disabled={busy||!selected||hearts?.hearts===0} onClick={()=>action(async()=>{await client.answer(run,choice?{selectedOptionId:selected}:selected);setRun(await client.run(run.id))})}>Check answer</button>
     </>:null}
     {hearts?.hearts===0&&!run.completed&&<div className="lesson-heart-pause"><h3>Your attempt is saved</h3><p>Restore a heart to answer the next question.</p><Link className="btn" to={`/learn/practice?lesson=${id}`}>Open Practice</Link><button className="text-link" disabled={busy} onClick={()=>action(async()=>setHearts(await api('/me/hearts')))}>Check regenerated hearts</button></div>}
     <div className="lesson-navigation"><button className="btn btn-secondary" disabled={busy} onClick={()=>setRun(null)}>Review material</button></div>
    </>}
   </article>
  </>}
 </section>
}
