import 'dotenv/config';
import {generateMediaPreview} from '../dist/previewGenerator.js';
const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;
async function request(route,{method='GET',body,binary=false}={}){
 const r=await fetch(url+route,{method,headers:{apikey:key,Authorization:`Bearer ${key}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(`Preview request failed (${r.status}). Apply the preview migration and check local Storage access.`);
 if(binary){const max=20*1024*1024,chunks=[];let size=0;for await(const chunk of r.body){size+=chunk.length;if(size>max)throw Error('Preview input exceeds the upload limit.');chunks.push(chunk)}return Buffer.concat(chunks)}
 const text=await r.text();return text?JSON.parse(text):null;
}
try{
 if(!url||!key)throw Error('Configure SUPABASE_URL and a privileged Storage key in server/.env locally.');
 const signs=await request('/rest/v1/signs?select=id,media_previews'),jobs=[];
 for(const bucket of ['sign-videos','sign-images']){async function visit(prefix=''){for(let offset=0;;offset+=100){const rows=await request('/storage/v1/object/list/'+bucket,{method:'POST',body:{prefix,limit:100,offset,sortBy:{column:'name',order:'asc'}}});for(const row of rows){const name=prefix?prefix+'/'+row.name:row.name;if(!row.id){await visit(name);continue}const owner=/^signs\/([0-9a-f-]{36})\//.exec(name)?.[1],sign=signs.find(s=>s.id===owner);if(sign&&!sign.media_previews?.[name])jobs.push({bucket,name,owner});}if(rows.length<100)break;}}await visit();}
 if(!process.argv.includes('--apply'))console.log(JSON.stringify({readOnly:true,missingPreviews:jobs.length}));
 else{
  let generated=0,index=0;const failed=[];
  async function worker(){while(index<jobs.length){const job=jobs[index++];try{
   const bytes=await request('/storage/v1/object/authenticated/'+job.bucket+'/'+job.name.split('/').map(encodeURIComponent).join('/'),{binary:true});
   const preview=await generateMediaPreview(bytes,job.bucket==='sign-videos');
   await request('/rest/v1/rpc/asignx_set_media_preview',{method:'POST',body:{sign_id:job.owner,object_path:job.name,preview}});
   generated++;console.log(JSON.stringify({generated,total:jobs.length}));
  }catch{failed.push(job.name)}}}
  await Promise.all([worker(),worker()]);console.log(JSON.stringify({generated,failed},null,2));if(failed.length)process.exitCode=1;
 }
}catch(e){console.error(e instanceof Error?e.message:'Preview generation failed.');process.exitCode=1;}
