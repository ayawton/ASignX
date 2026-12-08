import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, Camera, ClipboardCheck, Gamepad2, Hand, LayoutDashboard, LogOut, Menu, TrendingUp, Trophy, UserRound } from 'lucide-react'
import AchievementNotice from './AchievementNotice'
import Hearts from './Hearts'
import { WorkspaceShellSkeleton } from './Skeleton'
import { api, useAuth } from '../auth'
import { workspaceDestination } from '../auth-path'
import '../pages/Dashboard.css'

export default function DashboardLayout() {
 const { logout, user } = useAuth()
 const [adminId, setAdminId] = useState(null)
 const [resolvedId, setResolvedId] = useState(null)
 const [profileError, setProfileError] = useState('')
 const [retry, setRetry] = useState(0)
 const workspace=useRef(null),header=useRef(null)
 const [navigationOpen,setNavigationOpen]=useState(false)
 useEffect(()=>{
  if(!header.current||!workspace.current)return
  const measure=()=>workspace.current?.style.setProperty('--workspace-header-height',`${header.current.getBoundingClientRect().height}px`)
  measure()
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure)
  observer?.observe(header.current)
  window.addEventListener('resize',measure)
  return()=>{observer?.disconnect();window.removeEventListener('resize',measure)}
 },[resolvedId])
 useEffect(() => {
  let active = true
  if (user) api('/me/profile').then(profile => { if (active) { if(profile.id !== user.id) throw new Error('Your account changed. Please try again.'); setAdminId(profile.role === 'admin' ? user.id : null); setResolvedId(user.id); setProfileError('') } }).catch(error => { if (active) setProfileError(error.message) })
  return () => { active = false }
 }, [user, retry])
 const navigate = useNavigate()
 const { pathname } = useLocation()
 const focusedLesson = /^\/dashboard\/learn\/lessons?\/[^/]+\/?$/.test(pathname)
 const [busy, setBusy] = useState(false)
 const [error, setError] = useState('')
 useEffect(() => { window.scrollTo(0, 0) }, [pathname])
 async function leave() {
  setBusy(true); setError('')
  try { await logout(); navigate('/', { replace: true }) }
  catch (failure) { setError(failure.message); setBusy(false) }
 }
 const isAdmin = Boolean(user && user.role !== 'guest' && adminId === user.id)
 if (user && resolvedId !== user.id) return <section className="container studio-section">{profileError ? <><p role="alert">{profileError}</p><button className="btn" onClick={() => { setProfileError(''); setRetry(value => value+1) }}>Try again</button><button className="text-link" disabled={busy} onClick={leave}>Log out</button>{error && <p role="alert">{error}</p>}</> : <WorkspaceShellSkeleton label="Loading your workspace…" />}</section>
 const destination = workspaceDestination(pathname, isAdmin)
 if (destination) return <Navigate to={destination} replace />
 return <div ref={workspace} className={`dashboard-workspace${focusedLesson ? ' is-lesson-focused' : ''}`}>
  <header ref={header} className="dashboard-header"><Link to={isAdmin ? '/dashboard/admin' : '/dashboard'} aria-label="ASignX dashboard"><img src="/branding/asignx-horizontal-color.svg" alt="ASignX" width="160" height="47" /></Link><span>{isAdmin ? 'Administration' : 'Your learning space'}</span>{!isAdmin&&<Hearts/>}<Link to="/dashboard/profile"><UserRound size={18} /> Your account</Link></header>
  {!isAdmin && <AchievementNotice key={user?.id} />}
  <div className="container learner-dashboard">
   {!focusedLesson && <aside className="learner-sidebar" aria-label="Your workspace" onKeyDown={event=>{if(event.key==='Escape')setNavigationOpen(false)}}>
    <button className="workspace-navigation-toggle" type="button" aria-expanded={navigationOpen} aria-controls="workspace-navigation-panel" onClick={()=>setNavigationOpen(value=>!value)}><Menu size={18} aria-hidden="true"/>Workspace navigation</button>
    <div id="workspace-navigation-panel" className={`workspace-navigation-panel${navigationOpen?' is-open':''}`} onClick={event=>{if(event.target.closest('a'))setNavigationOpen(false)}}>
    <span className="learner-workspace"><Hand size={20} /> {isAdmin ? 'Admin workspace' : 'Your workspace'}</span>
    <nav aria-label="Dashboard navigation">
     {!isAdmin && <><NavLink to="/dashboard" end><LayoutDashboard size={18} /> Overview</NavLink>
     <NavLink to="/dashboard/live"><Camera size={18} /> ASignLive</NavLink>
     <NavLink to="/dashboard/learn" end><BookOpen size={18} /> ASign Learn</NavLink>
     <NavLink to="/dashboard/learn/practice"><ClipboardCheck size={18} /> Practice</NavLink>
     <NavLink to="/dashboard/learn/arcade"><Gamepad2 size={18} /> Sign Strike</NavLink>
     <NavLink to="/dashboard/leaderboard"><Trophy size={18} /> Leaderboard</NavLink>
     <NavLink to="/dashboard/progress"><TrendingUp size={18} /> My progress</NavLink></>}
     {isAdmin && <><NavLink to="/dashboard/admin" end><LayoutDashboard size={18} /> Overview</NavLink><NavLink to="/dashboard/admin/courses"><BookOpen size={18} /> Manage courses</NavLink><NavLink to="/dashboard/admin/achievements"><Trophy size={18} /> Achievements</NavLink><NavLink to="/dashboard/admin/signs"><Hand size={18} /> Sign library</NavLink></>}
     <NavLink to="/dashboard/profile"><UserRound size={18} /> My profile</NavLink>
    </nav>
    {user?.role === 'guest' && <p>Guest progress is temporary and is cleared when you log out.</p>}
    {error && <p role="alert">{error}</p>}
    <button type="button" onClick={leave} disabled={busy}><LogOut size={17} />{busy ? 'Logging out…' : 'Log out'}</button>
    </div>
   </aside>}
   <div className="dashboard-page-content"><Suspense fallback={<p role="status">Loading page…</p>}><Outlet context={{isAdmin,userId:user?.id}} /></Suspense></div>
  </div>
 </div>
}
