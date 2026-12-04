import LearningInvitation from './components/LearningInvitation'
import './components/LearningJourney.css'
import { CourseGridSkeleton, SkeletonGroup, SkeletonBlock, SkeletonText } from './components/Skeleton'
import { useEffect, useState } from 'react'
import Link from './components/WorkspaceLink'
import CourseCard from './components/CourseCard'
import { api, useAuth } from './auth'
import { showSuccessToast } from './data/successToast'
export default function PublishedCourses({invitation=false}) {
 const { user } = useAuth()
 const userId = user?.id
 const curriculum=Boolean(userId)
 const [courses, setCourses] = useState(null), [enrollments, setEnrollments] = useState([])
 const [error, setError] = useState(''), [busy, setBusy] = useState(''), [query, setQuery] = useState(''), [retry, setRetry] = useState(0)
 useEffect(() => {
  let active = true
  const loading=curriculum?api('/me/curriculum/catalog').then(rows=>[rows.filter(c=>c.is_published),rows.filter(c=>c.enrollment_id)]):Promise.all([api('/courses'), userId ? api('/me/enrollments') : Promise.resolve([])])
  loading.then(([rows, saved]) => { if (active) { setCourses(rows); setEnrollments(saved) } })
   .catch(e => { if (active) setError(e.message || 'Courses are unavailable right now.') })
  return () => { active = false }
 }, [userId, retry, curriculum])
 async function enroll(id) {
  setBusy(id); setError('')
  try { const saved = await api('/me/enrollments', { method: 'POST', body: JSON.stringify({ course_id: id }) }); setEnrollments(previous => [...previous.filter(row => row.course_id !== id), saved]); if(curriculum)setRetry(value=>value+1); showSuccessToast("You're enrolled in the course.") }
  catch (e) { setError(e.message) } finally { setBusy('') }
 }
 const enrolledIds = new Set(enrollments.map(row => row.course_id))
 const filtered = courses?.filter(course => `${course.title} ${course.description || ''}`.toLowerCase().includes(query.toLowerCase()))
 return <section className="published-catalog" aria-label={invitation?'ASignLearn':undefined} aria-labelledby={invitation?undefined:'published-courses-title'}>
  {!invitation&&<div className="section-title"><h2 id="published-courses-title">Choose your learning journey</h2></div>}
  {invitation&&courses&&<LearningInvitation courses={courses} guest={user?.role==='guest'} onEnrolled={async()=>{const rows=await api('/me/curriculum/catalog');setCourses(rows.filter(c=>c.is_published));setEnrollments(rows.filter(c=>c.enrollment_id))}}/>}
  {invitation&&!courses&&(error?<header className="learning-welcome"><h1>Ready to learn a new sign?</h1></header>:<SkeletonGroup className="learning-invitation" label="Loading your next learning step."><div><h1>Ready to learn a new sign?</h1><SkeletonBlock width="65%" height={28}/><SkeletonText lines={2}/><SkeletonBlock width="180px" height={44} radius="control"/></div><SkeletonBlock width="100%" height={180} radius="panel"/></SkeletonGroup>)}
  {!user && <p>Browse course descriptions here. Create an account to enroll and save your learning progress.</p>}
  {error && <div role="alert"><p>{error}</p><button className="btn btn-secondary" onClick={() => { setCourses(null); setError(''); setRetry(value => value + 1) }}>Try again</button></div>}
  {!courses ? !error && <CourseGridSkeleton label="Loading courses."/> : !courses.length ? <div className="studio-empty"><h3>New courses are on the way.</h3><p>Courses will appear here when they are published.</p></div> : <>
   <div className="course-toolbar"><input className="search-input" aria-label="Search courses" placeholder="Find a course…" value={query} onChange={e => setQuery(e.target.value)} /></div>
   {user ? <>
    <section className="learner-course-collection" aria-labelledby="my-learning-courses"><div className="section-title"><h3 id="my-learning-courses">My courses</h3><span>{filtered.filter(course=>enrolledIds.has(course.id)).length} courses</span></div>
     {filtered.some(course=>enrolledIds.has(course.id)) ? <div className="studio-course-grid">{filtered.filter(course=>enrolledIds.has(course.id)).map(course=><CourseCard course={course} key={course.id}>{curriculum&&<p>{course.complete?'Published course completed':course.total_lessons?`${course.completed_lessons} of ${course.total_lessons} lessons completed`:'Lessons awaiting publication'}</p>}<Link className="btn" to={`/dashboard/learn/courses/${course.id}`}>Open course</Link></CourseCard>)}</div> : <p className="course-collection-empty">{query ? 'No enrolled courses match your search.' : 'You have not enrolled in a published course yet. Choose an available course below.'}</p>}
    </section>
    <section className="learner-course-collection" aria-labelledby="available-learning-courses"><div className="section-title"><h3 id="available-learning-courses">Available courses</h3><span>{filtered.filter(course=>!enrolledIds.has(course.id)).length} courses</span></div>
     {filtered.some(course=>!enrolledIds.has(course.id)) ? <div className="studio-course-grid">{filtered.filter(course=>!enrolledIds.has(course.id)).map(course=><CourseCard course={course} key={course.id}>{curriculum&&<p>{course.total_units} published units | {course.total_lessons} published lessons</p>}<button className="btn" disabled={Boolean(busy)} onClick={()=>enroll(course.id)}>{busy===course.id?'Enrolling…':'Enroll in course'}</button></CourseCard>)}</div> : <p className="course-collection-empty">{query ? 'No available courses match your search.' : 'You are enrolled in every published course.'}</p>}
    </section>
   </> : <div className="studio-course-grid">{filtered.map(course=><CourseCard course={course} key={course.id}><Link className="text-link" to="/register?next=/dashboard/learn/courses">Create an account to enroll</Link></CourseCard>)}</div>}
   {!filtered.length && <div className="studio-empty"><h3>No courses found.</h3><p>Try another search.</p><button className="btn btn-secondary" onClick={() => setQuery('')}>Clear search</button></div>}
  </>}
 </section>
}
