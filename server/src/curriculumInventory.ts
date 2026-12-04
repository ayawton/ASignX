import type { TransactionSql } from 'postgres';

/** Read-only preflight. Run within a repeatable-read transaction at cutover.
 * Counts identify reconciliation work; they never authorize deleting history.
 */
export async function curriculumInventory(tx:TransactionSql<{}>) {
 const [counts]=await tx`select
   (select count(*)::int from courses) as courses,
   (select count(*)::int from lessons) as lessons,
   (select count(*)::int from exercises) as questions,
   (select count(*)::int from exercise_options) as options,
   (select count(*)::int from lesson_runs) as runs,
   (select count(*)::int from lesson_runs where completed_at is null) as active_runs,
   (select count(*)::int from lesson_runs r where not exists(select 1 from lesson_run_questions q where q.run_id=r.id)) as material_runs,
   (select count(*)::int from lesson_run_questions q left join exercise_attempts a on a.id=q.attempt_id
      join lesson_runs r on r.id=q.run_id where q.attempt_id is not null and
      (a.id is null or a.enrollment_id<>r.enrollment_id or a.exercise_id<>q.exercise_id)) as invalid_answer_links,
   (select count(*)::int from exercise_attempts a where not exists(select 1 from lesson_run_questions q where q.attempt_id=a.id)) as unlinked_responses,
   (select count(*)::int from xp_awards) as award_rows,
   (select coalesce(sum(amount),0)::text from xp_awards) as awarded_xp,
   (select count(*)::int from learner_hearts) as heart_accounts`;
 return counts!;
}
