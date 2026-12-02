import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import express from 'express';
import {createMediaPreviewAdmin,createMediaPreviewReader,validMediaPreview} from '../dist/mediaPreviews.js';
test('blur preview metadata validates small raster data, persists per immutable path and hides draft previews',async()=>{
 const db=new PGlite();let server;const id='00000000-0000-4000-8000-000000000001',sign='00000000-0000-4000-8000-000000000002',path=`signs/${sign}/${id}.mp4`;
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root=new URL('../drizzle/',import.meta.url);for(const folder of(await readdir(root)).sort())await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));
  await db.exec(`insert into auth.users(id,email_confirmed_at)values('${id}',now());update profiles set role='admin' where id='${id}';insert into signs(id,gloss,meaning,demo_path)values('${sign}','A','Letter A','${path}');create schema storage;create table storage.objects(bucket_id text,name text);insert into storage.objects values('sign-videos','${path}');`);
  const sql=Object.assign(async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows,{});
  const app=express();app.use(express.json());app.use((req,res,next)=>{res.locals.user={id:req.get('X-User')==='admin'?id:'00000000-0000-4000-8000-000000000099'};next()});app.use('/admin',createMediaPreviewAdmin(sql,()=>true));app.use('/me',createMediaPreviewReader(sql));
  server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});const base=`http://127.0.0.1:${server.address().port}`;
  const preview={data:'data:image/jpeg;base64,/9j/AA==',width:640,height:480};assert.equal(validMediaPreview(preview),true);assert.equal(validMediaPreview({...preview,data:'data:image/svg+xml;base64,AA=='}),false);assert.equal(validMediaPreview({...preview,data:'x'.repeat(4097)}),false);
  await sql`select public.asignx_set_media_preview(${sign},${path},${JSON.stringify(preview)}::text::jsonb)`;
  await db.exec('set role authenticated');await assert.rejects(db.query('select public.asignx_set_media_preview($1,$2,$3::jsonb)',[sign,path,JSON.stringify(preview)]),/permission denied/);await db.exec('reset role');
  const put=await fetch(base+`/admin/signs/${sign}/media-preview`,{method:'PUT',headers:{'Content-Type':'application/json','X-User':'admin'},body:JSON.stringify({path})});assert.equal(put.status,202);
  const supplied=await fetch(base+`/admin/signs/${sign}/media-preview`,{method:'PUT',headers:{'Content-Type':'application/json','X-User':'admin'},body:JSON.stringify({path,preview})});assert.equal(supplied.status,400,'server generation never trusts browser-supplied preview bytes');
  const read=async user=>(await fetch(base+'/me/media-preview?bucket=sign-videos&path='+encodeURIComponent(path),{headers:{'X-User':user}})).json();assert.equal((await read('learner')).preview,null);assert.deepEqual((await read('admin')).preview,preview);
  await sql`update signs set is_published=true where id=${sign}`;assert.deepEqual((await read('learner')).preview,preview);
  assert.equal((await sql`select media_previews->${path} as preview from signs where id=${sign}`)[0].preview.data,preview.data);
 }finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}await db.close()}
});
