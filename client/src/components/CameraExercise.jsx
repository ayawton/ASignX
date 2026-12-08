import {RotateCcw,Delete} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import {accountHeaders,api} from '../auth'
import {createFrameStream} from '../recognition/frameStream'
import './CameraExercise.css'

export default function CameraExercise({question,runId,disabled,onSubmit}) {
 const video=useRef(null),media=useRef(null),frames=useRef(null),generation=useRef(0),session=useRef(null),working=useRef(false),editVersion=useRef(0)
 const [active,setActive]=useState(false),[ready,setReady]=useState(false),[label,setLabel]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[connection,setConnection]=useState(''),[release,setRelease]=useState(false),[connected,setConnected]=useState(false)
 const isWord=question.type==='fingerspelling'
 function stop(){generation.current++;frames.current?.stop();frames.current=null;media.current?.getTracks().forEach(t=>t.stop());media.current=null;session.current=null;setActive(false);setReady(false);setConnected(false)}
 useEffect(()=>()=>{generation.current++;frames.current?.stop();media.current?.getTracks().forEach(t=>t.stop())},[])
 async function start(){
  if(active||disabled||working.current)return
  const current=++generation.current;setActive(true);setError('');setLabel('');setRelease(false);editVersion.current=0;setConnection('Allow camera access to begin.')
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Use HTTPS or localhost and a browser with camera support.')
   const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false})
   if(current!==generation.current){stream.getTracks().forEach(t=>t.stop());return}
   media.current=stream;video.current.srcObject=stream;await video.current.play()
   if(current!==generation.current)return
   setReady(true)
   stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(current===generation.current){stop();setError('Camera access ended. Start the camera again.')}}))
   frames.current=createFrameStream(video.current,{fetcher:async(url,options={})=>{
    const headers=await accountHeaders(options.headers)
    const path=url.replace('/api/recognition/sessions','/api/me/curriculum-camera')
    if(url==='/api/recognition/sessions'){headers.set('Content-Type','application/json');options={...options,body:JSON.stringify({run_id:runId})}}
    const response=await fetch(path,{...options,headers})
    if(url==='/api/recognition/sessions'&&response.ok&&current===generation.current){session.current=(await response.clone().json()).session_id;setConnected(true)}
    return response
   },onState:(state,message)=>{if(current!==generation.current)return;setConnection(state==='waiting'?message:state==='ready'?'':state==='loading'?'Connecting to recognition.':'');if(state==='error'){stop();setError(message)}},onResult:result=>{
    if(current!==generation.current||working.current||(!result.sessionReset&&Number(result.edit_version||0)<editVersion.current))return
    if(result.sessionReset){editVersion.current=0;setLabel('');setRelease(false)}else{setLabel(result.label||'');setRelease(Boolean(result.release_required))}
   }})
   await frames.current.start()
  }catch(e){if(current===generation.current){stop();setError(e.name==='NotAllowedError'?'Allow camera access in your browser, then retry.':e.name==='NotFoundError'?'Connect a camera, then retry.':e.message)}}
 }
 async function edit(operation){
  if(working.current||disabled||!session.current)return
  working.current=true;setBusy(true);setError('');const current=generation.current
  try{const result=await api(`/me/curriculum-camera/${session.current}/edit`,{method:'POST',body:JSON.stringify({operation})});if(current===generation.current){editVersion.current=result.edit_version;setLabel(result.label||'');setRelease(true)}}
  catch(e){if(current===generation.current)setError(e.message)}finally{working.current=false;setBusy(false)}
 }
 async function check(){
  if(working.current||disabled||!session.current||!label)return
  working.current=true;setBusy(true);setError('');const current=generation.current
  try{
   const result=await api(`/me/curriculum-camera/${session.current}/capture`,{method:'POST',body:'{}'})
   if(current!==generation.current)return
   setLabel(result.label);stop();await onSubmit({evidenceId:result.evidence_id})
  }catch(e){if(current===generation.current)setError(e.message)}finally{working.current=false;setBusy(false)}
 }
 const locked=disabled||busy
 return <div className={`camera-exercise${isWord?' is-word':''}`}>
  <div className="camera-exercise-summary">
  <div className="camera-exercise-target"><h2>{isWord?'Fingerspell this word':/^[A-Z]$/.test(question.target)?'Sign this letter':'Sign this word'}</h2><strong>{question.target}</strong></div>
  <div className="camera-exercise-result" role="status" aria-live="polite" aria-atomic="true"><p>{isWord?'Your spelling':'Recognized sign'}</p>
   {isWord?<div className="camera-exercise-letters" aria-label={label?`Your spelling: ${label}`:'No letters recognized yet'}>{Array.from({length:Math.max(question.target.length,label.length)},(_,index)=><span key={index} className={index<label.length?'is-filled':''}>{label[index]||'\u00a0'}</span>)}</div>:<strong>{label||'—'}</strong>}
  </div>
  </div>
  <div className="camera-exercise-preview">
   <video ref={video} autoPlay playsInline muted hidden={!ready} aria-label="Your signing camera"/>
   {!ready&&<div className="camera-exercise-placeholder"><p>{active?'Getting your camera ready':'Ready when you are'}</p><button type="button" className="btn" disabled={locked||active} onClick={start}>{active?'Connecting…':'Start camera'}</button></div>}
   {ready&&<button type="button" className="camera-exercise-stop btn btn-secondary" disabled={locked} onClick={stop}>Stop camera</button>}
  </div>

  {error&&<p role="alert">{error}</p>}
  <p className="camera-exercise-status" role="status">{connection|| (active?(release?'Lower your hand briefly before the next letter or sign.':'Hold your sign clearly in the frame.'):'Start the camera when ready.')}</p>
  <div className="camera-exercise-actions">
   <button type="button" className="btn btn-secondary exercise-reset-icon" aria-label={isWord?'Clear spelling':'Reset answer'} title={isWord?'Clear spelling':'Reset answer'} disabled={locked||!connected} onClick={()=>edit('clear')}><RotateCcw size={20} aria-hidden="true"/></button>
   {isWord&&<button type="button" className="btn btn-secondary exercise-reset-icon" aria-label="Backspace" title="Backspace" disabled={locked||!active||!label} onClick={()=>edit('backspace')}><Delete size={20} aria-hidden="true"/></button>}
   <button type="button" className="btn" disabled={locked||!active||!label||(isWord&&label.length!==question.target.length)} onClick={check}>{busy?'Working…':'Check answer'}</button>
  </div>
  <p className="camera-exercise-privacy">Frames are sent for recognition and are not saved.</p>
 </div>
}
