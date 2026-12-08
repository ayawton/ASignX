import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {createFinalGuestTemplate} from '../dist/db/finalGuestSchema.js';
import {createFinalGuestDatabase} from '../dist/db/finalGuestDatabase.js';

test('prebuilt relational guest schema loads current published content without account history',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'asignx-final-guest-'));
 const file=join(directory,'schema.tar.gz'),previous=process.env.ASIGNX_FINAL_GUEST_TEMPLATE;
 let source,guest;
 try{
  const template=await createFinalGuestTemplate();await writeFile(file,new Uint8Array(await template.arrayBuffer()));
  source=new PGlite({loadDataDir:template});
  assert.equal((await source.query('select count(*)::int n from auth.users')).rows[0].n,0);
  assert.equal((await source.query('select count(*)::int n from courses')).rows[0].n,0);
  await source.exec(`insert into auth.users(id,email_confirmed_at) values('00000000-0000-4000-8000-000000000001',now());
   insert into courses(id,title,is_published) values('00000000-0000-4000-8000-000000000002','Published fixture',true),('00000000-0000-4000-8000-000000000003','Private draft',false);
   insert into enrollments(user_id,course_id) values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');`);
  const tag=db=>async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const catalog={begin:async(mode,fn)=>{assert.match(mode,/read only/);return source.transaction(tx=>fn(tag(tx)))}};
  process.env.ASIGNX_FINAL_GUEST_TEMPLATE=file;
  guest=await createFinalGuestDatabase(catalog);
  assert.deepEqual((await guest.database.query('select title from courses')).rows,[{title:'Published fixture'}]);
  for(const table of ['auth.users','profiles','enrollments','exercise_attempts','xp_awards'])assert.equal((await guest.database.query(`select count(*)::int n from ${table}`)).rows[0].n,0,table);
  assert.ok((await guest.database.query("select column_name from information_schema.columns where table_name='signs' and column_name='media_previews'")).rows.length);
  await guest.database.exec("insert into auth.users(id,is_anonymous) values('00000000-0000-4000-8000-000000000004',true)");
  assert.equal((await guest.database.query('select is_anonymous from auth.users')).rows[0].is_anonymous,true);
  assert.equal((await guest.database.query('select count(*)::int n from profiles')).rows[0].n,1);
  assert.equal((await source.query('select count(*)::int n from auth.users')).rows[0].n,1,'guest creation cannot write source users');
 }finally{
  if(previous===undefined)delete process.env.ASIGNX_FINAL_GUEST_TEMPLATE;else process.env.ASIGNX_FINAL_GUEST_TEMPLATE=previous;
  await guest?.database.close();await source?.close();await rm(directory,{recursive:true,force:true});
 }
});
