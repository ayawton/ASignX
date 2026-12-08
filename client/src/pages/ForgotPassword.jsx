import AuthLayout from '../components/AuthLayout'
import { showErrorDialog } from '../data/errorDialog'
import { showSuccessToast } from '../data/successToast'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { internalPath, supabase } from '../auth'

export default function ForgotPassword() {
 const [email, setEmail] = useState('')
 const [busy, setBusy] = useState(false)
 const [sent, setSent] = useState(false)
 const [error, setError] = useState('')
 const [params] = useSearchParams()
 const loginPath = `/login?next=${encodeURIComponent(internalPath(params.get('next')))}`

 async function submit(e) {
  e.preventDefault()
  if (busy) return
  setBusy(true)
  setError('')
  try {
   if (!supabase) throw new Error('Password reset is currently unavailable. Please try again later.')
   const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
   })
   if (error) throw error
   setSent(true)
   showSuccessToast('Password reset requested.')
  } catch (error) { showErrorDialog({message:error.message})
   setError(error.message || 'We could not request a reset link. Please try again.')
  } finally {
   setBusy(false)
  }
 }

 return <AuthLayout>
   <Link className="text-link studio-recovery-back" to={loginPath}><ArrowLeft size={16} /> Back to log in</Link>
   <h1>{sent ? 'Check your inbox.' : 'Forgot password?'}</h1>
   {sent ? <div className="studio-recovery-sent" role="status">
    <p>If an account uses <strong>{email.trim()}</strong>, you’ll receive an email with a link to reset your password.</p>
    <p>Check your spam folder too. The email may take a few minutes to arrive.</p>
    <Link className="btn" to={loginPath}>Back to log in</Link>
    <button className="text-link" type="button" onClick={() => { setSent(false); setError('') }}>Try another email address</button>
   </div> : <>
    <p>We'll email you a link to reset your password.</p>
    <form onSubmit={submit} aria-busy={busy}>
     <label htmlFor="recovery-email">Email address
     <input id="recovery-email" name="email" required type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value); setError('') }} aria-invalid={Boolean(error)} aria-describedby={error ? 'recovery-error' : undefined} disabled={busy} /></label>
     {error && <p id="recovery-error" className="studio-recovery-error" role="alert">{error}</p>}
     <button className="btn" disabled={busy} type="submit">{busy ? 'Sending reset link…' : 'Send reset link'}</button>
    </form>
   </>}
 </AuthLayout>
}
