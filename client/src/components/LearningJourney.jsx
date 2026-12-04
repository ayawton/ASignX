import {useState,useLayoutEffect,useRef} from 'react'
import {Check,Lock,Play,Hand} from 'lucide-react'
import Link from './WorkspaceLink'
import SignVideo from './SignVideo'
import './LearningJourney.css'

function JourneyStones({children,selection}){
 const root=useRef(null),[line,setLine]=useState('')
 useLayoutEffect(()=>{
  const list=root.current
  const measure=()=>{const rect=list.getBoundingClientRect(),points=[...list.querySelectorAll('.journey-stone')].map(node=>{const r=node.getBoundingClientRect();return {x:r.left-rect.left+r.width/2,y:r.top-rect.top+r.height/2}});setLine(points.map((p,i)=>{if(!i)return `M${p.x},${p.y}`;const a=points[i-1],mid=(a.y+p.y)/2;return `C${a.x},${mid} ${p.x},${mid} ${p.x},${p.y}`}).join(' '))}
  measure();const observer=new ResizeObserver(measure);observer.observe(list);return()=>observer.disconnect()
 },[selection,children.length])
 return <div className="journey-stones-wrap" ref={root}><svg className="journey-connector" aria-hidden="true"><path d={line}/></svg><ol className="journey-stones">{children}</ol></div>
}

export default function LearningJourney({coverage}){
 const lessons=coverage.units.flatMap(u=>u.lessons)
 const next=lessons.find(l=>!l.complete&&l.available!==false)
 const [selected,setSelected]=useState(null)
 const current=lessons.find(l=>l.id===selected)||next||lessons[0]
 return <div className="learning-journey">
  <div className="journey-intro"><h2>One sign at a time.</h2><p>{coverage.completed_lessons} of {coverage.total_lessons} lessons completed</p><progress aria-label="Course lesson completion" value={coverage.completed_lessons} max={coverage.total_lessons||1}/></div>
  {coverage.complete&&<p role="status">You completed this course. Choose a lesson to practise again.</p>}
  {!lessons.length&&<p>No lessons are available yet. Return when course content has been published.</p>}
  {coverage.units.map(unit=><section className="journey-unit" key={unit.id} aria-labelledby={`unit-${unit.id}`}><h2 id={`unit-${unit.id}`}>{unit.title}</h2>
   {!unit.lessons.length?<p>Lessons are on their way.</p>:<JourneyStones selection={current?.id}>{unit.lessons.map((lesson,index)=>{
    const locked=lesson.available===false&&!lesson.complete,chosen=current?.id===lesson.id
    return <li key={lesson.id} className={`journey-step ${lesson.complete?'is-complete':locked?'is-locked':'is-available'}${chosen?' is-selected':''}`}>
     <button type="button" className="journey-stone" aria-expanded={chosen} aria-controls={`preview-${lesson.id}`} aria-current={next?.id===lesson.id?'step':undefined} aria-label={`${lesson.title}: ${lesson.complete?'completed':locked?'locked':'available'}`} onClick={()=>setSelected(lesson.id)}><span aria-hidden="true">{lesson.complete?<Check/>:locked?<Lock/>:next?.id===lesson.id?<Play/>:index+1}</span></button>
     <div className="journey-step-copy">{next?.id===lesson.id&&<span className="journey-next">Up next</span>}<h3>{lesson.title}</h3><p>{lesson.complete?'Completed':locked?'Complete the earlier lessons to unlock':lesson.material_only?'Read and discover':'Watch, recognise and practise'}</p></div>
     <div id={`preview-${lesson.id}`} className="journey-preview" hidden={!chosen}>
      {chosen&&<>{!locked&&lesson.preview_path?<SignVideo key={lesson.id} path={lesson.preview_path} label={`Preview for ${lesson.title}`} autoPlay loop/>:<div className="journey-preview-empty" aria-hidden="true"><Hand size={36}/></div>}
       <h3>{lesson.title}</h3><p>{locked?'Finish the earlier lessons, then come back for your next step.':lesson.material_only?'Explore the material and mark it complete when you are ready.':'Explore the lesson material, then put your signing skills into practice.'}</p>
       {!locked&&<Link className="btn" to={`/learn/lessons/${lesson.id}`}>{lesson.complete?'Review lesson':lesson.sessions?.some(s=>s.started)?'Continue lesson':'Start lesson'}</Link>}
      </>}
     </div>
    </li>
   })}</JourneyStones>}
  </section>)}
 </div>
}
