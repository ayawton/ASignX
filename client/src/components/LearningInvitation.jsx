import {useRef,useState} from 'react'
import Link from './WorkspaceLink'
import {api} from '../auth'
import SignVideo from './SignVideo'
import {showSuccessToast} from '../data/successToast'
import {useNavigate} from 'react-router-dom'

export default function LearningInvitation({courses,guest,onEnrolled}){
 const navigate=useNavigate()
 const started=courses.find(c=>c.enrollment_id&&!c.complete&&c.total_lessons)
 const course=started||courses.find(c=>!c.enrollment_id&&c.total_lessons)||courses.find(c=>c.enrollment_id&&c.complete)
 const lessons=course?.units?.flatMap(u=>u.lessons)||[]
 const lesson=lessons.find(l=>!l.complete&&l.available!==false)||lessons[0]
 const enrolled=Boolean(course?.enrollment_id)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const flight=useRef(false)
 if(!course)return <header className="learning-welcome"><h1>Ready to learn a new sign?</h1><p>Explore the courses below and find your next step.</p></header>
 async function enroll(){if(flight.current)return;flight.current=true;setBusy(true);setError('');try{await api('/me/enrollments',{method:'POST',body:JSON.stringify({course_id:course.id})});await onEnrolled();showSuccessToast("You're enrolled in the course.");navigate(`/dashboard/learn/courses/${course.id}`)}catch(e){setError(e.message)}finally{flight.current=false;setBusy(false)}}
 return <section className="learning-invitation" aria-labelledby="learning-invitation-title">
  <div><h1 id="learning-invitation-title">Ready to learn a new sign?</h1>
   <h2>{course.title}</h2><p>Explore the material and practise at your own pace.</p>
   {enrolled&&course.total_lessons>0&&<div className="learning-invitation-progress"><p>{course.completed_lessons??0} of {course.total_lessons} lessons completed</p><progress aria-label={course.title+' lesson completion'} value={course.completed_lessons??0} max={course.total_lessons}/></div>}
   {enrolled?<Link className="btn" to={'/learn/courses/'+course.id}>{course.complete?'Review course':'Continue learning'}</Link>:<button className="btn" disabled={busy} onClick={enroll}>{busy?'Opening your course…':guest?'Try this course':'Start learning'}</button>}
   {guest&&<p className="learning-guest-note">Guest progress is temporary and stays within this session.</p>}{error&&<p role="alert">{error}</p>}
  </div>
  {lesson?.preview_path&&<SignVideo path={lesson.preview_path} label="A sign from your next lesson" autoPlay loop/>}
 </section>
}
