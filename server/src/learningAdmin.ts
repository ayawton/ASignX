import {createMediaPreviewAdmin} from './mediaPreviews.js';
import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import type {Sql,TransactionSql} from 'postgres';
import {validUuid} from './gamification.js';
import {saveLearningRevision} from './learningRuntime.js';
import {learningSafe} from './learningRoutes.js';
import {courseCover,readLearningAdminTree} from './learningViews.js';
import {coverConfig} from './courseCover.js';
import {createLearningImport} from './learningImport.js';
import {reviewCoursePublication,publishCourseContents} from './learningPublication.js';
type Tx=TransactionSql<{}>;
const scopes={units:{table:'units',parent:'course_id'},lessons:{table:'lessons',parent:'unit_id'},sessions:{table:'exercises',parent:'lesson_id'}} as const;
type Kind=keyof typeof scopes;
export async function createLearningItem(tx:Tx,kind:Kind,parent:string,id:string,title:string){
 const scope=scopes[kind];
 const [owner]=kind==='units'?await tx`select id from courses where id=${parent} for update`:
  kind==='lessons'?await tx`select c.id from courses c join units u on u.course_id=c.id where u.id=${parent} for update of c`:
  await tx`select c.id from courses c join units u on u.course_id=c.id join lessons l on l.unit_id=u.id where l.id=${parent} for update of c`;
 if(!owner)throw Error('parent_unavailable');
 const [old]=await tx.unsafe(`select id,title,${scope.parent} as parent from ${scope.table} where id=$1`,[id]);
 if(old){if(old.parent!==parent||old.title!==title)throw Error('identity_conflict');return {id,duplicate:true};}
 const [order]=await tx.unsafe(`select coalesce(max(sort_order),0)+1 as n from ${scope.table} where ${scope.parent}=$1`,[parent]);
 await tx.unsafe(`insert into ${scope.table}(id,${scope.parent},title,sort_order) values($1,$2,$3,$4)`,[id,parent,title,order!.n]);return {id,duplicate:false};
}
export function createLearningAdmin(sql:Sql){
 const router=Router();router.use(createMediaPreviewAdmin(sql));
 router.use(createLearningImport(sql));
 router.param('id',(_req,res,next,value)=>{if(!validUuid(value)){res.status(400).json({error:'Choose a valid content item.'});return;}next();});
 router.patch('/courses/:id/lessons/order',(_req,res)=>res.status(410).json({error:'Reorder lessons within their unit in the curriculum editor.'}));
 router.get('/curriculum/courses/:id',learningSafe(async(req:any,res:any)=>res.json(await sql.begin('isolation level repeatable read read only',tx=>readLearningAdminTree(tx,String(req.params.id))))));
 router.patch('/curriculum/units/:id',learningSafe(async(req:any,res:any)=>{
  const b=req.body??{};if(typeof b.title!=='string'||!b.title.trim()||b.title.length>150||typeof b.expected_title!=='string')throw Error('invalid_unit');
  res.json(await sql.begin(async tx=>{const [unit]=await tx`select title from units where id=${req.params.id} for update`;if(!unit)throw Error('unit_unavailable');
   if(unit.title!==b.expected_title)throw Error('unit_conflict');await tx`update units set title=${b.title.trim()} where id=${req.params.id}`;return {id:req.params.id};}));
 }));
 router.use('/curriculum/images',(_req,res)=>res.status(410).json({error:'Images are part of the later sign-library update.'}));
 router.post('/curriculum/hierarchy/:kind/:parent/:action',learningSafe(async(req:any,res:any)=>{
  const {kind,parent,action}=req.params,b=req.body??{};
  if(!(kind in scopes)||!validUuid(parent)||!['create','reorder'].includes(action))throw Error('invalid_hierarchy');
  const scope=scopes[kind as Kind];
  if(action==='create'){
   if(!validUuid(b.id)||typeof b.title!=='string'||!b.title.trim()||b.title.trim().length>150)throw Error('invalid_title');
   res.json(await sql.begin(tx=>createLearningItem(tx,kind,parent,b.id,b.title.trim())));return;
  }
  if(!Array.isArray(b.ids)||!Array.isArray(b.expected)||b.ids.length>1000||![...b.ids,...b.expected].every(validUuid)||new Set(b.ids).size!==b.ids.length)throw Error('invalid_order');
  res.json(await sql.begin(async tx=>{
   // Serialize authoring under the same parent used by creation.
   const [parentRow]=await tx.unsafe(`select id from ${kind==='units'?'courses':kind==='lessons'?'units':'lessons'} where id=$1 for update`,[parent]);if(!parentRow)throw Error('parent_unavailable');
   const rows=await tx.unsafe(`select id,sort_order from ${scope.table} where ${scope.parent}=$1 order by sort_order for update`,[parent]);
   if(JSON.stringify(rows.map(r=>r.id))===JSON.stringify(b.ids))return {ids:b.ids};
   if(JSON.stringify(rows.map(r=>r.id))!==JSON.stringify(b.expected)||b.ids.length!==rows.length||b.ids.some((id:string)=>!b.expected.includes(id)))throw Error('order_conflict');
   const offset=rows.reduce((n,r)=>Math.max(n,r.sort_order),0)+rows.length+1;if(offset+rows.length>2147483647)throw Error('invalid_order');
   for(const [i,id]of b.ids.entries())await tx.unsafe(`update ${scope.table} set sort_order=$1 where id=$2 and ${scope.parent}=$3`,[offset+i,id,parent]);
   for(const [i,id]of b.ids.entries())await tx.unsafe(`update ${scope.table} set sort_order=$1 where id=$2 and ${scope.parent}=$3`,[i+1,id,parent]);return {ids:b.ids};
  }));
 }));
 router.post('/curriculum/lifecycle/:kind/:id',learningSafe(async(req:any,res:any)=>{
  const {kind,id}=req.params,b=req.body??{};if(!(kind in scopes)||!validUuid(id)||typeof b.published!=='boolean'||typeof b.expected_published!=='boolean')throw Error('invalid_publication');
  res.json(await sql.begin(async tx=>{
   const [row]=await tx.unsafe(`select * from ${scopes[kind as Kind].table} where id=$1 for update`,[id]);if(!row)throw Error('content_unavailable');
   if(row.is_published!==b.expected_published)throw Error('publication_conflict');
   if(b.published){const [parent]=kind==='units'?await tx`select is_published from courses where id=${row.course_id}`:
    kind==='lessons'?await tx`select (u.is_published and c.is_published) as is_published from units u join courses c on c.id=u.course_id where u.id=${row.unit_id}`:
    await tx`select (l.is_published and u.is_published and c.is_published) as is_published from lessons l join units u on u.id=l.unit_id join courses c on c.id=u.course_id where l.id=${row.lesson_id}`;
    if(!parent?.is_published)throw Error('ancestor_unpublished');
    if(kind==='sessions'&&!(await tx`select id from exercise_revisions where exercise_id=${id} limit 1`).length)throw Error('revision_unavailable');
   }
   await tx.unsafe(`update ${scopes[kind as Kind].table} set is_published=$1 where id=$2`,[b.published,id]);return {id,published:b.published};
  }));
 }));
 router.put('/curriculum/lessons/:id',learningSafe(async(req:any,res:any)=>{
  const b=req.body??{};if(!validUuid(req.params.id)||typeof b.title!=='string'||!b.title.trim()||b.title.length>150||typeof b.content!=='string'||b.content.length>100000||!Number.isSafeInteger(b.xp_reward)||b.xp_reward<0||b.xp_reward>2147483647||!b.expected
   ||(b.sign_ids!==undefined&&(!Array.isArray(b.sign_ids)||b.sign_ids.length>50||!b.sign_ids.every(validUuid)||new Set(b.sign_ids).size!==b.sign_ids.length)))throw Error('invalid_lesson');
  res.json(await sql.begin(async tx=>{
   const [lesson]=await tx`select * from lessons where id=${req.params.id} for update`;if(!lesson)throw Error('lesson_unavailable');if(lesson.is_published)throw Error('archive_before_editing');
   if(lesson.title!==b.expected.title||lesson.content!==b.expected.content||lesson.xp_reward!==b.expected.xp_reward)throw Error('lesson_conflict');
   if(b.expected.sign_ids){const linked=await tx`select sign_id from lesson_signs where lesson_id=${lesson.id} order by sort_order`;
    if(JSON.stringify(linked.map(s=>s.sign_id))!==JSON.stringify(b.expected.sign_ids))throw Error('lesson_conflict');}
   const [budget]=await tx`select coalesce(sum((q->>'xpValue')::bigint),0) as n from exercises x join lateral(select questions from exercise_revisions where exercise_id=x.id order by revision desc limit 1)v on true,
    lateral jsonb_array_elements(v.questions)q where x.lesson_id=${lesson.id} and x.is_published`;
   if(Number(budget?.n??0)>b.xp_reward)throw Error('reward_budget_exceeded');
   await tx`update lessons set title=${b.title.trim()},content=${b.content},xp_reward=${b.xp_reward} where id=${lesson.id}`;
   if(b.sign_ids!==undefined){for(const sign of b.sign_ids){if(!(await tx`select id from signs where id=${sign} and is_published`).length)throw Error('sign_unavailable');}
    await tx`delete from lesson_signs where lesson_id=${lesson.id}`;
    for(const [i,sign]of b.sign_ids.entries())await tx`insert into lesson_signs(lesson_id,sign_id,sort_order) values(${lesson.id},${sign},${i+1})`;}
   return {id:lesson.id};
  }));
 }));
 router.post('/curriculum/sessions/:id/revisions',learningSafe(async(req:any,res:any)=>{
  if(!validUuid(req.params.id)||!Array.isArray(req.body?.questions)||typeof req.body.publish!=='boolean')throw Error('invalid_revision');
  if(req.body.title!==undefined&&(typeof req.body.title!=='string'||!req.body.title.trim()||req.body.title.length>150||typeof req.body.required!=='boolean'))throw Error('invalid_exercise');
  res.json(await sql.begin(async tx=>{const result=await saveLearningRevision(tx,String(req.params.id),req.body.expected_revision,req.body.questions,req.body.publish);
   if(req.body.title!==undefined)await tx`update exercises set title=${req.body.title.trim()},is_required=${req.body.required} where id=${req.params.id}`;
   return result;}));
 }));
 router.put('/curriculum/sessions/:id',learningSafe(async(req:any,res:any)=>{
  const b=req.body??{};if(typeof b.title!=='string'||!b.title.trim()||b.title.length>150||typeof b.required!=='boolean'||!Number.isSafeInteger(b.expected_revision))throw Error('invalid_exercise');
  res.json(await sql.begin(async tx=>{const [x]=await tx`select * from exercises where id=${req.params.id} for update`;if(!x)throw Error('exercise_unavailable');
   const [revision]=await tx`select * from exercise_revisions where exercise_id=${x.id} order by revision desc limit 1`;
   if(!revision||revision.revision!==b.expected_revision)throw Error('revision_conflict');
   await tx`update exercises set title=${b.title.trim()},is_required=${b.required} where id=${x.id}`;
   await tx`insert into exercise_revisions(exercise_id,revision,questions) values(${x.id},${revision.revision+1},${JSON.stringify(revision.questions)}::text::jsonb)`;return {revision:revision.revision+1};}));
 }));
 router.get('/courses',learningSafe(async(_req:any,res:any)=>res.json((await sql`select c.*,
  (select count(*)::int from units u join lessons l on l.unit_id=u.id where u.course_id=c.id) as lesson_count,
  (exists(select 1 from units u where u.course_id=c.id and u.is_published) or exists(select 1 from learning_archive_20261202.courses old where old.id=c.id)) as has_published_lessons
  from courses c order by c.created_at desc,c.id`).map(c=>({...courseCover(c),is_archived:!c.is_published&&c.has_published_lessons,status:c.is_published?'published':c.has_published_lessons?'archived':'draft'})))));
 router.get('/courses/:id',learningSafe(async(req:any,res:any)=>res.json(await readLearningAdminTree(sql,String(req.params.id)))));
 router.post('/courses/:id/publication-review',learningSafe(async(req:any,res:any)=>{
  res.json(await sql.begin('isolation level repeatable read',tx=>reviewCoursePublication(tx,String(req.params.id))));
 }));
 router.post('/courses/:id/publish-contents',learningSafe(async(req:any,res:any)=>{
  if(typeof req.body?.token!=='string'||!/^[a-f0-9]{64}$/.test(req.body.token))throw Error('invalid_publication');
  const result=await sql.begin(tx=>publishCourseContents(tx,String(req.params.id),req.body.token));
  if(!result.published){res.status(409).json({error:result.stale?'Content changed. Review the updated summary before publishing.':'Fix the listed issues before publishing.',fields:{review:result}});return;}
  res.json(result);
 }));
 router.post('/courses',learningSafe(async(req:any,res:any)=>{
  const b=req.body??{};if(typeof b.title!=='string'||!b.title.trim()||b.title.length>150||typeof(b.description??'')!=='string')throw Error('invalid_course');
  const [course]=await sql`insert into courses(title,description,cover_config) values(${b.title.trim()},${b.description??''},${JSON.stringify(coverConfig(b))}::text::jsonb) returning id`;res.json(course);
 }));
 router.patch('/courses/:id',learningSafe(async(req:any,res:any)=>{
  const b=req.body??{};if(!validUuid(req.params.id)||typeof b.title!=='string'||!b.title.trim()||b.title.length>150)throw Error('invalid_course');
  const [course]=await sql`update courses set title=${b.title.trim()},description=${b.description??''},cover_config=${JSON.stringify(coverConfig(b))}::text::jsonb where id=${req.params.id} returning id`;if(!course)throw Error('course_unavailable');res.json(course);
 }));
 router.get('/overview',learningSafe(async(_req:any,res:any)=>{const [counts]=await sql`select (select count(*)::int from profiles where role='learner') as learners,(select count(*)::int from courses) as courses,
  (select count(*)::int from courses where is_published) as published_courses,(select count(*)::int from courses where not is_published) as archived_courses,
  (select count(*)::int from lessons) as lessons,(select count(*)::int from enrollments) as enrollments,(select count(*)::int from lesson_progress where completed_at is not null) as completed_lessons`;
  res.json({...counts,recent_courses:(await sql`select * from courses order by created_at desc limit 5`).map(courseCover)});}));
 router.post('/courses/:id/:action',learningSafe(async(req:any,res:any,next:any)=>{
  const {id,action}=req.params;if(!['publish','archive','copy','lessons'].includes(action)){next();return;}
  if(action==='lessons'){res.status(410).json({error:'Create lessons inside a unit in the curriculum editor.'});return;}
  if(action==='copy'){
   const copied=await sql.begin(async tx=>{
    const tree=await readLearningAdminTree(tx,id),newId=randomUUID();
    await tx`insert into courses(id,title,description,cover_config) values(${newId},${(tree.title+' (copy)').slice(0,150)},${tree.description},${JSON.stringify(tree.cover_config)}::text::jsonb)`;
    for(const u of tree.units){const unitId=randomUUID();await createLearningItem(tx,'units',newId,unitId,u.title);
     for(const l of u.lessons){const lessonId=randomUUID();await createLearningItem(tx,'lessons',unitId,lessonId,l.title);
      await tx`update lessons set content=${l.content},xp_reward=${l.xp_reward} where id=${lessonId}`;
      await tx`insert into lesson_signs(lesson_id,sign_id,sort_order) select ${lessonId},sign_id,sort_order from lesson_signs where lesson_id=${l.id}`;
      for(const x of l.sessions){const exerciseId=randomUUID();await createLearningItem(tx,'sessions',lessonId,exerciseId,x.title);
       await tx`update exercises set is_required=${x.required} where id=${exerciseId}`;
       if(x.questions?.length){const questions=structuredClone(x.questions).map((q:any)=>{
        q.id=randomUUID();if(q.type==='multiple_choice'){const oldCorrect=q.correctOptionId;q.options=q.options.map((o:any)=>{const old=o.id;o.id=randomUUID();if(old===oldCorrect)q.correctOptionId=o.id;return o;});}return q;});
        await saveLearningRevision(tx,exerciseId,0,questions,false);
       }
      }
     }
    }return {id:newId};
   });res.json(copied);return;
  }
  const [course]=await sql`update courses set is_published=${action==='publish'} where id=${id} returning id`;if(!course)throw Error('course_unavailable');res.json(course);
 }));
 router.use('/curriculum',(_req,res)=>res.status(404).json({error:'Content endpoint unavailable.'}));
 return router;
}
