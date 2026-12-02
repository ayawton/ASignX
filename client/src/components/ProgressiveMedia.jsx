import {useEffect,useState} from 'react'
import {api} from '../auth'
import {VideoSkeleton} from './Skeleton'
import './ProgressiveMedia.css'
export default function ProgressiveMedia({path,bucket,preview,ready=false,video=false,children,className=''}){
 const [loaded,setLoaded]=useState(null)
 useEffect(()=>{let active=true;if(!path||preview||path.startsWith('blob:'))return
  api(`/me/media-preview?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`).then(({preview})=>{if(active)setLoaded({path,preview})}).catch(()=>{})
  return()=>{active=false}
 },[path,bucket,preview])
 const tiny=preview||(loaded?.path===path?loaded.preview:null)
 const valid=tiny?.data?.startsWith('data:image/jpeg;base64,')
 return <div className={`progressive-media${video?' is-video':''}${ready?' is-ready':''} ${className}`} aria-busy={!ready}>
  {!ready&&<span className="sr-only" role="status">Loading media.</span>}
  {!ready&&<div className="progressive-media-placeholder" aria-hidden="true">{valid?<img className="progressive-media-blur" src={tiny.data} alt=""/>:<VideoSkeleton label="Loading media."/>}</div>}
  <div className="progressive-media-content">{children}</div>
 </div>
}
