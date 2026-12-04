import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ArrowDown,Trash2} from 'lucide-react'
import {api,supabase} from '../auth'
import {SignImage} from './SignMedia'
import {prepareSignImage,imageManifest,MAX_SIGN_IMAGES} from '../data/signImages'
import {showSuccessToast} from '../data/successToast'
export default function SignImagesEditor({sign,disabled,onBusy,onDirty,onSaved}){
 const [rows,setRows]=useState(()=>sign.images||[]),[saved,setSaved]=useState(()=>sign.images||[]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const flight=useRef(false),urls=useRef(new Set())
 const dirty=JSON.stringify(imageManifest(rows))!==JSON.stringify(imageManifest(saved))||rows.some(i=>i.file)
 useEffect(()=>{onDirty(dirty);return()=>onDirty(false)},[dirty,onDirty])
 useEffect(()=>()=>{urls.current.forEach(url=>URL.revokeObjectURL(url))},[])
 function release(){urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear()}
 async function choose(event,replace){const files=[...event.target.files||[]];event.target.value='';if(!files.length||flight.current)return
  if(!replace&&files.length+rows.length>MAX_SIGN_IMAGES){setError('Use at most 20 images for one sign.');return}
  flight.current=true;setBusy(true);onBusy(true);setError('');const added=[]
  try{for(const f of files){const image=await prepareSignImage(f,sign.id);urls.current.add(image.preview_url);added.push(image)}setRows(current=>replace?current.map(i=>i.id===replace?{...added[0],label:i.label,alt_text:i.alt_text}:i):[...current,...added])}catch(e){added.forEach(i=>{URL.revokeObjectURL(i.preview_url);urls.current.delete(i.preview_url)});setError(e.message||'This image could not be opened.')}finally{flight.current=false;setBusy(false);onBusy(false)}
 }
 function edit(id,changes){setRows(rows=>rows.map(i=>i.id===id?{...i,...changes}:i));setNotice('')}
 function move(index,offset){setRows(rows=>{const next=[...rows];[next[index],next[index+offset]]=[next[index+offset],next[index]];return next})}
 async function cleanup(paths){if(!paths.length)return;try{const {error}=await supabase.storage.from('sign-images').remove(paths);if(error)setNotice('Images saved. Some previous uploads were retained; referenced media is protected.')}catch{setNotice('Images saved. Some previous uploads could not be cleaned up.')}}
 async function save(){if(flight.current||!dirty)return;flight.current=true;setBusy(true);onBusy(true);setError('');setNotice('');const uploaded=[]
  try{if(!supabase)throw Error('Media service is not configured.')
   for(const image of rows.filter(i=>i.file)){const {error}=await supabase.storage.from('sign-images').upload(image.image_path,image.file,{contentType:image.file.type,upsert:false});if(error)throw error;uploaded.push(image.image_path)}
   const result=await api(`/admin/signs/${sign.id}/images`,{method:'PUT',body:JSON.stringify({expected_images:imageManifest(saved),images:imageManifest(rows)})})
   setRows(result.images);setSaved(result.images);onSaved(result.images);release();showSuccessToast('Sign images saved.');await cleanup(result.removed_paths)
  }catch(e){setError(e.message||'Images could not be saved.');if(uploaded.length&&supabase){try{await supabase.storage.from('sign-images').remove(uploaded)}catch{setNotice('Some unattached uploads could not be cleaned up.')}setError((e.message||'Images could not be saved.')+' Reload the sign before retrying if the save response was interrupted.')}}finally{flight.current=false;setBusy(false);onBusy(false)}
 }
 return <section className="sign-images-editor"><h3>Demonstration images</h3><p>PNG, JPEG or WebP, up to 5 MB each. Add up to 20 images in the order learners should see them. Labels are optional.</p>
  {error&&<p className="admin-notice" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <ol className="sign-image-editor-list">{rows.map((image,index)=><li key={image.id} className="sign-image-editor-row"><SignImage image={image}/><div className="sign-image-fields"><label>Label (optional)<input maxLength={100} value={image.label||''} disabled={busy||disabled} placeholder="e.g. Starting position" onChange={e=>edit(image.id,{label:e.target.value})}/></label><label>Image description<textarea maxLength={500} rows={2} value={image.alt_text} disabled={busy||disabled} placeholder="Describe the handshape and orientation" onChange={e=>edit(image.id,{alt_text:e.target.value})}/></label><label>Replace image<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||disabled} onChange={e=>choose(e,image.id)}/></label></div><div className="sign-image-row-actions"><button type="button" className="reorder-icon-button" aria-label={`Move image ${index+1} up`} disabled={busy||disabled||index===0} onClick={()=>move(index,-1)}><ArrowUp size={17}/></button><button type="button" className="reorder-icon-button" aria-label={`Move image ${index+1} down`} disabled={busy||disabled||index===rows.length-1} onClick={()=>move(index,1)}><ArrowDown size={17}/></button><button type="button" className="danger-icon-button" aria-label={`Remove image ${index+1}`} disabled={busy||disabled} onClick={()=>setRows(rows=>rows.filter(i=>i.id!==image.id))}><Trash2 size={17}/></button></div></li>)}</ol>
  {!rows.length&&<p>No images yet. A sign may use a video, images or both.</p>}
  {saved.length>0&&<button type="button" className="text-link" disabled={dirty||busy||disabled} onClick={async()=>{try{await Promise.all(saved.map(image=>api(`/admin/signs/${sign.id}/media-preview`,{method:'PUT',body:JSON.stringify({path:image.image_path})})));setNotice('Missing previews queued. Refresh shortly to see them.')}catch(e){setError(e.message)}}}>Generate missing previews</button>}
  <label>Add images<input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={busy||disabled||rows.length>=20} onChange={choose}/></label>
  <div className="admin-actions"><span>{dirty?'Unsaved image changes':'Images are up to date'}</span><button type="button" className="btn btn-secondary" disabled={!dirty||busy||disabled} onClick={()=>{release();setRows(saved);setError('');setNotice('')}}>Discard image changes</button><button type="button" className="btn" disabled={!dirty||busy||disabled||rows.some(i=>!i.alt_text.trim())} onClick={save}>{busy?'Saving images…':'Save images'}</button></div>
 </section>
}
