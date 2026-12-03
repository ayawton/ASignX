import {useRef,useState} from 'react'
import Link from './WorkspaceLink'
import {api} from '../auth'
import SignVideo from './SignVideo'
import {showSuccessToast} from '../data/successToast'
import {useNavigate} from 'react-router-dom'

export default function LearningInvitation({courses,guest,onEnrolled}){
 const navigate=useNavigate()
 const started=courses.find(c=>c.enrollment_id&&!c.complete&&c.total_lessons)
 const course=started||courses.find(c=>!c.enrollment_id&&c.total_lessons)
 const lesson=course?.units?.flatMap(u=>u.lessons).find(l=>!l.complete&&l.available!==false)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const flight=useRef(false)
 if(!course)return null
 async function enroll(){if(flight.current)return;flight.current=true;setBusy(true);setError('');try{await api('/me/enrollments',{method:'POST',body:JSON.stringify({course_id:course.id})});await onEnrolled();showSuccessToast("You're enrolled in the course.");navigate(`/dashboard/learn/courses/${course.id}`)}catch(e){setError(e.message)}finally{flight.current=false;setBusy(false)}}
 return <section className="learning-invitation" aria-labelledby="learning-invitation-title">
  <div><p className="text-label">{started?'Your next step':'Your journey starts here'}</p><h2 id="learning-invitation-title">{started?lesson?.title||course.title:guest?'Try your first lesson.':'Start with your first sign.'}</h2>
   <p>{course.title}</p><p>{started?'Pick up your learning path and take the next step.':'Watch a sign, discover its meaning and practise at your own pace.'}</p>
   {started?<Link className="btn" to={`/learn/courses/${course.id}`}>Continue learning</Link>:<button className="btn" disabled={busy} onClick={enroll}>{busy?'Opening your course…':guest?'Try this course':'Start learning'}</button>}
   {guest&&<p className="learning-guest-note">Guest progress is temporary and stays within this session.</p>}{error&&<p role="alert">{error}</p>}
  </div>
  {lesson?.preview_path&&<SignVideo path={lesson.preview_path} label="A sign from your next lesson" autoPlay loop/>}
 </section>
}
