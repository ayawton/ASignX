import type { TransactionSql } from 'postgres';

/** Explicit material acknowledgement, independent of graded attempts and hearts.
 * Retains legacy material-run/progress references so existing achievements and XP
 * consumers remain compatible. No empty exercise revision is fabricated.
 */
export async function completeCurriculumMaterial(tx:TransactionSql<{}>,userId:string,lessonId:string,startId:string) {
 const [access]=await tx`select l.id,l.xp_reward,e.id as enrollment_id from lessons l
   join courses c on c.id=l.course_id join enrollments e on e.course_id=c.id
   where l.id=${lessonId} and e.user_id=${userId} and l.is_published and c.is_published
   for update of e for share of l,c`;
 if(!access)throw new Error('lesson_unavailable');
 const [question]=await tx`select id from exercises where lesson_id=${lessonId} limit 1`;
 const [session]=await tx`select id from curriculum_sessions where lesson_id=${lessonId} limit 1`;
 if(question||session)throw new Error('material_only_required');
 const [retry]=await tx`select id,enrollment_id,lesson_id,completed_at from lesson_runs where id=${startId}`;
 if(retry){
  if(retry.enrollment_id!==access.enrollment_id||retry.lesson_id!==lessonId)throw new Error('start_conflict');
  if(!retry.completed_at)throw new Error('material_run_incomplete');
  return {run_id:retry.id,completed:true};
 }
 await tx`insert into lesson_progress(enrollment_id,lesson_id) values(${access.enrollment_id},${lessonId}) on conflict do nothing`;
 const [progress]=await tx`select completed_at from lesson_progress where enrollment_id=${access.enrollment_id} and lesson_id=${lessonId} for update`;
 if(progress?.completed_at) {
  const [completed]=await tx`select id from lesson_runs where enrollment_id=${access.enrollment_id} and lesson_id=${lessonId}
    and completed_at is not null order by completed_at desc,id desc limit 1`;
  if(!completed)throw new Error('material_run_incomplete');
  return {run_id:completed.id,completed:true};
 }
 // Recover an existing unfinished legacy material run instead of replacing it.
 const [active]=await tx`select id from lesson_runs where enrollment_id=${access.enrollment_id} and lesson_id=${lessonId} and completed_at is null for update`;
 const runId=active?.id??startId;
 if(active)await tx`update lesson_runs set completed_at=now() where id=${runId}`;
 else await tx`insert into lesson_runs(id,enrollment_id,lesson_id,completed_at) values(${runId},${access.enrollment_id},${lessonId},now())`;
 if(!progress?.completed_at) {
  await tx`insert into xp_awards(enrollment_id,lesson_id,run_id,source,amount)
    values(${access.enrollment_id},${lessonId},${runId},'material',${access.xp_reward}) on conflict do nothing`;
  await tx`update lesson_progress set completed_at=now() where enrollment_id=${access.enrollment_id} and lesson_id=${lessonId}`;
 }
 return {run_id:runId,completed:true};
}
