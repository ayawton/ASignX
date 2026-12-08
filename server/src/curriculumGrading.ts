/** Private revision contracts. Never serialize these directly to a learner. */
export type SequenceItem={id:string;label:string;videoPath?:string|null;imagePath?:string|null;imageId?:string|null};
export type CurriculumQuestion = {
    id: string; prompt: string; xpValue?: number; promptVideoPath?:string|null;
    items?:SequenceItem[];
} & (
    { type: 'multiple_choice'; options: { id: string; text: string; videoPath?:string|null; signId?:string|null;imagePath?:string|null;imageId?:string|null }[]; correctOptionId: string }
    | { type: 'matching'; pairs: { left: string; right: string }[] }
    | { type: 'sequencing'; orderedItemIds: string[]; mode?:'free_order'|'signs_to_letters'|'letters_to_signs';references?:SequenceItem[] }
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
        if(question.mode==='signs_to_letters'||question.mode==='letters_to_signs'){
            const labels=new Map(question.items?.map(i=>[i.id,i.label]));
            // Repeated letters are interchangeable tiles. Compare the visible sequence,
            // not each tile's unique ID or its position in the authoring order.
            const references=question.references;
            return !!references && references.length===items.length
                && items.every((item,index)=>labels.has(item)&&labels.get(item)===references[index]!.label);
        }
        const byId=new Map(question.items?.map(item=>[item.id,item]));
        const equivalent=(left:string,right:string)=>{
            if(left===right)return true;
            const a=byId.get(left),b=byId.get(right);
            if(!a||!b)return false;
            // Video tiles have neutral learner labels (Video 1, Video 2). The
            // source video, rather than that label or the tile ID, identifies
            // repeated signs in a free-order question.
            if(a.videoPath||b.videoPath)return !!a.videoPath&&a.videoPath===b.videoPath;
            if(a.imagePath||b.imagePath)return !!a.imagePath&&a.imagePath===b.imagePath;
            return a.label===b.label;
        };
        return items.every((item,index)=>equivalent(item,question.orderedItemIds[index]!));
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
    if(question.type==='sequencing') {
        if(question.mode==='signs_to_letters'||question.mode==='letters_to_signs'){
            const media=(i:SequenceItem,label:string)=>({id:i.id,label,videoPath:i.videoPath??null,imagePath:i.imagePath??null});
            const bank=[...(question.items??[])].sort((a,b)=>a.id.localeCompare(b.id));
            return {...base,mode:question.mode,items:bank.map((i,index)=>media(i,question.mode==='letters_to_signs'?`Sign ${index+1}`:i.label)),
                references:(question.references??[]).map((i,index)=>media(i,question.mode==='signs_to_letters'?`Sign ${index+1}`:i.label)),itemIds:bank.map(i=>i.id)};
        }
        return { ...base,items, itemIds: [...question.orderedItemIds].sort() };
    }
    throw new Error('invalid_question');
}
