import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('units rename preserves populated rows, relationships, RLS and ancestry triggers',async()=>{
 const db=new PGlite(),rename='20261202115009_rename_curriculum_units';
 const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root=new URL('../drizzle/',import.meta.url);
  for(const folder of(await readdir(root)).sort()){
   if(folder===rename)break;
   await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));
  }
  await db.exec(`insert into courses(id,title) values('${id(1)}','First'),('${id(2)}','Other');
   insert into curriculum_units(id,course_id,title,position,published) values('${id(3)}','${id(1)}','Preserved unit',1,true);
   insert into lessons(id,course_id,title,sort_order) values('${id(4)}','${id(1)}','Lesson',1),('${id(5)}','${id(2)}','Other lesson',1);
   insert into curriculum_sessions(id,lesson_id,unit_id,title,position) values('${id(6)}','${id(4)}','${id(3)}','Exercise',1);`);
  const before=(await db.query('select * from curriculum_units')).rows;
  await db.exec(await readFile(new URL(rename+'/migration.sql',root),'utf8'));
  assert.deepEqual((await db.query('select * from units')).rows,before);
  assert.equal((await db.query("select to_regclass('public.curriculum_units') as old")).rows[0].old,null);
  assert.equal((await db.query("select relrowsecurity from pg_class where oid='public.units'::regclass")).rows[0].relrowsecurity,true);
  assert.equal((await db.query('select unit_id from curriculum_sessions')).rows[0].unit_id,id(3));
  assert.equal((await db.query('select unit_id from curriculum_lessons')).rows[0].unit_id,id(3));
  await db.exec(`update curriculum_sessions set title='Updated exercise' where id='${id(6)}';`);
  await assert.rejects(db.exec(`insert into curriculum_sessions(lesson_id,unit_id,title,position) values('${id(5)}','${id(3)}','Invalid',1)`),/same course|mapping mismatch/);
  await assert.rejects(db.exec(`insert into curriculum_lessons(lesson_id,unit_id,position) values('${id(5)}','${id(3)}',2)`),/mapping mismatch/);
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from public.units'),/permission denied/);
  await db.exec('reset role');
 }finally{await db.close();}
});
