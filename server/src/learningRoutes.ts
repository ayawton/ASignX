import {createMediaPreviewReader} from './mediaPreviews.js';
import {withSignImages} from './signImages.js';
import {Router} from 'express';
import type {Sql,TransactionSql} from 'postgres';
import {heartState,validUuid} from './gamification.js';
import {answerLearningAttempt,continueLearningAttempt,preserveLearningUnlocks,readLearningAttempt,startLearningAttempt} from './learningRuntime.js';
import {courseCoverage,courseCover,learningRows,readLearningCatalog} from './learningViews.js';
import {createLearningRecognition} from './learningRecognition.js';
type Tx=TransactionSql<{}>;
const safe=(fn:any)=>async(req:any,res:any,next:any)=>{try{await fn(req,res,next)}catch(e){const message=e instanceof Error?e.message:'Learning request failed.';
 const status=message.endsWith('_unavailable')||message==='practice_exercises_required'?404:message==='no_hearts'?423:message.startsWith('invalid_')?400:
 /conflict|locked|stale|pending|feedback|finished|already|unsupported|material_only|unpublished|exceeded|deferred|archive_|migration_required/.test(message)?409:0;
 if(status)res.status(status).json({error:message==='practice_exercises_required'?'Answer the exercises and complete a lesson first to get practice questions.':message==='sequence_media_migration_required'?'Apply the latest database migration before publishing aligned sequencing questions.':message});else next(e);}};

