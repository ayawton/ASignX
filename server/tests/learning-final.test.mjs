import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {createLearningItem} from '../dist/learningAdmin.js';
import {saveLearningRevision,startLearningAttempt,answerLearningAttempt,continueLearningAttempt,readLearningAttempt,preserveLearningUnlocks} from '../dist/learningRuntime.js';
import {readLearningCatalog} from '../dist/learningViews.js';
import {createFinalGuestDatabase} from '../dist/db/finalGuestDatabase.js';
import express from 'express';
import {createLearningReader,completeLearningMaterial} from '../dist/learningRoutes.js';
import {createLearningAdmin} from '../dist/learningAdmin.js';
import {writeLearningImport} from '../dist/learningImportWrite.js';
import {reviewCoursePublication,publishCourseContents} from '../dist/learningPublication.js';
const final='20261202125609_relational_learning_transition';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
async function setup(){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
 const root=new URL('../drizzle/',import.meta.url);
 for(const folder of(await readdir(root)).sort()){if(folder===final)break;await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));}
 return {db,apply:async({streak=true}={})=>{
  await db.exec(await readFile(new URL(final+'/migration.sql',root),'utf8'));
  if(streak)await db.exec(await readFile(new URL('20261208145530_exercise_start_streak/migration.sql',root),'utf8'));
 }};
}
test('relational learning transition creates the agreed active tables and an empty hierarchy',async()=>{
 const {db,apply}=await setup();try{await apply({streak:false});const {rows}=await db.query("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r'");
 assert.equal(rows.length,22);assert.ok(rows.some(r=>r.relname==='exercise_questions'));assert.ok(!rows.some(r=>r.relname.startsWith('curriculum_')));
 assert.equal((await db.query('select count(*)::int as n from units')).rows[0].n,0);
 }finally{await db.close();}
});
test('transition respects managed Storage deletion protection and retains its bucket and objects',async()=>{
 const {db,apply}=await setup();try{
  await db.exec(`create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(bucket_id text,name text,metadata jsonb);alter table storage.objects enable row level security;
   create function storage.protect_delete() returns trigger language plpgsql as $$begin raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.' using errcode='42501';end$$;
   create trigger protect_bucket before delete on storage.buckets for each statement execute function storage.protect_delete();
   create trigger protect_objects before delete on storage.objects for each statement execute function storage.protect_delete();
   insert into storage.buckets(id,name,public) values('learning-images','learning-images',false);
   insert into storage.objects(bucket_id,name) values('learning-images','existing.png');
   create policy curriculum_image_read on storage.objects for select to anon using(public.asignx_readable_curriculum_image(name));
   create policy curriculum_image_upload on storage.objects for insert to authenticated with check(false);`);
  await assert.rejects(db.exec("delete from storage.buckets where false"),/Direct deletion/);
  await apply();
  assert.equal((await db.query('select count(*)::int as n from storage.buckets')).rows[0].n,1);
  assert.equal((await db.query('select name from storage.objects')).rows[0].name,'existing.png');
  assert.deepEqual((await db.query("select policyname from pg_policies where schemaname='storage' and policyname like 'curriculum_image_%'")).rows,[]);
 }finally{await db.close();}
});
export {setup,id};

