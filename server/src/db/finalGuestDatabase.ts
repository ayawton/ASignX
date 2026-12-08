import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import type {Sql} from 'postgres';
import {initializeFinalGuestSchema} from './finalGuestSchema.js';

/** Published content only. No account, enrollment, attempt, XP or badge history
 * from the registered database is copied into a guest database. */
export async function createFinalGuestDatabase(catalog:Sql){
 const templatePath=process.env.ASIGNX_FINAL_GUEST_TEMPLATE;
 const database=new PGlite(templatePath?{loadDataDir:new Blob([await readFile(templatePath)])}:{});
 try{
  if(!templatePath)await initializeFinalGuestSchema(database);
  else{
   const {rows:[schema]}=await database.query<{present:boolean}>(`select to_regclass('public.exercise_questions') is not null
    and to_regclass('public.sign_images') is not null and to_regclass('public.learner_streak_activity') is null
    and position('public.exercise_attempts' in pg_get_functiondef('asignx_private.current_streak(uuid)'::regprocedure))>0 and exists(select 1 from information_schema.columns
     where table_schema='public' and table_name='signs' and column_name='media_previews') as present`);
   if(!schema?.present)throw Error('Guest template is outdated. Rebuild the API image.');
  }
  const snapshot=await catalog.begin('isolation level repeatable read read only',async tx=>({
   courses:await tx`select * from courses where is_published`,
   signs:(await tx`select * from signs where is_published`).map(s=>({...s,media_previews:s.media_previews??{}})),
   sign_images:(await tx`select to_regclass('public.sign_images') is not null as available`)[0]?.available?await tx`select i.* from sign_images i join signs s on s.id=i.sign_id where s.is_published`:[],
   units:await tx`select u.* from units u join courses c on c.id=u.course_id where u.is_published and c.is_published`,
   lessons:await tx`select l.* from lessons l join units u on u.id=l.unit_id join courses c on c.id=u.course_id where l.is_published and u.is_published and c.is_published`,
   lesson_signs:await tx`select ls.* from lesson_signs ls join lessons l on l.id=ls.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id join signs s on s.id=ls.sign_id where l.is_published and u.is_published and c.is_published and s.is_published`,
   exercises:await tx`select x.* from exercises x join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id where x.is_published and l.is_published and u.is_published and c.is_published`,
   exercise_questions:await tx`select q.* from exercise_questions q join exercises x on x.id=q.exercise_id join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id where x.is_published and l.is_published and u.is_published and c.is_published`,
   question_options:await tx`select o.* from question_options o join exercise_questions q on q.id=o.question_id join exercises x on x.id=q.exercise_id join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id where x.is_published and l.is_published and u.is_published and c.is_published`,
   exercise_revisions:await tx`select v.* from exercise_revisions v join exercises x on x.id=v.exercise_id join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id join courses c on c.id=u.course_id where x.is_published and l.is_published and u.is_published and c.is_published`,
   achievements:await tx`select * from achievements where status='published'`,
  }));
  await database.transaction(async tx=>{
   await tx.exec('set local session_replication_role=replica;delete from achievements');
   for(const [table,rows]of Object.entries(snapshot))await tx.query(`insert into public.${table} select * from jsonb_populate_recordset(null::public.${table},$1::jsonb)`,[JSON.stringify(rows)]);
  });
  function tag(db:Pick<PGlite,'query'>){const sql=Object.assign(async(parts:TemplateStringsArray,...values:unknown[])=>(await db.query(parts.reduce((out,part,i)=>out+(i?'$'+i:'')+part,''),values)).rows,
   {unsafe:async(statement:string,values:unknown[])=>(await db.query(statement,values)).rows});return sql;}
  const sql=Object.assign(tag(database),{json:(value:unknown)=>JSON.stringify(value),begin:(mode:any,callback?:any)=>database.transaction(tx=>(typeof mode==='function'?mode:callback)(tag(tx)))}) as unknown as Sql;
  return {database,sql};
 }catch(error){await database.close();throw error;}
}