export async function completeLearningMaterial(tx:Tx,user:string,id:string){
 const [row]=await tx`select l.*,u.sort_order as unit_order,e.id as enrollment_id from lessons l join units u on u.id=l.unit_id join courses c on c.id=u.course_id
  join enrollments e on e.course_id=c.id where l.id=${id} and e.user_id=${user} and l.is_published and u.is_published and c.is_published for update of e for share of l,u,c`;
 if(!row)throw Error('lesson_unavailable');
 const exercises=await tx`select is_required from exercises where lesson_id=${id}`;
 if(exercises.some(x=>x.is_required))throw Error('material_only_required');
 const [done]=await tx`select completed_at from lesson_progress where enrollment_id=${row.enrollment_id} and lesson_id=${id}`;
 if(!done?.completed_at){const [blocked]=await tx`select l.id from enrollments e join units u on u.course_id=e.course_id join lessons l on l.unit_id=u.id
  where e.id=${row.enrollment_id} and u.is_published and l.is_published and (u.sort_order<${row.unit_order} or(u.sort_order=${row.unit_order} and l.sort_order<${row.sort_order}))
  and not exists(select 1 from lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.completed_at is not null) limit 1`;
  if(blocked)throw Error('lesson_locked');}
 await tx`insert into lesson_progress(enrollment_id,lesson_id,completed_at) values(${row.enrollment_id},${id},now())
  on conflict(enrollment_id,lesson_id) do update set completed_at=coalesce(lesson_progress.completed_at,excluded.completed_at)`;
 const [award]=await tx`insert into xp_awards(enrollment_id,lesson_id,source,amount) values(${row.enrollment_id},${id},'material',${exercises.length?0:row.xp_reward}) on conflict do nothing returning id,amount,awarded_at`;
 await preserveLearningUnlocks(tx,row.enrollment_id);return {completed:true,...(award?{run:{id:award.id,completed_at:award.awarded_at,xp_earned:award.amount,perfect:false}}:{})};
}
export function createLearningReader(sql:Sql){
 const router=Router();router.use(createMediaPreviewReader(sql));router.use(createLearningRecognition(sql,true));
 router.param('id',(_req,res,next,value)=>{if(!validUuid(value)){res.status(400).json({error:'Choose a valid learning item.'});return;}next();});
 router.use(['/lesson-recognition','/lessons/:id/recognition'],(_req,res)=>res.status(410).json({error:'Use the updated exercise camera controls.'}));
 router.get(['/curriculum/catalog','/learning/catalog'],safe(async(_req:any,res:any)=>res.json(await readLearningCatalog(sql,res.locals.user.id))));
 router.get('/hearts',safe(async(_req:any,res:any)=>res.json(await sql.begin(tx=>heartState(tx,res.locals.user.id)))));
 router.get('/courses/:id',safe(async(req:any,res:any)=>{
  if(!validUuid(req.params.id))throw Error('invalid_course');
  const [course]=await sql`select c.* from courses c join enrollments e on e.course_id=c.id where c.id=${req.params.id} and e.user_id=${res.locals.user.id} and c.is_published`;
  if(!course)throw Error('course_unavailable');const coverage=courseCoverage(await learningRows(sql,res.locals.user.id),course.id);
  res.json({...courseCover(course),...coverage,lessons:coverage.units.flatMap(u=>u.lessons)});
 }));

 router.get('/curriculum/courses/:id',safe(async(req:any,res:any)=>{
  const [access]=await sql`select e.id from enrollments e join courses c on c.id=e.course_id where c.id=${req.params.id} and e.user_id=${res.locals.user.id} and c.is_published`;
  if(!access)throw Error('course_unavailable');res.json(courseCoverage(await learningRows(sql,res.locals.user.id),String(req.params.id)));
 }));

 router.get('/lessons/:id',safe(async(req:any,res:any)=>{
  const [lesson]=await sql`select l.*,u.course_id,c.title as course_title from lessons l join units u on u.id=l.unit_id join courses c on c.id=u.course_id
   join enrollments e on e.course_id=c.id where l.id=${req.params.id} and e.user_id=${res.locals.user.id} and l.is_published and u.is_published and c.is_published`;
  if(!lesson)throw Error('lesson_unavailable');
  const signs=await sql`select s.* from lesson_signs ls join signs s on s.id=ls.sign_id where ls.lesson_id=${lesson.id} and s.is_published order by ls.sort_order`;
  res.json({...lesson,exercises:[],signs:await withSignImages(sql,signs)});
 }));

 router.get('/curriculum/lessons/:id',safe(async(req:any,res:any)=>{
  const rows=await learningRows(sql,res.locals.user.id),lesson=rows.find(r=>r.lesson_id===req.params.id);
  if(!lesson)throw Error('lesson_unavailable');
  const [access]=await sql`select id from enrollments where user_id=${res.locals.user.id} and course_id=${lesson.course_id}`;
  if(!access)throw Error('lesson_unavailable');
  res.json({lesson_id:req.params.id,material_only:lesson.material_only,sessions:rows.filter(r=>r.lesson_id===req.params.id&&r.id).map(r=>({id:r.id,title:r.title,required:r.is_required,completed:r.completed,active_run_id:r.active_run_id,unlocked:r.unlocked}))});
 }));

 router.get('/curriculum/runs/:id',safe(async(req:any,res:any)=>res.json(await sql.begin(tx=>readLearningAttempt(tx,res.locals.user.id,String(req.params.id))))));
 router.post('/curriculum/lessons/:id/material',safe(async(req:any,res:any)=>{
  if(!validUuid(req.params.id)||!validUuid(req.body?.start_id))throw Error('invalid_material');
  res.json(await sql.begin(tx=>completeLearningMaterial(tx,res.locals.user.id,String(req.params.id))));
 }));
 
 router.post('/curriculum/:kind/:id/:action',safe(async(req:any,res:any)=>{
  const b=req.body??{},id=String(req.params.id);if(!validUuid(id))throw Error('invalid_attempt');
  const user=res.locals.user.id;
  if(req.params.kind==='sessions'&&req.params.action==='start'&&validUuid(b.start_id)){res.json(await sql.begin(tx=>startLearningAttempt(tx,user,id,b.start_id)));return;}
  if(req.params.kind!=='runs'||!Number.isSafeInteger(b.version)||b.version<0)throw Error('invalid_attempt');
  if(req.params.action==='continue'){res.json(await sql.begin(async tx=>{const result=await continueLearningAttempt(tx,user,id,b.version);
   return {...result,...(result.completed?{run:await readLearningAttempt(tx,user,id)}:{})};}));return;}
  if(req.params.action!=='answer'||!validUuid(b.submission_id)||typeof b.question_id!=='string')throw Error('invalid_answer');
  res.json(await sql.begin(tx=>answerLearningAttempt(tx,user,id,b)));
 }));
 router.get('/enrollments',safe(async(_req:any,res:any)=>res.json((await readLearningCatalog(sql,res.locals.user.id)).filter(c=>c.enrollment_id))));
 router.post('/enrollments',safe(async(req:any,res:any)=>{
  if(!validUuid(req.body?.course_id))throw Error('invalid_course');
  const saved=await sql.begin(async tx=>{const [course]=await tx`select id from courses where id=${req.body.course_id} and is_published for share`;if(!course)throw Error('course_unavailable');
   const [e]=await tx`insert into enrollments(user_id,course_id) values(${res.locals.user.id},${course.id}) on conflict(user_id,course_id) do update set user_id=excluded.user_id returning *`;
   await preserveLearningUnlocks(tx,e!.id);return e;});res.json(saved);
 }));
 router.get('/dashboard',safe(async(_req:any,res:any)=>{
  const user=res.locals.user,resources:Record<string,unknown>={},errors:Record<string,string>={};
  const names=['profile','progress','catalog'];
  const values=await Promise.allSettled([sql`select *,${user.email??null}::text as email from profiles where id=${user.id}`,learningProgress(sql,user.id),readLearningCatalog(sql,user.id)]);
  values.forEach((r,i)=>{if(r.status==='rejected')errors[names[i]!]='Unable to load this section. Try again.';else if(i===0)resources.profile={...(r.value as any)[0],role:user.role==='guest'?'guest':(r.value as any)[0]?.role};else if(i===1)resources.progress=r.value;else{resources.courses=(r.value as any[]).filter(c=>c.is_published);resources.enrollments=(r.value as any[]).filter(c=>c.enrollment_id);}});
  if(errors.catalog){errors.courses=errors.enrollments=errors.catalog;delete errors.catalog;}res.json({resources,errors});
 }));
 router.get('/progress',safe(async(_req:any,res:any)=>res.json(await learningProgress(sql,res.locals.user.id))));
 router.use(createLearningPractice(sql));
 // Retired lesson-level writes must never reach the legacy writers.
 router.post('/lessons/:id/:action',(_req,res)=>res.status(410).json({error:'Open an exercise in the updated lesson page.'}));
 router.use(['/curriculum','/learning','/practice','/lesson-recognition'],(_req,res)=>res.status(404).json({error:'Learning endpoint unavailable.'}));
 return router;
}

