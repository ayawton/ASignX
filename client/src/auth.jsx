/* eslint-disable react/only-export-components -- Shared authentication context and its helpers form one module. */
import { createContext, Fragment, useCallback, useContext, useEffect, useState } from 'react'
import { observeSession } from './login'
import { endGuest, expireGuest, guestToken, restoreGuest, startGuest } from './guest'
import { createClient } from '@supabase/supabase-js'
import { Navigate, useLocation } from 'react-router-dom'
import { WorkspaceShellSkeleton } from './components/Skeleton'
import { showErrorDialog } from './data/errorDialog'
import { apiRequest } from './data/apiRequest'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: typeof window === 'undefined' || window.location.pathname !== '/auth/callback' } }) : null
const Context = createContext(null)
export { internalPath } from './auth-path'
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [guest, setGuest] = useState(null)
  const [restoringGuest, setRestoringGuest] = useState(() => Boolean(guestToken()))
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')
  useEffect(() => {
    if (!supabase) return
    const observer = observeSession(supabase, state => {
      setSession(state.session); setError(state.error); setLoading(state.loading)
      if (state.session) {
        setGuest(null)
        setRestoringGuest(false)
        void endGuest().catch(() => { })
      }
    })
    return observer.unsubscribe
  }, [])
  useEffect(() => {
    if (loading || session || !guestToken()) return
    let active = true
    restoreGuest().then(user => { if (active) setGuest(user) })
      .catch(failure => { if (active) setError(failure.message) })
      .finally(() => { if (active) setRestoringGuest(false) })
    return () => { active = false }
  }, [loading, session])
  useEffect(() => {
    function expired() { setGuest(null) }
    window.addEventListener('asignx:guest-ended', expired)
    return () => window.removeEventListener('asignx:guest-ended', expired)
  }, [])
  const enterGuest = useCallback(async () => {
    if (session || guest) return
    setGuest(await startGuest())
  }, [session, guest])
  async function logout() {
    try {
      if (!session && guest) { await endGuest(); setGuest(null); return }
      if (!supabase) return
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
      setSession(null); setError('')
    } catch (failure) { showErrorDialog({ title: 'Unable to sign out', message: failure.message }); throw failure }
  }
  return <Context.Provider value={{ session, user: session?.user ?? guest, loading: loading || restoringGuest, error, enterGuest, logout }}>{children}</Context.Provider>
}

export const useAuth = () => useContext(Context)
export function Protected({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <section className="container studio-section"><WorkspaceShellSkeleton label="Restoring your account…" /></section>
  return user && (user.email_confirmed_at || user.role === 'guest') ? <Fragment key={user.id}>{children}</Fragment> : <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
}

export async function accountHeaders(initial) {
  const headers = new Headers(initial)
  const { data } = supabase ? await supabase.auth.getSession() : { data: {} }
  const token = data.session && data.session.user?.is_anonymous !== true ? data.session.access_token : guestToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return headers
}

export async function api(path, options = {}) {
  const origin = typeof window === 'undefined' ? null : window.location?.pathname
  try {
    const headers = await accountHeaders(options.headers)
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    const response = await apiRequest(`/api${path}`, { ...options, headers })
    const body = response.body
    if (response.status === 401 && headers.get('Authorization')?.startsWith('Bearer guest.')) {
      expireGuest(headers.get('Authorization').slice(7))
    }
    if (!response.ok) { const error = new Error(body.error || 'Unable to complete the request.'); error.code = body.error; if (['invalid_answer', 'invalid_evidence'].includes(body.error)) error.message = 'This answer could not be accepted. Please try this question again. Your saved progress is kept.'; error.fields = body.fields || {}; throw error }
    const exerciseStarted = /^\/me\/curriculum\/sessions\/[^/]+\/start$/.test(path)
    if (options.method === 'POST' && (exerciseStarted || /^\/me\/(lessons\/[^/]+\/(start|attempt|complete)|practice\/answer|curriculum\/runs\/[^/]+\/continue|curriculum\/lessons\/[^/]+\/material)$/.test(path))) {
      const completedRun = body?.run?.completed_at ? body.run : null
      if (exerciseStarted || !/\/start$/.test(path) || completedRun) {
        window.dispatchEvent(new CustomEvent('asignx-learning-activity', { detail: { path, completedRun } }))
      }
    }
    return body
  } catch (error) {
    if (error.name !== 'AbortError' && !options.silentErrorDialog && (typeof window === 'undefined' || origin === window.location?.pathname)) showErrorDialog({
      title: options.method && options.method !== 'GET' ? 'Unable to complete the action' : 'Unable to load content',
      message: error.message === 'Failed to fetch' ? 'We could not reach the data service. Please check your connection and try again.' : error.message,
      fields: error.fields,
    })
    throw error
  }
}

