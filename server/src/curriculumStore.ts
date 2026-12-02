import { createHash } from 'node:crypto';
import type { TransactionSql } from 'postgres';
import { submitAnswer, acknowledgeAnswer, startAttempt } from './curriculumAttempt.js';
import type { CurriculumAttempt } from './curriculumAttempt.js';
import { gradeCurriculumAnswer } from './curriculumGrading.js';
import type { CurriculumQuestion } from './curriculumGrading.js';
import { unlockCurriculumSession, preserveNextUnlocks } from './curriculumProgression.js';
import { validateCurriculumRevision } from './curriculumValidation.js';
import { recordCurriculumLessonCompletion } from './curriculumCompletion.js';

export async function startCurriculumRun(tx: TransactionSql<{}>, userId: string,
    sessionId: string, startId: string,
    lockHearts: (tx: TransactionSql<{}>, user: string) => Promise<{ hearts: number }>,
    verifyTargets?: (questions:CurriculumQuestion[])=>Promise<void>) {
    const hearts = await lockHearts(tx,userId);
    // Serialize starts for the same enrollment before checking the active-run index.
    const [access] = await tx`select e.id as enrollment_id from curriculum_sessions s
        join units u on u.id=s.unit_id join lessons l on l.id=s.lesson_id
        join courses c on c.id=l.course_id join enrollments e on e.course_id=c.id
        where s.id=${sessionId} and e.user_id=${userId} and u.course_id=c.id
        and s.published and u.published and l.is_published and c.is_published
        for update of e for share of s,u,l,c`;
    if (!access) throw new Error('session_unavailable');
    const [retry] = await tx`select id,enrollment_id,session_id,state from curriculum_runs where id=${startId}`;
    if (retry) {
        if (retry.enrollment_id!==access.enrollment_id || retry.session_id!==sessionId) throw new Error('start_conflict');
        return {id:retry.id,state:retry.state as CurriculumAttempt,hearts:hearts.hearts,resumed:true};
    }
    const [active] = await tx`select id,state from curriculum_runs
        where enrollment_id=${access.enrollment_id} and session_id=${sessionId} and completed_at is null for update`;
    if (active) return {id:active.id,state:active.state as CurriculumAttempt,hearts:hearts.hearts,resumed:true};
    if (!hearts.hearts) throw new Error('no_hearts');
    await unlockCurriculumSession(tx,access.enrollment_id,sessionId);
    const [revision] = await tx`select id,questions from curriculum_revisions where session_id=${sessionId}
        order by revision desc limit 1`;
    if (!revision) throw new Error('revision_unavailable');
    const questions = revision.questions as CurriculumQuestion[];
    validateCurriculumRevision(questions);
    if (questions.some(q=>!['multiple_choice','matching','sequencing','camera','fingerspelling'].includes(q.type))) throw new Error('unsupported_revision');
    if(questions.some(q=>q.type==='camera'||q.type==='fingerspelling')) {
        if(!verifyTargets) throw new Error('unsupported_revision');
        await verifyTargets(questions);
    }
    const state=startAttempt(questions.map(q=>q.id));
    const [prior]=await tx`select id from curriculum_runs where enrollment_id=${access.enrollment_id}
        and session_id=${sessionId} and completed_at is not null limit 1`;
    state.replay=Boolean(prior);
    if (questions.some(q=>!Number.isSafeInteger(q.xpValue??0) || (q.xpValue??0)<0)) throw new Error('invalid_reward_schedule');
    await tx`insert into curriculum_runs(id,enrollment_id,session_id,revision_id,state)
        values(${startId},${access.enrollment_id},${sessionId},${revision.id},${JSON.stringify(state)}::text::jsonb)`;
    return {id:startId,state,hearts:hearts.hearts,resumed:false};
}

