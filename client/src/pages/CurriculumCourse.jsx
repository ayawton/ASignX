import LearningJourney from '../components/LearningJourney'
import {useEffect,useState} from 'react'
import {api} from '../auth'
import Link from '../components/WorkspaceLink'
import MarkdownContent from '../components/MarkdownContent'
import CourseCover from '../components/CourseCover'
import {SkeletonBlock,SkeletonGroup} from '../components/Skeleton'

export default function CurriculumCourse({id}){
 const [course,setCourse]=useState(null),[coverage,setCoverage]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0)
 useEffect(()=>{
  let active=true
  Promise.all([api(`/me/courses/${encodeURIComponent(id)}`),api(`/me/curriculum/courses/${encodeURIComponent(id)}`)])
   .then(([details,path])=>{if(active){setCourse(details);setCoverage(path)}})
   .catch(e=>{if(active)setError(e.message)})
  return()=>{active=false}
 },[id,retry])
 return <section className="container studio-section studio-page">
  <Link className="text-link" to="/learn">Back to ASignLearn</Link>
  {error?<div role="alert"><h1>Course unavailable</h1><p>{error}</p><button className="btn" onClick={()=>{setError('');setRetry(v=>v+1)}}>Try again</button></div>:!coverage?
   <SkeletonGroup label="Loading your course."><SkeletonBlock width="100%" height={110} radius="panel"/><SkeletonBlock width="min(340px, 75%)" height={34} radius="control"/><div className="learning-journey exercise-journey"><SkeletonBlock className="journey-lesson-heading" height={76}/><ol className="journey-stones">{[0,1,2].map(i=><li className="journey-step" key={i}><SkeletonBlock width={64} height={64} radius="circle"/><SkeletonBlock width="min(240px,100%)" height={32}/></li>)}</ol></div></SkeletonGroup>:<>
   <div className="journey-course-heading"><CourseCover course={course}/>
   <div><h1>{course.title}</h1>{course.description&&<MarkdownContent>{course.description}</MarkdownContent>}</div></div>
   <LearningJourney coverage={coverage}/>
  </>}
 </section>
}
