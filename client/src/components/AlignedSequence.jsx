import {useEffect,useId,useRef,useState} from 'react'
import {GripVertical,X,RotateCcw} from 'lucide-react'
import SignVideo from './SignVideo'
import {SignImage} from './SignMedia'
import {placeSequenceTile,shuffleSequenceTiles} from '../data/sequencePlacement'
import './AlignedSequence.css'

function TileMedia({item,group,onAvailabilityChange,draggableCard=false}){
 if(item.videoPath)return <SignVideo path={item.videoPath} label={item.label} autoPlay loop playbackGroup={group} choiceControls={draggableCard} onAvailabilityChange={onAvailabilityChange}/>
 if(item.imagePath)return <SignImage image={{image_path:item.imagePath,alt_text:item.label}} onAvailabilityChange={onAvailabilityChange}/>
 return <span className="sequence-letter-face">{item.label}</span>
}
export default function AlignedSequence({question:q,disabled,onChange,onSubmit}){
 const owner=useId(),pointer=useRef(null),suppressClick=useRef(false),root=useRef(null)
 const [bank]=useState(()=>shuffleSequenceTiles(q.itemIds))
 const [slots,setSlots]=useState(()=>q.references.map(()=>null)),[selected,setSelected]=useState(null)
 const [ghost,setGhost]=useState(null),[message,setMessage]=useState(''),[failures,setFailures]=useState({})
 const items=new Map(q.items.map(i=>[i.id,i]))
 const mediaFailed=Object.values(failures).some(Boolean)
 useEffect(()=>{onChange(slots.every(Boolean)&&!mediaFailed?{orderedItemIds:slots}:null)},[slots,mediaFailed,onChange])
 function availability(key,available){setFailures(old=>old[key]===!available?old:{...old,[key]:!available})}
 function focusTile(id){requestAnimationFrame(()=>[...root.current?.querySelectorAll('[data-sequence-tile]')??[]].find(node=>node.dataset.sequenceTile===id)?.focus({preventScroll:true}))}
 function place(id,index){if(disabled||!items.has(id))return;setSlots(old=>placeSequenceTile(old,id,index));setSelected(null);setMessage(`Placed ${items.get(id).label} in position ${index+1}.`);focusTile(id)}
 function remove(id){if(disabled)return;setSlots(old=>old.map(v=>v===id?null:v));setSelected(null);setMessage('Tile returned to the bank.');focusTile(id)}
 function choose(id){if(disabled)return;if(suppressClick.current){suppressClick.current=false;return}setSelected(current=>current===id?null:id);setMessage(`Selected ${items.get(id).label}. Choose a position.`)}
 function down(e,id){if(disabled||e.button!==0)return;pointer.current={id,x:e.clientX,y:e.clientY,moved:false};suppressClick.current=false;e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e){const p=pointer.current;if(!p||disabled)return;if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>7)p.moved=true;if(p.moved){e.preventDefault();setGhost({id:p.id,x:e.clientX,y:e.clientY})}}
 function up(e){const p=pointer.current;pointer.current=null;setGhost(null);if(!p?.moved)return;suppressClick.current=true;setTimeout(()=>{suppressClick.current=false},0);if(disabled)return;const slot=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-sequence-slot]');if(slot?.dataset.sequenceOwner===owner)place(p.id,Number(slot.dataset.sequenceSlot));else setMessage('Choose a numbered position, or select a tile and then a space.')}
 function dragProps(id){return {onPointerDown:e=>down(e,id),onPointerMove:move,onPointerUp:up,onPointerCancel:()=>{pointer.current=null;setGhost(null)},onLostPointerCapture:()=>{pointer.current=null;setGhost(null)}}}
 function tile(id){const item=items.get(id);return <div className={`sequence-answer-tile${selected===id?' is-selected':''}`}>
  {(item.videoPath||item.imagePath)&&<TileMedia draggableCard item={item} group={owner} onAvailabilityChange={available=>availability('item:'+id,available)}/>}
  <button type="button" data-sequence-tile={id} className={`sequence-tile-select${!item.videoPath&&!item.imagePath?' is-letter':''}`} disabled={disabled} aria-pressed={selected===id} aria-label={`Select ${item.label}`} onClick={()=>choose(id)} {...dragProps(id)}><GripVertical size={16} aria-hidden="true"/><span>{item.label}</span></button>
 </div>}
 return <div ref={root} className="aligned-sequence" aria-label={q.mode==='signs_to_letters'?'Match letters to signs':'Match signs to letters'}>
  <p className="sequence-instructions">{q.mode==='signs_to_letters'?'Place a letter below each sign.':'Place a sign below each letter.'} Drag anywhere on a tile, or select a tile and then a space.</p>
  <p className="sequence-scroll-hint">Scroll across to see more positions when needed.</p>
  <ol className="sequence-positions" tabIndex={0} aria-label="Sign and letter positions">{q.references.map((ref,index)=><li key={ref.id} data-sequence-owner={owner} data-sequence-slot={index}>
   <span className="sequence-position-number">Position {index+1}</span>
   <div className="sequence-reference"><TileMedia item={ref} group={owner} onAvailabilityChange={available=>availability('reference:'+ref.id,available)}/></div>
   <div className={`sequence-slot${selected?' is-target':''}`}>
    {slots[index]?<>{tile(slots[index])}<div className="sequence-slot-actions"><button type="button" className="btn btn-secondary" disabled={disabled||!selected} onClick={()=>place(selected,index)} aria-label={`Place selected tile in position ${index+1}`}>Place here</button><button type="button" className="sequence-remove" disabled={disabled} aria-label={`Return tile from position ${index+1} to bank`} onClick={()=>remove(slots[index])}><X size={18}/></button></div></>:<button type="button" className="sequence-empty-slot" disabled={disabled} aria-label={`Place selected tile in position ${index+1}`} onClick={()=>selected?place(selected,index):setMessage('Select a tile first, then choose a position.')}>Drop here</button>}
   </div>
  </li>)}</ol>
  <section className="sequence-bank" aria-label="Answer tiles"><h3>{q.mode==='signs_to_letters'?'Letter bank':'Sign bank'}</h3><div className="sequence-bank-tiles">{bank.filter(id=>!slots.includes(id)).map(id=><div key={id}>{tile(id)}</div>)}</div>{slots.every(Boolean)&&<p>All tiles placed. You can swap tiles before checking.</p>}</section>
  <div className="sequence-controls exercise-answer-actions"><button type="button" className="btn btn-secondary exercise-reset-icon" aria-label="Reset answer" title="Reset answer" disabled={disabled||!slots.some(Boolean)&&!selected} onClick={()=>{setSlots(q.references.map(()=>null));setSelected(null);setMessage('All tiles returned to the bank.')}}><RotateCcw size={20} aria-hidden="true"/></button>{onSubmit&&<button type="button" className="btn" disabled={disabled||!slots.every(Boolean)||mediaFailed} onClick={()=>onSubmit({orderedItemIds:slots})}>Check answer</button>}{selected&&slots.includes(selected)&&<button type="button" className="btn btn-secondary" disabled={disabled} onClick={()=>remove(selected)}>Return selected tile</button>}</div>
  {mediaFailed&&<p role="alert">A sign could not load. Retry the media before checking your answer.</p>}
  <p className="sequence-announcement" role="status" aria-live="polite">{message}</p>
  {ghost&&!disabled&&<div className="sequence-drag-ghost" aria-hidden="true" style={{left:ghost.x+12,top:ghost.y+12}}>{items.get(ghost.id)?.label}</div>}
 </div>
}
