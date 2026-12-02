import { Router } from 'express';
import type { Sql } from 'postgres';
import { saveCurriculumRevision } from './curriculumAuthoring.js';
import { verifyCurriculumTargets } from './curriculumRecognition.js';
import { validUuid } from './gamification.js';
import { createHierarchyItem,reorderHierarchy } from './curriculumHierarchy.js';
import type { HierarchyKind } from './curriculumHierarchy.js';

/** Mount only after authenticate + requireAdmin. No learner connection here. */
export function createCurriculumAdmin(sql:Sql,enabled:boolean) {
 const router=Router();
 router.use('/curriculum',(_req,res,next)=>{if(!enabled){res.status(404).json({error:'Curriculum authoring is not enabled.'});return;}next();});
 router.get('/curriculum/images',async(_req,res)=>res.json(await sql`select i.*,s.gloss from curriculum_images i join signs s on s.id=i.sign_id order by i.label,i.id`));
 router.post('/curriculum/images',async(req,res)=>{
  const b=req.body??{};
  if(!validUuid(b.id)||!validUuid(b.sign_id)||typeof b.label!=='string'||!b.label.trim()||b.label.trim().length>150
   ||!['png','jpg','webp'].includes(b.extension)){res.status(400).json({error:'Choose a published sign, image and label.'});return;}
  const path=`images/${b.id}.${b.extension}`,mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp'}[b.extension as 'png'|'jpg'|'webp'];
  const result=await sql.begin(async tx=>{
   const [sign]=await tx`select id from signs where id=${b.sign_id} and is_published`;
   const [object]=await tx`select metadata from storage.objects where bucket_id='learning-images' and name=${path}`;
   if(!sign||!object||object.metadata?.mimetype!==mime||!(Number(object.metadata?.size)>0)||Number(object.metadata?.size)>5242880)return null;
   await tx`insert into curriculum_images(id,sign_id,path,label,published) values(${b.id},${b.sign_id},${path},${b.label.trim()},true) on conflict(id) do nothing`;
   const [image]=await tx`select * from curriculum_images where id=${b.id} and sign_id=${b.sign_id} and path=${path} and label=${b.label.trim()}`;
   return image??null;
  });
  if(!result){res.status(409).json({error:'Upload a valid image before registration, or recover the original registration details.'});return;}res.json(result);
 });
 router.post('/curriculum/lifecycle/:kind/:id',async(req,res)=>{
  const {kind,id}=req.params,b=req.body??{};
  if(!['units','lessons'].includes(String(kind))||!validUuid(id)||typeof b.published!=='boolean'||typeof b.expected_published!=='boolean'){res.status(400).json({error:'Choose valid publication details.'});return;}
  const result=await sql.begin(async tx=>{
   const [row]=kind==='units'?await tx`select u.published,c.is_published as parent_published from units u join courses c on c.id=u.course_id where u.id=${String(id)} for update of u for share of c`:
    await tx`select l.is_published as published,(u.published and c.is_published) as parent_published from lessons l join curriculum_lessons m on m.lesson_id=l.id
     join units u on u.id=m.unit_id join courses c on c.id=l.course_id where l.id=${String(id)} and u.course_id=c.id for update of l for share of u,c`;
   if(!row)return {status:404,error:'Content unavailable.'};
   if(row.published!==b.expected_published)return {status:409,error:'Publication state changed. Reload the curriculum.'};
   if(b.published&&!row.parent_published)return {status:409,error:'Publish the parent course or unit first.'};
   if(kind==='units')await tx`update units set published=${b.published} where id=${String(id)}`;
   else await tx`update lessons set is_published=${b.published} where id=${String(id)}`;
   return {status:200,error:null};
  });
  res.status(result.status).json(result.error?{error:result.error}:{id,published:b.published});
 });
 router.post('/curriculum/hierarchy/:kind/:parent/:action',async(req,res,next)=>{
  const {kind,parent,action}=req.params,b=req.body??{};
  if(!['units','lessons','sessions'].includes(String(kind))||!validUuid(parent)
   ||!['create','reorder'].includes(String(action))){res.status(400).json({error:'Choose a valid hierarchy action.'});return;}
  if(action==='create'&&(!validUuid(b.id)||typeof b.title!=='string'||!b.title.trim()||b.title.trim().length>150)
   ||action==='reorder'&&(!Array.isArray(b.expected)||!Array.isArray(b.ids)||b.ids.length>1000||b.expected.length>1000||![...b.ids,...b.expected].every(validUuid))){res.status(400).json({error:'Provide valid hierarchy details.'});return;}
  try{res.json(await sql.begin(async tx=>{if(action==='create')return await createHierarchyItem(tx,kind as HierarchyKind,String(parent),b.id,b.title.trim());return await reorderHierarchy(tx,kind as HierarchyKind,String(parent),b.expected,b.ids)}));}
  catch(error){const message=error instanceof Error?error.message:'';
   if(['parent_unavailable','identity_conflict','order_conflict','invalid_order'].includes(message)){res.status(message==='parent_unavailable'?404:409).json({error:message});return;}next(error);
  }
 });
 router.get('/curriculum/courses/:id',async(req,res)=>{
  if(!validUuid(req.params.id)){res.status(400).json({error:'Choose a valid course.'});return;}
  const result=await sql.begin('isolation level repeatable read read only',async tx=>{
   const [course]=await tx`select id,title,is_published from courses where id=${String(req.params.id)}`;
   if(!course)return null;
   const units=await tx`select * from units where course_id=${course.id} order by position,id`;
   const lessons=await tx`select l.id,l.title,l.content,l.is_published,l.xp_reward,m.unit_id,m.position from curriculum_lessons m
     join lessons l on l.id=m.lesson_id where l.course_id=${course.id} order by m.position,l.id`;
   const sessions=await tx`select s.*,v.revision,v.questions from curriculum_sessions s join lessons l on l.id=s.lesson_id
     left join lateral(select revision,questions from curriculum_revisions where session_id=s.id order by revision desc limit 1)v on true
     where l.course_id=${course.id} order by s.position,s.id`;
   return {...course,units:units.map(u=>({...u,lessons:lessons.filter(l=>l.unit_id===u.id).map(l=>({...l,sessions:sessions.filter(s=>s.lesson_id===l.id)}))}))};
  });
  if(!result){res.status(404).json({error:'Course unavailable.'});return;}res.json(result);
 });
 router.put('/curriculum/lessons/:id',async(req,res)=>{
  const b=req.body??{},old=b.expected;
  if(!validUuid(req.params.id)||typeof b.title!=='string'||!b.title.trim()||b.title.trim().length>150
   ||typeof b.content!=='string'||b.content.length>100000||!Number.isSafeInteger(b.xp_reward)||b.xp_reward<0||b.xp_reward>2147483647
   ||!old||typeof old.title!=='string'||!(old.content===null||typeof old.content==='string')||!Number.isSafeInteger(old.xp_reward)){
   res.status(400).json({error:'Provide a lesson title, material and nonnegative XP budget.'});return;
  }
  const result=await sql.begin(async tx=>{
   const [lesson]=await tx`select l.* from lessons l join curriculum_lessons m on m.lesson_id=l.id where l.id=${String(req.params.id)} for update of l`;
   if(!lesson)return {status:404,error:'Lesson unavailable.'};
   if(lesson.is_published)return {status:409,error:'Archive this lesson before changing its material or XP budget.'};
   if(lesson.title!==old.title||lesson.content!==old.content||lesson.xp_reward!==old.xp_reward)return {status:409,error:'Lesson changed. Reload before editing again.'};
   const [budget]=await tx`select coalesce(sum((q->>'xpValue')::bigint),0) as amount
    from curriculum_sessions s join lateral(select questions from curriculum_revisions where session_id=s.id order by revision desc limit 1)v on true,
    lateral jsonb_array_elements(v.questions)q where s.lesson_id=${lesson.id} and s.published`;
   if(Number(budget?.amount??0)>b.xp_reward)return {status:409,error:'XP budget cannot be lower than the published exercise rewards.'};
   await tx`update lessons set title=${b.title.trim()},content=${b.content},xp_reward=${b.xp_reward} where id=${lesson.id}`;
   return {status:200,error:null};
  });
  res.status(result.status).json(result.error?{error:result.error}:{id:req.params.id});
 });
 router.put('/curriculum/sessions/:id',async(req,res)=>{
  const body=req.body??{};
  if(!validUuid(req.params.id)||typeof body.title!=='string'||!body.title.trim()||body.title.trim().length>150
    ||typeof body.required!=='boolean'||!Number.isSafeInteger(body.expected_revision)||body.expected_revision<0){res.status(400).json({error:'Provide valid session details.'});return;}
  const result=await sql.begin(async tx=>{
   const [session]=await tx`select id from curriculum_sessions where id=${String(req.params.id)} for update`;
   if(!session)return {status:404,body:{error:'Session unavailable.'}};
   const [latest]=await tx`select coalesce(max(revision),0)::int as revision from curriculum_revisions where session_id=${session.id}`;
   if(latest!.revision!==body.expected_revision)return {status:409,body:{error:'Reload the latest session revision.'}};
   // Metadata edits append a snapshot so the optimistic version advances even
   // when the private question keys remain identical.
   const [snapshot]=await tx`select questions from curriculum_revisions where session_id=${session.id} order by revision desc limit 1`;
   if(!snapshot)return {status:409,body:{error:'Save a question revision before editing session details.'}};
   await tx`insert into curriculum_revisions(session_id,revision,questions) values(${session.id},${latest!.revision+1},${JSON.stringify(snapshot.questions)}::text::jsonb)`;
   await tx`update curriculum_sessions set title=${body.title.trim()},required=${body.required} where id=${session.id}`;
   return {status:200,body:{id:session.id,revision:latest!.revision+1}};
  });
  res.status(result.status).json(result.body);
 });
 router.post('/curriculum/sessions/:id/revisions',async(req,res,next)=>{
  if(!validUuid(req.params.id)||!Array.isArray(req.body?.questions)||typeof req.body?.publish!=='boolean'){
   res.status(400).json({error:'Provide a valid session revision.'});return;
  }
  try{res.json(await sql.begin(tx=>saveCurriculumRevision(tx,String(req.params.id),req.body.expected_revision,req.body.questions,req.body.publish,verifyCurriculumTargets)));}
  catch(error){const message=error instanceof Error?error.message:'';
   if(message==='session_unavailable'){res.status(404).json({error:message});return;}
   if(['invalid_revision','revision_conflict','ancestor_unpublished','media_unavailable','reward_budget_exceeded','archive_separately_required','unsupported_revision'].includes(message)){
    res.status(message==='invalid_revision'?400:409).json({error:message});return;
   }next(error);
  }
 });
 return router;
}
