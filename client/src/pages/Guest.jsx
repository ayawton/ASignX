import {SkeletonBlock,SkeletonGroup} from '../components/Skeleton'
import AuthLayout from '../components/AuthLayout'
import { showErrorDialog } from '../data/errorDialog'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth'

export default function Guest() {
 const { user, loading, enterGuest } = useAuth()
 const [error, setError] = useState('')
 const [attempt, setAttempt] = useState(0)

 useEffect(() => {
  if (loading || user) return
  let active = true
  enterGuest().catch(failure => {
   if (active) { setError(failure.message); showErrorDialog({title:'Unable to start guest session',message:failure.message,onRetry:()=>{setError('');setAttempt(value=>value+1)}}) }
  })
  return () => { active = false }
 }, [loading, user, enterGuest, attempt])

 if (user) return <Navigate to="/dashboard" replace />
 return <AuthLayout>
   <h1>Continue as guest</h1>
   {error ? <>
    <p role="alert">{error}</p>
    <button className="btn" type="button" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Try again</button>
   </> : <SkeletonGroup label="Opening your dashboard." className="auth-verification-skeleton"><SkeletonBlock height={48}/><SkeletonBlock height={16} width="70%"/></SkeletonGroup>}
   <p><Link to="/learn">Explore ASignLearn</Link> | <Link to="/login">Log in</Link></p>
 </AuthLayout>
}
