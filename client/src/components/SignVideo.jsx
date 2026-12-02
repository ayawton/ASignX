import { useEffect, useRef, useState } from 'react'
import { supabase } from '../auth'
import { VideoSkeleton } from './Skeleton'
import { signedSignVideo } from '../data/signVideo'

export default function SignVideo({ path, label, loop = false, autoPlay = false, playbackGroup, onAvailabilityChange }) {
 const [source,setSource]=useState(null),[error,setError]=useState(''),[revision,setRevision]=useState(0)
 const [legacyPath,setLegacyPath]=useState(null)
 const availability=useRef(onAvailabilityChange)
 const player=useRef(null)
 useEffect(()=>{const video=player.current;return()=>video?.pause()},[source?.url])
 useEffect(()=>{availability.current=onAvailabilityChange},[onAvailabilityChange])
 useEffect(()=>{
  let active=true
  if(!path)return
  async function load(){
   try{
    if(!supabase)throw new Error('Media service is not configured.')
    const url=await signedSignVideo(supabase.storage,path,legacyPath===path)
    if(active){setSource({path,url});setError('');availability.current?.(true)}
   }catch{if(active){setError('The demonstration could not load. Try again.');availability.current?.(false)}}
  }
  load()
  return()=>{active=false}
 },[path,revision,legacyPath])
 if(!path)return null
 return <div className="sign-video">{error?<p role="alert">{error} <button className="text-link" type="button" onClick={()=>{setError('');setLegacyPath(null);setRevision(v=>v+1)}}>Retry video</button></p>:source?.path===path?<video ref={player} key={source.url} data-playback-group={playbackGroup} controls playsInline muted autoPlay={autoPlay} loop={loop} preload={autoPlay ? 'metadata' : 'none'} aria-label={`${label} sign demonstration`} onPlay={event=>{document.querySelectorAll('video').forEach(other=>{if(other!==event.currentTarget&&(!playbackGroup||other.dataset.playbackGroup!==playbackGroup))other.pause()})}} onError={()=>{if(legacyPath!==path){setSource(null);setLegacyPath(path);return}setError('Video unavailable or link expired. Try again.');onAvailabilityChange?.(false)}}><source src={source.url} type="video/mp4" />Your browser does not support this video.</video>:<VideoSkeleton label="Loading demonstration…" />}</div>
}
