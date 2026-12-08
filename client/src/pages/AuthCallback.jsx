import AuthLayout from '../components/AuthLayout'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {SkeletonBlock,SkeletonGroup} from '../components/Skeleton'
import { confirmEmail } from '../confirmation'
import { internalPath, supabase } from '../auth'
import ConfirmationResend from '../components/ConfirmationResend'
import { showErrorDialog } from '../data/errorDialog'

export default function AuthCallback() {
 const location = useLocation()
 const next = internalPath(new URLSearchParams(location.search).get('next'))
 const verification = useRef(null)
 const [status, setStatus] = useState('loading')
 const [message, setMessage] = useState('Checking your confirmation link…')
 useEffect(() => {
  let active = true
  if (!verification.current) {
   const callbackUrl = window.location.href
   // Remove tokens and verification codes from the address bar before rendering results.
   window.history.replaceState(window.history.state, '', `/auth/callback?next=${encodeURIComponent(next)}`)
   verification.current = confirmEmail(supabase, callbackUrl)
  }
  verification.current.then(() => { if (active) { setStatus('success'); setMessage('Your email is confirmed. You are ready to continue your learning journey.') } }).catch(error => { if (active) { setStatus('error'); setMessage(error.message); showErrorDialog({title:'Unable to confirm email',message:error.message}) } })
  return () => { active = false }
 }, [next])
 return <AuthLayout>
  <h1>{status === 'success' ? 'Email confirmed.' : status === 'error' ? 'Let’s confirm your email.' : 'Confirming your email…'}</h1>
  {status==='loading'&&<SkeletonGroup label="Checking your confirmation link." className="auth-verification-skeleton"><SkeletonBlock height={16}/><SkeletonBlock height={16} width="70%"/></SkeletonGroup>}
  <p role={status === 'error' ? 'alert' : 'status'}>{message}</p>
  {status === 'success' && <Link className="btn" to={next}>Continue learning</Link>}
  {status === 'error' && <ConfirmationResend next={next} />}
  <p><Link className="text-link" to={`/login?next=${encodeURIComponent(next)}`}>Back to log in</Link></p>
 </AuthLayout>
}