// Internal persistence seam; not mounted until legacy mapping, rewards and
// recognition evidence are integrated. Caller supplies one native transaction.
export async function saveCurriculumAnswer(tx: TransactionSql<{}>, userId: string,
    input: { runId: string; submissionId: string; questionId: string; version: number; payload: unknown },
    lockHearts: (tx: TransactionSql<{}>, user: string) => Promise<{ hearts: number }>,
    verifyEvidence?: (question:CurriculumQuestion,evidenceId:string)=>boolean) {
    // Same lock order for all submissions: learner heart account, then run.
    const account = await lockHearts(tx, userId);
    const [run] = await tx`select r.state,r.enrollment_id,s.lesson_id, v.questions from curriculum_runs r
        join enrollments e on e.id=r.enrollment_id
        join curriculum_sessions s on s.id=r.session_id
        join units u on u.id=s.unit_id
        join lessons l on l.id=s.lesson_id join courses c on c.id=l.course_id
        join curriculum_revisions v on v.id=r.revision_id and v.session_id=s.id
        where r.id=${input.runId} and e.user_id=${userId} and e.course_id=c.id
        and u.course_id=c.id and s.published and u.published and l.is_published and c.is_published
        for update of r`;
    if (!run) throw new Error('run_unavailable');
    const questions = run.questions as CurriculumQuestion[];
    const question = questions.find(item => item.id === input.questionId);
    if (!question) throw new Error('invalid_question');
    const camera=question.type==='camera'||question.type==='fingerspelling';
    const evidenceId=camera && input.payload && typeof input.payload==='object' && !Array.isArray(input.payload)
        && Object.keys(input.payload).length===1 ? (input.payload as {evidenceId?:unknown}).evidenceId : undefined;
    if(camera && (typeof evidenceId!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(evidenceId))) throw new Error('invalid_evidence');
    const ordinaryCorrect=camera?undefined:gradeCurriculumAnswer(question,input.payload);
    // Canonical per-type payloads eliminate object-key-order differences on retry.
    const canonical = camera ? {evidenceId} : question.type === 'multiple_choice'
        ? { selectedOptionId: (input.payload as { selectedOptionId: string }).selectedOptionId }
        : question.type === 'sequencing'
            ? { orderedItemIds: (input.payload as { orderedItemIds: string[] }).orderedItemIds }
            : { pairs: [...(input.payload as { pairs: { left: string; right: string }[] }).pairs].sort((a,b)=>a.left.localeCompare(b.left)) };
    const payloadDigest = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
    const prior=(run.state as CurriculumAttempt).events.find(e=>e.submissionId===input.submissionId);
    // A committed camera retry survives expiry/restart of its unsubmitted capture.
    const correct=camera ? prior?.correct ?? (verifyEvidence ? verifyEvidence(question,evidenceId as string)
        : (()=>{throw new Error('trusted_evidence_required');})()) : ordinaryCorrect!;
    const result = submitAnswer(run.state as CurriculumAttempt, {
        submissionId: input.submissionId, questionId: input.questionId, version: input.version, payloadDigest, correct,
    }, account.hearts);
    if (!result.duplicate) {
        if (!correct) await tx`update learner_hearts set
            regenerated_at=case when hearts=3 then now() else regenerated_at end,
            hearts=hearts-1 where user_id=${userId}`;
        await tx`update curriculum_runs set state=${JSON.stringify(result.state)}::text::jsonb,
            completed_at=case when ${result.state.completed} then coalesce(completed_at,now()) else completed_at end
            where id=${input.runId}`;
        if (result.state.completed) {
            await finalizeCurriculumXp(tx,input.runId,run.enrollment_id,run.lesson_id,questions,Boolean(result.state.replay));
            const [identity]=await tx`select session_id from curriculum_runs where id=${input.runId}`;
            await preserveNextUnlocks(tx,run.enrollment_id,identity!.session_id);
            await recordCurriculumLessonCompletion(tx,run.enrollment_id,run.lesson_id);
        }
    }
    return result;
}

async function finalizeCurriculumXp(tx:TransactionSql<{}>,runId:string,enrollmentId:string,lessonId:string,
    questions:CurriculumQuestion[],replay:boolean) {
    if (replay) {
        const amount=Math.floor(questions.reduce((sum,q)=>sum+(q.xpValue??0),0)*0.25);
        await tx`insert into xp_awards(enrollment_id,lesson_id,curriculum_run_id,source,amount)
            values(${enrollmentId},${lessonId},${runId},'curriculum_replay',${amount}) on conflict do nothing`;
    } else for (const q of questions) {
        // Stable identity bridges prior first claims, including zero-value claims.
        await tx`insert into xp_awards(enrollment_id,lesson_id,curriculum_run_id,question_identity,source,amount)
            select ${enrollmentId},${lessonId},${runId},${q.id},'curriculum_first',${q.xpValue??0}
            where not exists(select 1 from xp_awards where enrollment_id=${enrollmentId}
                and exercise_id::text=${q.id} and source in ('claim','first_question')) on conflict do nothing`;
    }
}

export async function acknowledgeCurriculumAnswer(tx: TransactionSql<{}>, userId: string, runId: string, version: number) {
    const [run] = await tx`select r.state from curriculum_runs r join enrollments e on e.id=r.enrollment_id
        where r.id=${runId} and e.user_id=${userId} for update of r`;
    if (!run) throw new Error('run_unavailable');
    const state = acknowledgeAnswer(run.state as CurriculumAttempt, version);
    await tx`update curriculum_runs set state=${JSON.stringify(state)}::text::jsonb where id=${runId}`;
    return state;
}
