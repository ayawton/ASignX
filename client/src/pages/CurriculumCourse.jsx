import {useEffect,useState} from 'react'
import {api} from '../auth'
import Link from '../components/WorkspaceLink'
import MarkdownContent from '../components/MarkdownContent'
import CourseCover from '../components/CourseCover'
import {CourseListSkeleton,SkeletonBlock,SkeletonGroup} from '../components/Skeleton'

export default function CurriculumCourse({id}){
 const [course,setCourse]=useState(null),[coverage,setCoverage]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0)
 useEffect(()=>{
  let active=true
  Promise.all([api(`/me/courses/${encodeURIComponent(id)}`),api(`/me/curriculum/courses/${encodeURIComponent(id)}`)])
   .then(([details,path])=>{if(active){setCourse(details);setCoverage(path)}})
   .catch(e=>{if(active)setError(e.message)})
  return()=>{active=false}
 },[id,retry])
 const target=coverage?.units.flatMap(u=>u.lessons).find(l=>!l.complete)
 return <section className="container studio-section studio-page">
  <Link className="text-link" to="/dashboard">Back to dashboard</Link>
  {error?<div role="alert"><h1>Course unavailable</h1><p>{error}</p><button className="btn" onClick={()=>{setError('');setRetry(v=>v+1)}}>Try again</button></div>:!coverage?
   <SkeletonGroup label="Loading your course."><SkeletonBlock width="100%" height={180} radius="panel"/><SkeletonBlock width="min(340px, 75%)" height={34} radius="control"/><CourseListSkeleton count={3} label="Loading units and lessons."/></SkeletonGroup>:<>
   <div className="learner-course-banner"><CourseCover course={course}/></div>
   <div className="page-heading"><div><h1>{course.title}</h1>{course.description&&<MarkdownContent>{course.description}</MarkdownContent>}</div></div>
   <article className="studio-progress-panel"><h2>Your course progress</h2>
    {coverage.total_lessons>0?<div className="learning-path-summary"><p>{coverage.completed_lessons} of {coverage.total_lessons} published lessons completed</p><progress aria-label="Published lesson completion" value={coverage.completed_lessons} max={coverage.total_lessons}/>{target&&<Link className="btn" to={`/learn/lessons/${target.id}`}>Continue learning</Link>}{coverage.complete&&<p role="status">You have completed the published course.</p>}</div>:<p>No lessons are available yet. Return when course content has been published.</p>}
   </article>
   {coverage.units.map(unit=><article className="studio-progress-panel" key={unit.id}><h2>{unit.title}</h2>
    {!unit.lessons.length?<p>No published lessons in this unit yet.</p>:<ol className="course-lesson-list">{unit.lessons.map((lesson,index)=><li key={lesson.id}>
     <Link className={`course-lesson-row is-${lesson.complete?'completed':'not-started'}`} style={{'--lesson-fill':lesson.complete?'100%':'0%'}} to={`/learn/lessons/${lesson.id}`}>
      <span className="course-lesson-fill" aria-hidden="true"/><span className="course-lesson-marker" aria-hidden="true">{index+1}</span>
      <div className="course-lesson-copy"><h3>{lesson.title}</h3><span className="course-lesson-status">{lesson.complete?'Completed':lesson.material_only?'Reading material':lesson.sessions.length?`${lesson.resolved_count} of ${lesson.required_count} required exercises completed`:'Exercises not published yet'}</span></div>
      <span className="course-lesson-action">{lesson.complete?'Review lesson':'Open lesson'}</span>
     </Link>
    </li>)}</ol>}
   </article>)}
  </>}
 </section>
}
