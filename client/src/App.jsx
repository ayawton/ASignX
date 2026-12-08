import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { AuthCallback, ForgotPassword, ResetPassword, Login, Register } from './pages/Auth'
import Guest from './pages/Guest'
import Lesson from './pages/Lesson'
import Course from './pages/Course'
import AdminCourses from './pages/AdminCourses'
import AdminOverview from './pages/AdminOverview'
import Dashboard from './pages/Dashboard'
import DashboardLayout from './components/DashboardLayout'
import { Home, Learn, Courses, About, NotFound } from './Studio'
import { Brand, Button } from './components/StudioKit'
import './studio.css'
import './simple.css'
import './design.css'
import './lesson.css'
import { Protected, useAuth } from './auth'
const Practice = lazy(() => import('./pages/Practice'))
const AccountLesson = lazy(() => import('./pages/AccountLesson'))
const AdminCourseForm = lazy(() => import('./pages/AdminCourseForm'))
const CourseTextImport = lazy(() => import('./pages/CourseTextImport'))
const AdminCourse = lazy(() => import('./pages/AdminCurriculum'))
const AdminCurriculum = lazy(() => import('./pages/AdminCurriculum'))
const AdminAchievements = lazy(() => import('./pages/AdminAchievements'))
const AdminSigns = lazy(() => import('./pages/AdminSigns'))
const Live = lazy(() => import('./pages/Live'))
const Arcade = lazy(() => import('./pages/Arcade'))
const Profile = lazy(() => import('./pages/Profile'))
const Progress = lazy(() => import('./pages/Progress'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
function Header() { const { user } = useAuth(); const [open, setOpen] = useState(false); const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0) }, [pathname]); return <header className="site-header"><div className="container nav"><Brand /><button className="menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button><nav id="main-navigation" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }} className={open ? 'navigation is-open' : 'navigation'} aria-label="Main navigation" onClick={() => setOpen(false)}><div className="nav-links">{user && <NavLink to="/dashboard">Dashboard</NavLink>}<NavLink to="/" end>Home</NavLink><NavLink to="/live">ASignLive <span className="nav-dot" /></NavLink><NavLink to="/learn">ASign Learn</NavLink><NavLink to="/about">Our story</NavLink></div><div className="nav-actions"><Link to={user ? "/dashboard" : "/login"}>{user ? "Your dashboard" : "Log in"}</Link><Button to="/learn">Let’s get signing <ArrowUpRight size={16} /></Button></div></nav></div></header> }
function Footer() { return <footer className="site-footer"><div className="container footer-top"><div><Brand /><p>Learn and practice American Sign Language.</p></div><div><h3>Find your way</h3><Link to="/live">ASignLive</Link><Link to="/learn">ASign Learn</Link><Link to="/learn/courses">All courses</Link><Link to="/learn/arcade">Sign Strike arcade</Link></div><div><h3>Make it yours</h3><Link to="/progress">Your progress</Link><Link to="/profile">Your profile</Link><Link to="/about">About ASignX</Link></div></div><div className="container footer-bottom"><span>© 2026 ASignX. An academic project.</span></div></footer> }
function PracticeRedirect() {
 const { search } = useLocation()
 return <Navigate to={`/dashboard/learn/practice${search}`} replace />
}
export default function App() {
 const { pathname } = useLocation()
 const authPage = ['/login','/register','/forgot-password','/reset-password','/auth/callback','/guest'].includes(pathname.replace(/\/$/,''))
 const workspace = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
 return <><a className="skip-link" href="#main">Skip to content</a>{!workspace && !authPage && <Header />}<main id="main"><Suspense fallback={<p className="container studio-section" role="status">Loading page…</p>}><Routes>
  <Route path="/" element={<Home />} />
  <Route path="/learn" element={<Learn />} />
  <Route path="/learn/arcade" element={<Arcade />} />
  <Route path="/learn/courses" element={<Courses />} />
  <Route path="/learn/lesson/:id" element={<Lesson />} />
  <Route path="/live" element={<Live />} />
  <Route path="/dashboard" element={<Protected><DashboardLayout /></Protected>}>
   <Route index element={<Dashboard />} />
   <Route path="leaderboard" element={<Leaderboard />} />
   <Route path="admin" element={<AdminOverview />} />
   <Route path="admin/courses" element={<AdminCourses />} />
   <Route path="admin/achievements" element={<AdminAchievements />} />
   <Route path="admin/signs" element={<AdminSigns />} />
   <Route path="admin/courses/import" element={<CourseTextImport />} />
   <Route path="admin/courses/:id/import" element={<CourseTextImport />} />
   <Route path="admin/courses/new" element={<AdminCourseForm />} />
   <Route path="admin/courses/:id/edit" element={<AdminCourseForm />} />
   <Route path="admin/courses/:id" element={<AdminCourse />} />
   <Route path="admin/courses/:id/curriculum" element={<AdminCurriculum/>}/>
   <Route path="live" element={<Live />} />
   <Route path="learn" element={<Learn />} />
   <Route path="learn/courses" element={<Courses />} />
   <Route path="learn/courses/:id" element={<Course />} />
   <Route path="learn/lessons/:id" element={<AccountLesson />} />
   <Route path="learn/arcade" element={<Arcade />} />
   <Route path="learn/lesson/:id" element={<Lesson />} />
   <Route path="learn/practice" element={<Practice/>}/>
   <Route path="heart-practice" element={<PracticeRedirect/>}/>
   <Route path="progress" element={<Progress />} />
   <Route path="profile" element={<Profile />} />
   <Route path="*" element={<section className="studio-section"><h1>Page not found</h1><Link className="text-link" to="/dashboard">Back to dashboard</Link></section>} />
  </Route>
  <Route path="/progress" element={<Protected><Progress /></Protected>} />
  <Route path="/profile" element={<Protected><Profile /></Protected>} />
  <Route path="/login" element={<Login />} />
  <Route path="/guest" element={<Guest />} />
  <Route path="/auth/callback" element={<AuthCallback />} />
  <Route path="/forgot-password" element={<ForgotPassword />} />
  <Route path="/reset-password" element={<ResetPassword />} />
  <Route path="/register" element={<Register />} />
  <Route path="/about" element={<About />} />
  <Route path="*" element={<NotFound />} />
 </Routes></Suspense></main>{!workspace && !authPage && <Footer />}</>
}
