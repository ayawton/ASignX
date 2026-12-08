import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {saveLearningRevision,startLearningAttempt} from '../dist/learningRuntime.js';
import {createFinalGuestDatabase} from '../dist/db/finalGuestDatabase.js';
const migration='20261208164845_streak_from_exercise_attempts';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
function connection(db){
 const tag=target=>Object.assign(async(parts,...values)=>(await target.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows,
  {unsafe:async(sql,values)=>(await target.query(sql,values)).rows});
 const sql=tag(db);sql.begin=(mode,fn)=>db.transaction(tx=>(typeof mode==='function'?mode:fn)(tag(tx)));return sql;
}
test('exercise attempts alone determine streaks, count days once, award badges and isolate guests',async()=>{
 const db=new PGlite();let guest;
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
   create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root=new URL('../drizzle/',import.meta.url);
  for(const folder of(await readdir(root)).sort()){if(folder===migration)break;await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));}
  const sql=connection(db);
  await db.exec(`insert into auth.users(id,email_confirmed_at) values('${id(1)}',now()),('${id(2)}',now());
   update profiles set timezone='Asia/Manila';
   insert into courses(id,title,is_published) values('${id(3)}','Streak fixtures',true);
   insert into units(id,course_id,title,sort_order,is_published) values('${id(4)}','${id(3)}','Unit',1,true);
   insert into lessons(id,unit_id,title,sort_order,xp_reward,is_published) values('${id(5)}','${id(4)}','Lesson',1,0,true);
   insert into enrollments(id,user_id,course_id) values('${id(6)}','${id(1)}','${id(3)}'),('${id(7)}','${id(2)}','${id(3)}');
   insert into exercises(id,lesson_id,title,sort_order,is_required,is_published) values('${id(8)}','${id(5)}','Exercise',1,false,true),('${id(9)}','${id(5)}','Another exercise',2,false,true);
   insert into lesson_progress(enrollment_id,lesson_id,started_at,completed_at) values('${id(6)}','${id(5)}',now()-interval '2 days',now()-interval '1 day');
   insert into achievements(id,code,name,description,metric,threshold,status) values('${id(10)}','STREAK_FIXTURE','First day','Start an exercise','streak_days',1,'published');`);
  const streak=async user=>(await db.query('select asignx_private.current_streak($1) as n',[user])).rows[0].n;
  const earnedBefore=(await db.query('select * from profile_achievements')).rows;
  await db.exec(await readFile(new URL(migration+'/migration.sql',root),'utf8'));
  assert.equal(await streak(id(1)),0,'completion history is not a fallback for exercise starts');
  assert.equal((await db.query("select to_regclass('public.learner_streak_activity') as ledger")).rows[0].ledger,null);
  assert.deepEqual((await db.query('select * from profile_achievements')).rows,earnedBefore,'migration preserves awards');
  const q={id:id(20),type:'multiple_choice',prompt:'Choose A',xpValue:0,options:[{id:id(21),text:'A'},{id:id(22),text:'B'}],correctOptionId:id(21)};
  for(const exercise of [8,9])await saveLearningRevision(sql,id(exercise),0,[{...q,id:id(20+exercise),options:q.options.map((o,i)=>({...o,id:id(100+exercise*2+i)})),correctOptionId:id(100+exercise*2)}],true,async()=>{});
  const start=(user,exercise,run)=>sql.begin(tx=>startLearningAttempt(tx,id(user),id(exercise),id(run),async()=>{}));
  await start(1,8,30);
  assert.equal(await streak(id(1)),1,'an unfinished exercise start adds today immediately');
  assert.equal((await db.query('select count(*)::int n from profile_achievements where user_id=$1 and achievement_id=$2',[id(1),id(10)])).rows[0].n,1,'streak badges are evaluated on start');
  await start(1,8,30);await start(1,8,31);await start(1,9,32);
  assert.equal(await streak(id(1)),1,'same-day starts and request retries do not inflate days');
  await assert.rejects(start(2,999,33),/unavailable/);
  assert.equal(await streak(id(2)),0,'rejected starts do not count');
  await assert.rejects(sql.begin(async tx=>{await startLearningAttempt(tx,id(2),id(8),id(34),async()=>{});throw Error('rollback fixture');}),/rollback/);
  assert.equal(await streak(id(2)),0,'rolled-back starts do not count');
  await db.exec(`insert into lesson_progress(enrollment_id,lesson_id,completed_at) values('${id(7)}','${id(5)}',now());`);
  assert.equal(await streak(id(2)),0,'new lesson completions no longer count');
  await start(2,8,35);assert.equal(await streak(id(2)),1);
  await db.query("update exercise_attempts set started_at=started_at-interval '1 day' where enrollment_id=$1",[id(7)]);
  await start(2,8,36);assert.equal(await streak(id(2)),1,'reopening the same attempt does not invent a new start date');
  const revision=(await db.query('select id from exercise_revisions where exercise_id=$1',[id(8)])).rows[0].id;
  let serial=1000;
  const addStart=async expression=>db.query(`insert into exercise_attempts(id,enrollment_id,exercise_id,revision_id,state,started_at,completed_at)
   select $1,$2,$3,$4,'{}',${expression},now() from profiles where id=$5`,[id(serial++),id(7),id(8),revision,id(2)]);
  const days=async offsets=>{
   await db.query('delete from exercise_attempts where enrollment_id=$1',[id(7)]);
   for(const offset of offsets)await addStart(`(((now() at time zone timezone)::date-${offset})+time '12:00') at time zone timezone`);
  };
  await days([1,2,3]);assert.equal(await streak(id(2)),3,'yesterday retains the daily grace period');
  await days([0,2,3]);assert.equal(await streak(id(2)),1,'a missed day breaks the chain');
  await days([2,3]);assert.equal(await streak(id(2)),0,'a stale streak resets');
  await days([]);
  await addStart("(((now() at time zone timezone)::date)-interval '1 minute') at time zone timezone");
  await addStart("(((now() at time zone timezone)::date)+interval '1 minute') at time zone timezone");
  assert.equal(await streak(id(2)),2,'profile-local midnight separates two days even within one UTC day');
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query("insert into exercise_attempts(id,enrollment_id,exercise_id,revision_id,state) values($1,$2,$3,$4,'{}')",[id(9000),id(7),id(8),revision]);}),/permission denied/);
  guest=await createFinalGuestDatabase(sql);
  assert.equal((await guest.database.query('select count(*)::int n from exercise_attempts')).rows[0].n,0,'registered attempts never enter a guest database');
  await db.query('delete from courses where id=$1',[id(3)]);
  assert.equal(await streak(id(1)),0);assert.equal(await streak(id(2)),0,'deleting the course removes all its streak days');
 }finally{await guest?.database.close();await db.close();}
});
