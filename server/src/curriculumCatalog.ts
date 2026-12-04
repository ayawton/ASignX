import type {Sql} from 'postgres';

/** Current published coverage, distinct from permanent achievement/XP history. */
export async function readCurriculumCatalog(sql:Sql,userId:string){
 return sql`with visible as (
  select c.id as course_id,l.id,e.id as enrollment_id,
   exists(select 1 from lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.started_at is not null)
    or exists(select 1 from curriculum_runs r join curriculum_sessions s on s.id=r.session_id where r.enrollment_id=e.id and s.lesson_id=l.id) as started,
   case when exists(select 1 from curriculum_sessions s where s.lesson_id=l.id and s.published and s.required) then
    not exists(select 1 from curriculum_sessions s where s.lesson_id=l.id and s.published and s.required
     and not exists(select 1 from curriculum_runs r where r.session_id=s.id and r.enrollment_id=e.id and r.completed_at is not null))
   else not exists(select 1 from curriculum_sessions s where s.lesson_id=l.id)
    and not exists(select 1 from exercises x where x.lesson_id=l.id)
    and exists(select 1 from lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.completed_at is not null)
   end as complete
  from courses c join units u on u.course_id=c.id and u.published
   join curriculum_lessons m on m.unit_id=u.id join lessons l on l.id=m.lesson_id and l.course_id=c.id and l.is_published
   left join enrollments e on e.course_id=c.id and e.user_id=${userId}
 ) select c.id,c.id as course_id,c.title,c.description,c.is_published,e.id as enrollment_id,e.enrolled_at,
  c.cover_config->>'text' as cover_text,c.cover_config->>'style' as cover_style,c.cover_config->>'tone' as cover_tone,
  c.cover_config->>'font' as cover_font,c.cover_config->>'weight' as cover_weight,
  (c.cover_config->>'size')::int as cover_size,(c.cover_config->>'angle')::int as cover_angle,(c.cover_config->>'density')::int as cover_density,
  (select count(*)::int from units u where u.course_id=c.id and u.published) as total_units,
  (select count(*)::int from visible v where v.course_id=c.id) as total_lessons,
  (select count(*)::int from visible v where v.course_id=c.id and v.started) as started_lessons,
  (select count(*)::int from visible v where v.course_id=c.id and v.complete) as completed_lessons,
  exists(select 1 from visible v where v.course_id=c.id)
   and not exists(select 1 from visible v where v.course_id=c.id and not v.complete)
   and not exists(select 1 from units u where u.course_id=c.id and u.published
    and not exists(select 1 from curriculum_lessons m join lessons l on l.id=m.lesson_id where m.unit_id=u.id and l.course_id=c.id and l.is_published))
   and not exists(select 1 from lessons l where l.course_id=c.id and l.is_published
    and not exists(select 1 from curriculum_lessons m join units u on u.id=m.unit_id where m.lesson_id=l.id and u.course_id=c.id and u.published)) as complete
 from courses c left join enrollments e on e.course_id=c.id and e.user_id=${userId}
 where c.is_published or e.id is not null order by c.title,c.id`;
}
