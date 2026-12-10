import AuthLayout from '../components/AuthLayout'
import { showErrorDialog } from '../data/errorDialog'
import { showSuccessToast } from '../data/successToast'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { registerAccount } from '../registration'
import ConfirmationResend from '../components/ConfirmationResend'
import { internalPath, supabase, useAuth } from '../auth'

export { default as Login } from './Login'
export { default as ForgotPassword } from './ForgotPassword'
export { default as AuthCallback } from './AuthCallback'
export function Register() { return <Auth register /> }
export function ResetPassword() { return <Auth /> }

function Auth({ register = false }) {
  const [show, setShow] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [params] = useSearchParams(), navigate = useNavigate()
  const { user, loading } = useAuth()
  const next = internalPath(params.get('next'))
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    setMessage(''); setBusy(true)
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    try {
      if (register) {
        const data = await registerAccount(supabase, values, window.location.origin, next)
        form.reset()
        showSuccessToast(data.session?.user?.email_confirmed_at ? 'Account created successfully.' : 'Registration submitted.')
        if (data.session?.user?.email_confirmed_at) navigate(next, { replace: true })
        else setRegisteredEmail(values.email.trim())
      } else {
        if (!supabase) throw new Error('Password reset is temporarily unavailable. Please try again later.')
        const { error } = await supabase.auth.updateUser({ password: values.password })
        if (error) throw error
        showSuccessToast('Password updated successfully.')
        navigate('/dashboard/profile', { replace: true })
      }
    } catch (error) { showErrorDialog({ message: error.message }); setMessage(error.message) } finally { setBusy(false) }
  }

  return <AuthLayout>
    <h1>
      {register ? 'Create your account' : 'Choose a new password'}
    </h1>
    <p>
      {register ? 'Keep your ASL learning journey in one place.' : 'Use a unique password with at least 8 characters.'}
    </p>
    {register &&
      registeredEmail
      ? <div className="studio-auth-message" role="status">
        <h2>
          Check your email.
        </h2>
        <p>
          If this address is eligible, a confirmation link has been sent to <strong>{registeredEmail}</strong>. Open it to confirm your account, then log in.
        </p>
        <p>
          Check your spam folder if you don’t see the message.
        </p>
        <ConfirmationResend key={registeredEmail} email={registeredEmail} next={next} />
        <Link className="text-link" to={`/login?next=${encodeURIComponent(next)}`}>
          Continue to log in <ArrowUpRight size={16} />
        </Link>
        <button className="text-link studio-registration-retry" type="button" onClick={() => { setRegisteredEmail(''); setMessage('') }}>
          Use another email address
        </button>
      </div>

      : <form onSubmit={submit} aria-busy={busy}>
        {register && <>
          <label>Display name<input name="name" required maxLength={100} pattern=".*\S.*" autoComplete="nickname" aria-describedby="register-name-help" placeholder="What should we call you?" /><small id="register-name-help">Shown on your profile.</small></label>
          <label>Email address<input name="email" required type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" /></label>
        </>
        }

        <label>
          Password
          <div className="studio-password">
            <input name="password" required minLength={8} type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" />
            <button type="button" onClick={() => setShow(value => !value)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
          {register && <small>At least 8 characters.</small>}
        </label>

        {register &&
          <label>
            Confirm password
            <div className="studio-password">
              <input name="confirmPassword" required minLength={8} type={showConfirm ? 'text' : 'password'} autoComplete="new-password" placeholder="Enter your password again" />
              <button type="button" onClick={() => setShowConfirm(value => !value)} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>
                {showConfirm ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>
        }

        <button className="btn" disabled={busy || (!register && (!user || loading))} type="submit">
          {busy ? (register ? 'Creating account…' : 'Updating password…') : register ? 'Create account' : 'Update password'}
        </button>

        {message &&
          <div className="studio-auth-message" role="status">
            {message}
          </div>
        }

        {!register && !loading && !user &&
          <p role="status">
            Open the password reset link from your email to continue.
          </p>
        }

      </form>
    }

    <p className="studio-auth-switch">
      {register && 'Already have an account? '}
      <Link to={`/login?next=${encodeURIComponent(next)}`}>
        {register ? 'Log in' : 'Back to log in'}
      </Link>
    </p>

  </AuthLayout>
}
