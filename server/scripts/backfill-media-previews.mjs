import 'dotenv/config';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function request(route,{method='GET',body}={}){const r=await fetch(url+route,{method,headers:{apikey:key,Authorization:`Bearer ${key}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`Preview request failed (${r.status}). Apply the preview migration and check local Storage access.`);const text=await r.text();return text?JSON.parse(text):null;}
let proc,folder,ws;
try{
 if(!url||!key)throw Error('Configure SUPABASE_URL and a privileged Storage key in server/.env locally.');
 const signs=await request('/rest/v1/signs?select=id,media_previews'),jobs=[];
 for(const bucket of ['sign-videos','sign-images']){async function visit(prefix=''){for(let offset=0;;offset+=100){const rows=await request('/storage/v1/object/list/'+bucket,{method:'POST',body:{prefix,limit:100,offset,sortBy:{column:'name',order:'asc'}}});for(const row of rows){const name=prefix?prefix+'/'+row.name:row.name;if(!row.id){await visit(name);continue}const owner=/^signs\/([0-9a-f-]{36})\//.exec(name)?.[1],sign=signs.find(s=>s.id===owner);if(sign&&!sign.media_previews?.[name])jobs.push({bucket,name,owner});}if(rows.length<100)break;}}await visit();}
 if(!process.argv.includes('--apply')){console.log(JSON.stringify({readOnly:true,missingPreviews:jobs.length}));}
 else if(jobs.length){
  const candidates=[process.env.CHROME_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].filter(Boolean);let executable;
  for(const candidate of candidates){try{await access(candidate);executable=candidate;break}catch{}}
  if(!executable)throw Error('Set CHROME_PATH to a Chrome/Edge executable to generate existing-media previews.');
  folder=await mkdtemp(path.join(tmpdir(),'asignx-previews-'));
  proc=spawn(executable,['--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+folder,'about:blank'],{stdio:'ignore',windowsHide:true});
  let port;for(let n=0;n<150;n++){try{port=(await readFile(path.join(folder,'DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{await wait(100)}}if(!port)throw Error('Preview browser could not start.');
  const version=await(await fetch('http://127.0.0.1:'+port+'/json/version')).json();ws=new WebSocket(version.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let serial=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.id&&pending.has(m.id)){const {resolve,reject,timer}=pending.get(m.id);pending.delete(m.id);clearTimeout(timer);m.error?reject(Error('Preview browser request failed.')):resolve(m.result)}};
  function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('Preview browser timed out.'))},25000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}))})}
  const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  let generated=0;const failed=[];
  for(const job of jobs){try{
   const signed=await request('/storage/v1/object/sign/'+job.bucket+'/'+job.name.split('/').map(encodeURIComponent).join('/'),{method:'POST',body:{expiresIn:600}});
   const source=new URL('/storage/v1'+(signed.signedURL||signed.signedUrl),url).href;
   const result=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{const video=${JSON.stringify(job.bucket)}==='sign-videos',media=document.createElement(video?'video':'img');media.crossOrigin='anonymous';media.muted=true;media.preload='auto';await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('decode timeout')),15000);media[video?'onloadeddata':'onload']=()=>{clearTimeout(timer);resolve()};media.onerror=()=>{clearTimeout(timer);reject(Error('decode failed'))};media.src=${JSON.stringify(source)}});const width=video?media.videoWidth:media.naturalWidth,height=video?media.videoHeight:media.naturalHeight,scale=32/Math.max(width,height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));canvas.getContext('2d').drawImage(media,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',0.35);if(video){media.pause();media.removeAttribute('src');media.load()}return {data,width,height}})()`},sessionId);
   if(result.exceptionDetails||!result.result?.value?.data)throw Error('Media could not be decoded.');
   await request('/rest/v1/rpc/asignx_set_media_preview',{method:'POST',body:{sign_id:job.owner,object_path:job.name,preview:result.result.value}});generated++;console.log(JSON.stringify({generated,total:jobs.length}));
  }catch{failed.push(job.name)}}
  console.log(JSON.stringify({generated,failed},null,2));if(failed.length)process.exitCode=1;
 }else console.log(JSON.stringify({generated:0,missingPreviews:0}));
}catch(e){console.error(e instanceof Error?e.message:'Preview generation failed.');process.exitCode=1;}
finally{ws?.close();proc?.kill();if(folder&&path.dirname(path.resolve(folder))===path.resolve(tmpdir())&&path.basename(folder).startsWith('asignx-previews-')){await wait(300);await rm(folder,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}}
