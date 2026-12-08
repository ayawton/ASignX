import MarkdownContent from '../components/MarkdownContent'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Heart } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import Link from '../components/WorkspaceLink'
import { api } from '../auth'
import { updateHearts } from '../data/hearts'
import ExerciseChoices from '../components/ExerciseChoices'
import { SkeletonBlock, SkeletonGroup, SkeletonText } from '../components/Skeleton'
import './Practice.css'
import { showErrorDialog } from '../data/errorDialog'

export default function Practice() {
 const [search] = useSearchParams()
 const lessonId = search.get('lesson')
 const back = lessonId && /^[0-9a-f-]{36}$/i.test(lessonId) ? `/learn/lessons/${lessonId}` : '/learn'
 const [round, setRound] = useState(null)
 const [feedback, setFeedback] = useState('')
 const [busy, setBusy] = useState(false)
 const [selection,setSelection]=useState(null)
 const pending = useRef(null)
 const inFlight = useRef(false)
 const stageHeading = useRef(null)
 const [artworkAvailable, setArtworkAvailable] = useState(true)
 const questionIndex = round?.question?.question_index
 const completed = Boolean(round?.completed_at)
 useEffect(() => {
  if (questionIndex !== undefined || completed) stageHeading.current?.focus()
 }, [questionIndex, completed])

 async function request(action, body) {
  if (inFlight.current) return
  inFlight.current = true
  setBusy(true)
  setFeedback('')
  try {
   const result = await api(`/me/practice/${action}`, { method: 'POST', body: JSON.stringify(body ?? {}), silentErrorDialog: true })
   setRound(result.round)
   updateHearts(result.hearts)
   pending.current = null
   setSelection(null)
   if ('correct' in result && !result.round.completed_at) {
    setFeedback(result.correct ? 'Correct. Keep going.' : 'Not quite. Try another answer.')
   }
  } catch (failure) {
   const prerequisite = action === 'start' && ['practice_unavailable', 'practice_exercises_required', 'Answer the exercises and complete a lesson first to get practice questions.'].includes(failure.message)
   const reload = action === 'answer' && ['practice_unavailable', 'practice_finished', 'stale_practice'].includes(failure.message)
   showErrorDialog({
    title: prerequisite ? 'Complete exercises first' : 'Unable to continue practice',
    message: prerequisite ? 'Answer the exercises and complete a lesson first to get practice questions.'
     : failure.message === 'Failed to fetch' ? 'We could not reach the data service. Please check your connection and try again.' : failure.message,
    onRetry: prerequisite ? undefined : () => reload ? request('start') : request(action, body),
   })
  } finally {
   inFlight.current = false
   setBusy(false)
  }
 }

 function answer(optionId) {
  pending.current ??= {
   round_id: round.id, question_index: round.question.question_index,
   attempt_id: crypto.randomUUID(), selected_option_id: optionId,
  }
  setSelection(pending.current.selected_option_id)
  void request('answer', pending.current)
 }

 return <section className="container studio-section studio-page practice-page">
  <Link className="text-link practice-back" to={back}><ArrowLeft size={16} aria-hidden="true"/>Back to learning</Link>
  {(round || busy) && <header className="page-heading"><h1>Practice</h1></header>}
  {busy && (!round || completed || !round.question) ? <SkeletonGroup label="Preparing your practice round." className="practice-round practice-loading">
   <SkeletonBlock width="160px" height={20}/>
   <SkeletonBlock height={8} radius="pill"/>
   <SkeletonText lines={2} lineHeight={20}/>
   <SkeletonBlock height={260} radius="control"/>
   <div className="practice-choice-skeleton">{[0,1,2].map(index => <SkeletonBlock key={index} height={52} radius="control"/>)}</div>
  </SkeletonGroup> : completed ? <article className="practice-round practice-complete">
   <span className="practice-complete-mark" aria-hidden="true"><Check size={28}/></span>
   <h2 ref={stageHeading} tabIndex={-1}>Practice complete</h2>
   <p>Three correct answers. A little more confidence.</p>
   <div className="practice-heart-note"><Heart size={22} aria-hidden="true"/><p>{round.heart_restored ? 'You restored one heart.' : 'No heart was restored for this round.'}</p></div>
   <div className="practice-actions">
    <Link className="btn" to={back}>Continue learning<ArrowRight size={18} aria-hidden="true"/></Link>
    <button className="text-link" disabled={busy} onClick={() => request('start')}>Practice again</button>
   </div>
  </article> : round?.question ? <article className="practice-round" aria-busy={busy}>
   <div className="practice-round-heading">
    <h2 ref={stageHeading} tabIndex={-1}>Review a familiar sign</h2>
    <p>{round.correct_count} of 3 correct</p>
   </div>
   <div className="practice-progress" role="progressbar" aria-label="Correct practice answers" aria-valuemin={0} aria-valuemax={3} aria-valuenow={round.correct_count}>
    {[0,1,2].map(index => <span key={index} className={index < round.correct_count ? 'is-complete' : ''}/>)}</div>
   <div className="practice-feedback" role="status" aria-live="polite">{busy ? 'Checking your answer…' : feedback || 'Choose the answer that matches the sign.'}</div>
   <MarkdownContent variant="prompt" className="question-prompt">{round.question.prompt}</MarkdownContent>
   <ExerciseChoices key={`${round.question.id}:${round.question.question_index}`} question={round.question} selected={selection} disabled={busy} onChoose={answer}/>
  </article> :
   <article className={`practice-welcome${artworkAvailable ? '' : ' practice-welcome-no-art'}`}>
    <div className="practice-welcome-copy">
     <h1>Practice your signs</h1>
     <p>Review your completed lessons, one sign at a time.</p>
     <button className="btn" disabled={busy} onClick={() => request('start')}>Start practice<ArrowRight size={20} aria-hidden="true"/></button>
     <p className="practice-welcome-note">Get 3 answers right to restore 1 heart when you have fewer than 3.</p>
    </div>
    {artworkAvailable && <div className="practice-artwork"><img src="/branding/practice-review-book.png" width="1312" height="1199" alt="" onError={() => setArtworkAvailable(false)}/></div>}
   </article>}
 </section>
}