async function learningProgress(sql:Sql,user:string){
 const [lessons,badges,[activity]]=await Promise.all([
  sql`select p.lesson_id,l.title,p.completed_at,p.perfected_at,(select coalesce(sum(amount),0)::int from xp_awards where enrollment_id=e.id and lesson_id=l.id) as xp_earned,false as archived
   from lesson_progress p join enrollments e on e.id=p.enrollment_id join lessons l on l.id=p.lesson_id where e.user_id=${user}
   union all select p.lesson_id,l.title,p.completed_at,p.perfected_at,0 as xp_earned,true as archived from learning_archive_20261202.lesson_progress p
   join learning_archive_20261202.lessons l on l.id=p.lesson_id join enrollments e on e.id=p.enrollment_id where e.user_id=${user}`,
  sql`select a.*,p.unlocked_at from achievements a left join profile_achievements p on p.achievement_id=a.id and p.user_id=${user} where a.status='published' or p.unlocked_at is not null`,
  sql`select (select coalesce(sum(x.amount),0)::int from xp_awards x join enrollments e on e.id=x.enrollment_id where e.user_id=${user}) as xp,asignx_private.current_streak(${user}::uuid) as streak`
 ]);
 return {...activity,lessons,achievements:badges.filter(a=>a.unlocked_at),badges:badges.map(a=>a.is_secret&&!a.unlocked_at?{id:a.id,name:'Secret badge',hint:a.hint,hidden:true}:a)};
}

