import { randomUUID } from 'node:crypto';
import type { TransactionSql } from 'postgres';
const validId=(value:unknown)=>typeof value==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const cameraTypes=['recognition','fingerspelling'];
export type Question = { answer_type?: string; sign_id?: string|null; target_word?:string|null; prompt: string; options: { option_text: string; is_correct: boolean; sign_id?:string|null }[] };
export function lessonValues(body: Record<string, unknown>) {
 const { title, content, sort_order, xp_reward, exercises } = body;
 const exercise_order=body.exercise_order??'random';
 if(typeof exercise_order!=='string'||!['random','fixed'].includes(exercise_order))return null;
 if (typeof title!=='string' || !title.trim() || title.trim().length>150 || typeof content!=='string' || content.length>6000 || !Number.isInteger(sort_order) || Number(sort_order)<1 || Number(sort_order)>2147483647 || !Number.isInteger(xp_reward) || Number(xp_reward)<0 || Number(xp_reward)>2147483647 || !Array.isArray(exercises) || exercises.length>10) return null;
 for (const q of exercises) {
  if(!q || !['choice','boolean','recognition','fingerspelling','watch_choice','video_choice'].includes(q.answer_type ?? 'choice')) return null;
  if(['recognition','watch_choice'].includes(q.answer_type) && !validId(q.sign_id)) return null;
  if(q.sign_id!=null && !validId(q.sign_id))return null;
  if(Array.isArray(q.options) && q.options.some((o:Question['options'][number])=>o?.sign_id!=null && !validId(o.sign_id)))return null;
  if(Array.isArray(q.options)){
   const media=q.options.filter((o:Question['options'][number])=>o?.sign_id).map((o:Question['options'][number])=>o.sign_id);
   if(new Set(media).size!==media.length)return null;
   if(cameraTypes.includes(q.answer_type??'')||q.answer_type==='boolean')if(media.length)return null;
  }
  if(q.answer_type==='fingerspelling' && (typeof q.target_word!=='string' || !/^[A-IK-Y]{1,20}$/.test(q.target_word)))return null;
  if(q.answer_type==='video_choice' && (!Array.isArray(q.options) || q.options.some((o:Question['options'][number])=>!validId(o?.sign_id)) || new Set(q.options.map((o:Question['options'][number])=>o.sign_id)).size!==q.options.length))return null;
  if(q.answer_type==='boolean' && (!Array.isArray(q.options) || q.options.length!==2 || q.options[0]?.option_text!=='True' || q.options[1]?.option_text!=='False')) return null;
  if (!q || typeof q.prompt!=='string' || !q.prompt.trim() || q.prompt.length>1000 || !Array.isArray(q.options) || (cameraTypes.includes(q.answer_type) ? q.options.length!==0 : q.options.length<2 || q.options.length>6) || q.options.some((o: Question['options'][number]) => !o || typeof o.option_text!=='string' || !o.option_text.trim() || o.option_text.length>500 || typeof o.is_correct!=='boolean') || (!cameraTypes.includes(q.answer_type) && q.options.filter((o: Question['options'][number]) => o.is_correct).length!==1)) return null;
 }
 return { title: title.trim(), content, sort_order: Number(sort_order), xp_reward: Number(xp_reward), exercise_order:String(exercise_order), exercises: exercises as Question[] };
}

export async function writeLessonContent(tx:TransactionSql<{}>,lesson:string,questions:Question[],signIds:string[]){
 return writeLessonContents(tx,[{id:lesson,exercises:questions,sign_ids:signIds}]);
}
/** Batch child rows so large text imports do not pay one remote round trip per option. */
export async function writeLessonContents(tx:TransactionSql<{}>,lessons:{id:string;exercises:Question[];sign_ids:string[]}[]){
 const links=lessons.flatMap(l=>l.sign_ids.map((id,i)=>({lesson_id:l.id,sign_id:id,sort_order:i+1})));
 const questions=lessons.flatMap(l=>l.exercises.map((q,i)=>({id:randomUUID(),lesson_id:l.id,prompt:q.prompt.trim(),sort_order:i+1,answer_type:q.answer_type??'choice',sign_id:q.answer_type==='fingerspelling'?null:q.sign_id??null,target_word:q.answer_type==='fingerspelling'?q.target_word!:null,options:q.options})));
 const options=questions.flatMap(q=>q.options.map((o,i)=>({exercise_id:q.id,option_text:o.option_text.trim(),is_correct:o.is_correct,sort_order:i+1,sign_id:o.sign_id??null})));
 // Explicit text->JSONB avoids the configured driver's JSON parameter serializer.
 if(links.length)await tx`insert into lesson_signs(lesson_id,sign_id,sort_order) select lesson_id,sign_id,sort_order from jsonb_to_recordset(${JSON.stringify(links)}::text::jsonb) as r(lesson_id uuid,sign_id uuid,sort_order int)`;
 if(questions.length)await tx`insert into exercises(id,lesson_id,prompt,sort_order,answer_type,sign_id,target_word) select id,lesson_id,prompt,sort_order,answer_type,sign_id,target_word from jsonb_to_recordset(${JSON.stringify(questions)}::text::jsonb) as r(id uuid,lesson_id uuid,prompt text,sort_order int,answer_type text,sign_id uuid,target_word text)`;
 if(options.length)await tx`insert into exercise_options(exercise_id,option_text,is_correct,sort_order,sign_id) select exercise_id,option_text,is_correct,sort_order,sign_id from jsonb_to_recordset(${JSON.stringify(options)}::text::jsonb) as r(exercise_id uuid,option_text text,is_correct boolean,sort_order int,sign_id uuid)`;
}
