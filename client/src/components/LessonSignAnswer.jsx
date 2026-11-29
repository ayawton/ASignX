import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Hand, CheckCircle2, AlertCircle, LoaderCircle } from 'lucide-react'
import { updateHearts } from '../data/hearts'
import { accountHeaders, api } from '../auth'
import { createFrameStream } from '../recognition/frameStream'

export default function LessonSignAnswer({ lessonId, runId, exercise, onSolved, disabled, isSolved = false }) {
 const video=useRef(null), stream=useRef(null), camera=useRef(null), generation=useRef(0)
 const [active,setActive]=useState(false),[videoReady,setVideoReady]=useState(false)
 const [phase,setPhase]=useState('off'),[feedback,setFeedback]=useState(''),[error,setError]=useState('')
 const sessionId=useRef(null)
 const [spelling,setSpelling]=useState(''),[complete,setComplete]=useState(false),[submitting,setSubmitting]=useState(false)
 const isWord=exercise.answer_type==='fingerspelling'
 const solved=useRef(onSolved)
 useEffect(()=>{solved.current=onSolved},[onSolved])
 const stop=useCallback(()=>{
  generation.current++;stream.current?.stop();stream.current=null
  camera.current?.getTracks().forEach(track=>track.stop());camera.current=null
  setActive(false);setVideoReady(false)
 },[])
 useEffect(()=>()=>{generation.current++;stream.current?.stop();camera.current?.getTracks().forEach(track=>track.stop())},[])
 async function start(){
  if(active || disabled || isSolved)return
  const run=++generation.current
  setSpelling('');setComplete(false);sessionId.current=null
  setError('');setFeedback('Allow camera access in your browser to begin.');setPhase('permission');setActive(true)
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access requires HTTPS or localhost and a supported browser.')
   const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false})
   if(run!==generation.current){media.getTracks().forEach(track=>track.stop());return}
   camera.current=media;video.current.srcObject=media;await video.current.play()
   if(run!==generation.current)return
   setVideoReady(true);setPhase('connecting');setFeedback('Connecting to recognition. Keep your hand in view.')
   media.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{
    if(run!==generation.current)return
    stop();setPhase('error');setError('Camera access ended. Start the camera again to retry.')
   }))
   const transport=async(url,options={})=>{
    const headers=await accountHeaders(options.headers)
    let path=url.replace('/api/recognition/sessions','/api/me/lesson-recognition')
    if(url==='/api/recognition/sessions'){path=`/api/me/lessons/${lessonId}/recognition`;headers.set('Content-Type','application/json');options={...options,body:JSON.stringify({exercise_id:exercise.id,run_id:runId})}}
    const response=await fetch(path,{...options,headers})
    if(url==='/api/recognition/sessions'&&response.ok)sessionId.current=(await response.clone().json()).session_id
    if(response.status===423){const result=await response.clone().json();updateHearts(result.hearts)}
    return response
   }
   stream.current=createFrameStream(video.current,{fetcher:transport,onState:(state,message)=>{
    if(run!==generation.current)return
    if(state==='error'){stop();setPhase('error');setError(message)}
    else if(state==='ready'){setPhase('ready');setFeedback('Ready. Show the target sign clearly in the frame.')}
    else if(state==='waiting'){setFeedback('Recognition is busy. Keep your hand in view; retrying automatically.')}
   },onResult:result=>{
    if(run!==generation.current)return
    if(isWord){
     setSpelling(result.spelling||'');setComplete(Boolean(result.complete))
     if(result.complete){video.current?.pause();setFeedback('Word captured. Submit your answer or start over.');setPhase('captured')}
     else setFeedback(result.release_required?'Lower your hand out of view briefly before repeating the same letter.':result.label?`Detected ${result.label}. Continue spelling ${exercise.target_word}.`:'Hold the next letter clearly in view.')
     return
    }
    if(result.correct){stop();setPhase('success');setFeedback('Sign recognized. Your answer is saved.');solved.current(result)}
    else if(result.label){setPhase('retry');setFeedback(`Detected ${result.label}. Try ${exercise.target_sign} again.`)}
   }})
   await stream.current.start()
  }catch(e){if(run===generation.current){stop();setPhase('error');setError(e.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser, then try again.':e.name==='NotFoundError'?'No camera was found. Connect a camera and try again.':e.message)}}
 }
 async function submitWord(){
  if(!complete||submitting||!sessionId.current)return
  setSubmitting(true);setError('')
  try{const result=await api(`/me/lesson-recognition/${sessionId.current}/submit`,{method:'POST',body:'{}'});stop();setPhase('success');solved.current(result)}
  catch(failure){setError(failure.message)}finally{setSubmitting(false)}
 }
 const done=isSolved || phase==='success'
 const stateLabel=done?'Sign recognized':phase==='permission'?'Waiting for permission':phase==='connecting'?'Connecting':phase==='error'?'Camera unavailable':active?'Ready to sign':'Camera off'
 const StateIcon=done?CheckCircle2:phase==='error'?AlertCircle:['permission','connecting'].includes(phase)?LoaderCircle:active?Camera:CameraOff
 const target=isWord?`Fingerspell ${exercise.target_word}`:/^[A-Z]$/.test(exercise.target_sign||'')?`Sign the letter ${exercise.target_sign}`:`Sign ${exercise.target_sign}`
 return <div className={`lesson-sign-answer camera-answer${done?' is-recognized':''}`}>
  <div className="camera-answer-heading"><h3>{target}</h3><p>Keep your hand in view. Hold static signs steady; finish the movement for moving signs.</p></div>
  {isWord&&<div className="fingerspelling-progress" aria-label={`${done?exercise.target_word.length:spelling.length} of ${exercise.target_word.length} letters captured`}>{[...exercise.target_word].map((letter,index)=><span key={index} className={(done||index<spelling.length)?'is-captured':''} aria-current={!done&&index===spelling.length?'step':undefined}>{letter}</span>)}</div>}
  <div className="camera-answer-panel">
   <video ref={video} autoPlay playsInline muted hidden={!videoReady || done} aria-label="Your signing camera"/>
   {(!videoReady || done)&&<div className="camera-answer-placeholder">{done?<CheckCircle2 size={42} aria-hidden="true"/>:<Hand size={42} aria-hidden="true"/>}<strong>{done?'Sign recognized':active?'Getting your camera ready':'Ready when you are'}</strong><p>{done?'Continue below when you are ready.':active?'Check your browser for a camera permission prompt.':'Start your camera and position your hand comfortably in the frame.'}</p></div>}
   <span className="camera-answer-state"><StateIcon size={15} aria-hidden="true"/>{stateLabel}</span>
  </div>
  <div className={`camera-answer-feedback${done?' is-success':phase==='error'?' is-error':''}`} role={error?'alert':'status'}>
   {done?<CheckCircle2 size={19} aria-hidden="true"/>:error?<AlertCircle size={19} aria-hidden="true"/>:null}
   <p>{done?'Sign recognized. Your answer is saved.':error||feedback||'Your camera starts only when you choose Start camera.'}</p>
  </div>
  {!done&&<div className="camera-answer-controls"><button className={`btn${active?' btn-secondary':''}`} type="button" disabled={disabled} onClick={active?()=>{stop();setPhase('off');setFeedback('Camera stopped. Start again when you are ready.')}:start}>{active?<CameraOff size={18} aria-hidden="true"/>:<Camera size={18} aria-hidden="true"/>}{active?'Stop camera':phase==='error'?'Try camera again':'Start camera'}</button></div>}
  {isWord&&complete&&active&&!done&&<button type="button" className="btn" disabled={disabled||submitting} onClick={submitWord}>{submitting?'Saving answer…':'Submit spelling'}</button>}
  <p className="camera-answer-privacy">Frames are sent for recognition and aren’t saved.</p>
  <details className="camera-answer-help"><summary>About camera practice</summary><p>The model gives practice feedback for supported signs. A recognized sign is not a score of your overall signing proficiency. If recognition struggles, check your lighting and hand position, or review the lesson guidance.</p></details>
 </div>
}
