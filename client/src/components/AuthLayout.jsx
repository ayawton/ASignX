import {Link,useLocation,useNavigate} from 'react-router-dom'
import {useLayoutEffect,useRef} from 'react'
import {Brand} from './StudioKit'
import {transitionAuthForm} from '../data/authTransition'
import './AuthLayout.css'

let arrival=null
export default function AuthLayout({children}){
 const form=useRef(null),leaving=useRef(null),entering=useRef(null),navigate=useNavigate(),{pathname}=useLocation()
 useLayoutEffect(()=>{
  const pending=arrival||entering.current;entering.current=pending;arrival=null
  let animation
  if(pending?.path===pathname){
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
   if(pending.animate&&!reduced&&form.current?.animate)animation=form.current.animate([{opacity:0,transform:`translateX(${18*pending.direction}px)`},{opacity:1,transform:'translateX(0)'}],{duration:280,easing:'cubic-bezier(.16,1,.3,1)'})
   const heading=form.current?.querySelector('h1');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true})
  }
  return()=>{animation?.cancel();leaving.current?.abort()}
 },[pathname])
 function follow(e){
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  const link=e.target.closest('a[href]')
  if(!link||link.target&&link.target!=='_self'||link.hasAttribute('download'))return
  const url=new URL(link.href,window.location.href)
  if(url.origin!==window.location.origin||!['/login','/register'].includes(pathname)||!['/login','/register'].includes(url.pathname)||url.pathname===pathname)return
  e.preventDefault()
  if(leaving.current)return
  const controller=new AbortController();leaving.current=controller
  transitionAuthForm({form:form.current,to:url.pathname+url.search+url.hash,navigate,reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,signal:controller.signal,beforeNavigate:pending=>{arrival=pending}}).finally(()=>{if(leaving.current===controller)leaving.current=null})
 }
 return <section className="auth-welcome" onClickCapture={follow}>
  <aside className="auth-welcome-panel" aria-label="Welcome to ASignX">
   <Brand/>
   <div className="auth-welcome-story"><img className="auth-welcome-illustration" src="/branding/welcome-duo-approved.png" alt="" width="1536" height="1024" fetchPriority="high" decoding="async"/><h2>A little progress,<br/>every day.</h2><p>Build confidence, one sign at a time.</p></div>
  </aside>
  <div className="auth-welcome-main">
   <Link className="auth-home-link" to="/">Back to home</Link>
   <div ref={form} className="studio-auth-form auth-welcome-form">{children}</div>
  </div>
 </section>
}
