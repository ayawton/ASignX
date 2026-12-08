import {createHash,randomUUID} from 'node:crypto';
import type {Sql,TransactionSql} from 'postgres';
import {heartState,validUuid} from './gamification.js';
import {startAttempt,submitAnswer,acknowledgeAnswer,attemptAccuracy} from './curriculumAttempt.js';
import type {CurriculumAttempt} from './curriculumAttempt.js';
import {gradeCurriculumAnswer,learnerQuestion} from './curriculumGrading.js';
import type {CurriculumQuestion} from './curriculumGrading.js';
import {validateCurriculumRevision} from './curriculumValidation.js';
import {sequenceMediaValidator} from './sequenceMedia.js';
import {curriculumEvidence,verifyCurriculumTargets,createLearningRecognition} from './learningRecognition.js';
type Tx=TransactionSql<{}>;
const json=(value:unknown)=>JSON.stringify(value);

export async function saveLearningRevision(tx:Tx,id:string,expected:number,questions:CurriculumQuestion[],publish:boolean,verify=verifyCurriculumTargets){
 validateCurriculumRevision(questions);
 if(!Number.isSafeInteger(expected)||expected<0)throw Error('invalid_revision');
 const [exercise]=await tx`select x.*,l.xp_reward,l.is_published as lesson_published,u.is_published as unit_published,c.is_published as course_published
  from exercises x join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id
  where x.id=${id} for update of x,l for share of u,c`;
 if(!exercise)throw Error('exercise_unavailable');
 const [latest]=await tx`select coalesce(max(revision),0)::int as version from exercise_revisions where exercise_id=${id}`;
 if(latest!.version!==expected)throw Error('revision_conflict');
 if(exercise.is_published&&!publish)throw Error('archive_separately_required');
 for(const q of questions){
  if(q.type==='multiple_choice'&&q.options.some(o=>o.imageId||o.imagePath))throw Error('images_deferred');
  const [old]=await tx`select exercise_id from exercise_questions where id=${q.id}`;
  if(old&&old.exercise_id!==id)throw Error('question_identity_conflict');
 }
 if(publish){
  if(!exercise.lesson_published||!exercise.unit_published||!exercise.course_published)throw Error('ancestor_unpublished');
  await verify(questions);
  (await sequenceMediaValidator(tx,questions))(questions);
  const paths=new Set(questions.flatMap(q=>[q.promptVideoPath,...(q.items??[]).map(i=>i.videoPath),...(q.type==='sequencing'?(q.references??[]).map(i=>i.videoPath):[]),...(q.type==='multiple_choice'?q.options.map(o=>o.videoPath):[])]).filter(Boolean));
  for(const path of paths){const [sign]=await tx`select id from signs where demo_path=${path!} and is_published`;if(!sign)throw Error('media_unavailable');}
  const [other]=await tx`select coalesce(sum((q->>'xpValue')::bigint),0) as amount from exercises x
   join lateral(select questions from exercise_revisions where exercise_id=x.id order by revision desc limit 1)v on true,
   lateral jsonb_array_elements(v.questions)q where x.lesson_id=${exercise.lesson_id} and x.id<>${id} and x.is_published`;
  if(questions.reduce((sum,q)=>sum+(q.xpValue??0),0)+Number(other?.amount??0)>exercise.xp_reward)throw Error('reward_budget_exceeded');
 }
 // Keep historical question/option identities for pinned attempts; current rows
 // are relational authoring data, immutable revisions are grading snapshots.
 await tx`update exercise_questions set active=false where exercise_id=${id}`;
 await tx`update question_options set active=false where question_id in(select id from exercise_questions where exercise_id=${id})`;
 for(const [index,q]of questions.entries()){
  const {id:questionId,prompt,type,xpValue,...config}=q;
  const options=q.type==='multiple_choice'?q.options:[];
  const answerConfig={...config};delete (answerConfig as any).options;
  if(q.type==='multiple_choice')delete (answerConfig as any).correctOptionId;
  if(q.type==='camera'||q.type==='fingerspelling')delete (answerConfig as any).target;
  const signId=q.type==='camera'?(await tx`select id from signs where gloss=${q.target} and is_published`)[0]?.id??null:null;
  const saved=await tx`insert into exercise_questions(id,exercise_id,answer_type,prompt,sign_id,target_word,answer_config,xp_value,sort_order,active)
   values(${questionId},${id},${type},${prompt},${signId},${q.type==='camera'||q.type==='fingerspelling'?q.target:null},${json(answerConfig)}::text::jsonb,${xpValue??0},${index+1},true)
   on conflict(id) do update set answer_type=excluded.answer_type,prompt=excluded.prompt,sign_id=excluded.sign_id,target_word=excluded.target_word,
   answer_config=excluded.answer_config,xp_value=excluded.xp_value,sort_order=excluded.sort_order,active=true where exercise_questions.exercise_id=excluded.exercise_id returning id`;
  if(!saved.length)throw Error('question_identity_conflict');
  for(const [position,option]of options.entries()){
   const [old]=await tx`select question_id from question_options where id=${option.id}`;
   if(old&&old.question_id!==q.id)throw Error('option_identity_conflict');
   const media=option.signId??(option.videoPath?(await tx`select id from signs where demo_path=${option.videoPath} and is_published limit 1`)[0]?.id:null)??null;
   const saved=await tx`insert into question_options(id,question_id,option_text,sign_id,is_correct,sort_order,active)
    values(${option.id},${q.id},${option.text},${media},${q.type==='multiple_choice'&&option.id===q.correctOptionId},${position+1},true)
    on conflict(id) do update set option_text=excluded.option_text,sign_id=excluded.sign_id,is_correct=excluded.is_correct,sort_order=excluded.sort_order,active=true where question_options.question_id=excluded.question_id returning id`;
   if(!saved.length)throw Error('option_identity_conflict');
  }
 }
 const revisionId=randomUUID();
 await tx`insert into exercise_revisions(id,exercise_id,revision,questions) values(${revisionId},${id},${expected+1},${json(questions)}::text::jsonb)`;
 await tx`update exercises set is_published=${publish} where id=${id}`;
 return {id:revisionId,exercise_id:id,revision:expected+1,published:publish};
}

