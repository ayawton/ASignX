export function drawTinyPreview(source,width,height){
 const canvas=document.createElement('canvas'),scale=Math.min(1,32/Math.max(width,height));canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
 return {data:canvas.toDataURL('image/jpeg',0.35),width,height}
}
export async function createFilePreview(file){
 if(file.type.startsWith('image/')){const bitmap=await createImageBitmap(file);try{return drawTinyPreview(bitmap,bitmap.width,bitmap.height)}finally{bitmap.close()}}
 const url=URL.createObjectURL(file),video=document.createElement('video');video.muted=true;video.preload='auto';video.playsInline=true
 try{await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Preview generation timed out.')),15000);const done=fn=>()=>{clearTimeout(timeout);fn()};video.onloadeddata=done(resolve);video.onerror=done(()=>reject(Error('Video preview could not be decoded.')));video.src=url;video.load()});return drawTinyPreview(video,video.videoWidth,video.videoHeight)}finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
export async function saveFilePreview(api,signId,path,preview){return api(`/admin/signs/${signId}/media-preview`,{method:'PUT',body:JSON.stringify({path,preview})})}
