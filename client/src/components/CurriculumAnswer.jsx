import { useEffect,useState,useId } from 'react'
import CustomSelect from './CustomSelect'
import SignVideo from './SignVideo'
import AlignedSequence from './AlignedSequence'
import CameraExercise from './CameraExercise'

function SignItem({item,playbackGroup}) {return <div className="exercise-sign-item">{item.videoPath&&<SignVideo autoPlay loop playbackGroup={playbackGroup} path={item.videoPath} label={item.label||'Sign demonstration'}/>}<span>{item.label}</span></div>}
export default function CurriculumAnswer({question:q,runId,disabled,onChange,onSubmit}) {
 const [answer,setAnswer]=useState(null)
 if(q.type==='camera'||q.type==='fingerspelling')return <CameraExercise key={`${runId}:${q.id}`} question={q} runId={runId} disabled={disabled} onSubmit={onSubmit}/>
 const change=onSubmit?setAnswer:onChange
 return <>
  {q.type==='sequencing'&&(q.mode==='signs_to_letters'||q.mode==='letters_to_signs')?<AlignedSequence key={`${runId}:${q.id}`} question={q} disabled={disabled} onChange={change} onSubmit={onSubmit}/>:<Arrange key={`${runId}:${q.id}`} question={q} disabled={disabled} onChange={change}/>}
  {onSubmit&&!(q.type==='sequencing'&&(q.mode==='signs_to_letters'||q.mode==='letters_to_signs'))&&<button type="button" className="btn" disabled={disabled||!answer} onClick={()=>onSubmit(answer)}>Check answer</button>}
 </>
}
function Arrange({question:q,disabled,onChange}) {
 const playbackGroup=useId()
 const [pairs,setPairs]=useState({}),[order,setOrder]=useState(q.itemIds||[])
 useEffect(()=>{if(q.type==='sequencing'&&q.itemIds?.every(id=>q.items?.some(item=>item.id===id)))onChange({orderedItemIds:q.itemIds})},[q,onChange])
 const byId=new Map((q.items||[]).map(item=>[item.id,item]))
 if(q.type==='matching')return <div className="exercise-match-grid">{q.leftIds.map(id=><div className="exercise-match-row" key={id}>
  {byId.has(id)?<SignItem item={byId.get(id)} playbackGroup={playbackGroup}/>:<span>Sign media unavailable</span>}
  <CustomSelect aria-label={`Meaning for ${byId.get(id)?.label||'sign'}`} value={pairs[id]||''} disabled={disabled||!byId.has(id)} onChange={e=>{const next={...pairs,[id]:e.target.value};setPairs(next);onChange(q.leftIds.every(left=>next[left])?{pairs:q.leftIds.map(left=>({left,right:next[left]}))}:null)}}>
   <option value="">Choose its meaning</option>{q.rightIds.map(right=><option key={right} value={right}>{byId.get(right)?.label||'Meaning unavailable'}</option>)}
  </CustomSelect>
 </div>)}</div>
 if(q.type==='sequencing')return <div className="exercise-sequence">{q.videoPath&&<SignVideo autoPlay loop playbackGroup={playbackGroup} path={q.videoPath} label="Fingerspelling demonstration"/>}{order.map((id,index)=><div className="exercise-sequence-row" key={id}>
  {byId.has(id)?<SignItem item={byId.get(id)} playbackGroup={playbackGroup}/>:<span>Sequence media unavailable</span>}
  <div className="exercise-sequence-actions">{[-1,1].map(direction=><button type="button" className="btn btn-secondary" key={direction} disabled={disabled||!byId.has(id)||index+direction<0||index+direction>=order.length} aria-label={`Move item ${index+1} ${direction<0?'up':'down'}`} onClick={()=>{const next=[...order];[next[index],next[index+direction]]=[next[index+direction],next[index]];setOrder(next);onChange({orderedItemIds:next})}}>{direction<0?'Move up':'Move down'}</button>)}</div>
 </div>)}</div>
 return <p role="alert">This question format is unavailable.</p>
}
