import { createHash } from 'node:crypto';
import type { TransactionSql } from 'postgres';
import { importLegacyRun } from './curriculumLegacy.js';
import { curriculumInventory } from './curriculumInventory.js';
import { allocateXp } from './gamification.js';

function mappedId(kind:string,id:string) {
 const hex=createHash('sha256').update(`asignx:curriculum:${kind}:${id}`).digest('hex').slice(0,32);
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
/** Staging backfill, called inside ONE transaction after stopping legacy writers.
 * Imported definitions remain unpublished. Existing history is never deleted.
 * Caller must roll back on any reconciliation error.
 */
export async function backfillCurriculum(tx:TransactionSql<{}>,options:{legacyWritersStopped:boolean}) {
 if(!options.legacyWritersStopped)throw new Error('stop_legacy_writers_before_backfill');
 await tx`lock table courses,lessons,exercises,exercise_options,lesson_runs,lesson_run_questions,
   exercise_attempts,xp_awards,learner_hearts in share row exclusive mode`;
 const before=await curriculumInventory(tx);
 if(before.invalid_answer_links)throw new Error('reconcile_legacy_answer_links');
 const heartsBefore=await tx`select user_id,hearts,regenerated_at from learner_hearts order by user_id`;
 const lessons=await tx`select l.*,c.title as course_title from lessons l join courses c on c.id=l.course_id order by l.course_id,l.sort_order`;
 const report={sessions:0,runs:0,materialLessons:[] as string[]};
 for(const lesson of lessons) {
  const questions=await tx`select x.*,s.gloss,s.demo_path from exercises x left join signs s on s.id=x.sign_id where x.lesson_id=${lesson.id} order by x.sort_order`;
  const unit=mappedId('unit',lesson.course_id),session=mappedId('session',lesson.id);
  await tx`insert into units(id,course_id,title,position) values(${unit},${lesson.course_id},'Introduction',1) on conflict(id) do nothing`;
  await tx`insert into curriculum_lessons(lesson_id,unit_id,position) values(${lesson.id},${unit},${lesson.sort_order}) on conflict(lesson_id) do nothing`;
  const [mapping]=await tx`select unit_id,position from curriculum_lessons where lesson_id=${lesson.id}`;
  if(mapping?.unit_id!==unit||mapping.position!==lesson.sort_order)throw new Error('legacy_lesson_mapping_conflict');
  if(!questions.length){report.materialLessons.push(lesson.id);continue;}
  await tx`insert into curriculum_sessions(id,lesson_id,unit_id,title,position)
    values(${session},${lesson.id},${unit},${lesson.title},1) on conflict(id) do nothing`;
  const snapshots:Record<string,any>[]=[];
  for(const q of questions) {
   const options=await tx`select o.*,s.demo_path from exercise_options o left join signs s on s.id=o.sign_id where o.exercise_id=${q.id} order by o.sort_order`;
   const base={id:q.id,prompt:q.prompt,legacyType:q.answer_type,promptSignId:q.sign_id,promptVideoPath:q.demo_path};
   if(q.answer_type==='recognition'||q.answer_type==='fingerspelling')snapshots.push({...base,type:q.answer_type==='recognition'?'camera':'fingerspelling',target:q.target_word??q.gloss});
   else {
    const correct=options.filter(o=>o.is_correct);
    if(correct.length!==1)throw new Error('reconcile_legacy_choice_keys');
    snapshots.push({...base,type:'multiple_choice',correctOptionId:correct[0]!.id,
     options:options.map(o=>({id:o.id,text:o.option_text,signId:o.sign_id,videoPath:o.demo_path}))});
   }
  }
  const runs=await tx`select * from lesson_runs where lesson_id=${lesson.id} order by started_at,id`;
  // Each historical run keeps its own frozen XP schedule and revision identity.
  for(const [index,run] of runs.entries()) {
   const rows=await tx`select q.exercise_id as id,q.xp_value,a.id as answer_id,a.is_correct,a.selected_option_id,
     a.response_text from lesson_run_questions q left join exercise_attempts a on a.id=q.attempt_id
     where q.run_id=${run.id} order by q.sort_order`;
   if(!rows.length)continue;
   if(rows.length!==snapshots.length||rows.some(r=>!snapshots.some(q=>q.id===r.id)))throw new Error('reconcile_legacy_snapshot_membership');
   const imported=importLegacyRun(rows.map(r=>({id:r.id,xpValue:r.xp_value,answer:r.answer_id?{
    id:r.answer_id,correct:r.is_correct,payloadDigest:createHash('sha256').update(JSON.stringify([r.selected_option_id,r.response_text])).digest('hex')}:null})),Boolean(run.completed_at));
   imported.state.replay=run.replay;
   const frozen=rows.map(r=>({...snapshots.find(q=>q.id===r.id)!,xpValue:r.xp_value}));
   const revision=mappedId('run-revision',run.id);
   const [existing]=await tx`select questions from curriculum_revisions where id=${revision}`;
   if(existing&&JSON.stringify(existing.questions)!==JSON.stringify(frozen)) {
    // PostgreSQL JSONB key order differs from JS; compare structurally in SQL.
    const [same]=await tx`select questions=${JSON.stringify(frozen)}::text::jsonb as equal from curriculum_revisions where id=${revision}`;
    if(!same?.equal)throw new Error('legacy_source_changed_after_backfill');
   }
   await tx`insert into curriculum_revisions(id,session_id,revision,questions)
    values(${revision},${session},${index+1},${JSON.stringify(frozen)}::text::jsonb) on conflict(id) do nothing`;
   const [prior]=await tx`select state from curriculum_runs where id=${run.id}`;
   if(prior) {
    const [same]=await tx`select state=${JSON.stringify(imported.state)}::text::jsonb as equal from curriculum_runs where id=${run.id}`;
    if(!same?.equal)throw new Error('legacy_run_changed_after_backfill');
   }
   await tx`insert into curriculum_runs(id,enrollment_id,session_id,revision_id,state,started_at,completed_at)
    values(${run.id},${run.enrollment_id},${session},${revision},${JSON.stringify(imported.state)}::text::jsonb,${run.started_at},${run.completed_at}) on conflict(id) do nothing`;
   await tx`insert into curriculum_unlocks(enrollment_id,session_id) values(${run.enrollment_id},${session}) on conflict do nothing`;
   report.runs++;
  }
  // New attempts use the current lesson allocation, not another learner's old run.
  const allocated=allocateXp(questions.map(q=>({id:String(q.id),answer_type:String(q.answer_type)})),lesson.xp_reward);
  const current=snapshots.map(q=>({...q,xpValue:allocated.find(a=>a.id===q.id)!.value}));
  const currentRevision=mappedId('current-revision',lesson.id);
  const [existingCurrent]=await tx`select questions=${JSON.stringify(current)}::text::jsonb as equal from curriculum_revisions where id=${currentRevision}`;
  if(existingCurrent&&!existingCurrent.equal)throw new Error('legacy_source_changed_after_backfill');
  await tx`insert into curriculum_revisions(id,session_id,revision,questions)
   values(${currentRevision},${session},${runs.length+1},${JSON.stringify(current)}::text::jsonb) on conflict(id) do nothing`;
  report.sessions++;
 }
 const after=await curriculumInventory(tx);
 const heartsAfter=await tx`select user_id,hearts,regenerated_at from learner_hearts order by user_id`;
 if(JSON.stringify(before)!==JSON.stringify(after)||JSON.stringify(heartsBefore)!==JSON.stringify(heartsAfter))throw new Error('legacy_backfill_invariant_changed');
 return {...report,before,after};
}
