import {useSearchParams} from 'react-router-dom'
import { useEffect,useMemo,useRef,useState } from 'react'
import { api,useAuth } from '../auth'
import { createCurriculumClient } from '../data/curriculumClient'
import { LessonSkeleton } from '../components/Skeleton'
import MarkdownContent from '../components/MarkdownContent'
import ExerciseChoices from '../components/ExerciseChoices'
import Link from '../components/WorkspaceLink'
import { updateHearts } from '../data/hearts'
import CurriculumAnswer from '../components/CurriculumAnswer'
import SignMedia from '../components/SignMedia'
import { nextExercise } from '../data/nextExercise'
import './CurriculumLesson.css'
import ExerciseToolbar from '../components/ExerciseToolbar'

export default function CurriculumLesson({id}) {
 const {user}=useAuth()
 const [params]=useSearchParams(),exerciseId=params.get('exercise')
 const restoreKey=`asignx:curriculum-player:${user.id}:${id}`
 const client=useMemo(()=>createCurriculumClient({request:api,identity:user.id,storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)}}),[user.id])
 const [lesson,setLesson]=useState(null),[sessions,setSessions]=useState([]),[run,setRun]=useState(null),[hearts,setHearts]=useState(null)
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(null),[retry,setRetry]=useState(0)
 const [materialOnly,setMaterialOnly]=useState(false)
 const [continuation,setContinuation]=useState(null),[continuationError,setContinuationError]=useState('')
 const flight=useRef(false)
 useEffect(()=>{
  let active=true
  const changed=event=>{if(active)setHearts(event.detail)}
  const refresh=()=>api('/me/hearts').then(value=>{if(active)setHearts(value)}).catch(()=>{})
  const poll=setInterval(refresh,15000)
  const visible=()=>{if(document.visibilityState==='visible')refresh()}
  window.addEventListener('asignx-hearts',changed);document.addEventListener('visibilitychange',visible)
  return()=>{active=false;clearInterval(poll);window.removeEventListener('asignx-hearts',changed);document.removeEventListener('visibilitychange',visible)}
 },[user.id])
 useEffect(()=>{
  let active=true
  Promise.all([api(`/me/lessons/${id}`),client.lesson(id),api('/me/hearts')]).then(async([material,list,account])=>{
   const requested=exerciseId?list.sessions.find(s=>s.id===exerciseId):null
   if(exerciseId&&!requested)throw Error('Exercise unavailable.')
   const saved=requested||list.sessions.find(s=>s.active_run_id)
   const savedId=requested?(requested.active_run_id||(await client.start(requested.id)).run_id):saved?.active_run_id||localStorage.getItem(restoreKey)
   const restored=savedId?await client.run(savedId):null
   if(active){setLesson(material);setSessions(list.sessions);setMaterialOnly(list.material_only===true);setHearts(account);setRun(restored);setError('')}
  }).catch(e=>{if(active)setError(e.message)})
  return()=>{active=false}
 },[id,client,retry,restoreKey,exerciseId])
 useEffect(()=>{
  if(!run?.completed||!lesson)return
  let active=true;setContinuation(null);setContinuationError('')
  client.course(lesson.course_id).then(path=>{if(active)setContinuation({next:nextExercise(path,run.exercise_id||exerciseId)})}).catch(e=>{if(active)setContinuationError(e.message)})
  return()=>{active=false}
 },[run?.id,run?.completed,run?.exercise_id,lesson,client,exerciseId,retry])
 useEffect(()=>{if(run?.id){try{localStorage.setItem(restoreKey,run.id)}catch{setError('Browser storage is unavailable. Keep this page open until your answer is confirmed.')}}},[run?.id,restoreKey])
 async function action(work){
  if(flight.current)return
  flight.current=true;setBusy(true);setError('')
  try{await work();setSelected(null);const account=await api('/me/hearts');setHearts(account);updateHearts(account)}catch(e){if(e.answerRejected){setSelected(null);try{setRun(await client.run(run.id))}catch{}}setError(e.message)}finally{flight.current=false;setBusy(false)}
 }
 const pending=run?client.pendingAnswer(run.id):null
 const question=run?.question
 const cameraQuestion=question?.type==='camera'||question?.type==='fingerspelling'
 const choice=question?.type==='multiple_choice'?{id:question.id,answer_type:'choice',video_path:question.videoPath,has_video:Boolean(question.videoPath),options:question.options.map(o=>({id:o.id,option_text:o.text,video_path:o.videoPath,is_video:Boolean(o.videoPath),sign_id:o.signId,image_path:o.imagePath}))}:null
 return <section className="container studio-section studio-page lesson-experience account-lesson">
  {error&&<div role="alert"><p>{error}</p><button className="btn btn-secondary" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Reload saved progress</button></div>}
  {!lesson?(!error&&<LessonSkeleton label="Loading lesson."/>):<>
   {!run&&<Link className="text-link" to={`/learn/courses/${lesson.course_id}`}>Back to {lesson.course_title}</Link>}
   {!run&&<div className="page-heading"><div><h1>{lesson.title}</h1></div></div>}
   <article className={`studio-lesson-card${run?' focused-exercise':''}`} aria-label={run?'Exercise':undefined}>
    {run&&<ExerciseToolbar courseId={lesson.course_id} resolved={run.resolved_count} total={run.total_questions} hearts={hearts?.hearts}/>}
    {!run?<><h2>Lesson material</h2><MarkdownContent>{lesson.content||'Review this lesson before starting.'}</MarkdownContent>
     {lesson.signs?.length>0&&<section><h3>Lesson signs</h3>{lesson.signs.map(sign=><article key={sign.id}><h4>{sign.gloss}</h4><MarkdownContent>{sign.meaning}</MarkdownContent><SignMedia sign={sign}/>{sign.instructions&&<MarkdownContent>{sign.instructions}</MarkdownContent>}</article>)}</section>}
     {sessions.map(s=><div className="lesson-navigation" key={s.id}><h3>{s.title}</h3><button className="btn" disabled={busy} onClick={()=>action(async()=>{const started=await client.start(s.id);localStorage.setItem(restoreKey,started.run_id);setRun(await client.run(started.run_id))})}>{s.active_run_id?'Continue exercise':'Start exercise'}</button></div>)}
     {!sessions.length&&!materialOnly&&<div role="status"><h3>Exercises are not available yet</h3><p>You can review the lesson material. Return when exercises have been published.</p></div>}
     {materialOnly&&<button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.material(id);setRetry(v=>v+1)})}>Mark material complete</button>}
    </>:<>
     {pending?<><p>An answer is awaiting confirmation. Retry it before continuing.</p><button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.retryAnswer(run.id);setRun(await client.run(run.id))})}>Retry saving answer</button></>:run.feedback?<div className="lesson-answer-feedback" role="status"><p>{run.feedback.correct?'Correct.':'Not quite. One heart used; this question returns at the end.'}</p><button className="btn" disabled={busy} onClick={()=>action(async()=>{await client.continue(run);setRun(await client.run(run.id))})}>Continue</button></div>:run.completed?<><h2>Exercise complete</h2><p>{run.accuracy.firstCorrect} of {run.accuracy.firstAnswered} first answers correct.</p>{continuation?continuation.next?<Link className="btn" to={`/learn/lessons/${continuation.next.lessonId}?exercise=${continuation.next.id}`} onClick={()=>localStorage.removeItem(restoreKey)}>Next exercise</Link>:<Link className="btn" to={`/learn/courses/${lesson.course_id}`} onClick={()=>localStorage.removeItem(restoreKey)}>Back to course</Link>:continuationError?<div role="alert"><p>{continuationError}</p><button className="btn btn-secondary" onClick={()=>setRetry(v=>v+1)}>Retry next exercise</button></div>:<LessonSkeleton label="Finding your next exercise."/>}</>:question?<>
      {!cameraQuestion&&<MarkdownContent className="exercise-question-prompt" variant="prompt">{question.prompt}</MarkdownContent>}
      {choice?<ExerciseChoices key={`${run.id}:${run.version}`} question={choice} selected={selected} disabled={busy||hearts?.hearts===0} onChoose={value=>{setSelected(value);action(async()=>{await client.answer(run,{selectedOptionId:value});setRun(await client.run(run.id))})}}/>:<CurriculumAnswer key={`${run.id}:${run.version}`} question={question} runId={run.id} disabled={busy||hearts?.hearts===0} onChange={setSelected} onSubmit={answer=>action(async()=>{await client.answer(run,answer);setRun(await client.run(run.id))})}/>}
     </>:null}
     {hearts?.hearts===0&&!run.completed&&<div className="lesson-heart-pause"><h3>Your attempt is saved</h3><p>Restore a heart to answer the next question.</p><Link className="btn" to={`/learn/practice?lesson=${id}`}>Open Practice</Link><button className="text-link" disabled={busy} onClick={()=>action(async()=>setHearts(await api('/me/hearts')))}>Check regenerated hearts</button></div>}

    </>}
   </article>
  </>}
 </section>
}
