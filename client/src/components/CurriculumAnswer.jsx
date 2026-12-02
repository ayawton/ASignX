import { useEffect,useRef,useState,useId } from 'react'
import { accountHeaders,api } from '../auth'
import { createFrameStream } from '../recognition/frameStream'
import CustomSelect from './CustomSelect'
import SignVideo from './SignVideo'

function SignItem({item,playbackGroup}) {return <div>{item.videoPath&&<SignVideo autoPlay loop playbackGroup={playbackGroup} path={item.videoPath} label={item.label||'Sign demonstration'}/>}<span>{item.label}</span></div>}
export default function CurriculumAnswer({question:q,runId,disabled,onChange}) {
 if(q.type==='camera'||q.type==='fingerspelling')return <Capture key={`${runId}:${q.id}`} question={q} runId={runId} disabled={disabled} onChange={onChange}/>
 return <Arrange key={`${runId}:${q.id}`} question={q} disabled={disabled} onChange={onChange}/>
}
function Arrange({question:q,disabled,onChange}) {
 const playbackGroup=useId()
 const [pairs,setPairs]=useState({}),[order,setOrder]=useState(q.itemIds||[])
 useEffect(()=>{if(q.type==='sequencing'&&q.itemIds?.every(id=>q.items?.some(item=>item.id===id)))onChange({orderedItemIds:q.itemIds})},[q,onChange])
 const byId=new Map((q.items||[]).map(item=>[item.id,item]))
 if(q.type==='matching')return <div>{q.leftIds.map(id=><div className="lesson-navigation" key={id}>
  {byId.has(id)?<SignItem item={byId.get(id)} playbackGroup={playbackGroup}/>:<span>Sign media unavailable</span>}
  <CustomSelect aria-label={`Meaning for ${byId.get(id)?.label||'sign'}`} value={pairs[id]||''} disabled={disabled||!byId.has(id)} onChange={e=>{const next={...pairs,[id]:e.target.value};setPairs(next);onChange(q.leftIds.every(left=>next[left])?{pairs:q.leftIds.map(left=>({left,right:next[left]}))}:null)}}>
   <option value="">Choose its meaning</option>{q.rightIds.map(right=><option key={right} value={right}>{byId.get(right)?.label||'Meaning unavailable'}</option>)}
  </CustomSelect>
 </div>)}</div>
 if(q.type==='sequencing')return <div>{q.videoPath&&<SignVideo autoPlay loop playbackGroup={playbackGroup} path={q.videoPath} label="Fingerspelling demonstration"/>}{order.map((id,index)=><div className="lesson-navigation" key={id}>
  {byId.has(id)?<SignItem item={byId.get(id)} playbackGroup={playbackGroup}/>:<span>Sequence media unavailable</span>}
  {[-1,1].map(direction=><button type="button" className="btn btn-secondary" key={direction} disabled={disabled||!byId.has(id)||index+direction<0||index+direction>=order.length} aria-label={`Move item ${index+1} ${direction<0?'up':'down'}`} onClick={()=>{const next=[...order];[next[index],next[index+direction]]=[next[index+direction],next[index]];setOrder(next);onChange({orderedItemIds:next})}}>{direction<0?'Move up':'Move down'}</button>)}
 </div>)}</div>
 return <p role="alert">This question format is unavailable.</p>
}
function Capture({question,runId,disabled,onChange}) {
 const video=useRef(null),media=useRef(null),frames=useRef(null),generation=useRef(0),session=useRef(null)
 const [active,setActive]=useState(false),[label,setLabel]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 function stop(){generation.current++;frames.current?.stop();frames.current=null;media.current?.getTracks().forEach(t=>t.stop());media.current=null;setActive(false)}
 useEffect(()=>()=>{generation.current++;frames.current?.stop();media.current?.getTracks().forEach(t=>t.stop())},[])
 async function start(){
  if(active||disabled)return
  const current=++generation.current;setActive(true);setError('');setLabel('');onChange(null)
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false})
   if(current!==generation.current){stream.getTracks().forEach(t=>t.stop());return}
   media.current=stream;video.current.srcObject=stream;await video.current.play()
   if(current!==generation.current)return
   frames.current=createFrameStream(video.current,{fetcher:async(url,options={})=>{
    const headers=await accountHeaders(options.headers)
    let path=url.replace('/api/recognition/sessions','/api/me/curriculum-camera')
    if(url==='/api/recognition/sessions'){headers.set('Content-Type','application/json');options={...options,body:JSON.stringify({run_id:runId})}}
    const response=await fetch(path,{...options,headers})
    if(url==='/api/recognition/sessions'&&response.ok)session.current=(await response.clone().json()).session_id
    return response
   },onState:(state,message)=>{if(current===generation.current&&state==='error'){stop();setError(message)}},onResult:result=>{if(current===generation.current)setLabel(result.label||'')}})
   await frames.current.start()
  }catch(e){if(current===generation.current){stop();setError(e.name==='NotAllowedError'?'Allow camera access, then retry.':e.message)}}
 }
 async function capture(){setBusy(true);setError('');try{const result=await api(`/me/curriculum-camera/${session.current}/capture`,{method:'POST',body:'{}'});onChange({evidenceId:result.evidence_id});stop()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="lesson-sign-answer camera-answer"><h3>{question.type==='fingerspelling'?'Fingerspell':'Sign'} {question.target}</h3>
  <div className="camera-answer-panel"><video ref={video} autoPlay playsInline muted hidden={!active} aria-label="Your signing camera"/></div>
  {error&&<p role="alert">{error}</p>}<p role="status">{label?`Observed: ${label}`:'Start your camera when ready. Frames do not submit an answer.'}</p>
  <div className="camera-answer-controls"><button className="btn btn-secondary" disabled={disabled||busy} onClick={active?stop:start}>{active?'Stop camera':'Start camera'}</button><button className="btn" disabled={disabled||busy||!active||!label} onClick={capture}>Capture answer</button></div>
  <p>Choose Check answer after capturing. Frames are sent for recognition and are not saved.</p>
 </div>
}
