import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { api, useAuth } from '../auth'
import Link from '../components/WorkspaceLink'
import LearningStatIcon from '../components/LearningStatIcon'
import { SkeletonBlock, SkeletonGroup, SkeletonText } from '../components/Skeleton'
import './Dashboard.css'

export default function Dashboard() {
 const { user } = useAuth()
 const [resources, setResources] = useState({})
 const [errors, setErrors] = useState({})
 const [attempt, setAttempt] = useState(0)
 useEffect(() => {
  let active = true
  setResources({}); setErrors({})
  api('/me/dashboard?curriculum=1').then(result => {
   if (active) { setResources(result.resources || {}); setErrors(result.errors || {}) }
  }).catch(error => {
   if (active) setErrors(Object.fromEntries(['profile', 'progress', 'enrollments', 'courses'].map(key => [key, error.message])))
  })
  return () => { active = false }
 }, [attempt, user?.id])
 const { profile, progress, enrollments, courses } = resources
 const name = profile?.display_name || user?.user_metadata?.display_name
 const ready = Boolean(enrollments && courses)
 const published = enrollments?.filter(course => course.is_published && course.total_lessons > 0) || []
 const current = published.find(course => !course.complete && (course.started_lessons > 0 || course.completed_lessons > 0))
  || published.find(course => !course.complete)
 const review = !current && published.find(course => course.complete)
 const course = current || review
 const lessons = course?.units?.flatMap(unit => unit.lessons || []) || []
 const nextLesson = review ? lessons.find(lesson => lesson.available)
  : lessons.find(lesson => lesson.available && !lesson.complete)
 const lessonNumber = nextLesson ? lessons.indexOf(nextLesson) + 1 : null
 const started = current && (current.started_lessons > 0 || current.completed_lessons > 0)
 const stats = [
  ['Enrolled courses', enrollments?.length, 'enrollments', 'courses', enrollments?.length ? 'Your next lesson is waiting.' : 'Choose your first course.'],
  ['Lessons completed', progress?.lessons?.filter(lesson => lesson.completed_at).length, 'progress', 'lessons', progress?.lessons?.some(lesson => lesson.completed_at) ? 'One sign at a time.' : 'Your first lesson awaits.'],
  ['Learning XP', progress?.xp, 'progress', 'xp', 'Earn XP as you learn.'],
  ['Day streak', progress?.streak, 'progress', 'streak', Number(progress?.streak) > 0 ? 'Keep your learning going.' : 'Begin your first day.'],
 ]
 return <div className="learner-overview overview-home">
  <header className="learner-heading">
   <div><h1>{name ? `Welcome, ${name}` : 'Welcome to ASignX'}</h1><p>Start learning ASL, one sign at a time.</p></div>
  </header>
  {Object.keys(errors).length > 0 && <div className="learner-notice" role="alert">
   <p>Some overview information couldn't load. Your saved records are safe.</p>
   <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>Try again</button>
  </div>}
  <section className="overview-stat-section" aria-labelledby="overview-stats-heading">
  <h2 id="overview-stats-heading">Your learning so far</h2>
  <dl className="overview-stats">
   {stats.map(([label, value, resource, kind, helper]) => <div key={label} className={`overview-stat is-${kind}`}>
    <dt>{label}</dt><dd>{value != null ? <>{value}{kind === 'streak' && <span className="overview-stat-unit">{Number(value) === 1 ? 'day' : 'days'}</span>}</> : errors[resource] ? <span aria-label="Unavailable">-</span>
     : <SkeletonGroup label={`Loading ${label.toLowerCase()}.`}><SkeletonBlock width={56} height={32} /></SkeletonGroup>}</dd>
    <LearningStatIcon kind={kind} />
    <p className="overview-stat-help">{errors[resource] && value == null ? 'Temporarily unavailable.' : value != null ? helper : <SkeletonBlock width="85%" height={13} />}</p>
   </div>)}
  </dl>
  </section>
  <section className="overview-next" aria-label="Your next learning step">
   <div className="overview-next-copy">
    {!ready && !errors.enrollments && !errors.courses ? <SkeletonGroup label="Finding your next learning step.">
     <SkeletonBlock width="70%" height={28} /><SkeletonText lines={2} /><SkeletonBlock width={190} height={48} radius="control" />
    </SkeletonGroup> : <>
     <h2>{review ? 'Keep your signs fresh' : started ? 'Continue your learning' : 'Your first sign starts here'}</h2>
     {course ? <><h3>{course.title}</h3>
      {nextLesson && <p className="overview-lesson">Lesson {lessonNumber} · {nextLesson.title}</p>}
      <p className="overview-course-count">{course.completed_lessons} of {course.total_lessons} lessons completed</p>
      <p>{review ? 'Revisit a familiar lesson and practise what you know.' : 'Build confidence with your next set of signs.'}</p>
      <Link className="btn" to={nextLesson ? `/learn/lessons/${nextLesson.id}` : `/learn/courses/${course.course_id || course.id}`}>{review ? 'Review lesson' : started ? 'Continue learning' : 'Start learning'}<ArrowRight size={18} /></Link>
     </> : <><p>{ready && !courses.length ? 'New courses are on the way. Explore ASignLive while you wait.' : 'Explore the available courses and choose where to begin.'}</p>
      <Link className="btn" to="/learn">Explore lessons<ArrowRight size={18} /></Link></>}
    </>}
   </div>
   <div className="overview-art" aria-hidden="true">
    <svg className="overview-clouds" viewBox="0 0 640 400" preserveAspectRatio="none" focusable="false">
     <path fill="var(--overview-cloud-back)" d="M0 400C70 400 60 245 145 260C225 275 205 190 290 210C370 230 380 120 465 160C555 200 540 90 640 105V400Z" />
     <path fill="var(--overview-cloud-front)" d="M0 400C65 400 120 390 175 330C240 260 280 340 350 310C445 265 465 330 525 265C575 215 610 240 640 220V400Z" />
    </svg>
    <img className="overview-people" src="/branding/welcome-duo-approved.png" width="1536" height="1024" alt="" />
   </div>
  </section>
  <section className="overview-ways" aria-labelledby="overview-ways-heading">
   <h2 id="overview-ways-heading">Two ways to learn</h2>
   <div className="overview-ways-grid">
    <article className="overview-way is-learn"><div className="overview-way-copy"><h3>ASignLearn</h3><p>Guided lessons to build your ASL skills.</p><Link className="btn" to="/learn">Explore lessons<ArrowRight size={18} /></Link></div><img className="overview-way-art" src="/branding/overview-learn.png" width="1536" height="1024" alt="" loading="lazy" decoding="async" /></article>
    <article className="overview-way is-live"><div className="overview-way-copy"><h3>ASignLive</h3><p>Try live sign recognition with your camera.</p><Link className="btn btn-secondary" to="/live">Open ASignLive<ArrowRight size={18} /></Link></div><img className="overview-way-art" src="/branding/overview-live.png" width="1536" height="1024" alt="" loading="lazy" decoding="async" /></article>
   </div>
  </section>
 </div>
}
