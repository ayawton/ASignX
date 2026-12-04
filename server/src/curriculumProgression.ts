import type { TransactionSql } from 'postgres';
interface PathSession {id:string;lesson_id:string;unit_position:number;lesson_position:number;position:number;required:boolean;completed:boolean;unlocked:boolean}
function before(a:PathSession,b:PathSession) {
 return a.unit_position<b.unit_position || a.unit_position===b.unit_position &&
  (a.lesson_position<b.lesson_position || a.lesson_position===b.lesson_position&&a.position<b.position);
}
async function path(tx:TransactionSql<{}>,enrollmentId:string) {
 return await tx<PathSession[]>`select s.id,s.lesson_id,u.position as unit_position,m.position as lesson_position,
   s.position,s.required,
   exists(select 1 from curriculum_runs r where r.session_id=s.id and r.enrollment_id=e.id and r.completed_at is not null) as completed,
   exists(select 1 from curriculum_unlocks x where x.session_id=s.id and x.enrollment_id=e.id) as unlocked
   from enrollments e join courses c on c.id=e.course_id join units u on u.course_id=c.id
   join curriculum_sessions s on s.unit_id=u.id join lessons l on l.id=s.lesson_id and l.course_id=c.id
   join curriculum_lessons m on m.lesson_id=l.id and m.unit_id=u.id
   where e.id=${enrollmentId} and c.is_published and u.published and s.published and l.is_published`;
}
async function eligible(tx:TransactionSql<{}>,enrollmentId:string,rows:PathSession[],target:PathSession) {
 if(target.unlocked || target.completed)return true;
 if(rows.some(previous=>previous.required&&before(previous,target)&&!previous.completed))return false;
 // Unmapped earlier lessons remain blockers until completed or mapped.
 const [blocked]=await tx`select l.id from lessons l join enrollments e on e.course_id=l.course_id
   left join curriculum_lessons m on m.lesson_id=l.id left join units u on u.id=m.unit_id
   where e.id=${enrollmentId} and l.is_published
   and (m.lesson_id is null or (u.published and (u.position<${target.unit_position}
       or (u.position=${target.unit_position} and m.position<${target.lesson_position}))))
   and not exists(select 1 from curriculum_sessions s where s.lesson_id=l.id and s.published and s.required)
   and not exists(select 1 from lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.completed_at is not null)
   limit 1`;
 return !blocked;
}
export async function unlockCurriculumSession(tx:TransactionSql<{}>,enrollmentId:string,sessionId:string) {
 const rows=await path(tx,enrollmentId),target=rows.find(s=>s.id===sessionId);
 if(!target || !await eligible(tx,enrollmentId,rows,target))throw new Error('session_locked');
 await tx`insert into curriculum_unlocks(enrollment_id,session_id) values(${enrollmentId},${sessionId}) on conflict do nothing`;
}
export async function preserveNextUnlocks(tx:TransactionSql<{}>,enrollmentId:string,_sessionId:string) {
 const rows=await path(tx,enrollmentId);
 for(const target of rows)if(!target.unlocked&&await eligible(tx,enrollmentId,rows,target))
  await tx`insert into curriculum_unlocks(enrollment_id,session_id) values(${enrollmentId},${target.id}) on conflict do nothing`;
}