function connection(db){
 const tag=target=>Object.assign(async(parts,...values)=>(await target.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows,
  {unsafe:async(sql,values)=>(await target.query(sql,values)).rows});
 const sql=tag(db);sql.begin=(mode,fn)=>db.transaction(tx=>(typeof mode==='function'?mode:fn)(tag(tx)));return sql;
}

test('bulk publication validates drafts, rejects stale reviews and rolls back late failures',async()=>{
 const {db,apply}=await setup();try{
  await apply();const sql=connection(db),verify=async()=>{};
  await db.query('insert into courses(id,title) values($1,$2)',[id(8000),'Publish fixture']);
  const q={id:id(8004),type:'multiple_choice',prompt:'Choose A',xpValue:2,options:[{id:id(8005),text:'A'},{id:id(8006),text:'B'}],correctOptionId:id(8005)};
  await sql.begin(tx=>writeLearningImport(tx,id(8000),[{id:id(8001),title:'Unit',lessons:[{id:id(8002),title:'Lesson',content:'Learn A',xp_reward:2,linked:[],exercises:[{id:id(8003),title:'Practice',required:true,questions:[q]}]}]}],1,[]));
  const review=()=>sql.begin(tx=>reviewCoursePublication(tx,id(8000),verify));
  const publish=token=>sql.begin(tx=>publishCourseContents(tx,id(8000),token,verify));
  const original=await review();assert.deepEqual(original.issues,[]);assert.equal(original.counts.questions,1);
  assert.equal((await db.query('select is_published from courses')).rows[0].is_published,false);
  await db.query("update lessons set content='Edited material'");
  assert.equal((await publish(original.token)).stale,true);
  await db.query('update lessons set xp_reward=1');
  assert.match((await review()).issues[0].message,/budget/);
  const invalid=await review();assert.equal((await publish(invalid.token)).published,false);
  assert.equal((await db.query('select is_published from courses')).rows[0].is_published,false);
  await db.query('update lessons set xp_reward=2');
  await sql.begin(tx=>saveLearningRevision(tx,id(8003),1,[{...q,promptVideoPath:'videos/missing.mp4'}],false));
  assert.match((await review()).issues[0].message,/video/);
  await sql.begin(tx=>saveLearningRevision(tx,id(8003),2,[{id:q.id,type:'camera',prompt:'Sign A',target:'A',xpValue:2}],false));
  const unsupported=await sql.begin(tx=>reviewCoursePublication(tx,id(8000),async()=>{throw Error('unsupported_revision')}));
  assert.equal(unsupported.issues.length,1);
  assert.equal(unsupported.issues[0].kind,'course');
  assert.match(unsupported.issues[0].message,/camera targets/);
  const disconnected=await sql.begin(tx=>reviewCoursePublication(tx,id(8000),async()=>{throw Error('Recognition is unavailable.')}));
  assert.equal(disconnected.issues.length,1);
  assert.match(disconnected.issues[0].message,/recognition service could not be reached/);
  const missing=await sql.begin(tx=>reviewCoursePublication(tx,id(8000),async()=>{throw Error('unsupported_camera_targets:A')}));
  assert.match(missing.issues[0].message,/does not support A/);
  await sql.begin(tx=>saveLearningRevision(tx,id(8003),3,[q],false));
  await db.exec(`create function reject_bulk_publish() returns trigger language plpgsql as $$begin if new.is_published then raise exception 'fixture publish failure';end if;return new;end$$;
   create trigger reject_bulk before update on exercises for each row execute function reject_bulk_publish();`);
  const valid=await review();await assert.rejects(publish(valid.token),/fixture publish failure/);
  for(const table of ['courses','units','lessons','exercises'])assert.equal((await db.query(`select count(*)::int n from ${table} where is_published`)).rows[0].n,0);
  await db.exec('drop trigger reject_bulk on exercises;drop function reject_bulk_publish()');
  assert.equal((await publish(valid.token)).published,true);
  for(const table of ['courses','units','lessons','exercises'])assert.equal((await db.query(`select count(*)::int n from ${table} where is_published`)).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from exercise_revisions')).rows[0].n,4,'publishing keeps immutable revision identities');
  await db.query('update courses set is_published=false');
  assert.match((await review()).issues[0].message,/restore/,'archived courses cannot be bulk restored');
 }finally{await db.close()}
});

test('large fresh drafts use bounded bulk writes and preserve question answers and revisions',async()=>{
 const {db,apply}=await setup();try{
  await apply();await db.query('insert into courses(id,title) values($1,$2)',[id(9000),'Bulk import']);
  const exercises=Array.from({length:50},(_,e)=>({id:id(10000+e),title:`Exercise ${e}`,required:e!==49,questions:Array.from({length:10},(_,q)=>({
   id:id(20000+e*10+q),type:'multiple_choice',prompt:`Question ${e}/${q}`,xpValue:2,
   options:Array.from({length:4},(_,o)=>({id:id(30000+e*40+q*4+o),text:`Choice ${o}`})),correctOptionId:id(30000+e*40+q*4+2)
  }))}));
  const units=[{id:id(9001),title:'Unit',lessons:[{id:id(9002),title:'Lesson',content:'Material',xp_reward:5,linked:[],exercises}]}];
  let writes=0;
  await connection(db).begin(async tx=>{
   const counted=async(parts,...values)=>{writes++;return tx(parts,...values)};
   await writeLearningImport(counted,id(9000),units,3,[]);
  });
  assert.equal(writes,6,'one statement per populated table, regardless of question count');
  const counts=(await db.query(`select (select count(*) from exercise_questions)::int questions,
   (select count(*) from question_options)::int options,(select count(*) from exercise_revisions)::int revisions,
   (select count(*) from question_options where is_correct)::int correct,
   (select sum(xp_value) from exercise_questions)::int xp`)).rows[0];
  assert.deepEqual(counts,{questions:500,options:2000,revisions:50,correct:500,xp:1000});
  assert.equal((await db.query('select sort_order from units')).rows[0].sort_order,3);
  assert.deepEqual((await db.query('select questions from exercise_revisions where exercise_id=$1',[exercises[0].id])).rows[0].questions,exercises[0].questions);
  assert.equal((await db.query('select count(*)::int n from exercises where is_published or not is_required')).rows[0].n,1);
  await assert.rejects(connection(db).begin(tx=>writeLearningImport(tx,id(9000),units,3,[])),/duplicate key/);
  assert.equal((await db.query('select count(*)::int n from exercise_questions')).rows[0].n,500);
 }finally{await db.close()}
});
test('archive transition preserves original XP, badges and content without importing it into the active hierarchy',async()=>{
 const {db,apply}=await setup();try{
  await db.exec(`insert into auth.users(id,email_confirmed_at,raw_user_meta_data) values('${id(1)}',now(),'{"display_name":"Existing learner"}');
   insert into courses(id,title,is_published) values('${id(2)}','Archived course',true);
   insert into lessons(id,course_id,title,sort_order,is_published) values('${id(3)}','${id(2)}','Archived lesson',1,true);
   insert into enrollments(id,user_id,course_id) values('${id(4)}','${id(1)}','${id(2)}');
   insert into xp_awards(id,enrollment_id,lesson_id,source,amount) values('${id(5)}','${id(4)}','${id(3)}','legacy',25);`);
  const old=(await db.query('select id,amount,awarded_at from xp_awards')).rows,badges=(await db.query('select * from profile_achievements order by achievement_id')).rows;
  await apply();assert.deepEqual((await db.query('select id,amount,awarded_at from xp_awards')).rows,old);
  assert.deepEqual((await db.query('select * from profile_achievements order by achievement_id')).rows,badges);
  assert.equal((await db.query('select title from learning_archive_20261202.lessons')).rows[0].title,'Archived lesson');
  assert.equal((await db.query('select is_published from courses')).rows[0].is_published,false);
  assert.equal((await db.query('select count(*)::int as n from lessons')).rows[0].n,0);
  await db.exec('set role anon');await assert.rejects(db.query('select * from learning_archive_20261202.lessons'),/permission denied/);await db.exec('reset role');
 }finally{await db.close();}
});

test('final authoring and attempts protect revision keys, persist requeues, deduct repeated mistakes and award XP once',async()=>{
 const {db,apply}=await setup();let guest;
 try{
  await apply();const sql=connection(db),tx=sql;
  await db.exec(`insert into auth.users(id,email_confirmed_at,raw_user_meta_data) values('${id(10)}',now(),'{"display_name":"Learner"}'),('${id(11)}',now(),'{"display_name":"Other"}');
   insert into courses(id,title,is_published) values('${id(12)}','New course',true);
   insert into enrollments(id,user_id,course_id) values('${id(13)}','${id(10)}','${id(12)}');`);
  await createLearningItem(tx,'units',id(12),id(14),'First unit');await createLearningItem(tx,'lessons',id(14),id(15),'First lesson');
  await db.exec(`update units set is_published=true;update lessons set is_published=true,xp_reward=20;`);
  await createLearningItem(tx,'sessions',id(15),id(16),'First exercise');
  const q=(n)=>({id:id(n),type:'multiple_choice',prompt:'Choose A',xpValue:10,options:[{id:id(n+1),text:'A'},{id:id(n+2),text:'B'}],correctOptionId:id(n+1)});
  const questions=[q(30),q(40)];await saveLearningRevision(tx,id(16),0,questions,true,async()=>{});
  assert.equal((await db.query('select count(*)::int as n from exercise_questions')).rows[0].n,2);
  assert.equal((await db.query('select count(*)::int as n from question_options')).rows[0].n,4);
  const started=await sql.begin(t=>startLearningAttempt(t,id(10),id(16),id(50),async()=>{}));assert.equal(started.run_id,id(50));
  await saveLearningRevision(tx,id(16),1,[{...questions[0],correctOptionId:id(32)},questions[1]],true,async()=>{});
  await assert.rejects(db.exec('update exercise_revisions set revision=99'),/immutable/);
  await assert.rejects(sql.begin(t=>readLearningAttempt(t,id(11),id(50))),/unavailable/);
  let version=0,submission=60;
  async function answer(question,option){const body={version,submission_id:id(submission++),question_id:id(question),answer:{selectedOptionId:id(option)}};
   const result=await sql.begin(t=>answerLearningAttempt(t,id(10),id(50),body));version=result.version;return {result,body};}
  async function next(){const result=await sql.begin(t=>continueLearningAttempt(t,id(10),id(50),version));version=result.version;}
  const first=await answer(30,32);assert.equal(first.result.correct,false);
  assert.equal((await sql.begin(t=>answerLearningAttempt(t,id(10),id(50),first.body))).duplicate,true);
  await next();await answer(40,41);await next();await answer(30,32);await next();
  const saved=await sql.begin(t=>readLearningAttempt(t,id(10),id(50)));assert.equal(saved.question.id,id(30));
  assert.equal((await db.query('select hearts from learner_hearts where user_id=$1',[id(10)])).rows[0].hearts,1);
  const last=await answer(30,31);assert.equal(last.result.correct,true,'old pinned key remains correct after admin edits');
  await next();assert.equal((await sql.begin(t=>readLearningAttempt(t,id(10),id(50)))).completed,true);
  assert.equal((await db.query('select sum(amount)::int as n from xp_awards')).rows[0].n,20);
  assert.equal((await db.query('select count(*)::int as n from question_responses')).rows[0].n,4);
  assert.equal((await db.query('select count(*)::int as n from lesson_progress where completed_at is not null')).rows[0].n,1);
  const app=express();app.use(express.json());app.use((_req,res,next)=>{res.locals.user={id:id(10),role:'learner'};next()});app.use('/me',createLearningReader(sql));app.use('/admin',createLearningAdmin(sql));
  const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener));});
  try{
   const base=`http://127.0.0.1:${server.address().port}`;
   const request=async(path,body)=>{const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body&&JSON.stringify(body)});return {status:r.status,data:await r.json()};};
   const restored=await request('/me/curriculum/runs/'+id(50));assert.equal(restored.status,200);assert.equal(restored.data.completed,true);assert.equal(restored.data.xp_earned,20);
   const dashboard=await request('/me/dashboard');assert.equal(dashboard.status,200);assert.equal(dashboard.data.resources.enrollments[0].completed_lessons,1);assert.deepEqual(dashboard.data.errors,{});
   const practice=await request('/me/practice/start',{});assert.equal(practice.status,200);
   await saveLearningRevision(tx,id(16),2,[{...questions[0],correctOptionId:id(31)},questions[1]],true,async()=>{});
   let round=practice.data.round;
   const wrongPractice=await request('/me/practice/answer',{round_id:round.id,question_index:round.question.question_index,attempt_id:id(199),selected_option_id:round.question.id===id(30)?id(31):id(42)});
   assert.equal(wrongPractice.data.correct,false);assert.equal(wrongPractice.data.hearts.hearts,1,'recovery practice never spends hearts');
   for(let i=0;i<3;i++){
    const option=round.question.id===id(30)?id(32):id(41); // Practice pinned revision 2, not the latest edited key.
    const body={round_id:round.id,question_index:round.question.question_index,attempt_id:id(200+i),selected_option_id:option};
    const answer=await request('/me/practice/answer',body);assert.equal(answer.status,200);assert.equal(answer.data.correct,true);round=answer.data.round;
    if(i===2){const retry=await request('/me/practice/answer',body);assert.equal(retry.data.hearts.hearts,answer.data.hearts.hearts);}
   }
   assert.ok(round.completed_at);assert.equal(round.heart_restored,true);
   assert.equal((await db.query('select hearts from learner_hearts where user_id=$1',[id(10)])).rows[0].hearts,2);
   const copy=await request('/admin/courses/'+id(12)+'/copy',{});assert.equal(copy.status,200);
   const copied=await request('/admin/curriculum/courses/'+copy.data.id);assert.equal(copied.status,200);assert.equal(copied.data.is_published,false);assert.equal(copied.data.units[0].lessons[0].sessions[0].questions.length,2);
   assert.notEqual(copied.data.units[0].lessons[0].sessions[0].questions[0].id,id(30));
   await db.query('delete from courses where id=$1',[copy.data.id]);
   const importText='Course: Explicit import\nLesson: Read and answer\nContent: Review the material.\nQuestion: choice | Choose A\n* A\n- B';
   const before=(await db.query('select count(*)::int as n from units')).rows[0].n;
   const preview=await request('/admin/courses/import/preview',{text:importText});assert.equal(preview.status,200);assert.equal(preview.data.unit_title,'Imported lessons');
   assert.equal((await db.query('select count(*)::int as n from units')).rows[0].n,before,'preview does not create content');
   const imported=await request('/admin/courses/import',{text:importText,import_id:id(500)});assert.equal(imported.status,201);
   const importedTree=await request('/admin/curriculum/courses/'+id(500));assert.equal(importedTree.data.units.length,1);assert.equal(importedTree.data.units[0].lessons[0].sessions[0].questions.length,1);
   assert.equal((await request('/admin/courses/import',{text:importText,import_id:id(500)})).status,409);
   await db.query('delete from courses where id=$1',[id(500)]);
  }finally{await new Promise(resolve=>server.close(resolve));}
  await createLearningItem(tx,'sessions',id(15),id(17),'Next exercise');await saveLearningRevision(tx,id(17),0,[{...q(70),xpValue:0}],true,async()=>{});
  await preserveLearningUnlocks(tx,id(13));
  assert.ok((await db.query('select * from exercise_unlocks where exercise_id=$1',[id(17)])).rows.length);
  // Insert required work before an already-unlocked exercise; it stays accessible.
  await createLearningItem(tx,'sessions',id(15),id(18),'Inserted exercise');await saveLearningRevision(tx,id(18),0,[{...q(80),xpValue:0}],true,async()=>{});
  await db.exec(`update exercises set sort_order=10 where id='${id(18)}';update exercises set sort_order=3 where id='${id(17)}';update exercises set sort_order=2 where id='${id(18)}';`);
  await sql.begin(t=>startLearningAttempt(t,id(10),id(17),id(100),async()=>{}));
  const catalog=await readLearningCatalog(sql,id(10));assert.equal(catalog[0].complete,false,'new required content changes current coverage, not past awards');
  guest=await createFinalGuestDatabase(sql);assert.equal((await guest.database.query('select count(*)::int as n from exercise_attempts')).rows[0].n,0);
  assert.equal((await guest.database.query('select count(*)::int as n from xp_awards')).rows[0].n,0);
  await db.exec(`delete from courses where id='${id(12)}'`);assert.equal((await db.query('select count(*)::int as n from xp_awards')).rows[0].n,0);
 }finally{if(guest)await guest.database.close();await db.close();}
});

