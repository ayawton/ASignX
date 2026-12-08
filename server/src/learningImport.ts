import {Router} from 'express';
import {createHash} from 'node:crypto';
import type {Sql} from 'postgres';
import {ImportError} from './courseImport.js';
import {parseCourseStructure,type MediaRef} from './courseStructureImport.js';
import {allocateXp,validUuid} from './gamification.js';
import {writeLearningImport} from './learningImportWrite.js';
import {verifyCurriculumTargets} from './learningRecognition.js';
import {coverConfig} from './courseCover.js';
import {importCover} from './importCover.js';
import type {CurriculumQuestion} from './curriculumGrading.js';
import {validateCurriculumRevision} from './curriculumValidation.js';
function stable(seed:string){const s=createHash('sha256').update(seed).digest('hex').slice(0,32).split('');s[12]='4';s[16]='8';const h=s.join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;}
/** Preview and save share validation; explicit manual imports write one draft-only transaction. */
export function createLearningImport(sql:Sql,verifyTargets=verifyCurriculumTargets){
 const router=Router();
 async function handle(req:any,res:any,next:any,save:boolean){try{
  const existing=req.params.id as string|undefined,seed=req.body?.import_id;
  if((existing&&!validUuid(existing))||(seed!==undefined&&!validUuid(seed))||(save&&!validUuid(seed))){res.status(400).json({error:'Choose valid import details.'});return;}
  const plan=parseCourseStructure(req.body?.text,existing?'units':'course'),request=seed??stable(req.body.text);
  const result=await sql.begin(async tx=>{
   const target=existing??request;let title=plan.title,description=plan.description;
   if(existing){const [course]=await tx`select * from courses c where id=${existing} and not is_published
    and not exists(select 1 from units u where u.course_id=c.id and u.is_published)
    and not exists(select 1 from learning_archive_20261202.courses old where old.id=c.id) for update`;
    if(!course)throw Error('Only an unpublished draft course can receive imported units.');title=course.title;description=course.description??'';}
   const cover=importCover(request),signs=await tx`select id,gloss,demo_path from signs where is_published order by gloss`;
   const needsImages=plan.units.some(u=>u.lessons.some(l=>l.exercises.some(e=>e.questions.some(q=>[...q.items,...(q.references??[])].some(i=>i.kind==='image')))));
   const images=needsImages?await tx`select i.id,i.sign_id,i.image_path,i.sort_order,s.gloss from sign_images i join signs s on s.id=i.sign_id where s.is_published order by s.gloss,i.sort_order,i.id`:[];
   function sign(label:string,line:number){const matches=signs.filter(s=>s.gloss.toLowerCase()===label.toLowerCase()),match=matches.find(s=>s.gloss===label)??(matches.length===1?matches[0]:null);if(!match)throw new ImportError('Choose an unambiguous published sign: '+label,line);return match;}
   function media(ref:MediaRef,line:number,label:string){
    if(ref.kind==='text')return {label:ref.value,videoPath:null,signId:null};
    if(ref.kind==='image'){
     const index=/^(.*?)\s*#([1-9]\d*)$/.exec(ref.value),s=sign(index?index[1]!.trim():ref.value,line),matches=images.filter(i=>i.sign_id===s.id);
     const image=index?matches[Number(index[2])-1]:matches.length===1?matches[0]:null;
     if(!image)throw new ImportError('Choose a published sign image, using SIGN #1 when there are multiple images: '+ref.value,line);
     return {label:String(s.gloss).toUpperCase(),videoPath:null,signId:String(s.id),imagePath:String(image.image_path),imageId:String(image.id)};
    }
    const s=sign(ref.value,line);if(!s.demo_path)throw new ImportError('A video reference needs a published sign video: '+ref.value,line);return {label,videoPath:String(s.demo_path),signId:String(s.id)};
   }
   const units=plan.units.map((u,ui)=>({title:u.title,id:stable(`${request}:unit:${ui}`),lessons:u.lessons.map((l,li)=>{
    const all=l.exercises.flatMap(e=>e.questions),automatic=all.map((q,i)=>({q,i})).filter(({q})=>q.xp===undefined);
    const remaining=l.xp_reward-all.reduce((n,q)=>n+(q.xp??0),0);
    const allocated=allocateXp(automatic.map(({q,i})=>({id:String(i),answer_type:q.type==='camera'?'recognition':q.type==='fingerspelling'?'fingerspelling':['boolean','true_false'].includes(q.variant)?'boolean':'choice'})),remaining);
    const xp=new Map(allocated.map(a=>[Number(a.id),a.value]));let qi=0;
    const linked=new Set<string>(l.signs.map(label=>String(sign(label,l.line).id)));
    const exercises=l.exercises.map((e,ei)=>{
     const questions=e.questions.map((q,i):CurriculumQuestion=>{
      const prefix=`${request}:${ui}:${li}:${ei}:${i}`,base={id:stable(prefix+':question'),prompt:q.prompt,xpValue:q.xp??xp.get(qi)??0};qi++;
      if(q.type==='camera'){const s=sign(q.target!,q.line);linked.add(String(s.id));return {...base,type:'camera',target:String(s.gloss)};}
      if(q.type==='fingerspelling')return {...base,type:'fingerspelling',target:q.target!};
      const video=q.video??(q.variant==='watch_choice'?q.target:undefined);
      const promptVideoPath=video?media({kind:'video',value:video},q.line,'Question video').videoPath:null;
      if(q.type==='multiple_choice'){
       const options=q.options.map((o,j)=>{const m=media(o.media,q.line,`Video ${j+1}`);return {id:stable(prefix+':option:'+j),text:m.label,videoPath:m.videoPath,signId:m.signId};});
       return {...base,type:'multiple_choice',promptVideoPath,options,correctOptionId:options[q.options.findIndex(o=>o.correct)]!.id};
      }
      if(q.type==='matching'){
       const items=q.pairs.flatMap((p,j)=>['left','right'].map(side=>{const m=media(p[side as 'left'|'right'],q.line,`${side==='left'?'Sign':'Video'} ${j+1}`);return {id:stable(prefix+':'+side+':'+j),label:m.label,videoPath:m.videoPath};}));
       return {...base,type:'matching',items,pairs:q.pairs.map((_,j)=>({left:items[j*2]!.id,right:items[j*2+1]!.id}))};
      }
      if(q.mode==='signs_to_letters'||q.mode==='letters_to_signs'){
       const tile=(ref:MediaRef,j:number,kind:string)=>{
        const m=media(ref,q.line,ref.kind==='video'?String(sign(ref.value,q.line).gloss).toUpperCase():ref.value.toUpperCase());
        if(m.signId)linked.add(m.signId);
        return {id:stable(prefix+':'+kind+':'+j),...m};
       };
       const items=q.items.map((ref,j)=>tile(ref,j,'item')),references=q.references!.map((ref,j)=>tile(ref,j,'reference'));
       if(q.order!.some((n,j)=>items[n-1]!.label!==references[j]!.label))throw new ImportError('The correct item order must match the letters represented by the references.',q.line);
       return {...base,type:'sequencing',mode:q.mode,items,references,orderedItemIds:q.order!.map(n=>items[n-1]!.id)};
      }
      const items=q.items.map((ref,j)=>({id:stable(prefix+':item:'+j),...media(ref,q.line,`Video ${j+1}`)}));
      return {...base,type:'sequencing',promptVideoPath,items,orderedItemIds:q.order!.map(n=>items[n-1]!.id)};
     });
     validateCurriculumRevision(questions);
     return {title:e.title,required:e.required,id:stable(`${request}:exercise:${ui}:${li}:${ei}`),questions};
    });
    return {id:stable(`${request}:lesson:${ui}:${li}`),title:l.title,content:l.content,xp_reward:l.xp_reward,sign_labels:l.signs,linked:[...linked],exercises};
   })}));
   const questions=units.flatMap(u=>u.lessons.flatMap(l=>l.exercises.flatMap(e=>e.questions)));
   try{await verifyTargets(questions);}catch(error){throw new ImportError(error instanceof Error?error.message:'Camera targets could not be checked.',plan.units[0]!.line);}
   const lessons=units.flatMap(u=>u.lessons),counts={units:units.length,lessons:lessons.length,exercises:lessons.reduce((n,l)=>n+l.exercises.length,0),questions:questions.length,xp:lessons.reduce((n,l)=>n+l.xp_reward,0)};
   if(!save)return {title,description,units,counts,cover,legacy:plan.legacy,unit_title:plan.legacy?'Imported lessons':undefined};
   if((await tx`select id from units where id=${units[0]!.id}`).length)throw Error('This import was already saved. Open the course to review it.');
   if(!existing){if((await tx`select id from courses where id=${target}`).length)throw Error('This import request already created a course.');await tx`insert into courses(id,title,description,cover_config) values(${target},${title},${description},${JSON.stringify(coverConfig(cover))}::text::jsonb)`;}
   const [order]=await tx`select coalesce(max(sort_order),0)+1 as n from units where course_id=${target}`;
   await writeLearningImport(tx,target,units,Number(order!.n),signs);
   return {id:target,lesson_count:counts.lessons,unit_id:units[0]!.id,counts};
  });res.status(save?201:200).json(result);
 }catch(error){if(error instanceof ImportError){res.status(400).json({error:error.message,line:error.line});return;}
  const message=error instanceof Error?error.message:'';if(/already|unpublished/.test(message)||(error as {code?:string}).code==='23505'){res.status(409).json({error:message&&/already|unpublished/.test(message)?message:'This import conflicts with saved content. Reload the course before retrying.',course_id:req.params.id??req.body?.import_id});return;}next(error);}}
 router.post('/courses/import/preview',(req,res,next)=>handle(req,res,next,false));
 router.post('/courses/import',(req,res,next)=>handle(req,res,next,true));
 router.post('/courses/:id/import/preview',(req,res,next)=>handle(req,res,next,false));
 router.post('/courses/:id/import',(req,res,next)=>handle(req,res,next,true));
 return router;
}
