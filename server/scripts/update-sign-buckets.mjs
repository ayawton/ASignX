import 'dotenv/config';
import {transitionSignBuckets} from './sign-bucket-transition.mjs';
const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;
if(!url||!key){console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in server/.env locally. Never put the privileged key in client variables or chat.');process.exitCode=1;}
else{
 const root=new URL('/storage/v1/',url).href;
 async function request(path,{method='GET',body,binary=false}={}){
  const r=await fetch(root+path,{method,headers:{apikey:key,Authorization:`Bearer ${key}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
  if(!r.ok){let detail='';try{const data=await r.json();detail=String(data.message||data.error||'').slice(0,300)}catch{}
   throw Error(`Storage ${method} ${path.split('?')[0]} failed (${r.status}): ${detail||'Check the local privileged key and bucket permissions.'}`);}
  return binary?Buffer.from(await r.arrayBuffer()):r.status===204?null:await r.json();
 }
 const encode=path=>path.split('/').map(encodeURIComponent).join('/');
 const api={
  buckets:()=>request('bucket'),
  async files(bucket){const paths=[];async function visit(prefix){let offset=0;for(;;){const rows=await request('object/list/'+bucket,{method:'POST',body:{prefix,limit:100,offset,sortBy:{column:'name',order:'asc'}}});for(const row of rows){const path=prefix?prefix+'/'+row.name:row.name;if(row.id)paths.push(path);else await visit(path)}if(rows.length<100)break;offset+=rows.length}}await visit('');return paths;},
  copy:(source,destination,path)=>request('object/copy',{method:'POST',body:{bucketId:source,sourceKey:path,destinationBucket:destination,destinationKey:path}}),
  download:(bucket,path)=>request('object/authenticated/'+bucket+'/'+encode(path),{binary:true}),
  remove:(bucket,path)=>request('object/'+bucket,{method:'DELETE',body:{prefixes:[path]}}),
  deleteBucket:bucket=>request('bucket/'+bucket,{method:'DELETE'}),
 };
 try{console.log(JSON.stringify(await transitionSignBuckets(api,{apply:process.argv.includes('--apply'),cleanup:process.argv.includes('--cleanup')}),null,2));}
 catch(e){console.error(e instanceof Error?e.message:'Bucket update failed.');process.exitCode=1;}
}
