import {useState} from 'react'
import {api,supabase} from '../auth'
import CustomSelect from './CustomSelect'
import {showSuccessToast} from '../data/successToast'
export default function CurriculumImageLibrary({signs,disabled,onSaved}){
 const [sign,setSign]=useState(''),[label,setLabel]=useState(''),[file,setFile]=useState(null),[pending,setPending]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 async function upload(e){e.preventDefault();if(busy||disabled)return;setBusy(true);setError('')
  try{
   if(!supabase)throw new Error('Media service is unavailable.')
   const extension={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file?.type]
   if(!file||!extension||file.size<=0||file.size>5242880)throw new Error('Choose a PNG, JPEG or WebP image up to 5 MB.')
   const value=pending||{id:crypto.randomUUID(),sign_id:sign,label,extension};setPending(value)
   const {error}=await supabase.storage.from('learning-images').upload(`images/${value.id}.${value.extension}`,file,{contentType:file.type,upsert:false})
   if(error&&String(error.statusCode)!=='409')throw error
   await api('/admin/curriculum/images',{method:'POST',body:JSON.stringify(value)})
   await onSaved();setPending(null);setFile(null);setLabel('');showSuccessToast('Sign image added to the library.')
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <section className="studio-lesson-card"><h2>Sign images</h2><p>Upload still sign images for answer choices. Use videos for movement.</p>{error&&<p role="alert">{error}</p>}<form className="admin-form" onSubmit={upload}>
  <label>Published ASL sign<CustomSelect required value={sign} disabled={disabled||busy||Boolean(pending)} onChange={e=>setSign(e.target.value)}><option value="">Choose a sign</option>{signs.filter(s=>s.is_published).map(s=><option key={s.id} value={s.id}>{s.gloss}</option>)}</CustomSelect></label>
  <label>Image label<input required maxLength={150} value={label} disabled={disabled||busy||Boolean(pending)} onChange={e=>setLabel(e.target.value)}/></label>
  <label>Sign image<input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled||busy||Boolean(pending)} onChange={e=>setFile(e.target.files[0]||null)}/></label>
  <button className="btn" disabled={disabled||busy||!file||!sign||!label.trim()}>{busy?'Uploading.':pending?'Retry image registration':'Upload sign image'}</button>
 </form></section>
}
