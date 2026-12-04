import type {Sql} from 'postgres';
import {generateMediaPreview} from './previewGenerator.js';
type Job={sql:Sql;sign:string;path:string;attempt:number};
/** A small process-local queue. Missing previews remain recoverable by backfill. */
export function createPreviewQueue(run:(job:Job)=>Promise<void>,concurrency=2,retryDelay=1000){
 const pending:Job[]=[],keys=new Set<string>();let active=0;
 function pump(){while(active<concurrency&&pending.length){const job=pending.shift()!;active++;
  Promise.resolve().then(()=>run(job)).then(()=>{keys.delete(job.path)}).catch(()=>{if(job.attempt<2){job.attempt++;const timer=setTimeout(()=>{pending.push(job);pump()},retryDelay*2**job.attempt);timer.unref();return}console.warn('Media preview generation failed; retry through the administrator controls or storage:previews.');keys.delete(job.path)}).finally(()=>{active--;pump()});
 }}
 return (sql:Sql,sign:string,path:string)=>{if(keys.has(path))return true;if(keys.size>=200)return false;keys.add(path);pending.push({sql,sign,path,attempt:0});pump();return true};
}
async function generate(job:Job){
 const {sql,sign,path}=job;
 const [known]=await sql`select to_jsonb(s)?'media_previews' as available,to_jsonb(s)->'media_previews'->${path} as preview from signs s where id=${sign}`;if(!known?.available||known.preview)return;
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;if(!url||!key)throw Error('storage_preview_credentials');
 const bucket=path.endsWith('.mp4')?'sign-videos':'sign-images';
 const response=await fetch(new URL('/storage/v1/object/authenticated/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/'),url),{headers:{apikey:key,Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('preview_download');
 const max=(bucket==='sign-videos'?20:5)*1024*1024;if(Number(response.headers.get('content-length'))>max){await response.body?.cancel();throw Error('preview_input_size');}
 const chunks:Uint8Array[]=[];let size=0;for await(const chunk of response.body!){size+=chunk.length;if(size>max)throw Error('preview_input_size');chunks.push(chunk)}
 const preview=await generateMediaPreview(Buffer.concat(chunks),bucket==='sign-videos');
 await sql`update signs set media_previews=jsonb_set(media_previews,array[${path}]::text[],${JSON.stringify(preview)}::text::jsonb,true) where id=${sign}`;
}
export const enqueueMediaPreview=createPreviewQueue(generate);
