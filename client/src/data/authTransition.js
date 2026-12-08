export async function transitionAuthForm({form,to,navigate,reducedMotion,signal,beforeNavigate}){
 if(signal.aborted)return
 const direction=new URL(to,'https://asignx.local').pathname==='/register'?1:-1
 if(!reducedMotion&&form?.animate){
  const animation=form.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${-12*direction}px)`}],{duration:140,easing:'ease-in',fill:'forwards'})
  const cancel=()=>animation.cancel()
  signal.addEventListener('abort',cancel,{once:true})
  try{await animation.finished}catch{return}finally{signal.removeEventListener('abort',cancel)}
 }
 if(signal.aborted)return
 beforeNavigate?.({path:new URL(to,'https://asignx.local').pathname,direction,animate:!reducedMotion&&Boolean(form?.animate)})
 navigate(to)
}
