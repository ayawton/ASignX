import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
test('image storage migration creates a private bounded bucket with admin-only inserts',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to anon,authenticated;
   create schema storage;grant usage on schema storage to anon,authenticated;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(bucket_id text,name text,metadata jsonb);alter table storage.objects enable row level security;
   grant select,insert on storage.objects to anon,authenticated;`);
  for(const folder of(await readdir(new URL('../drizzle/',import.meta.url))).filter(folder=>folder<'20261202125609_relational_learning_transition').sort())await db.exec(await readFile(new URL(`../drizzle/${folder}/migration.sql`,import.meta.url),'utf8'));
  const bucket=(await db.query(`select * from storage.buckets where id='learning-images'`)).rows[0];
  assert.equal(bucket.public,false);assert.equal(Number(bucket.file_size_limit),5242880);
  assert.deepEqual(bucket.allowed_mime_types,['image/png','image/jpeg','image/webp']);
  await db.exec('set role authenticated');
  await assert.rejects(db.query(`insert into storage.objects(bucket_id,name) values('learning-images','images/00000000-0000-4000-8000-000000000001.png')`),/row-level security/);
  assert.deepEqual((await db.query('select * from storage.objects')).rows,[]);
  await db.exec('reset role');
 }finally{await db.close();}
});
