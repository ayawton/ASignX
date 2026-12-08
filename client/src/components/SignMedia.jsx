import ProgressiveMedia from './ProgressiveMedia'
import {useEffect,useRef,useState} from 'react'
import {supabase} from '../auth'
import SignVideo from './SignVideo'
import {VideoSkeleton} from './Skeleton'
import AppDialog from './AppDialog'
import './SignMedia.css'

export function SignImage({image,onAvailabilityChange}) {
 const availability=useRef(onAvailabilityChange)
 useEffect(()=>{availability.current=onAvailabilityChange},[onAvailabilityChange])
 const [readyPath,setReadyPath]=useState(null)
 const [source,setSource]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 const path=image.preview_url||image.image_path
 useEffect(()=>{let active=true;setSource(null);setReadyPath(null);setError(false)
  if(image.preview_url){setSource({path,url:image.preview_url});return}
  async function load(){try{if(!supabase)throw Error();const {data,error}=await supabase.storage.from('sign-images').createSignedUrl(image.image_path,3600);if(error)throw error;if(active)setSource({path,url:data.signedUrl})}catch{if(active){setError(true);availability.current?.(false)}}}
  load();return()=>{active=false}
 },[path,image.image_path,image.preview_url,retry])
 return <ProgressiveMedia className="sign-image-frame" path={path} bucket="sign-images" preview={image.preview} ready={readyPath===path||Boolean(error)}>{error?<div role="alert"><p>Image unavailable.</p><button className="text-link" type="button" onClick={()=>setRetry(v=>v+1)}>Retry image</button></div>:source?.path===path?<img key={source.url} src={source.url} alt={image.alt_text||'New sign image preview'} onLoad={()=>{setReadyPath(path);onAvailabilityChange?.(true)}} onError={()=>{setError(true);onAvailabilityChange?.(false)}} />:<VideoSkeleton label="Loading sign image."/>}</ProgressiveMedia>
}
export default function SignMedia({sign,autoPlay=false,loop=false}) {
 const images=sign.images||[],[selected,setSelected]=useState(null),[enlarged,setEnlarged]=useState(false)
 const index=Math.max(0,images.findIndex(i=>i.id===selected)),current=images[index]
 useEffect(()=>{setSelected(null);setEnlarged(false)},[sign.id])
 function move(offset){setSelected(images[(index+offset+images.length)%images.length].id)}
 return <div className="sign-media">
  {sign.demo_path&&<SignVideo path={sign.demo_path} label={sign.gloss} preview={sign.media_previews?.[sign.demo_path]} autoPlay={autoPlay} loop={loop}/>}
  {images.length>0&&<section aria-label={`${sign.gloss} image guide`} className="sign-image-guide"><h4>Image guide</h4>
   <div className="sign-image-thumbnails">{images.map((image,i)=><button type="button" className="sign-image-thumbnail" key={image.id} aria-pressed={current.id===image.id} onClick={()=>setSelected(image.id)} aria-label={`Show ${image.label||`image ${i+1}`} for ${sign.gloss}`}><SignImage image={image}/><span>{image.label||`Image ${i+1}`}</span></button>)}</div>
   <figure className="sign-image-selected"><SignImage image={current}/><figcaption>{current.label&&<strong>{current.label}</strong>}<p>{current.alt_text}</p></figcaption></figure>
   <button className="text-link" type="button" onClick={()=>setEnlarged(true)}>Enlarge image</button>
   {enlarged&&<AppDialog title={`${sign.gloss} — ${current.label||`Image ${index+1}`}`} confirmLabel="Close image" onConfirm={()=>setEnlarged(false)}><div className="sign-image-enlarged" onKeyDown={e=>{if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}if(e.key==='ArrowRight'){e.preventDefault();move(1)}}}><SignImage image={current}/><p>{current.alt_text}</p>{images.length>1&&<div className="sign-image-navigation"><button className="btn btn-secondary" type="button" onClick={()=>move(-1)}>Previous image</button><span>{index+1} / {images.length}</span><button className="btn btn-secondary" type="button" onClick={()=>move(1)}>Next image</button></div>}</div></AppDialog>}
  </section>}
  {!sign.demo_path&&!images.length&&<p>No demonstration media has been added yet.</p>}
 </div>
}