test('zero hearts preserve attempts and protected keys while other question types grade privately',async()=>{
 const {db,apply}=await setup();try{
  await apply();const sql=connection(db);
  await db.exec(`insert into auth.users(id,email_confirmed_at) values('${id(300)}',now());insert into courses(id,title,is_published) values('${id(301)}','Interactions',true);
   insert into enrollments(id,user_id,course_id) values('${id(302)}','${id(300)}','${id(301)}');
   insert into signs(id,gloss,meaning,demo_path,is_published) values('${id(303)}','A','Letter A','signs/a.mp4',true);`);
  await createLearningItem(sql,'units',id(301),id(304),'Unit');await createLearningItem(sql,'lessons',id(304),id(305),'Lesson');
  await createLearningItem(sql,'sessions',id(305),id(306),'Mixed exercise');await db.exec('update units set is_published=true;update lessons set is_published=true,xp_reward=0');
  const questions=[
   {id:id(310),type:'multiple_choice',prompt:'True?',xpValue:0,options:[{id:id(311),text:'True'},{id:id(312),text:'False'}],correctOptionId:id(311)},
   {id:id(320),type:'sequencing',prompt:'Arrange the letters',xpValue:0,promptVideoPath:'signs/a.mp4',items:[{id:'a',label:'A'},{id:'b',label:'B'}],orderedItemIds:['a','b']},
   {id:id(330),type:'matching',prompt:'Match signs',xpValue:0,items:[{id:'l1',label:'First',videoPath:'signs/a.mp4'},{id:'l2',label:'Second',videoPath:'signs/a.mp4'},{id:'r1',label:'A'},{id:'r2',label:'B'}],pairs:[{left:'l1',right:'r1'},{left:'l2',right:'r2'}]},
   {id:id(340),type:'camera',prompt:'Perform A',target:'A',xpValue:0},
   {id:id(350),type:'fingerspelling',prompt:'Spell AA',target:'AA',xpValue:0}
  ];
  await saveLearningRevision(sql,id(306),0,questions,true,async()=>{});await sql.begin(t=>startLearningAttempt(t,id(300),id(306),id(307),async()=>{}));
  await db.query('update learner_hearts set hearts=0,regenerated_at=now() where user_id=$1',[id(300)]);
  const body={version:0,submission_id:id(360),question_id:id(310),answer:{selectedOptionId:id(311)}};
  await assert.rejects(sql.begin(t=>answerLearningAttempt(t,id(300),id(307),body)),/no_hearts/);
  const restored=await sql.begin(t=>readLearningAttempt(t,id(300),id(307)));assert.equal(restored.version,0);assert.equal(restored.question.id,id(310));assert.ok(!JSON.stringify(restored).includes('correctOptionId'));
  assert.equal((await sql.begin(t=>startLearningAttempt(t,id(300),id(306),id(308),async()=>{}))).run_id,id(307),'zero-heart reentry restores the same attempt');
  await db.query('update learner_hearts set hearts=3 where user_id=$1',[id(300)]);
  let version=0;
  for(const [i,q]of questions.entries()){
   const answer=q.type==='multiple_choice'?{selectedOptionId:id(311)}:q.type==='sequencing'?{orderedItemIds:['a','b']}:q.type==='matching'?{pairs:q.pairs}:{evidenceId:'a'.repeat(43)};
   const data={version,submission_id:id(370+i),question_id:q.id,answer};
   if(q.type==='camera')await assert.rejects(sql.begin(t=>answerLearningAttempt(t,id(300),id(307),{...data,answer:{correct:true}})),/invalid_evidence/);
   const result=await sql.begin(t=>answerLearningAttempt(t,id(300),id(307),data,()=>true));assert.equal(result.correct,true);
   const next=await sql.begin(t=>continueLearningAttempt(t,id(300),id(307),result.version));version=next.version;
  }
  assert.equal((await sql.begin(t=>readLearningAttempt(t,id(300),id(307)))).completed,true);
  assert.equal((await db.query('select count(*)::int as n from question_responses')).rows[0].n,5);
 }finally{await db.close();}
});

