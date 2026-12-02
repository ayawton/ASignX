import { randomUUID } from 'node:crypto';
import type { TransactionSql } from 'postgres';
import type { CurriculumQuestion } from './curriculumGrading.js';
import { validateCurriculumRevision } from './curriculumValidation.js';

/** Called after the admin role guard, inside one native transaction. */
export async function saveCurriculumRevision(tx:TransactionSql<{}>,sessionId:string,expectedRevision:number,
 questions:CurriculumQuestion[],publish:boolean,verifyTargets:(q:CurriculumQuestion[])=>Promise<void>) {
 validateCurriculumRevision(questions);
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw new Error('invalid_revision');
 const [session]=await tx`select s.*,l.xp_reward,l.is_published as lesson_published,c.is_published as course_published,u.published as unit_published
   from curriculum_sessions s join lessons l on l.id=s.lesson_id join courses c on c.id=l.course_id
   join units u on u.id=s.unit_id and u.course_id=c.id where s.id=${sessionId}
   for update of s,l for share of c,u`;
 if(!session)throw new Error('session_unavailable');
 const [latest]=await tx`select coalesce(max(revision),0)::int as revision from curriculum_revisions where session_id=${sessionId}`;
 if(latest!.revision!==expectedRevision)throw new Error('revision_conflict');
 if(session.published&&!publish)throw new Error('archive_separately_required');
 if(publish){
  if(!session.lesson_published||!session.course_published||!session.unit_published)throw new Error('ancestor_unpublished');
  await verifyTargets(questions);
  for(const q of questions)if(q.type==='multiple_choice')for(const option of q.options)if(option.imagePath||option.imageId){
   if(option.videoPath)throw new Error('media_unavailable');
   const [image]=await tx`select i.id from curriculum_images i join signs s on s.id=i.sign_id
    where i.id=${option.imageId??null}::uuid and i.path=${option.imagePath??null} and i.published and s.is_published`;
   if(!image)throw new Error('media_unavailable');
  }
  const paths=new Set(questions.flatMap(q=>[q.promptVideoPath,...(q.items??[]).map(i=>i.videoPath),...(q.type==='multiple_choice'?q.options.map(o=>o.videoPath):[])]).filter((p):p is string=>Boolean(p)));
  for(const path of paths){
   const [media]=await tx`select id from signs where demo_path=${path} and is_published limit 1`;
   if(!media)throw new Error('media_unavailable');
  }
  const [other]=await tx`select coalesce(sum((q->>'xpValue')::int),0)::int as amount
    from curriculum_sessions s join lateral(select questions from curriculum_revisions where session_id=s.id order by revision desc limit 1)v on true,
    lateral jsonb_array_elements(v.questions)q where s.lesson_id=${session.lesson_id} and s.id<>${sessionId} and s.published`;
  if(questions.reduce((sum,q)=>sum+(q.xpValue??0),0)+(other?.amount??0)>session.xp_reward)throw new Error('reward_budget_exceeded');
 }
 const id=randomUUID();
 await tx`insert into curriculum_revisions(id,session_id,revision,questions) values(${id},${sessionId},${expectedRevision+1},${JSON.stringify(questions)}::text::jsonb)`;
 if(publish)await tx`update curriculum_sessions set published=true where id=${sessionId}`;
 return {id,session_id:sessionId,revision:expectedRevision+1,published:publish};
}
