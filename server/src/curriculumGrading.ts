/** Private revision contracts. Never serialize these directly to a learner. */
export type CurriculumQuestion = {
    id: string; prompt: string; xpValue?: number; promptVideoPath?:string|null;
    items?:{id:string;label:string;videoPath?:string|null}[];
} & (
    { type: 'multiple_choice'; options: { id: string; text: string; videoPath?:string|null; signId?:string|null;imagePath?:string|null;imageId?:string|null }[]; correctOptionId: string }
    | { type: 'matching'; pairs: { left: string; right: string }[] }
    | { type: 'sequencing'; orderedItemIds: string[] }
    | { type: 'camera' | 'fingerspelling'; target: string }
);
function record(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function gradeCurriculumAnswer(question: CurriculumQuestion, payload: unknown): boolean {
    if (!record(payload)) throw new Error('invalid_answer');
    if (question.type==='camera' || question.type==='fingerspelling') throw new Error('trusted_evidence_required');
    if (question.type === 'multiple_choice') {
        if (Object.keys(payload).length !== 1 || typeof payload.selectedOptionId !== 'string'
            || !question.options.some(option => option.id === payload.selectedOptionId)) throw new Error('invalid_answer');
        return payload.selectedOptionId === question.correctOptionId;
    }
    if (question.type === 'sequencing') {
        const items = payload.orderedItemIds;
        if (Object.keys(payload).length !== 1 || !Array.isArray(items) || items.length !== question.orderedItemIds.length
            || new Set(items).size !== items.length || items.some(item => !question.orderedItemIds.includes(item))) throw new Error('invalid_answer');
        return items.every((item, index) => item === question.orderedItemIds[index]);
    }
    if(question.type!=='matching') throw new Error('invalid_answer');
    const pairs = payload.pairs;
    if (Object.keys(payload).length !== 1 || !Array.isArray(pairs) || pairs.length !== question.pairs.length
        || pairs.some(pair => !record(pair) || Object.keys(pair).length !== 2
            || !question.pairs.some(key => key.left === pair.left) || !question.pairs.some(key => key.right === pair.right))
        || new Set(pairs.map(pair => pair.left)).size !== pairs.length || new Set(pairs.map(pair => pair.right)).size !== pairs.length)
        throw new Error('invalid_answer');
    return pairs.every(pair => question.pairs.some(key => key.left === pair.left && key.right === pair.right));
}

export function learnerQuestion(question: CurriculumQuestion) {
    const base = { id: question.id, type: question.type, prompt: question.prompt,videoPath:question.promptVideoPath??null };
    if(question.type==='camera' || question.type==='fingerspelling') return {...base,target:question.target};
    if (question.type === 'multiple_choice') return { ...base, options: question.options.map(({ id, text,videoPath,signId,imagePath }) => ({ id, text,videoPath:videoPath??null,signId:signId??null,imagePath:imagePath??null })) };
    const items=question.items?.map(({id,label,videoPath})=>({id,label,videoPath:videoPath??null}))??[];
    if (question.type === 'matching') return { ...base,items, leftIds: question.pairs.map(pair => pair.left), rightIds: question.pairs.map(pair => pair.right).sort() };
    if(question.type==='sequencing') return { ...base,items, itemIds: [...question.orderedItemIds].sort() };
    throw new Error('invalid_question');
}