test('optional exercises do not block reading progression or duplicate material XP',async()=>{
 const {db,apply}=await setup();try{
  await apply();const sql=connection(db);
  await db.exec(`insert into auth.users(id,email_confirmed_at) values('${id(600)}',now());insert into courses(id,title,is_published) values('${id(601)}','Optional path',true);
   insert into enrollments(id,user_id,course_id) values('${id(602)}','${id(600)}','${id(601)}');`);
  await createLearningItem(sql,'units',id(601),id(603),'Unit');await createLearningItem(sql,'lessons',id(603),id(604),'Reading with optional practice');
  await createLearningItem(sql,'lessons',id(603),id(605),'Next lesson');
  await createLearningItem(sql,'sessions',id(604),id(606),'Optional practice');await createLearningItem(sql,'sessions',id(605),id(607),'Required exercise');
  await db.exec(`update units set is_published=true;update lessons set is_published=true;update exercises set is_required=false where id='${id(606)}'`);
  const question=(n)=>({id:id(n),type:'multiple_choice',prompt:'Choose A',xpValue:10,options:[{id:id(n+1),text:'A'},{id:id(n+2),text:'B'}],correctOptionId:id(n+1)});
  await saveLearningRevision(sql,id(606),0,[question(610)],true,async()=>{});await saveLearningRevision(sql,id(607),0,[question(620)],true,async()=>{});
  const direct=await sql.begin(tx=>startLearningAttempt(tx,id(600),id(607),id(630),async()=>{}));
  assert.equal(direct.run_id,id(630),'optional material does not gate the next exercise');
  await sql.begin(tx=>completeLearningMaterial(tx,id(600),id(604)));await sql.begin(tx=>completeLearningMaterial(tx,id(600),id(604)));
  assert.equal((await db.query('select sum(amount)::int as n from xp_awards')).rows[0].n,0);
  const next=await sql.begin(tx=>startLearningAttempt(tx,id(600),id(607),id(630),async()=>{}));assert.equal(next.run_id,id(630));
 }finally{await db.close();}
});

