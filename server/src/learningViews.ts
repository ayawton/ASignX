import type {Sql,TransactionSql} from 'postgres';
type DB=Sql|TransactionSql<{}>;
export function courseCover(row:Record<string,any>){return {...row,...Object.fromEntries(Object.entries(row.cover_config??{}).map(([k,v])=>['cover_'+k,v]))};}
export async function learningRows(sql:DB,user:string){
 return sql`select u.id as unit_id,u.course_id,u.title as unit_title,u.sort_order as unit_position,l.id as lesson_id,l.title as lesson_title,l.sort_order as lesson_position,
  x.id,x.title,x.is_required,x.sort_order,
  (select s.demo_path from lesson_signs ls join signs s on s.id=ls.sign_id where ls.lesson_id=l.id and s.is_published and s.demo_path is not null order by ls.sort_order limit 1) as preview_path,
  not exists(select 1 from exercises draft where draft.lesson_id=l.id and draft.is_required) as material_only,
  exists(select 1 from lesson_progress p where p.lesson_id=l.id and p.enrollment_id=e.id and p.completed_at is not null) as material_completed,
  exists(select 1 from exercise_attempts a where a.exercise_id=x.id and a.enrollment_id=e.id and a.completed_at is not null) as completed,
  exists(select 1 from exercise_attempts a where a.exercise_id=x.id and a.enrollment_id=e.id) as started,
  exists(select 1 from exercise_unlocks k where k.exercise_id=x.id and k.enrollment_id=e.id) as unlocked,
  (select a.id from exercise_attempts a where a.exercise_id=x.id and a.enrollment_id=e.id and a.completed_at is null limit 1) as active_run_id
  from units u join courses c on c.id=u.course_id left join enrollments e on e.course_id=c.id and e.user_id=${user}
  left join lessons l on l.unit_id=u.id and l.is_published left join exercises x on x.lesson_id=l.id and x.is_published
  where c.is_published and u.is_published order by u.sort_order,l.sort_order,x.sort_order`;
}
export function courseCoverage(rows:Record<string,any>[],course:string){
 const units:Record<string,any>[]=[];
 for(const row of rows.filter(r=>r.course_id===course)){
  let unit=units.find(u=>u.id===row.unit_id);if(!unit){unit={id:row.unit_id,title:row.unit_title,lessons:[]};units.push(unit);}
  if(!row.lesson_id)continue;
  let lesson=unit.lessons.find((l:any)=>l.id===row.lesson_id);
  if(!lesson){lesson={id:row.lesson_id,title:row.lesson_title,preview_path:row.preview_path,material_only:row.material_only,materialCompleted:row.material_completed,sessions:[]};unit.lessons.push(lesson);}
  if(row.id)lesson.sessions.push({id:row.id,title:row.title,required:row.is_required,completed:row.completed,started:row.started,unlocked:row.unlocked,active_run_id:row.active_run_id});
 }
 for(const unit of units){for(const lesson of unit.lessons){const required=lesson.sessions.filter((s:any)=>s.required);lesson.required_count=required.length;
  lesson.resolved_count=required.filter((s:any)=>s.completed).length;lesson.complete=required.length?required.every((s:any)=>s.completed):lesson.material_only?lesson.materialCompleted:lesson.sessions.length>0&&lesson.sessions.every((s:any)=>s.completed);}
  unit.complete=unit.lessons.length>0&&unit.lessons.every((l:any)=>l.complete);
 }
 const lessons=units.flatMap(u=>u.lessons);
 let blocked=false;
 for(const lesson of lessons){lesson.available=!blocked||lesson.complete||lesson.sessions.some((s:any)=>s.unlocked||s.completed);for(const session of lesson.sessions){session.available=!blocked||session.unlocked||session.completed;if(session.required&&!session.completed)blocked=true;}}
 return {course_id:course,units,complete:units.length>0&&units.every(u=>u.complete),total_units:units.length,total_lessons:lessons.length,completed_lessons:lessons.filter(l=>l.complete).length,started_lessons:lessons.filter(l=>l.materialCompleted||l.sessions.some((s:any)=>s.started)).length};
}
export async function readLearningCatalog(sql:DB,user:string):Promise<Record<string,any>[]>{
 const courses=await sql`select c.*,c.id as course_id,e.id as enrollment_id,e.enrolled_at from courses c left join enrollments e on e.course_id=c.id and e.user_id=${user}
  where c.is_published or e.id is not null order by c.title,c.id`;
 const rows=await learningRows(sql,user);
 return courses.map(c=>({...courseCover(c),...courseCoverage(rows,c.id)}));
}
export async function readLearningAdminTree(sql:DB,id:string):Promise<Record<string,any>&{units:any[];lessons:any[]}>{
 const [course]=await sql`select * from courses where id=${id}`;if(!course)throw Error('course_unavailable');
 const units=await sql`select *,is_published as published,sort_order as position from units where course_id=${id} order by sort_order`;
 const lessons=await sql`select l.*,(select coalesce(jsonb_agg(ls.sign_id order by ls.sort_order),'[]'::jsonb) from lesson_signs ls where ls.lesson_id=l.id) as sign_ids
  from lessons l join units u on u.id=l.unit_id where u.course_id=${id} order by l.sort_order`;
 const exercises=await sql`select x.*,x.is_published as published,x.is_required as required,x.sort_order as position,v.revision,v.questions
  from exercises x join lessons l on l.id=x.lesson_id join units u on u.id=l.unit_id
  left join lateral(select revision,questions from exercise_revisions where exercise_id=x.id order by revision desc limit 1)v on true where u.course_id=${id} order by x.sort_order`;
 return {...courseCover(course),lessons,units:units.map(u=>({...u,lessons:lessons.filter(l=>l.unit_id===u.id).map(l=>({...l,sessions:exercises.filter(x=>x.lesson_id===l.id)}))}))};
}
