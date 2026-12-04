import { useRef, useState } from 'react'
import { api, supabase } from '../auth'
import SignVideo from './SignVideo'
import AppDialog from './AppDialog'
import { showErrorDialog } from '../data/errorDialog'

export default function SignVideoUpload({sign,disabled,onBusy,onSaved}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[file,setFile]=useState(null)
 const [confirmReplace,setConfirmReplace]=useState(false),[notice,setNotice]=useState('')
 const input=useRef(null)
 async function upload(){
  if(!file || busy)return
  setBusy(true);onBusy(true);setError('')
  let path,attached=false
  try{
   if(file.type!=='video/mp4' || !file.name.toLowerCase().endsWith('.mp4') || file.size===0 || file.size>20*1024*1024)throw new Error('Choose an MP4 file up to 20 MB.')
   const header=new Uint8Array(await file.slice(0,12).arrayBuffer())
   if(String.fromCharCode(...header.slice(4,8))!=='ftyp')throw new Error('This file does not have a recognized MP4 header.')
   if(!supabase)throw new Error('Media service is not configured.')
   path=`signs/${sign.id}/${crypto.randomUUID()}.mp4`
   const {error:uploadError}=await supabase.storage.from('sign-videos').upload(path,file,{contentType:'video/mp4',cacheControl:'3600',upsert:false})
   if(uploadError)throw uploadError
   await api(`/admin/signs/${sign.id}/video`,{method:'POST',body:JSON.stringify({demo_path:path})})
   attached=true;onSaved(path);setFile(null);if(input.current)input.current.value=''
   if(sign.demo_path){try{const {error}=await supabase.storage.from('sign-videos').remove([sign.demo_path]);if(error)setNotice('Video saved. The previous upload was retained; media used by saved exercises is protected.')}catch{setNotice('Video saved. The previous upload could not be cleaned up.')}}
  }catch(e){showErrorDialog({title:'Unable to upload video',message:e.message || 'Upload failed. Try again.'});setError(e.message || 'Upload failed. Try again.');if(path&&!attached&&supabase)await supabase.storage.from('sign-videos').remove([path])}
  finally{setBusy(false);onBusy(false)}
 }
 return <section className="sign-video-upload"><h3>Demonstration video</h3><p>Optional MP4, up to 20 MB. Use a short clip with clear hand movements. Replacing it updates every lesson using this sign.</p><SignVideo key={sign.demo_path || sign.id} path={sign.demo_path} label={sign.gloss} />
  <label>Choose MP4<input ref={input} type="file" accept="video/mp4,.mp4" disabled={busy||disabled} onChange={e=>{setFile(e.target.files?.[0] || null);setError('')}} /></label>
  <button className="btn btn-secondary" type="button" disabled={!file||busy||disabled} onClick={()=>sign.demo_path?setConfirmReplace(true):upload()}>{busy?'Uploading…':sign.demo_path?'Replace video':'Upload video'}</button>
  {sign.demo_path&&<button className="text-link" type="button" disabled={busy||disabled} onClick={async()=>{try{await api(`/admin/signs/${sign.id}/media-preview`,{method:'PUT',body:JSON.stringify({path:sign.demo_path})});setNotice('Missing preview queued. Refresh shortly to see it.')}catch(e){setError(e.message)}}}>Generate missing preview</button>}
  {confirmReplace&&<AppDialog title="Replace saved video?" confirmLabel="Replace video" danger onCancel={()=>setConfirmReplace(false)} onConfirm={()=>{setConfirmReplace(false);upload()}}><p>Lessons will use the new demonstration. The previous upload is removed only when no saved exercise revision still references it.</p></AppDialog>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 </section>
}
