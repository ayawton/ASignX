import {randomUUID} from 'node:crypto';
import type {TransactionSql} from 'postgres';
import type {CurriculumQuestion} from './curriculumGrading.js';
type ImportUnit={id:string;title:string;lessons:{id:string;title:string;content:string;xp_reward:number;linked:string[];exercises:{id:string;title:string;required:boolean;questions:CurriculumQuestion[]}[]}[]};
/** Fresh draft nodes only, inside the import's transaction. No upserts or edits to
 * existing content: primary/foreign keys retain identity and rollback protection. */
export async function writeLearningImport(tx:TransactionSql<{}>,course:string,units:ImportUnit[],startOrder:number,signs:Record<string,any>[]){
 const unitRows:any[]=[],lessons:any[]=[],links:any[]=[],exercises:any[]=[],questions:any[]=[],options:any[]=[],revisions:any[]=[];
 const cameraSigns=new Map(signs.map(s=>[String(s.gloss),s.id]));
 const videoSigns=new Map(signs.map(s=>[String(s.demo_path),s.id]));
 for(const [ui,u]of units.entries()){
  unitRows.push({id:u.id,course_id:course,title:u.title,sort_order:startOrder+ui});
  for(const [li,l]of u.lessons.entries()){
   lessons.push({id:l.id,unit_id:u.id,title:l.title,content:l.content,sort_order:li+1,xp_reward:l.xp_reward});
   for(const [i,sign]of l.linked.entries())links.push({lesson_id:l.id,sign_id:sign,sort_order:i+1});
   for(const [ei,e]of l.exercises.entries()){
    exercises.push({id:e.id,lesson_id:l.id,title:e.title,sort_order:ei+1,is_required:e.required});
    revisions.push({id:randomUUID(),exercise_id:e.id,revision:1,questions:e.questions});
    for(const [qi,q]of e.questions.entries()){
     const {id,prompt,type,xpValue,...config}=q,answerConfig:Record<string,any>={...config};
     delete answerConfig.options;delete answerConfig.correctOptionId;delete answerConfig.target;
     const camera=q.type==='camera',target=camera||q.type==='fingerspelling'?q.target:null;
     questions.push({id,exercise_id:e.id,answer_type:type,prompt,sign_id:camera?cameraSigns.get(target!)??null:null,target_word:target,answer_config:answerConfig,xp_value:xpValue??0,sort_order:qi+1});
     if(q.type==='multiple_choice')for(const [oi,o]of q.options.entries())options.push({id:o.id,question_id:id,option_text:o.text,sign_id:o.signId??(o.videoPath?videoSigns.get(o.videoPath):null)??null,is_correct:o.id===q.correctOptionId,sort_order:oi+1});
    }
   }
  }
 }
 // Serialized JSON is explicitly cast through text to preserve postgres.js codecs.
 await tx`insert into units(id,course_id,title,sort_order,is_published)
  select id,course_id,title,sort_order,false from jsonb_populate_recordset(null::public.units,${JSON.stringify(unitRows)}::text::jsonb)`;
 await tx`insert into lessons(id,unit_id,title,content,sort_order,xp_reward,is_published)
  select id,unit_id,title,content,sort_order,xp_reward,false from jsonb_populate_recordset(null::public.lessons,${JSON.stringify(lessons)}::text::jsonb)`;
 if(links.length)await tx`insert into lesson_signs(lesson_id,sign_id,sort_order)
  select lesson_id,sign_id,sort_order from jsonb_populate_recordset(null::public.lesson_signs,${JSON.stringify(links)}::text::jsonb)`;
 if(exercises.length)await tx`insert into exercises(id,lesson_id,title,sort_order,is_required,is_published)
  select id,lesson_id,title,sort_order,is_required,false from jsonb_populate_recordset(null::public.exercises,${JSON.stringify(exercises)}::text::jsonb)`;
 if(questions.length)await tx`insert into exercise_questions(id,exercise_id,answer_type,prompt,sign_id,target_word,answer_config,xp_value,sort_order,active)
  select id,exercise_id,answer_type,prompt,sign_id,target_word,answer_config,xp_value,sort_order,true from jsonb_populate_recordset(null::public.exercise_questions,${JSON.stringify(questions)}::text::jsonb)`;
 if(options.length)await tx`insert into question_options(id,question_id,option_text,sign_id,is_correct,sort_order,active)
  select id,question_id,option_text,sign_id,is_correct,sort_order,true from jsonb_populate_recordset(null::public.question_options,${JSON.stringify(options)}::text::jsonb)`;
 if(revisions.length)await tx`insert into exercise_revisions(id,exercise_id,revision,questions)
  select id,exercise_id,revision,questions from jsonb_populate_recordset(null::public.exercise_revisions,${JSON.stringify(revisions)}::text::jsonb)`;
}
