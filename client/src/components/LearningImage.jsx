import {useEffect,useState} from 'react'
import {supabase} from '../auth'
import {VideoSkeleton} from './Skeleton'
export default function LearningImage({path,label,onAvailabilityChange}){
 const [url,setUrl]=useState(''),[error,setError]=useState('')
 useEffect(()=>{let active=true;setUrl('');setError('');
  if(!supabase){setError('Image service is unavailable.');onAvailabilityChange?.(false);return}
  supabase.storage.from('learning-images').createSignedUrl(path,3600).then(({data,error})=>{
   if(!active)return;if(error){setError('This sign image is unavailable.');onAvailabilityChange?.(false)}else setUrl(data.signedUrl)
  }).catch(()=>{if(active){setError('This sign image is unavailable.');onAvailabilityChange?.(false)}})
  return()=>{active=false}
 },[path])
 return <div className="exercise-choice-image">{error?<p role="alert">{error}</p>:url?<img src={url} alt={label} onLoad={()=>onAvailabilityChange?.(true)} onError={()=>{setError('This sign image could not load.');onAvailabilityChange?.(false)}}/>:<VideoSkeleton label="Loading sign image."/>}</div>
}
