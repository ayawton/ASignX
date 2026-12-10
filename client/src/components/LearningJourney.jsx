import {useState,useLayoutEffect,useEffect,useRef} from 'react'
import {Check,Lock,Play,NotebookPen} from 'lucide-react'
import Link from './WorkspaceLink'
import {api} from '../auth'
import AppDialog from './AppDialog'
import MarkdownContent from './MarkdownContent'
import SignMedia from './SignMedia'
import {LessonSkeleton} from './Skeleton'
import './LearningJourney.css'
function Material({lesson,onClose}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;api(`/me/lessons/${lesson.id}`).then(v=>{if(active)setData(v)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[lesson.id,retry])
 return <AppDialog title={lesson.title} confirmLabel="Close material" onConfirm={onClose}>{error?<div role="alert"><p>{error}</p><button className="btn btn-secondary" onClick={()=>{setError('');setRetry(v=>v+1)}}>Try again</button></div>:!data?<LessonSkeleton label="Loading lesson material."/>:<div className="journey-material"><MarkdownContent>{data.content}</MarkdownContent>{data.signs?.map(sign=><article key={sign.id}><h3>{sign.gloss}</h3><MarkdownContent>{sign.meaning}</MarkdownContent><SignMedia sign={sign}/></article>)}</div>}</AppDialog>
}
export default function LearningJourney({coverage}){
 const root=useRef(null),[line,setLine]=useState(''),[selected,setSelected]=useState(null),[material,setMaterial]=useState(null)
 const lessons=coverage.units.flatMap(u=>u.lessons),exercises=lessons.flatMap(l=>l.sessions)
 const next=exercises.find(e=>!e.completed&&e.available),current=selected||next?.id,completed=exercises.filter(e=>e.completed).length
 useLayoutEffect(()=>{
  const list=root.current
  const measure=()=>{const rect=list.getBoundingClientRect(),points=[...list.querySelectorAll('.journey-stone')].map(node=>{const r=node.getBoundingClientRect();return {x:r.left-rect.left+r.width/2,y:r.top-rect.top+r.height/2}});setLine(points.map((p,i)=>{if(!i)return `M${p.x},${p.y}`;const a=points[i-1],mid=(a.y+p.y)/2;return `C${a.x},${mid} ${p.x},${mid} ${p.x},${p.y}`}).join(' '))}
  measure();const observer=new ResizeObserver(measure);observer.observe(list);window.addEventListener('resize',measure);return()=>{observer.disconnect();window.removeEventListener('resize',measure)}
 },[current,coverage])
 return <div className="learning-journey exercise-journey">
  <div className="journey-intro"><p>{completed} of {exercises.length} exercises completed</p><progress aria-label="Course exercise completion" value={completed} max={exercises.length||1}/></div>
  {!lessons.length&&<p>No lessons are available yet.</p>}
  {exercises.length>0&&completed===exercises.length&&<p role="status">You completed all exercises. Choose one to practise again.</p>}
  <div ref={root} className="journey-stones-wrap"><svg className="journey-connector" aria-hidden="true"><path d={line}/></svg>
  {coverage.units.map((unit,ui)=><section className="journey-unit" key={unit.id} aria-label={unit.title}>
   {!unit.lessons.length&&<h2>{unit.title}</h2>}
   {unit.lessons.map((lesson,li)=><section className="journey-lesson" key={lesson.id} aria-labelledby={`lesson-${lesson.id}`}>
    <header className="journey-lesson-heading"><h2 id={`lesson-${lesson.id}`}><span>Unit {ui+1} · {unit.title}</span><span>Lesson {li+1} · {lesson.title}</span></h2><button className="btn btn-secondary" onClick={()=>setMaterial(lesson)}><NotebookPen size={20} aria-hidden="true"/>Explore material</button></header>
    {!lesson.sessions.length&&<p className="journey-material-only">Explore this lesson’s optional material.</p>}
    <ol className="journey-stones">{lesson.sessions.map((exercise,index)=>{
     const locked=!exercise.available&&!exercise.completed,chosen=current===exercise.id
     return <li key={exercise.id} className={`journey-step ${exercise.completed?'is-complete':locked?'is-locked':'is-available'}${chosen?' is-selected':''}`}>
      <button type="button" className="journey-stone" aria-expanded={chosen} aria-controls={`preview-${exercise.id}`} aria-current={next?.id===exercise.id?'step':undefined} aria-label={`${exercise.title}: ${exercise.completed?'completed':locked?'locked':'available'}`} onClick={()=>setSelected(exercise.id)}><span aria-hidden="true">{exercise.completed?<Check/>:locked?<Lock/>:next?.id===exercise.id?<Play/>:index+1}</span></button>
      <div className="journey-step-copy"><h3>{exercise.title}</h3><p>{exercise.completed?'Completed':locked?'Complete the earlier required exercises':next?.id===exercise.id?'Up next':exercise.required?'Available':'Optional exercise'}</p></div>
      <div id={`preview-${exercise.id}`} className="journey-preview" hidden={!chosen}><h3>{exercise.title}</h3><p>{locked?'Finish the earlier required exercises to unlock this step.':'Practise your signing skills in this exercise.'}</p>{!locked&&<Link className="btn" to={`/learn/lessons/${lesson.id}?exercise=${exercise.id}`}>{exercise.active_run_id?'Continue exercise':exercise.completed?'Review exercise':'Start exercise'}</Link>}</div>
     </li>
    })}</ol>
   </section>)}
  </section>)}</div>
  {material&&<Material key={material.id} lesson={material} onClose={()=>setMaterial(null)}/>}
 </div>
}
