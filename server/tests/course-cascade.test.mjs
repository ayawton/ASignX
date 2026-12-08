import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('course deletion cascades active and archived dependencies while preserving unrelated courses and learner awards',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
   create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root=new URL('../drizzle/',import.meta.url);
  for(const folder of(await readdir(root)).sort()){
   if(folder==='20261202125609_relational_learning_transition')await db.exec(`
    insert into auth.users(id,email_confirmed_at) values('${id(1)}',now());
    insert into courses(id,title) values('${id(2)}','Historical course');
    insert into enrollments(id,user_id,course_id) values('${id(3)}','${id(1)}','${id(2)}');
    insert into lessons(id,course_id,title,sort_order) values('${id(4)}','${id(2)}','Historical lesson',1);
    insert into exercises(id,lesson_id,answer_type,prompt,sort_order) values('${id(5)}','${id(4)}','choice','Choose A',1);
    insert into exercise_options(id,exercise_id,option_text,is_correct,sort_order) values('${id(6)}','${id(5)}','A',true,1),('${id(7)}','${id(5)}','B',false,2);
    insert into xp_awards(enrollment_id,lesson_id,source,amount) values('${id(3)}','${id(4)}','legacy',10);`);
   await db.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));
  }
  // A genuinely migrated old course, not an empty post-transition fixture.
  await assert.rejects(db.query('delete from learning_archive_20261202.exercises where id=$1',[id(5)]),/read-only/,'archived quizzes cannot be deleted independently');
  await db.query('delete from courses where id=$1',[id(2)]);
  for(const table of ['courses','enrollments','xp_awards','lessons','exercises','exercise_options']){
   assert.equal((await db.query(`select count(*)::int n from learning_archive_20261202.${table}`)).rows[0].n,0,`archived ${table} removed`);
  }
  for(const n of [10,20])await db.exec(`insert into courses(id,title,is_published) values('${id(n)}','Course ${n}',true);
   insert into units(id,course_id,title,sort_order,is_published) values('${id(n+1)}','${id(n)}','Unit',1,true);
   insert into lessons(id,unit_id,title,sort_order,is_published) values('${id(n+2)}','${id(n+1)}','Lesson',1,true);
   insert into exercises(id,lesson_id,title,sort_order,is_published) values('${id(n+3)}','${id(n+2)}','Exercise',1,true);
   insert into exercise_questions(id,exercise_id,answer_type,prompt,sort_order) values('${id(n+4)}','${id(n+3)}','multiple_choice','Choose A',1);
   insert into question_options(id,question_id,option_text,is_correct,sort_order) values('${id(n+5)}','${id(n+4)}','A',true,1),('${id(n+6)}','${id(n+4)}','B',false,2);
   insert into exercise_revisions(id,exercise_id,revision,questions) values('${id(n+7)}','${id(n+3)}',1,'[{"id":"${id(n+4)}","options":[{"id":"${id(n+5)}"},{"id":"${id(n+6)}"}]}]');
   insert into enrollments(id,user_id,course_id) values('${id(n+8)}','${id(1)}','${id(n)}');
   insert into exercise_attempts(id,enrollment_id,exercise_id,revision_id,state) values('${id(n+9)}','${id(n+8)}','${id(n+3)}','${id(n+7)}','{}');
   insert into exercise_unlocks(enrollment_id,exercise_id) values('${id(n+8)}','${id(n+3)}');
   insert into question_responses(id,attempt_id,question_id,selected_option_id,answer_payload,is_correct) values('${id(100+n)}','${id(n+9)}','${id(n+4)}','${id(n+5)}','{}',true);
   update exercise_attempts set completed_at=now() where id='${id(n+9)}';
   insert into lesson_progress(enrollment_id,lesson_id,completed_at) values('${id(n+8)}','${id(n+2)}',now());
   insert into xp_awards(enrollment_id,lesson_id,exercise_id,attempt_id,question_id,source,amount)
    values('${id(n+8)}','${id(n+2)}','${id(n+3)}','${id(n+9)}','${id(n+4)}','first_question',5);`);
  await db.exec(`insert into practice_rounds(id,user_id,invalidated_at) values('${id(40)}','${id(1)}',now()),('${id(41)}','${id(1)}',now()),('${id(43)}','${id(1)}',now());`);
  // Completed and in-progress rounds can both reference this course.
  await db.query('update practice_rounds set invalidated_at=now()');
  await db.exec(`insert into practice_round_questions(round_id,question_index,question_id,revision_id) values
   ('${id(40)}',0,'${id(14)}','${id(17)}'),('${id(40)}',1,'${id(24)}','${id(27)}'),('${id(41)}',0,'${id(24)}','${id(27)}');
   insert into practice_submissions(id,round_id,question_index,selected_option_id,is_correct) values('${id(42)}','${id(40)}',0,'${id(15)}',true);`);
  for(let index=0;index<3;index++)await db.exec(`insert into practice_round_questions(round_id,question_index,question_id,revision_id) values('${id(43)}',${index},'${id(14)}','${id(17)}');
   insert into practice_submissions(id,round_id,question_index,selected_option_id,is_correct) values('${id(150+index)}','${id(43)}',${index},'${id(15)}',true);`);
  await db.query('update practice_rounds set completed_at=now() where id=$1',[id(43)]);
  const awards=(await db.query('select * from profile_achievements order by achievement_id')).rows;
  const streak=async()=>(await db.query('select asignx_private.current_streak($1) as n',[id(1)])).rows[0].n;
  await db.query("update exercise_attempts set started_at=started_at-interval '1 day' where exercise_id=$1",[id(13)]);
  assert.equal(await streak(),2);
  await db.query('delete from courses where id=$1',[id(10)]);
  assert.ok(awards.length>0,'fixture contains real earned awards');
  for(const [table,column,value] of [['units','course_id',10],['lessons','id',12],['exercises','id',13],['exercise_questions','id',14],['question_options','question_id',14],['exercise_revisions','exercise_id',13],['exercise_attempts','exercise_id',13],['exercise_unlocks','exercise_id',13],['question_responses','attempt_id',19],['enrollments','course_id',10],['xp_awards','lesson_id',12],['lesson_progress','lesson_id',12]]){
   assert.equal((await db.query(`select count(*)::int n from ${table} where ${column}=$1`,[id(value)])).rows[0].n,0,table);
  }
  assert.equal((await db.query('select count(*)::int n from practice_rounds where id=$1',[id(40)])).rows[0].n,0,'entire affected round is removed');
  assert.equal((await db.query('select count(*)::int n from practice_rounds where id=$1',[id(43)])).rows[0].n,0,'completed affected rounds are removed too');
  assert.equal((await db.query('select count(*)::int n from practice_rounds where id=$1',[id(41)])).rows[0].n,1,'unrelated rounds remain');
  assert.equal((await db.query('select count(*)::int n from practice_submissions')).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from courses where id=$1',[id(20)])).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from exercise_attempts where exercise_id=$1',[id(23)])).rows[0].n,1);
  assert.equal((await db.query('select sum(amount)::int n from xp_awards')).rows[0].n,5,'unrelated course XP remains');
  assert.deepEqual((await db.query('select * from profile_achievements order by achievement_id')).rows,awards);
  assert.equal(await streak(),1,'deleted course activity no longer contributes to streaks');
  await db.query('delete from courses where id=$1',[id(20)]);
  assert.equal(await streak(),0,'no independent streak data remains after all courses are removed');
 }finally{await db.close();}
});
