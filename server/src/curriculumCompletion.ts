import { randomUUID } from 'node:crypto';
import type { TransactionSql } from 'postgres';

/** Compatibility lesson fact: exercise completions never count as separate lessons.
 * Existing progress timestamps/awards are preserved; this issues no bonus XP.
 */
export async function recordCurriculumLessonCompletion(tx:TransactionSql<{}>,enrollmentId:string,lessonId:string) {
 const required=await tx`select s.id,
   exists(select 1 from curriculum_runs r where r.session_id=s.id and r.enrollment_id=${enrollmentId} and r.completed_at is not null) as completed,
   exists(select 1 from curriculum_runs r where r.session_id=s.id and r.enrollment_id=${enrollmentId} and r.completed_at is not null
     and not exists(select 1 from jsonb_array_elements(r.state->'events') event where (event->>'correct')::boolean=false)) as perfect
   from curriculum_sessions s where s.lesson_id=${lessonId} and s.required and s.published`;
 if(!required.length||required.some(s=>!s.completed))return;
 await tx`insert into lesson_progress(enrollment_id,lesson_id) values(${enrollmentId},${lessonId}) on conflict do nothing`;
 const [progress]=await tx`select completed_at,perfected_at from lesson_progress where enrollment_id=${enrollmentId} and lesson_id=${lessonId} for update`;
 const perfect=required.every(s=>s.perfect);
 if(!progress?.completed_at||(perfect&&!progress.perfected_at)) {
  const [active]=await tx`select id from lesson_runs where enrollment_id=${enrollmentId} and lesson_id=${lessonId}
   and completed_at is null for update`;
  const runId=active?.id??randomUUID();
  if(active)await tx`update lesson_runs set perfect=${perfect} where id=${runId}`;
  else await tx`insert into lesson_runs(id,enrollment_id,lesson_id,perfect)
   values(${runId},${enrollmentId},${lessonId},${perfect})`;
  // Existing perfect-lesson awards listen to completed_at UPDATE, not INSERT.
  await tx`update lesson_runs set completed_at=now() where id=${runId}`;
  await tx`update lesson_progress set completed_at=coalesce(completed_at,now()),
   perfected_at=case when ${perfect} then coalesce(perfected_at,now()) else perfected_at end
   where enrollment_id=${enrollmentId} and lesson_id=${lessonId}`;
 }
}
