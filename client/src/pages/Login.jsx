import AuthLayout from '../components/AuthLayout'
import { showErrorDialog } from '../data/errorDialog'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ConfirmationResend from '../components/ConfirmationResend'
import { internalPath, supabase, useAuth } from '../auth'
import { loginAccount } from '../login'

export default function Login() {
 const [params] = useSearchParams()
 const next = internalPath(params.get('next'))
 const navigate = useNavigate()
 const { user, loading, error: sessionError } = useAuth()
 const [email, setEmail] = useState('')
 const [password, setPassword] = useState('')
 const [show, setShow] = useState(false)
 const [busy, setBusy] = useState(false)
 const [error, setError] = useState('')
 const [needsConfirmation, setNeedsConfirmation] = useState(false)
 const submitted = useRef(false)
 useEffect(() => {
  if (!submitted.current && !loading && user?.email_confirmed_at && user.is_anonymous !== true) navigate(next, { replace: true })
 }, [loading, user, navigate, next])
 async function submit(e) {
  e.preventDefault()
  if (submitted.current || loading) return
  submitted.current = true
  setBusy(true); setError(''); setNeedsConfirmation(false)
  try {
   await loginAccount(supabase, { email, password })
   setPassword('')
   navigate(next, { replace: true })
  } catch (error) { showErrorDialog({message:error.message})
   setError(error.message)
   setNeedsConfirmation(error.code === 'email_not_confirmed')
  } finally { submitted.current = false; setBusy(false) }
 }
 return <AuthLayout><h1>Good to see you</h1><p>Continue your ASL journey.</p>
   <form onSubmit={submit} aria-busy={busy}>
    <label htmlFor="login-email">Email address<input id="login-email" name="email" required type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" disabled={busy} value={email} onChange={e => { setEmail(e.target.value); setError(''); setNeedsConfirmation(false) }} /></label>
    <label htmlFor="login-password">Password<div className="studio-password"><input id="login-password" name="password" required type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" disabled={busy} value={password} onChange={e => { setPassword(e.target.value); setError('') }} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button></div></label>
    <div className="studio-auth-recovery-links"><Link className="text-link" to={`/forgot-password?next=${encodeURIComponent(next)}`}>Forgot password?</Link></div>
    <button className="btn" disabled={busy || loading} type="submit">{busy ? 'Logging in…' : loading ? 'Restoring your session…' : 'Log in'}</button>
    {(error || sessionError) && <div className="studio-auth-message" role="alert">{error || sessionError}</div>}
   </form>
   {needsConfirmation && <ConfirmationResend key={email.trim()} email={email.trim()} next={next} />}
   <div className="auth-divider">or</div>
   <Link className="btn btn-secondary auth-guest-button" to="/guest">Try as a guest</Link>
   <p className="studio-auth-switch">New to ASignX? <Link to={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
 </AuthLayout>
}