test('hierarchical text imports are atomic drafts and the sample completes inside an isolated guest catalog',async()=>{
 const {db,apply}=await setup();let guest,server;
 try{
  await apply();const sql=connection(db);
  const {createLearningImport}=await import('../dist/learningImport.js');
  const sample=await readFile(new URL('../../docs/samples/ASignLearn-Guest-Trial.txt',import.meta.url),'utf8');
  const video=await readFile(new URL('../../docs/samples/ASignLearn-Video-Trial.txt',import.meta.url),'utf8');
  const app=express();app.use(express.json());app.use(createLearningImport(sql,async()=>{}));app.use((err,_req,res,_next)=>res.status(500).json({error:err.message}));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const post=async(path,text,seed=700)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}`+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,import_id:id(seed)})});return {status:r.status,data:await r.json()};};
  const preview=await post('/courses/import/preview',sample);assert.equal(preview.status,200,JSON.stringify(preview.data));
  assert.deepEqual(preview.data.counts,{units:2,lessons:4,exercises:5,questions:10,xp:30});
  assert.equal((await sql`select count(*)::int as n from units`)[0].n,0);
  const saved=await post('/courses/import',sample);assert.equal(saved.status,201,JSON.stringify(saved.data));
  assert.equal((await post('/courses/import',sample)).status,409);
  assert.equal((await sql`select count(*)::int as n from exercise_revisions`)[0].n,5);
  assert.equal((await sql`select count(*)::int as n from exercises where is_published`)[0].n,0);
  assert.equal((await sql`select count(*)::int as n from exercises where not is_required`)[0].n,1);
  assert.equal((await sql`select count(*)::int as n from question_options`)[0].n,25);
  assert.equal((await post('/courses/import',video,701)).status,400,'missing media cannot create partial content');
  assert.equal((await sql`select count(*)::int as n from courses`)[0].n,1);
  await db.exec(`create function public.reject_import_fixture() returns trigger language plpgsql as $$begin if new.title='Optional reflection' then raise exception 'fixture write failure';end if;return new;end$$;create trigger reject_import_fixture before insert on exercises for each row execute function public.reject_import_fixture();`);
  assert.equal((await post('/courses/import',sample,706)).status,500,'a late write failure rolls the whole course back');
  assert.equal((await sql`select count(*)::int as n from courses`)[0].n,1);
  assert.equal((await sql`select count(*)::int as n from units`)[0].n,2);
  await db.exec('drop trigger reject_import_fixture on exercises;drop function public.reject_import_fixture()');
  const append='Unit: Additional reading\nLesson: A draft lesson\nXP: 0\nContent: Review this later.';
  assert.equal((await post('/courses/'+id(700)+'/import',append,702)).status,201);
  assert.equal((await post('/courses/'+id(700)+'/import',append,702)).status,409);
  assert.equal((await sql`select sort_order from units order by sort_order`)[2].sort_order,3);
  // Publish only the two sample units; appended drafts stay out of the guest snapshot.
  await sql`update courses set is_published=true where id=${id(700)}`;
  await sql`update units set is_published=true where sort_order<3`;
  await sql`update lessons set is_published=true where unit_id in(select id from units where is_published)`;
  const sessions=await sql`select x.id,v.questions from exercises x join exercise_revisions v on v.exercise_id=x.id`;
  for(const e of sessions)await saveLearningRevision(sql,e.id,1,e.questions,true,async()=>{});
  assert.equal((await post('/courses/'+id(700)+'/import',append,703)).status,409);
  guest=await createFinalGuestDatabase(sql);const gs=guest.sql,gdb=guest.database;
  assert.equal((await gs`select count(*)::int as n from units`)[0].n,2);
  assert.equal((await gs`select count(*)::int as n from profiles`)[0].n,0);
  await gdb.exec(`insert into auth.users(id,is_anonymous) values('${id(710)}',true);insert into enrollments(id,user_id,course_id) values('${id(711)}','${id(710)}','${id(700)}');`);
  let serial=720,didWrong=false;
  const lessons=await gs`select l.id from lessons l join units u on u.id=l.unit_id order by u.sort_order,l.sort_order`;
  for(const lesson of lessons){
   const exercises=await gs`select x.*,v.questions from exercises x join exercise_revisions v on v.exercise_id=x.id and v.revision=(select max(revision) from exercise_revisions where exercise_id=x.id) where lesson_id=${lesson.id} order by sort_order`;
   for(const e of exercises){
    const run=id(serial++);await gs.begin(tx=>startLearningAttempt(tx,id(710),e.id,run,async()=>{}));
    for(let n=0;n<20;n++){
     const view=await gs.begin(tx=>readLearningAttempt(tx,id(710),run));if(view.completed)break;
     assert.ok(view.question);assert.equal('correctOptionId' in view.question,false,'guest questions never expose private keys');
     const q=e.questions.find(q=>q.id===view.question.id),wrong=!didWrong;didWrong=true;
     const answer=await gs.begin(tx=>answerLearningAttempt(tx,id(710),run,{version:view.version,submission_id:id(serial++),question_id:q.id,answer:{selectedOptionId:wrong?q.options.find(o=>o.id!==q.correctOptionId).id:q.correctOptionId}}));
     assert.equal(answer.correct,!wrong);await gs.begin(tx=>continueLearningAttempt(tx,id(710),run,answer.version));
    }
    assert.equal((await gs.begin(tx=>readLearningAttempt(tx,id(710),run))).completed,true);
   }
   if(!exercises.length)await gs.begin(tx=>completeLearningMaterial(tx,id(710),lesson.id));
  }
  assert.equal((await gs`select sum(amount)::int as n from xp_awards`)[0].n,30);
  assert.equal((await gs`select hearts from learner_hearts where user_id=${id(710)}`)[0].hearts,2);
  assert.equal((await gs`select count(*)::int as n from lesson_progress where completed_at is not null`)[0].n,4);
  assert.equal((await sql`select count(*)::int as n from exercise_attempts`)[0].n,0,'guest activity never writes registered history');
  // Resolve all supported interaction families with real sign rows; no recognition server needed in this isolated validation fixture.
  await db.exec(`insert into signs(id,gloss,meaning,demo_path,is_published) values('${id(800)}','A','Letter A','signs/a.mp4',true),('${id(801)}','B','Letter B','signs/b.mp4',true)`);
  const mixed=video+'\nExercise: Camera review\nQuestion: camera | Sign A\nTarget: A\nQuestion: fingerspelling | Spell AB\nTarget: AB';
  const media=await post('/courses/import',mixed,704);assert.equal(media.status,201,JSON.stringify(media.data));
  const types=await sql`select distinct q.answer_type from exercise_questions q join exercises x on x.id=q.exercise_id join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id where u.course_id=${id(704)} order by q.answer_type`;
  assert.deepEqual(types.map(q=>q.answer_type),['camera','fingerspelling','matching','multiple_choice','sequencing']);
  const bounded=await post('/courses/import/preview',sample.replace('XP: 12','XP: 12').replace('Question: multiple_choice | What does ASL stand for?','Question: multiple_choice | What does ASL stand for?\nQuestion XP: 2'),705);
  assert.equal(bounded.status,200);const questions=bounded.data.units[0].lessons[0].exercises.flatMap(e=>e.questions);assert.equal(questions[0].xpValue,2);assert.equal(questions.reduce((n,q)=>n+q.xpValue,0),12);
 }finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}if(guest)await guest.database.close();await db.close();}
});
