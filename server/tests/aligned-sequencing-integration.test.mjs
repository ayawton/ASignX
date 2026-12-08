import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import express from 'express';
import {createLearningImport} from '../dist/learningImport.js';
import {reviewCoursePublication,publishCourseContents} from '../dist/learningPublication.js';
import {createFinalGuestDatabase} from '../dist/db/finalGuestDatabase.js';
import {learnerQuestion,gradeCurriculumAnswer} from '../dist/curriculumGrading.js';
import {sequenceMediaValidator} from '../dist/sequenceMedia.js';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('aligned imports publish mixed media atomically and protect fixed references in pinned revisions',async()=>{
 const db=new PGlite();let server,guest;
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
   create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root=new URL('../drizzle/',import.meta.url);for(const folder of(await readdir(root)).sort())await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));
  const tag=target=>Object.assign(async(parts,...values)=>(await target.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows,{unsafe:async(q,v)=>(await target.query(q,v)).rows});
  const sql=tag(db);sql.begin=(mode,fn)=>db.transaction(tx=>(typeof mode==='function'?mode:fn)(tag(tx)));
  await db.query("insert into signs(id,gloss,meaning,is_published,demo_path) values($1,'A','A',true,$2),($3,'B','B',true,$4)",[id(1),`signs/${id(1)}/demo.mp4`,id(2),`signs/${id(2)}/demo.mp4`]);
  const imagePath=n=>`signs/${id(1)}/${id(n)}.png`;
  await db.query("insert into sign_images(id,sign_id,image_path,sort_order,alt_text) values($1,$2,$3,1,'First A image'),($4,$2,$5,2,'Second A image')",[id(10),id(1),imagePath(10),id(11),imagePath(11)]);
  const app=express();app.use(express.json());app.use(createLearningImport(sql,async()=>{}));app.use((e,_q,r,_n)=>r.status(500).json({error:e.message}));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
  const post=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()}};
  const text='Course: Sequence trial\nUnit: Alphabet\nLesson: A and B\nContent: Watch the signs.\nXP: 4\nExercise: Arrange\n'+
   'Question: sequencing | Match signs to letters\nMode: signs_to_letters\nReference: image: A #1\nReference: video: B\nItem: text: B\nItem: text: A\nOrder: 2, 1\n'+
   'Question: sequencing | Build AB\nMode: letters_to_signs\nReference: text: A\nReference: text: B\nItem: video: B\nItem: image: A #2\nOrder: 2, 1';
  assert.equal((await post('/courses/import/preview',{text:text.replace('A #1','A')})).status,400,'ambiguous images need an explicit position');
  assert.equal((await post('/courses/import/preview',{text:text.replace('Order: 2, 1','Order: 1, 2')})).status,400);
  assert.equal((await db.query('select count(*)::int n from courses')).rows[0].n,0);
  const preview=await post('/courses/import/preview',{text});assert.equal(preview.status,200);assert.equal(preview.body.counts.questions,2);
  const saved=await post('/courses/import',{text,import_id:id(50)});assert.equal(saved.status,201);
  const revision=(await db.query('select questions from exercise_revisions')).rows[0];
  assert.equal(revision.questions[0].references[0].imageId,id(10));assert.equal(revision.questions[1].items[1].imageId,id(11));
  const configuration=(await db.query('select answer_config from exercise_questions order by sort_order')).rows[0].answer_config;
  assert.equal(configuration.mode,'signs_to_letters');assert.equal(configuration.references[0].imagePath,imagePath(10));
  const review=await sql.begin(tx=>reviewCoursePublication(tx,id(50),async()=>{}));assert.deepEqual(review.issues,[]);
  assert.equal((await sql.begin(tx=>publishCourseContents(tx,id(50),review.token,async()=>{}))).published,true);
  guest=await createFinalGuestDatabase(sql);const pinned=(await guest.database.query('select questions from exercise_revisions')).rows[0].questions;
  assert.equal(pinned[0].references[0].imagePath,imagePath(10));assert.equal(gradeCurriculumAnswer(pinned[0],{orderedItemIds:pinned[0].orderedItemIds}),true);
  assert.ok(learnerQuestion(pinned[0]).references.every(r=>/^Sign/.test(r.label)));
  await db.exec("update signs set is_published=false where gloss='A';delete from sign_images");
  await assert.rejects(sql.begin(async tx=>(await sequenceMediaValidator(tx,revision.questions))(revision.questions)),/sequence_media_unavailable/);
  for(const n of [10,11]){
   assert.equal((await sql`select public.asignx_sign_media_referenced(${imagePath(n)}) yes`)[0].yes,true);
   await db.exec('set role anon');assert.equal((await db.query("select public.asignx_sign_media_readable($1,'sign-images') yes",[imagePath(n)])).rows[0].yes,true);await db.exec('reset role');
  }
  await db.query('delete from courses where id=$1',[id(50)]);
  assert.equal((await sql`select public.asignx_sign_media_referenced(${imagePath(10)}) yes`)[0].yes,false);
 }finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}await guest?.database.close();await db.close()}
});
