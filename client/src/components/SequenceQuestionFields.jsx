import CustomSelect from './CustomSelect'
import {moveCurriculumItem} from '../data/curriculumDraft'

function mediaChoices(signs){return signs.filter(s=>s.is_published&&/^[A-Z]$/i.test(s.gloss)).flatMap(s=>[
 ...(s.demo_path?[{value:s.demo_path,label:`${s.gloss} — video`,letter:s.gloss.toUpperCase(),videoPath:s.demo_path,imagePath:null,imageId:null}]:[]),
 ...(s.images??[]).map((image,index)=>({value:image.image_path,label:`${s.gloss} — image ${index+1}${image.label?' · '+image.label:''}`,letter:s.gloss.toUpperCase(),videoPath:null,imagePath:image.image_path,imageId:image.id}))
])}
export function SequenceModeSelect({question:q,signs,onChange,disabled}){
 function change(mode){
  const choices=mediaChoices(signs),old=q.mode??'free_order',byId=new Map(q.items.map(i=>[i.id,i]))
  const ordered=q.orderedItemIds.map((id,index)=>{const item=byId.get(id),ref=q.references?.[index];return {item,ref,source:old==='signs_to_letters'?ref:item}})
  const items=ordered.map(({item,source})=>{const match=choices.find(m=>m.value===(source?.videoPath||source?.imagePath));const label=match?.letter||(/^[A-Z]$/i.test(item.label)?item.label.toUpperCase():'');return mode==='signs_to_letters'?{id:item.id,label}:{...source,id:item.id,label}})
  const references=mode==='free_order'?undefined:ordered.map(({ref,source},index)=>mode==='signs_to_letters'?{...source,id:ref?.id||crypto.randomUUID(),label:items[index].label}:{id:ref?.id||crypto.randomUUID(),label:items[index].label})
  onChange({mode,items,references,promptVideoPath:null})
 }
 return <label>Sequencing mode<CustomSelect disabled={disabled} value={q.mode||'free_order'} onChange={e=>change(e.target.value)}><option value="free_order">Free ordering (existing)</option><option value="signs_to_letters">Signs to letters — place letters below signs</option><option value="letters_to_signs">Letters to signs — place signs below letters</option></CustomSelect></label>
}
export default function SequenceQuestionFields({question:q,signs,onChange,disabled}){
 const choices=mediaChoices(signs)
 function choose(index,value){
  const chosen=choices.find(m=>m.value===value),id=q.orderedItemIds[index],ref=q.references[index]
  const media={label:chosen?.letter||'',videoPath:chosen?.videoPath??null,imagePath:chosen?.imagePath??null,imageId:chosen?.imageId??null}
  onChange({items:q.items.map(i=>i.id===id?(q.mode==='letters_to_signs'?{id,...media}:{id,label:media.label}):i),references:q.references.map((r,n)=>n===index?(q.mode==='signs_to_letters'?{id:ref.id,...media}:{id:ref.id,label:media.label}):r)})
 }
 return <section className="sequence-authoring"><SequenceModeSelect question={q} signs={signs} onChange={onChange} disabled={disabled}/>
  <p>Choose the sign for each fixed position. Its letter is filled automatically. Repeat a sign to practise repeated letters. Images and videos come from published alphabet signs.</p>
  {q.references.map((ref,index)=>{const item=q.items.find(i=>i.id===q.orderedItemIds[index]),media=q.mode==='signs_to_letters'?ref:item;return <fieldset key={ref.id} disabled={disabled}><legend>Position {index+1}{ref.label?` · ${ref.label}`:''}</legend>
   <label>Sign media<CustomSelect value={media?.videoPath||media?.imagePath||''} onChange={e=>choose(index,e.target.value)}><option value="">Choose a sign image or video</option>{choices.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</CustomSelect></label>
   <div className="admin-actions">{[-1,1].map(direction=><button type="button" className="btn btn-secondary" key={direction} disabled={disabled||index+direction<0||index+direction>=q.references.length} aria-label={`Move position ${index+1} ${direction<0?'up':'down'}`} onClick={()=>onChange({references:moveCurriculumItem(q.references,index,direction),orderedItemIds:moveCurriculumItem(q.orderedItemIds,index,direction)})}>{direction<0?'Move up':'Move down'}</button>)}<button type="button" className="btn btn-secondary" disabled={disabled||q.references.length<=2} onClick={()=>onChange({references:q.references.filter(r=>r.id!==ref.id),orderedItemIds:q.orderedItemIds.filter(id=>id!==item.id),items:q.items.filter(i=>i.id!==item.id)})}>Remove position</button></div>
  </fieldset>})}
  <button type="button" className="btn btn-secondary" disabled={disabled||q.references.length>=20} onClick={()=>{const id=crypto.randomUUID();onChange({references:[...q.references,{id:crypto.randomUUID(),label:''}],items:[...q.items,{id,label:''}],orderedItemIds:[...q.orderedItemIds,id]})}}>Add position</button>
 </section>
}
