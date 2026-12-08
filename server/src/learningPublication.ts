import {createHash} from 'node:crypto';
import type {TransactionSql} from 'postgres';
import {readLearningAdminTree} from './learningViews.js';
import {validateCurriculumRevision} from './curriculumValidation.js';
import {verifyCurriculumTargets} from './learningRecognition.js';
import {sequenceMediaValidator} from './sequenceMedia.js';

export async function reviewCoursePublication(tx:TransactionSql<{}>,id:string,verify=verifyCurriculumTargets){
 const tree=await readLearningAdminTree(tx,id);
 const issues:{id:string;kind:string;message:string}[]=[];
 const add=(id:string,kind:string,message:string)=>issues.push({id,kind,message});
 const [history]=await tx`select exists(select 1 from enrollments where course_id=${id})
  or exists(select 1 from learning_archive_20261202.courses where id=${id}) as used`;
 const lessons=tree.units.flatMap(u=>u.lessons),exercises=lessons.flatMap(l=>l.sessions);
 if(tree.is_published||history?.used||tree.units.some(u=>u.is_published)||lessons.some(l=>l.is_published)||exercises.some(x=>x.is_published))
  add(id,'course','Bulk publishing is available for new draft courses. Use individual publishing to restore or update previously published content.');
 if(!tree.units.length)add(id,'course','Add at least one unit before publishing.');
 const signs=await tx`select id,demo_path,is_published from signs for share`;
 const signIds=new Set(signs.filter(s=>s.is_published).map(s=>s.id));
 const paths=new Set(signs.filter(s=>s.is_published&&s.demo_path).map(s=>s.demo_path));
 const validateMedia=await sequenceMediaValidator(tx,exercises.flatMap(x=>Array.isArray(x.questions)?x.questions:[]));
 for(const u of tree.units){
  if(!u.lessons.length)add(u.id,'unit',`${u.title}: add at least one lesson.`);
  for(const l of u.lessons){
   if(!l.content?.trim())add(l.id,'lesson',`${l.title}: add lesson material.`);
   if(l.sign_ids.some((s:string)=>!signIds.has(s)))add(l.id,'lesson',`${l.title}: a linked sign is unavailable or unpublished.`);
   let xp=0;
   for(const x of l.sessions){
    try{validateCurriculumRevision(x.questions);}catch{add(x.id,'exercise',`${x.title}: save a valid question revision.`);continue;}
    try{validateMedia(x.questions);}catch{add(x.id,'exercise',`${x.title}: a sequencing sign is missing, unpublished or does not match its letter.`);}
    xp+=x.questions.reduce((n:number,q:any)=>n+(q.xpValue??0),0);
    const media=x.questions.flatMap((q:any)=>[q.promptVideoPath,...(q.items??[]).map((i:any)=>i.videoPath),...(q.type==='multiple_choice'?q.options.map((o:any)=>o.videoPath):[])]).filter(Boolean);
    if(media.some((p:string)=>!paths.has(p)))add(x.id,'exercise',`${x.title}: a sign video is unavailable or unpublished.`);
    if(x.questions.some((q:any)=>q.type==='multiple_choice'&&q.options.some((o:any)=>o.imagePath||o.imageId)))add(x.id,'exercise',`${x.title}: image questions are not supported by the current exercise player.`);
    if(x.questions.some((q:any)=>q.type==='multiple_choice'&&q.options.some((o:any)=>o.signId&&!signIds.has(o.signId))))add(x.id,'exercise',`${x.title}: an answer references an unavailable sign.`);
   }
   if(xp>l.xp_reward)add(l.id,'lesson',`${l.title}: question XP (${xp}) exceeds the lesson budget (${l.xp_reward}).`);
  }
 }
 // One capability request for the whole course; show one course-wide issue instead
 // of repeating the same service failure on every camera exercise.
 const cameraExercises=exercises.filter(x=>Array.isArray(x.questions)&&x.questions.some((q:any)=>q.type==='camera'||q.type==='fingerspelling'));
 try{await verify(cameraExercises.flatMap(x=>x.questions));}catch(error){
  const message=error instanceof Error?error.message:'';
  const detail=message.startsWith('unsupported_camera_targets:')
   ?`The running recognition model does not support ${message.slice('unsupported_camera_targets:'.length)}. Update the model or edit those camera questions before publishing.`
   :message==='unsupported_revision'?'Some camera targets are not supported by the running recognition model. Check the targets before publishing.'
   :'The recognition service could not be reached. Start or reconnect it, then check publication again.';
  add(id,'course',`Camera questions in ${cameraExercises.length} exercises: ${detail}`);
 }
 const token=createHash('sha256').update(JSON.stringify(tree)).digest('hex');
 return {token,counts:{units:tree.units.length,lessons:lessons.length,exercises:exercises.length,questions:exercises.reduce((n,x)=>n+(x.questions?.length??0),0)},issues};
}

export async function publishCourseContents(tx:TransactionSql<{}>,id:string,token:string,verify=verifyCurriculumTargets){
 // Freeze the complete reviewed tree, including concurrent revision/material edits.
 await tx`select id from courses where id=${id} for update`;
 await tx`select id from units where course_id=${id} for update`;
 await tx`select l.id from lessons l join units u on u.id=l.unit_id where u.course_id=${id} for update of l`;
 await tx`select x.id from exercises x join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id where u.course_id=${id} for update of x`;
 const review=await reviewCoursePublication(tx,id,verify);
 if(review.token!==token)return {published:false,stale:true,...review};
 if(review.issues.length)return {published:false,stale:false,...review};
 await tx`update courses set is_published=true where id=${id}`;
 await tx`update units set is_published=true where course_id=${id}`;
 await tx`update lessons set is_published=true where unit_id in(select id from units where course_id=${id})`;
 await tx`update exercises set is_published=true where lesson_id in(select l.id from lessons l join units u on u.id=l.unit_id where u.course_id=${id})`;
 return {published:true,stale:false,...review};
}
