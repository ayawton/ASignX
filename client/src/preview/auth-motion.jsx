import {useCallback,useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import '../design-system.css'
import '../studio.css'
import '../simple.css'
import '../design.css'
import './auth-motion.css'

export function Preview(){
 const [register,setRegister]=useState(false),[phase,setPhase]=useState('idle'),[playing,setPlaying]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const timers=useRef([]),[direction,setDirection]=useState(1)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const switchTo=useCallback(next=>{
  if(phase!=='idle'||next===register)return
  setDirection(next?1:-1)
  if(reduced){setRegister(next);return}
  setPhase('leave')
  timers.current.push(setTimeout(()=>{setRegister(next);setPhase('enter');timers.current.push(setTimeout(()=>setPhase('idle'),280))},140))
 },[phase,register,reduced])
 useEffect(()=>()=>timers.current.forEach(clearTimeout),[])
 useEffect(()=>{if(!playing||phase!=='idle')return;const timer=setTimeout(()=>switchTo(!register),4200);return()=>clearTimeout(timer)},[playing,phase,register,switchTo])
 return <>
  <header className="auth-motion-toolbar"><p>Transition preview · illustration stays still; form fades and slides.</p><div><button type="button" onClick={()=>setPlaying(!playing)} className="btn btn-secondary">{playing?'Pause preview':'Play preview'}</button><button type="button" className="btn btn-secondary" disabled={phase!=='idle'} onClick={()=>{setPlaying(false);switchTo(!register)}}>{register?'Show login':'Show registration'}</button></div></header>
  <AuthLayout><div className={`auth-motion-form is-${phase}`} style={{'--motion-direction':direction}}>
   <h1>{register?'Create your account':'Good to see you'}</h1><p>{register?'Keep your ASL learning journey in one place.':'Continue your ASL journey.'}</p>
   <form onSubmit={e=>e.preventDefault()} aria-label={register?'Registration preview':'Login preview'}>
    {register&&<label>Display name<input autoComplete="off" placeholder="What should we call you?"/></label>}
    <label>Email address<input type="email" autoComplete="off" placeholder="you@example.com"/></label>
    <label>Password<input type="password" autoComplete="off" placeholder={register?'At least 8 characters':'Your password'}/></label>
    {register&&<label>Confirm password<input type="password" autoComplete="off" placeholder="Enter your password again"/></label>}
    {!register&&<div className="studio-auth-recovery-links"><a href="/forgot-password">Forgot password?</a></div>}
    <button type="submit" className="btn">{register?'Create account':'Log in'}</button>
   </form>
   {!register&&<><div className="auth-divider">or</div><a className="btn btn-secondary auth-guest-button" href="/guest">Try as a guest</a></>}
   <p className="studio-auth-switch">{register?'Already have an account? ':'New to ASignX? '}<a href={register?'/login':'/register'} onClick={e=>{e.preventDefault();setPlaying(false);switchTo(!register)}}>{register?'Log in':'Create an account'}</a></p>
  </div></AuthLayout>
 </>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><Preview/></BrowserRouter>)
