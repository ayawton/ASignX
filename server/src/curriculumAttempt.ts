/** Server-side transition contract. Call only after ownership, pinned-key grading,
 * and heart regeneration, inside the same transaction that locks run + hearts.
 * Never send the event history as the learner's current-question payload.
 */
export interface AnswerEvent {
    submissionId: string;
    questionId: string;
    version: number;
    payloadDigest: string;
    correct: boolean;
}
export interface CurriculumAttempt {
    replay?: boolean;
    queue: string[];
    resolved: string[];
    version: number;
    feedback: AnswerEvent | null;
    events: AnswerEvent[];
    completed: boolean;
}
export function startAttempt(questionIds: string[]): CurriculumAttempt {
    if (!questionIds.length || questionIds.some(id => !id) || new Set(questionIds).size !== questionIds.length)
        throw new Error('invalid_questions');
    return { queue: [...questionIds], resolved: [], version: 0, feedback: null, events: [], completed: false };
}
export function submitAnswer(state: CurriculumAttempt, event: AnswerEvent, hearts: number) {
    if (!Number.isInteger(hearts) || hearts < 0 || hearts > 3) throw new Error('invalid_hearts');
    const previous = state.events.find(item => item.submissionId === event.submissionId);
    if (previous) {
        if (previous.questionId !== event.questionId || previous.version !== event.version || previous.payloadDigest !== event.payloadDigest)
            throw new Error('submission_conflict');
        return { state, hearts, duplicate: true, outcome: previous };
    }
    if (!event.submissionId || !event.payloadDigest) throw new Error('invalid_submission');
    if (state.completed || state.feedback || state.version !== event.version || state.queue[0] !== event.questionId)
        throw new Error('stale_submission');
    if (!hearts) throw new Error('no_hearts');
    const queue = state.queue.slice(1);
    if (!event.correct) queue.push(event.questionId);
    const saved = { ...event };
    return {
        state: { ...state, queue, resolved: event.correct ? [...state.resolved, event.questionId] : [...state.resolved],
            version: state.version + 1, feedback: saved, events: [...state.events, saved], completed: queue.length === 0 },
        hearts: hearts - (event.correct ? 0 : 1), duplicate: false, outcome: saved,
    };
}
export function acknowledgeAnswer(state: CurriculumAttempt, expectedVersion: number): CurriculumAttempt {
    if (expectedVersion !== state.version) throw new Error('stale_submission');
    return { ...state, feedback: null };
}
export function attemptAccuracy(state: CurriculumAttempt) {
    const first = new Map<string, boolean>();
    for (const event of state.events) if (!first.has(event.questionId)) first.set(event.questionId, event.correct);
    return { firstCorrect: [...first.values()].filter(Boolean).length, firstAnswered: first.size,
        mistakes: state.events.filter(event => !event.correct).length,
        perfect: state.completed && state.events.every(event => event.correct) };
}
