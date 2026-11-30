import { useEffect, useRef, useState } from 'react'
import { contentRemainsBelow, sourceStickyTop } from './data/importLayout'

export default function useImportCardLayout(active) {
 const source=useRef(null),sourceEnd=useRef(null),sourceFooter=useRef(null)
 const previewCard=useRef(null),previewEnd=useRef(null),previewFooter=useRef(null)
 const schedule=useRef(null)
 const [more,setMore]=useState({source:false,preview:false})
 useEffect(()=>{
  if(!active||!source.current||!previewCard.current)return
  const sourceNode=source.current,previewNode=previewCard.current
  let frame=null
  const measure=()=>{
   frame=null
   if(!sourceEnd.current||!sourceFooter.current||!previewEnd.current||!previewFooter.current)return
   const viewport=window.innerHeight
   const header=Number.parseFloat(getComputedStyle(sourceNode).getPropertyValue('--workspace-header-height'))||80
   const top=`${sourceStickyTop(sourceNode.getBoundingClientRect().height,viewport,header)}px`
   if(sourceNode.style.getPropertyValue('--import-source-top')!==top)sourceNode.style.setProperty('--import-source-top',top)
   const next={
    source:contentRemainsBelow(sourceEnd.current.getBoundingClientRect().top,sourceFooter.current.getBoundingClientRect().top,viewport),
    preview:previewEnd.current.getClientRects().length>0&&contentRemainsBelow(previewEnd.current.getBoundingClientRect().top,previewFooter.current.getBoundingClientRect().top,viewport),
   }
   setMore(current=>current.source===next.source&&current.preview===next.preview?current:next)
  }
  const queue=()=>{if(frame===null)frame=requestAnimationFrame(measure)}
  schedule.current=queue
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(queue)
  observer?.observe(sourceNode);observer?.observe(previewNode)
  const headerNode=sourceNode.closest('.dashboard-workspace')?.querySelector('.dashboard-header')
  if(headerNode)observer?.observe(headerNode)
  window.addEventListener('scroll',queue,{capture:true,passive:true})
  window.addEventListener('resize',queue)
  queue()
  return()=>{
   schedule.current=null
   if(frame!==null)cancelAnimationFrame(frame)
   observer?.disconnect()
   window.removeEventListener('scroll',queue,true)
   window.removeEventListener('resize',queue)
  }
 },[active])
 // React text/preview changes can alter scrollHeight without resizing the field.
 useEffect(()=>{schedule.current?.()})
 return {source,sourceEnd,sourceFooter,previewCard,previewEnd,previewFooter,more}
}
