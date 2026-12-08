import ProgressiveMedia from './ProgressiveMedia'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../auth'
import { VideoSkeleton } from './Skeleton'
import { signedSignVideo } from '../data/signVideo'

export default function SignVideo({ path, label, loop = false, autoPlay = false, playbackGroup, preview, onAvailabilityChange, choiceControls = false }) {
 const [source,setSource]=useState(null),[error,setError]=useState(''),[revision,setRevision]=useState(0)
 const [readyPath,setReadyPath]=useState(null)
 const [legacyPath,setLegacyPath]=useState(null)
 const [playing,setPlaying]=useState(false)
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
 return <div className="sign-video"><ProgressiveMedia path={path} bucket="sign-videos" preview={preview} video ready={readyPath===path||Boolean(error)}>{error?<p role="alert">{error} <button className="text-link" type="button" onClick={()=>{setError('');setReadyPath(null);setLegacyPath(null);setRevision(v=>v+1)}}>Retry video</button></p>:source?.path===path?<video ref={player} key={source.url} data-playback-group={playbackGroup} controls={!choiceControls} playsInline muted autoPlay={autoPlay} loop={loop} preload="auto" onLoadedData={()=>{setReadyPath(path);availability.current?.(true)}} onLoadedMetadata={event=>{const video=event.currentTarget;if(!autoPlay&&video.currentTime===0&&Number.isFinite(video.duration)&&video.duration>0)video.currentTime=Math.min(0.01,video.duration/2)}} aria-label={`${label} sign demonstration`} onPause={()=>setPlaying(false)} onPlay={event=>{setPlaying(true);document.querySelectorAll('video').forEach(other=>{if(other!==event.currentTarget&&(!playbackGroup||other.dataset.playbackGroup!==playbackGroup))other.pause()})}} onError={()=>{if(legacyPath!==path){setSource(null);setLegacyPath(path);return}setError('Video unavailable or link expired. Try again.');onAvailabilityChange?.(false)}}><source src={source.url} type="video/mp4" />Your browser does not support this video.</video>:<VideoSkeleton label="Loading demonstration…" />}</ProgressiveMedia>{choiceControls&&source?.path===path&&!error&&<button type="button" className="exercise-video-playback" aria-label={`${playing?'Pause':'Play'} ${label}`} onClick={()=>{const video=player.current;if(!video)return;if(video.paused)void video.play().catch(()=>{});else video.pause()}}>{playing?'Pause video':'Play video'}</button>}</div>
}
