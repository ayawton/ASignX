import {useState} from 'react'
import {api} from '../auth'
import CustomSelect from './CustomSelect'
import {moveCurriculumItem} from '../data/curriculumDraft'
import {showSuccessToast} from '../data/successToast'

export default function CurriculumHierarchyControls({course,disabled,onSaved,onDirty=()=>{}}){
 const [editing,setEditing]=useState(null)
 const [parent,setParent]=useState(`units:${course.id}`),[title,setTitle]=useState(''),[requestId,setRequestId]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const options=[{value:`units:${course.id}`,label:'New unit in this course'},...course.units.flatMap(u=>[
  {value:`lessons:${u.id}`,label:`New lesson in ${u.title}`},...u.lessons.map(l=>({value:`sessions:${l.id}`,label:`New exercise in ${l.title}`}))])]
 async function create(e){
  e.preventDefault();if(busy||disabled)return
  const id=requestId||crypto.randomUUID();setRequestId(id);setBusy(true);setError('')
  const [kind,parentId]=parent.split(':')
  try{await api(`/admin/curriculum/hierarchy/${kind}/${parentId}/create`,{method:'POST',body:JSON.stringify({id,title})});await onSaved();setRequestId(null);setTitle('');showSuccessToast('Curriculum item created.')}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function move(kind,parentId,rows,index,direction){
  if(busy||disabled)return;setBusy(true);setError('')
  const expected=rows.map(r=>r.id),ids=moveCurriculumItem(expected,index,direction)
  try{await api(`/admin/curriculum/hierarchy/${kind}/${parentId}/reorder`,{method:'POST',body:JSON.stringify({expected,ids})});await onSaved();showSuccessToast('Curriculum order saved.')}catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function publish(kind,row){if(busy||disabled||requestId)return;setBusy(true);setError('');try{const current=kind==='lessons'?row.is_published:row.published;await api(`/admin/curriculum/lifecycle/${kind}/${row.id}`,{method:'POST',body:JSON.stringify({expected_published:current,published:!current})});await onSaved();showSuccessToast(current?'Content archived.':'Content published.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function rename(e){e.preventDefault();if(busy||!editing)return;setBusy(true);setError('');try{await api(`/admin/curriculum/units/${editing.id}`,{method:'PATCH',body:JSON.stringify({title:editing.title,expected_title:editing.old})});await onSaved();setEditing(null);onDirty(false);showSuccessToast('Unit title saved.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 function rows(kind,parentId,list){return list.map((row,index)=><div className="admin-actions" key={row.id}><span>{row.title}</span>{<button className="btn btn-secondary" type="button" disabled={disabled||busy||Boolean(requestId)} onClick={()=>publish(kind,row)}>{(kind==='lessons'?row.is_published:row.published)?'Archive':'Publish'} {kind==='units'?'unit':kind==='lessons'?'lesson':'exercise'}</button>}{[-1,1].map(direction=><button className="btn btn-secondary" type="button" key={direction} disabled={disabled||busy||Boolean(requestId)||index+direction<0||index+direction>=list.length} aria-label={`Move ${row.title} ${direction<0?'up':'down'}`} onClick={()=>move(kind,parentId,list,index,direction)}>{direction<0?'Move up':'Move down'}</button>)}</div>)}
 return <section className="studio-lesson-card"><h2>Curriculum structure</h2>{disabled&&<p>Close the editor or save/discard edits before changing the structure.</p>}{error&&<p role="alert">{error}</p>}
  <form className="admin-form" onSubmit={create}><label>Create in<CustomSelect value={parent} onChange={e=>setParent(e.target.value)} disabled={disabled||busy||Boolean(requestId)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</CustomSelect></label><label>Title<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} disabled={disabled||busy||Boolean(requestId)}/></label><button className="btn" disabled={disabled||busy||!title.trim()}>{busy?'Saving.':requestId?'Retry creation':'Create draft'}</button></form>
  <h3>Unit order</h3>{rows('units',course.id,course.units)}
  {!editing?course.units.map(u=><button className="btn btn-secondary" type="button" key={u.id} disabled={disabled||busy||Boolean(requestId)} onClick={()=>{setEditing({id:u.id,title:u.title,old:u.title});onDirty(true)}}>Rename {u.title}</button>):<form className="admin-form" onSubmit={rename}><label>Unit title<input required maxLength={150} value={editing.title} disabled={busy} onChange={e=>setEditing({...editing,title:e.target.value})}/></label><div className="admin-actions"><button className="btn" disabled={busy}>Save unit title</button><button className="btn btn-secondary" type="button" disabled={busy} onClick={()=>{setEditing(null);onDirty(false)}}>Discard title edit</button></div></form>}
  {course.units.map(u=><section key={u.id}><h3>Lesson order | {u.title}</h3>{rows('lessons',u.id,u.lessons)}{u.lessons.map(l=><section key={l.id}><h4>Exercise order | {l.title}</h4>{rows('sessions',l.id,l.sessions)}</section>)}</section>)}
 </section>
}
