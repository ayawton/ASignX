import type {TransactionSql} from 'postgres';
import type {CurriculumQuestion,SequenceItem} from './curriculumGrading.js';

export function alignedSequenceMedia(questions:CurriculumQuestion[]):SequenceItem[]{
 return questions.flatMap(q=>q.type==='sequencing'&&(q.mode==='signs_to_letters'||q.mode==='letters_to_signs')?
  [...(q.items??[]),...(q.references??[])].filter(i=>i.videoPath||i.imagePath):[]);
}
/** Publication validates both availability and the letter actually represented. */
export async function sequenceMediaValidator(tx:TransactionSql<{}>,questions:CurriculumQuestion[]){
 const all=alignedSequenceMedia(questions);
 if(!all.length)return (_questions:CurriculumQuestion[])=>{};
 const [schema]=await tx`select to_regprocedure('public.asignx_sequence_media_version()') is not null as ready`;
 if(!schema?.ready)throw Error('sequence_media_migration_required');
 const videos=await tx`select id,gloss,demo_path from signs where is_published for share`;
 const images=all.some(i=>i.imagePath)?await tx`select i.id,i.image_path,s.gloss from sign_images i join signs s on s.id=i.sign_id where s.is_published for share of i,s`:[];
 return (rows:CurriculumQuestion[])=>{
  for(const item of alignedSequenceMedia(rows)){
   const sign=item.imagePath?images.find(i=>i.id===item.imageId&&i.image_path===item.imagePath):videos.find(s=>s.demo_path===item.videoPath);
   if(!sign||String(sign.gloss).toUpperCase()!==item.label)throw Error('sequence_media_unavailable');
  }
 };
}
