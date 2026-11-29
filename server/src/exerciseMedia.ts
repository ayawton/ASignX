import type { TransactionSql } from 'postgres';
import type { Question } from './courseAuthoring.js';
export async function validateExerciseMedia(tx:TransactionSql<{}>,questions:Question[],signIds:string[],labels:string[]) {
 for(const q of questions){
  if(q.answer_type==='fingerspelling' && [...q.target_word!].some(letter=>!labels.includes(letter)))return 'The running model must support every letter in the target word. J and Z are not available yet.';
  const ids=[...(q.sign_id?[q.sign_id]:[]),...q.options.flatMap(o=>o.sign_id?[o.sign_id]:[])];
  for(const id of ids){
   const [sign]=await tx`select gloss,demo_path from signs where id=${id} and is_published`;
   if(!sign)return 'Choose published signs from the sign library.';
   if(q.answer_type==='recognition'&&!signIds.includes(id))return 'Choose camera targets linked to this lesson.';
   if(q.answer_type==='recognition'&&!labels.includes(sign.gloss))return 'Choose a sign supported by the running recognition model.';
  }
 }
 return null;
}