async function path(tx:Tx,enrollment:string){
 return tx`select x.id,x.lesson_id,x.is_required,u.sort_order as unit_position,l.sort_order as lesson_position,x.sort_order,
  exists(select 1 from exercise_unlocks k where k.enrollment_id=e.id and k.exercise_id=x.id) as unlocked,
  exists(select 1 from exercise_attempts a where a.enrollment_id=e.id and a.exercise_id=x.id and a.completed_at is not null) as completed
  from enrollments e join courses c on c.id=e.course_id join units u on u.course_id=c.id join lessons l on l.unit_id=u.id join exercises x on x.lesson_id=l.id
  where e.id=${enrollment} and c.is_published and u.is_published and l.is_published and x.is_published
  order by u.sort_order,l.sort_order,x.sort_order`;
}
async function canUnlock(tx:Tx,enrollment:string,rows:Record<string,any>[],target:Record<string,any>){
 if(target.unlocked||target.completed)return true;
 if(rows.slice(0,rows.findIndex(x=>x.id===target.id)).some(x=>x.is_required&&!x.completed))return false;
 const [blocked]=await tx`select l.id from enrollments e join units u on u.course_id=e.course_id join lessons l on l.unit_id=u.id
  where e.id=${enrollment} and u.is_published and l.is_published and (u.sort_order<${target.unit_position} or(u.sort_order=${target.unit_position} and l.sort_order<${target.lesson_position}))
  and not exists(select 1 from exercises x where x.lesson_id=l.id and x.is_published and x.is_required)
  and not exists(select 1 from lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.completed_at is not null) limit 1`;
 return !blocked;
}
export async function preserveLearningUnlocks(tx:Tx,enrollment:string){
 const rows=await path(tx,enrollment);
 for(const target of rows)if(await canUnlock(tx,enrollment,rows,target))await tx`insert into exercise_unlocks(enrollment_id,exercise_id) values(${enrollment},${target.id}) on conflict do nothing`;
}
async function recordExerciseReentry(tx:Tx,user:string){
 await tx`insert into learner_streak_activity(user_id,activity_at) values(${user},now()) on conflict do nothing`;
 await tx`select asignx_private.award_achievements(${user}::uuid)`;
}
export async function startLearningAttempt(tx:Tx,user:string,id:string,startId:string,verify=verifyCurriculumTargets){
 const hearts=await heartState(tx,user);
 const [access]=await tx`select e.id from exercises x join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id
  join enrollments e on e.course_id=c.id where x.id=${id} and e.user_id=${user} and x.is_published and l.is_published and u.is_published and c.is_published for update of e for share of x,l,u,c`;
 if(!access)throw Error('exercise_unavailable');
 const [retry]=await tx`select * from exercise_attempts where id=${startId}`;
 if(retry){if(retry.enrollment_id!==access.id||retry.exercise_id!==id)throw Error('start_conflict');if(!retry.completed_at)await recordExerciseReentry(tx,user);return {run_id:retry.id,resumed:true,hearts:hearts.hearts};}
 const [active]=await tx`select id from exercise_attempts where enrollment_id=${access.id} and exercise_id=${id} and completed_at is null for update`;
 if(active){await recordExerciseReentry(tx,user);return {run_id:active.id,resumed:true,hearts:hearts.hearts};}
 if(!hearts.hearts)throw Error('no_hearts');
 const rows=await path(tx,access.id),target=rows.find(x=>x.id===id);
 if(!target||!await canUnlock(tx,access.id,rows,target))throw Error('exercise_locked');
 const [revision]=await tx`select * from exercise_revisions where exercise_id=${id} order by revision desc limit 1`;
 if(!revision)throw Error('revision_unavailable');validateCurriculumRevision(revision.questions);await verify(revision.questions);
 const [prior]=await tx`select id from exercise_attempts where enrollment_id=${access.id} and exercise_id=${id} and completed_at is not null limit 1`;
 const state={...startAttempt(revision.questions.map((q:CurriculumQuestion)=>q.id)),replay:Boolean(prior)};
 await tx`insert into exercise_attempts(id,enrollment_id,exercise_id,revision_id,state,replay) values(${startId},${access.id},${id},${revision.id},${json(state)}::text::jsonb,${Boolean(prior)})`;
 await tx`insert into exercise_unlocks(enrollment_id,exercise_id) values(${access.id},${id}) on conflict do nothing`;
 return {run_id:startId,resumed:false,hearts:hearts.hearts};
}
async function ownedAttempt(tx:Tx,user:string,id:string){
 const [row]=await tx`select a.*,v.questions,x.lesson_id from exercise_attempts a join exercise_revisions v on v.id=a.revision_id
  join exercises x on x.id=a.exercise_id join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id
  join enrollments e on e.id=a.enrollment_id where a.id=${id} and e.user_id=${user} and e.course_id=c.id
  and x.is_published and l.is_published and u.is_published and c.is_published for update of a`;
 if(!row)throw Error('attempt_unavailable');return row;
}
export async function readLearningAttempt(tx:Tx,user:string,id:string){
 const row=await ownedAttempt(tx,user,id),state=row.state as CurriculumAttempt,q=(row.questions as CurriculumQuestion[]).find(q=>q.id===state.queue[0]);
 const [xp]=await tx`select coalesce(sum(amount),0)::int as amount from xp_awards where attempt_id=${id}`;
 return {id:row.id,exercise_id:row.exercise_id,revision_id:row.revision_id,version:state.version,completed:state.completed,completed_at:row.completed_at,perfect:row.perfect,
  resolved_count:state.resolved.length,total_questions:row.questions.length,feedback:state.feedback?{question_id:state.feedback.questionId,correct:state.feedback.correct}:null,
  question:!state.feedback&&!state.completed&&q?learnerQuestion(q):null,accuracy:attemptAccuracy(state),xp_earned:xp?.amount??0};
}
async function completeLesson(tx:Tx,enrollment:string,lesson:string){
 const rows=await tx`select x.id,x.is_required,exists(select 1 from exercise_attempts a where a.enrollment_id=${enrollment} and a.exercise_id=x.id and a.completed_at is not null) as complete,
  exists(select 1 from exercise_attempts a where a.enrollment_id=${enrollment} and a.exercise_id=x.id and a.completed_at is not null and a.perfect) as perfect
  from exercises x where x.lesson_id=${lesson} and x.is_published`;
 const required=rows.filter(x=>x.is_required);
 if(required.length?required.some(x=>!x.complete):!rows.some(x=>x.complete))return;
 const perfect=required.length?required.every(x=>x.perfect):rows.every(x=>x.complete&&x.perfect);
 await tx`insert into lesson_progress(enrollment_id,lesson_id,completed_at,perfected_at) values(${enrollment},${lesson},now(),case when ${perfect} then now() else null end)
  on conflict(enrollment_id,lesson_id) do update set completed_at=coalesce(lesson_progress.completed_at,excluded.completed_at),perfected_at=coalesce(lesson_progress.perfected_at,excluded.perfected_at)`;
}
export async function answerLearningAttempt(tx:Tx,user:string,id:string,body:Record<string,any>,verifyEvidence=(q:CurriculumQuestion,evidence:string)=>curriculumEvidence.grade(evidence,{userId:user,runId:id,questionId:body.question_id,version:body.version},(q as {target:string}).target)){
 const account=await heartState(tx,user),run=await ownedAttempt(tx,user,id),state=run.state as CurriculumAttempt;
 const [used]=await tx`select attempt_id from question_responses where id=${body.submission_id}`;
 if(used&&used.attempt_id!==id)throw Error('submission_conflict');
 const q=(run.questions as CurriculumQuestion[]).find(q=>q.id===body.question_id);if(!q)throw Error('invalid_question');
 const camera=q.type==='camera'||q.type==='fingerspelling',payload=body.answer;
 if(camera&&(!payload||Object.keys(payload).length!==1||typeof payload.evidenceId!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(payload.evidenceId)))throw Error('invalid_evidence');
 const canonical=q.type==='matching'&&Array.isArray(payload?.pairs)?{pairs:[...payload.pairs].sort((a,b)=>String(a.left).localeCompare(String(b.left)))}:payload;
 const digest=createHash('sha256').update(json(canonical)??'null').digest('hex');
 const prior=state.events.find(e=>e.submissionId===body.submission_id);
 const correct=camera?prior?.correct??verifyEvidence(q,payload.evidenceId):gradeCurriculumAnswer(q,payload);
 const result=submitAnswer(state,{submissionId:body.submission_id,questionId:body.question_id,version:body.version,payloadDigest:digest,correct},account.hearts);
 if(!result.duplicate){
  if(!correct)await tx`update learner_hearts set hearts=hearts-1,regenerated_at=case when hearts=3 then now() else regenerated_at end where user_id=${user}`;
  await tx`insert into question_responses(id,attempt_id,question_id,selected_option_id,answer_payload,is_correct)
   values(${body.submission_id},${id},${q.id},${q.type==='multiple_choice'?payload.selectedOptionId:null},${json(payload)}::text::jsonb,${correct})`;
  const perfect=result.state.completed&&result.state.events.every(e=>e.correct);
  await tx`update exercise_attempts set state=${json(result.state)}::text::jsonb,perfect=${perfect},completed_at=case when ${result.state.completed} then coalesce(completed_at,now()) else completed_at end where id=${id}`;
  if(result.state.completed){
   if(run.replay)await tx`insert into xp_awards(enrollment_id,lesson_id,exercise_id,attempt_id,source,amount)
    values(${run.enrollment_id},${run.lesson_id},${run.exercise_id},${id},'replay',${Math.floor(run.questions.reduce((sum:number,q:CurriculumQuestion)=>sum+(q.xpValue??0),0)*.25)}) on conflict do nothing`;
   else for(const question of run.questions as CurriculumQuestion[])await tx`insert into xp_awards(enrollment_id,lesson_id,exercise_id,attempt_id,question_id,source,amount)
    values(${run.enrollment_id},${run.lesson_id},${run.exercise_id},${id},${question.id},'first_question',${question.xpValue??0}) on conflict do nothing`;
   await completeLesson(tx,run.enrollment_id,run.lesson_id);await preserveLearningUnlocks(tx,run.enrollment_id);
  }
 }
 return {correct,duplicate:result.duplicate,completed:result.state.completed,version:result.state.version};
}
export async function continueLearningAttempt(tx:Tx,user:string,id:string,version:number){
 const run=await ownedAttempt(tx,user,id),state=acknowledgeAnswer(run.state as CurriculumAttempt,version);
 await tx`update exercise_attempts set state=${json(state)}::text::jsonb where id=${id}`;return {version:state.version,completed:state.completed};
}
