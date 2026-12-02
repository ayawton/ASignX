import type { CurriculumAttempt, AnswerEvent } from './curriculumAttempt.js';

export interface LegacyRunQuestion {
    id: string;
    xpValue: number;
    answer: null | { id: string; correct: boolean; payloadDigest: string };
}

/** Import committed history without charging hearts or emitting rewards.
 * Completed legacy runs keep their historical completion, even with mistakes.
 * Active runs resolve saved correct answers and append saved mistakes at the tail.
 */
export function importLegacyRun(questions: LegacyRunQuestion[], completed: boolean) {
    if (new Set(questions.map(q => q.id)).size !== questions.length
        || questions.some(q => !q.id || !Number.isSafeInteger(q.xpValue) || q.xpValue < 0))
        throw new Error('invalid_legacy_questions');
    const events: AnswerEvent[] = questions.flatMap(q => q.answer ? [{
        submissionId: q.answer.id, questionId: q.id, payloadDigest: q.answer.payloadDigest,
        correct: q.answer.correct, version: -1,
    }] : []);
    if (new Set(events.map(e => e.submissionId)).size !== events.length) throw new Error('duplicate_legacy_answer');
    // A material-only run is handled through the material completion path.
    if (!questions.length) throw new Error('material_only_run');
    const resolved = questions.filter(q => q.answer?.correct).map(q => q.id);
    const queue = completed ? [] : [
        ...questions.filter(q => !q.answer).map(q => q.id),
        ...questions.filter(q => q.answer && !q.answer.correct).map(q => q.id),
    ];
    if (!completed && !queue.length) throw new Error('unfinalized_legacy_run');
    const state: CurriculumAttempt = { queue, resolved, version: 0, feedback: null, events, completed };
    return { state, frozenQuestionXp: questions.map(q => ({ questionId: q.id, amount: q.xpValue })),
        legacyCompletion: completed };
}
