import { Router } from 'express';
import {readCurriculumCatalog} from './curriculumCatalog.js';
import type { Sql } from 'postgres';
import { learnerQuestion } from './curriculumGrading.js';
import type { CurriculumQuestion } from './curriculumGrading.js';
import type { CurriculumAttempt } from './curriculumAttempt.js';
import { attemptAccuracy } from './curriculumAttempt.js';
import { startCurriculumRun, saveCurriculumAnswer, acknowledgeCurriculumAnswer } from './curriculumStore.js';
import { heartState } from './gamification.js';
import { completeCurriculumMaterial } from './curriculumMaterial.js';
import { curriculumCoverage } from './curriculumCoverage.js';
import type { CoverageUnit } from './curriculumCoverage.js';
import { curriculumEvidence,verifyCurriculumTargets,createCurriculumRecognition } from './curriculumRecognition.js';

const uuid = (value: unknown): value is string => typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Authenticated read contract. Write routes remain unavailable until XP and
 * recognition cutover are complete. Uses learnerConnection for guest isolation. */
export function createCurriculumReader(sql: Sql, writesEnabled=false) {
    const router = Router();
    router.get('/curriculum/catalog',async(_req,res)=>res.json(await readCurriculumCatalog(sql,res.locals.user.id)));
    router.use(createCurriculumRecognition(sql,writesEnabled));
    router.post('/curriculum/lessons/:id/material',async(req,res,next)=>{
        if(!writesEnabled){res.status(404).json({error:'Curriculum submissions are not available yet.'});return;}
        if(!uuid(req.params.id)||!uuid(req.body?.start_id)){res.status(400).json({error:'Choose a valid material acknowledgement.'});return;}
        try {res.json(await sql.begin(tx=>completeCurriculumMaterial(tx,res.locals.user.id,String(req.params.id),req.body.start_id)));}
        catch(error){
            const message=error instanceof Error?error.message:'';
            if(message==='lesson_unavailable'){res.status(404).json({error:message});return;}
            if(['start_conflict','material_only_required','material_run_incomplete'].includes(message)){res.status(409).json({error:message});return;}
            next(error);
        }
    });
    router.get('/curriculum/courses/:id',async(req,res)=>{
        if(!uuid(req.params.id)){res.status(400).json({error:'Choose a valid course.'});return;}
        const [access]=await sql`select e.id from enrollments e join courses c on c.id=e.course_id
            where c.id=${req.params.id} and c.is_published and e.user_id=${res.locals.user.id}`;
        if(!access){res.status(404).json({error:'Course unavailable.'});return;}
        const [schema]=await sql`select to_regclass('public.units') is not null as present`;
        if(!schema?.present){res.status(503).json({error:'Curriculum update is not available yet.'});return;}
        const rows=await sql`select u.id as unit_id,u.title as unit_title,l.id as lesson_id,l.title as lesson_title,
            not exists(select 1 from exercises x where x.lesson_id=l.id)
             and not exists(select 1 from curriculum_sessions draft where draft.lesson_id=l.id) as material_only,
            s.id,s.title,s.required,s.position,
            exists(select 1 from curriculum_runs r where r.session_id=s.id and r.enrollment_id=${access.id} and r.completed_at is not null) as completed,
            exists(select 1 from lesson_progress p where p.lesson_id=l.id and p.enrollment_id=${access.id} and p.completed_at is not null) as material_completed
            from units u left join curriculum_lessons m on m.unit_id=u.id
            left join lessons l on l.id=m.lesson_id and l.course_id=u.course_id and l.is_published
            left join curriculum_sessions s on s.lesson_id=l.id and s.unit_id=u.id and s.published
            where u.course_id=${req.params.id} and u.published order by u.position,m.position,s.position`;
        const units:CoverageUnit[]=[];
        for(const row of rows){
            let unit=units.find(u=>u.id===row.unit_id);
            if(!unit){unit={id:row.unit_id,lessons:[]};units.push(unit);}
            if(!row.lesson_id)continue;
            let lesson=unit.lessons.find(l=>l.id===row.lesson_id);
            if(!lesson){lesson={id:row.lesson_id,materialCompleted:row.material_completed&&row.material_only,sessions:[]};unit.lessons.push(lesson);}
            if(row.id)lesson.sessions.push({id:row.id,required:row.required,completed:row.completed});
        }
        const [unmapped]=await sql`select count(*)::int as count from lessons l where l.course_id=${req.params.id}
            and l.is_published and not exists(select 1 from curriculum_lessons m join units u on u.id=m.unit_id
                where m.lesson_id=l.id and u.published and u.course_id=l.course_id)`;
        const seen=new Set<string>();
        let ambiguous=false;
        for(const unit of units)for(const lesson of unit.lessons){if(seen.has(lesson.id))ambiguous=true;seen.add(lesson.id);}
        const coverage=curriculumCoverage(units);
        res.json({course_id:req.params.id,...coverage,
            units:coverage.units.map(unit=>({...unit,title:rows.find(r=>r.unit_id===unit.id)?.unit_title,
                lessons:unit.lessons.map(lesson=>({...lesson,title:rows.find(r=>r.lesson_id===lesson.id)?.lesson_title,
                    material_only:rows.find(r=>r.lesson_id===lesson.id)?.material_only===true}))})),
            complete:coverage.complete&&!ambiguous&&!unmapped?.count,
            mapping_complete:!ambiguous&&!unmapped?.count,unmapped_lesson_count:unmapped?.count??0});
    });
    router.post('/curriculum/:kind/:id/:action', async(req,res,next)=>{
        if (!writesEnabled) { res.status(404).json({error:'Curriculum submissions are not available yet.'}); return; }
        const {kind,id,action}=req.params;
        const body=req.body??{};
        if (!uuid(id) || !['sessions','runs'].includes(String(kind))) {res.status(400).json({error:'Choose a valid activity.'});return;}
        if ((kind==='sessions' && (action!=='start' || !uuid(body.start_id)))
            || (kind==='runs' && (!['answer','continue'].includes(String(action)) || !Number.isSafeInteger(body.version) || body.version<0))
            || (action==='answer' && (!uuid(body.submission_id) || typeof body.question_id!=='string' || body.question_id.length>100))) {
            res.status(400).json({error:'Provide a valid activity request.'});return;
        }
        try {
            const result=await sql.begin(async tx=>{
                if(kind==='sessions') {
                    const run=await startCurriculumRun(tx,res.locals.user.id,String(id),body.start_id,heartState,verifyCurriculumTargets);
                    return {run_id:run.id,version:run.state.version,resumed:run.resumed,hearts:run.hearts};
                }
                if(action==='continue') {
                    const state=await acknowledgeCurriculumAnswer(tx,res.locals.user.id,String(id),body.version);
                    return {run_id:id,version:state.version,completed:state.completed};
                }
                const saved=await saveCurriculumAnswer(tx,res.locals.user.id,{runId:String(id),submissionId:body.submission_id,
                    questionId:body.question_id,version:body.version,payload:body.answer},heartState,(q,evidenceId)=>{
                        if(q.type!=='camera'&&q.type!=='fingerspelling')throw new Error('invalid_question');
                        return curriculumEvidence.grade(evidenceId,{userId:res.locals.user.id,runId:String(id),questionId:body.question_id,version:body.version},q.target);
                    });
                const [xp]=await tx`select coalesce(sum(amount),0)::int as amount from xp_awards where curriculum_run_id=${String(id)}`;
                return {run_id:id,version:saved.state.version,correct:saved.outcome.correct,duplicate:saved.duplicate,
                    completed:saved.state.completed,hearts:saved.hearts,xp_earned:xp?.amount??0};
            });
            res.json(result);
        } catch(error) {
            const message=error instanceof Error?error.message:'';
            const status=message==='no_hearts'?423:message.endsWith('_unavailable')?404:
                ['stale_submission','submission_conflict','start_conflict','session_locked'].includes(message)?409:
                message.startsWith('invalid_')?400:message==='unsupported_revision'?409:0;
            if(!status){next(error);return;}
            res.status(status).json({error:message});
        }
    });
    router.get('/curriculum/lessons/:id', async (req,res) => {
        if (!uuid(req.params.id)) { res.status(400).json({error:'Choose a valid lesson.'}); return; }
        const [access] = await sql`select l.id from lessons l join courses c on c.id=l.course_id
            join enrollments e on e.course_id=c.id where l.id=${req.params.id} and e.user_id=${res.locals.user.id}
            and l.is_published and c.is_published`;
        if (!access) { res.status(404).json({error:'Lesson unavailable.'}); return; }
        const [schema] = await sql`select to_regclass('public.curriculum_sessions') is not null as present`;
        if (!schema?.present) { res.status(503).json({error:'Curriculum update is not available yet.'}); return; }
        const sessions = await sql`select s.id,s.title,s.position,s.required,s.unit_id,u.title as unit_title,
            (select r.id from curriculum_runs r join enrollments e on e.id=r.enrollment_id
             where r.session_id=s.id and e.user_id=${res.locals.user.id} and r.completed_at is null limit 1) as active_run_id
            from curriculum_sessions s join units u on u.id=s.unit_id
            join lessons l on l.id=s.lesson_id where l.id=${req.params.id} and s.published and u.published
            and u.course_id=l.course_id order by s.position,s.id`;
        // Draft exercises still make this an exercise lesson. Never offer a
        // material completion that the authoritative write route would reject.
        const [material] = await sql`select
            not exists(select 1 from exercises where lesson_id=${req.params.id})
            and not exists(select 1 from curriculum_sessions where lesson_id=${req.params.id})
            as eligible`;
        res.json({lesson_id:access.id,sessions,material_only:material?.eligible===true});
    });
    router.get('/curriculum/runs/:id', async (req,res) => {
        if (!uuid(req.params.id)) { res.status(400).json({error:'Choose a valid attempt.'}); return; }
        const [schema] = await sql`select to_regclass('public.curriculum_runs') is not null as present`;
        if (!schema?.present) { res.status(503).json({error:'Curriculum update is not available yet.'}); return; }
        const [run] = await sql`select r.id,r.session_id,r.revision_id,r.state,r.completed_at,v.questions
            from curriculum_runs r join enrollments e on e.id=r.enrollment_id
            join curriculum_sessions s on s.id=r.session_id join units u on u.id=s.unit_id
            join lessons l on l.id=s.lesson_id join courses c on c.id=l.course_id
            join curriculum_revisions v on v.id=r.revision_id and v.session_id=s.id
            where r.id=${req.params.id} and e.user_id=${res.locals.user.id} and e.course_id=c.id
            and u.course_id=c.id and s.published and u.published and l.is_published and c.is_published`;
        if (!run) { res.status(404).json({error:'Attempt unavailable.'}); return; }
        const state = run.state as CurriculumAttempt;
        const question = (run.questions as CurriculumQuestion[]).find(q=>q.id===state.queue[0]);
        res.json({ id:run.id,session_id:run.session_id,revision_id:run.revision_id,
            version:state.version,completed:state.completed,completed_at:run.completed_at,
            resolved_count:state.resolved.length,total_questions:run.questions.length,
            feedback:state.feedback ? {question_id:state.feedback.questionId,correct:state.feedback.correct} : null,
            question:!state.feedback && question ? learnerQuestion(question) : null,
            accuracy:attemptAccuracy(state) });
    });
    return router;
}