function createLearningPractice(sql:Sql){
 const router=Router();
 async function view(tx:Tx,round:Record<string,any>){
  const [count]=await tx`select count(*)::int as value from practice_round_questions q where q.round_id=${round.id} and exists(select 1 from practice_submissions s where s.round_id=q.round_id and s.question_index=q.question_index and s.is_correct)`;
  const [q]=await tx`select q.question_index,q.question_id,v.questions from practice_round_questions q join exercise_questions x on x.id=q.question_id
   join exercise_revisions v on v.id=q.revision_id
   join exercises ex on ex.id=x.exercise_id join lessons l on l.id=ex.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id
   where q.round_id=${round.id} and x.active and ex.is_published and l.is_published and u.is_published and c.is_published
   and not exists(select 1 from practice_submissions s where s.round_id=q.round_id and s.question_index=q.question_index and s.is_correct) order by q.question_index limit 1`;
  const pinned=q?.questions.find((question:any)=>question.id===q.question_id);
  const options=pinned?.options.map((o:any)=>({id:o.id,option_text:o.text,video_path:o.videoPath??null}))??[];
  return {...round,correct_count:count!.value,question:pinned?{id:pinned.id,prompt:pinned.prompt,answer_type:'choice',question_index:q!.question_index,options,video_path:pinned.promptVideoPath??null}:null};
 }
 router.post('/practice/start',safe(async(_req:any,res:any)=>res.json(await sql.begin(async tx=>{
  const user=res.locals.user.id,hearts=await heartState(tx,user);
  const [active]=await tx`select * from practice_rounds where user_id=${user} and completed_at is null and invalidated_at is null for update`;
  if(active){const saved=await view(tx,active);if(saved.question)return {round:saved,hearts};await tx`update practice_rounds set invalidated_at=now() where id=${active.id}`;}
  const seen=await tx`select q.id,v.id as revision_id from exercise_questions q join exercises x on x.id=q.exercise_id
   join lateral(select id from exercise_revisions where exercise_id=x.id order by revision desc limit 1)v on true
   join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id
   join courses c on c.id=u.course_id join enrollments e on e.course_id=c.id join lesson_progress p on p.lesson_id=l.id and p.enrollment_id=e.id
   where e.user_id=${user} and p.completed_at is not null and q.active and q.answer_type='multiple_choice' and x.is_published and l.is_published and u.is_published and c.is_published order by random() limit 3`;
  if(!seen.length)throw Error('practice_exercises_required');
  const [round]=await tx`insert into practice_rounds(user_id) values(${user}) returning *`;
  for(let i=0;i<3;i++)await tx`insert into practice_round_questions(round_id,question_index,question_id,revision_id) values(${round!.id},${i},${seen[i%seen.length]!.id},${seen[i%seen.length]!.revision_id})`;
  return {round:await view(tx,round!),hearts};
 }))));
 router.post('/practice/answer',safe(async(req:any,res:any)=>{
  const b=req.body??{};if(!validUuid(b.round_id)||!validUuid(b.attempt_id)||typeof b.selected_option_id!=='string'||!Number.isInteger(b.question_index))throw Error('invalid_practice');
  res.json(await sql.begin(async tx=>{
   const user=res.locals.user.id;await heartState(tx,user);
   const [round]=await tx`select * from practice_rounds where id=${b.round_id} and user_id=${user} and invalidated_at is null for update`;if(!round)throw Error('practice_unavailable');
   const [old]=await tx`select * from practice_submissions where id=${b.attempt_id}`;
   if(old){if(old.round_id!==round.id||old.question_index!==b.question_index||old.selected_option_id!==b.selected_option_id)throw Error('submission_conflict');return {correct:old.is_correct,round:await view(tx,round),hearts:await heartState(tx,user)};}
   if(round.completed_at)throw Error('practice_finished');const current=await view(tx,round);
   if(!current.question||current.question.question_index!==b.question_index)throw Error('stale_practice');
   const [snapshot]=await tx`select v.questions from practice_round_questions p join exercise_revisions v on v.id=p.revision_id where p.round_id=${round.id} and p.question_index=${b.question_index}`;
   const pinned=snapshot?.questions.find((q:any)=>q.id===current.question!.id);
   if(!pinned?.options.some((o:any)=>o.id===b.selected_option_id))throw Error('invalid_option');
   const option={is_correct:pinned.correctOptionId===b.selected_option_id};
   await tx`insert into practice_submissions(id,round_id,question_index,selected_option_id,is_correct) values(${b.attempt_id},${round.id},${b.question_index},${b.selected_option_id},${option.is_correct})`;
   let next=await view(tx,round);
   if(next.correct_count===3){const [reward]=await tx`update learner_hearts set hearts=hearts+1,regenerated_at=case when hearts=2 then now() else regenerated_at end where user_id=${user} and hearts<3 returning hearts`;
    const [done]=await tx`update practice_rounds set completed_at=now(),heart_restored=${Boolean(reward)} where id=${round.id} returning *`;next=await view(tx,done!);}
   return {correct:option.is_correct,round:next,hearts:await heartState(tx,user)};
  }));
 }));return router;
}
export {safe as learningSafe};
