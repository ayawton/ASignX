import {ArrowLeft,Heart} from 'lucide-react'
import Link from './WorkspaceLink'
import {SkeletonBlock,SkeletonGroup} from './Skeleton'

export default function ExerciseToolbar({courseId,resolved,total,hearts}) {
 const count=Number.isInteger(hearts)?Math.max(0,Math.min(3,hearts)):null
 return <div className="exercise-toolbar">
  <Link className="btn btn-secondary exercise-return" to={`/learn/courses/${courseId}`} aria-label="Return to course" title="Return to course"><ArrowLeft size={22} aria-hidden="true"/></Link>
  <progress className="lesson-question-progress" value={resolved} max={total||1} aria-label="Exercise progress"/>
  {count===null?<SkeletonGroup className="exercise-hearts" label="Loading hearts."><SkeletonBlock width={84} height={28}/></SkeletonGroup>:<div className="exercise-hearts" role="img" aria-label={`${count} of 3 hearts remaining`} title={`${count} of 3 hearts remaining`}>
   {[0,1,2].map(index=><Heart key={index} className={index<count?'is-filled':'is-lost'} size={28} fill={index<count?'currentColor':'#fff'} aria-hidden="true"/>)}
  </div>}
 </div>
}
