import { parseCourseText, ImportError } from './courseImport.js';
export type MediaRef = { kind: 'text' | 'video' | 'image'; value: string };
export type StructureQuestion = {
    type: 'multiple_choice' | 'matching' | 'sequencing' | 'camera' | 'fingerspelling'; variant: string; prompt: string; line: number; xp?: number;
    options: { media: MediaRef; correct: boolean }[]; video?: string | undefined; target?: string | undefined; pairs: { left: MediaRef; right: MediaRef }[]; items: MediaRef[]; order?: number[]; mode?: 'free_order' | 'signs_to_letters' | 'letters_to_signs'; references?: MediaRef[]
};
export type StructureExercise = { title: string; required: boolean; questions: StructureQuestion[]; line: number };
export type StructureLesson = { title: string; content: string; xp_reward: number; signs: string[]; exercises: StructureExercise[]; line: number };
export type StructureUnit = { title: string; lessons: StructureLesson[]; line: number };
export type StructurePlan = { title: string; description: string; units: StructureUnit[]; legacy: boolean };
const types: Record<string, StructureQuestion['type']> = { multiple_choice: 'multiple_choice', choice: 'multiple_choice', true_false: 'multiple_choice', boolean: 'multiple_choice', watch_choice: 'multiple_choice', video_choice: 'multiple_choice', matching: 'matching', sequencing: 'sequencing', camera: 'camera', recognition: 'camera', fingerspelling: 'fingerspelling' };

export function parseCourseStructure(input: unknown, mode: 'course' | 'units' = 'course'): StructurePlan {
    if (typeof input !== 'string' || !input.trim()) throw new ImportError('Paste a course structure or choose a text file.', 1);
    if (Buffer.byteLength(input, 'utf8') > 100000) throw new ImportError('Text must be at most 100 KB.', 1);
    const source = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!/^(Unit|Exercise):/mi.test(source)) {
        const old = parseCourseText(source, mode === 'units' ? 'lessons' : 'course');
        return { title: old.title, description: old.description, legacy: true, units: [{ title: 'Imported lessons', line: 1, lessons: old.lessons.map(l => ({ ...l, exercises: l.exercises.length ? [{ title: ('Practice ' + l.title).slice(0, 150), required: true, line: l.line, questions: l.exercises.map(q => ({ type: types[q.answer_type]!, variant: q.answer_type, prompt: q.prompt, line: q.line, options: q.options.map(o => ({ media: { kind: (o.video_label ? 'video' : 'text') as MediaRef['kind'], value: o.video_label ?? o.option_text }, correct: o.is_correct })), video: q.video, target: q.target, pairs: [], items: [] })) }] : [] })) }] };
    }
    const plan: StructurePlan = { title: '', description: '', units: [], legacy: false };
    let unit: StructureUnit | undefined, lesson: StructureLesson | undefined, exercise: StructureExercise | undefined, question: StructureQuestion | undefined;
    let fields = new Set<string>(), qFields = new Set<string>(), exerciseFields = new Set<string>(), courseFields = new Set<string>();
    let lessonCount = 0, exerciseCount = 0, questionCount = 0;
    const fail = (message: string, line: number): never => { throw new ImportError(message, line) };
    const bound = (s: string, max: number, label: string, line: number) => { if (!s.trim() || s.length > max) fail(`${label} needs 1–${max} characters.`, line); return s.trim(); };
    const number = (s: string, line: number) => { if (!/^\d+$/.test(s) || Number(s) > 2147483647) fail('XP must be a whole number from 0 to 2147483647.', line); return Number(s); };
    const media = (s: string, line: number, defaultVideo = false): MediaRef => { const m = /^(text|video|image):\s*(.*)$/i.exec(s); const kind = m ? m[1]!.toLowerCase() as MediaRef['kind'] : defaultVideo ? 'video' : 'text'; return { kind, value: bound(m ? m[2]! : s, kind === 'text' ? 1000 : 200, kind === 'text' ? 'Item text' : 'Sign label', line) }; };
    const lines = source.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const raw = lines[i]!, text = raw.trim(), line = i + 1; if (!text || text.startsWith('#')) continue;
        if (/^\s/.test(raw)) fail('Only multiline Description: or Content: blocks should be indented.', line);
        if (/^[*-] /.test(text)) {
            if (!question || question.type !== 'multiple_choice' || ['boolean', 'true_false'].includes(question.variant)) fail('Choices belong under a multiple-choice question.', line);
            if (question!.options.length >= 20) fail('Use at most 20 choices.', line);
            question!.options.push({ media: media(text.slice(2), line, question!.variant === 'video_choice'), correct: text[0] === '*' }); continue;
        }
        const match = /^([A-Za-z][A-Za-z _]*):\s*(.*)$/.exec(text); if (!match) fail('Use Field: value, * correct choice, or - other choice.', line);
        const key = match![1]!.toLowerCase().replaceAll('_', ' '); let value = match![2]!.trim();
        if (value === '|' && ['description', 'content'].includes(key)) {
            const block: string[] = [];
            while (i + 1 < lines.length && (!lines[i + 1]!.trim() || /^( {2}|\t)/.test(lines[i + 1]!))) { i++; block.push(lines[i]!.replace(/^( {2}|\t)/, '')); } value = block.join('\n').trim();
        }
        if (key === 'course') {
            if (mode === 'units') fail('Omit Course: when adding units to an existing course.', line);
            if (courseFields.has(key) || unit) fail('Course: belongs once before units.', line); courseFields.add(key); plan.title = bound(value, 150, 'Course title', line); continue;
        }
        if (key === 'description') {
            if (mode === 'units' || unit || !plan.title || courseFields.has(key)) fail('Description: belongs once under Course:.', line);
            if (value.length > 5000) fail('Description is limited to 5,000 characters.', line); courseFields.add(key); plan.description = value; continue;
        }
        if (key === 'unit') {
            if (mode === 'course' && !plan.title) fail('Start with Course:.', line);
            if (plan.units.length >= 25) fail('Import at most 25 units.', line);
            unit = { title: bound(value, 150, 'Unit title', line), lessons: [], line }; plan.units.push(unit); lesson = undefined; exercise = undefined; question = undefined; continue;
        }
        if (key === 'lesson') {
            if (!unit) fail('Add Unit: before Lesson:.', line); if (++lessonCount > 100) fail('Import at most 100 lessons.', line);
            lesson = { title: bound(value, 150, 'Lesson title', line), content: '', xp_reward: 10, signs: [], exercises: [], line }; unit!.lessons.push(lesson); exercise = undefined; question = undefined; fields = new Set(); continue;
        }
        if (key === 'exercise') {
            if (!lesson) fail('Add Lesson: before Exercise:.', line); if (++exerciseCount > 300) fail('Import at most 300 exercises.', line);
            exercise = { title: bound(value, 150, 'Exercise title', line), required: true, questions: [], line }; lesson!.exercises.push(exercise); question = undefined; exerciseFields = new Set(); continue;
        }
        if (key === 'required') {
            if (!exercise || question || exerciseFields.has(key) || !['true', 'false'].includes(value.toLowerCase())) fail('Required: true or false belongs once before the exercise questions.', line);
            exerciseFields.add(key); exercise!.required = value.toLowerCase() === 'true'; continue;
        }
        if (key === 'question') {
            if (!exercise) fail('Add Exercise: before Question:.', line); if (exercise!.questions.length >= 200 || ++questionCount > 1000) fail('Use at most 200 questions per exercise and 1,000 per import.', line);
            const separator = value.indexOf('|'), variant = value.slice(0, separator).trim().toLowerCase();
            if (separator < 0 || !types[variant]) fail('Use Question: multiple_choice, true_false, matching, sequencing, camera, or fingerspelling | prompt.', line);
            question = { type: types[variant]!, variant, prompt: bound(value.slice(separator + 1), 6000, 'Question prompt', line), line, options: [], pairs: [], items: [] }; exercise!.questions.push(question); qFields = new Set(); continue;
        }
        if (['content', 'signs', 'xp'].includes(key)) {
            if (!lesson || exercise || fields.has(key)) fail(`${key}: belongs once before this lesson's exercises.`, line); fields.add(key);
            if (key === 'content') lesson!.content = bound(value, 100000, 'Lesson material', line);
            if (key === 'xp') lesson!.xp_reward = number(value, line);
            if (key === 'signs') { const labels = value ? value.split(',').map(s => s.trim()) : []; if (labels.length > 50 || labels.some(s => !s || s.length > 100) || new Set(labels.map(s => s.toLowerCase())).size !== labels.length) fail('List at most 50 distinct sign labels.', line); lesson!.signs = labels; } continue;
        }
        if (!question) fail('Add Question: before question fields.', line);
        if (key === 'pair') {
            if (question!.type !== 'matching' || question!.pairs.length >= 20) fail('Pair: belongs under matching questions, with at most 20 pairs.', line);
            const at = value.indexOf('|'); if (at < 0) fail('Use Pair: video: SIGN LABEL | text: meaning.', line);
            const left = media(value.slice(0, at).trim(), line), right = media(value.slice(at + 1).trim(), line);
            if (left.kind !== 'video') fail('The left side of each matching pair must reference a sign video.', line);
            question!.pairs.push({ left, right }); continue;
        }
        if (key === 'item') {
            if (question!.type !== 'sequencing' || question!.items.length >= 20) fail('Item: belongs under sequencing questions, with at most 20 items.', line);
            question!.items.push(media(value, line)); continue;
        }
        if (key === 'reference') {
            if (question!.type !== 'sequencing' || (question!.references?.length ?? 0) >= 20) fail('Reference: belongs under aligned sequencing, with at most 20 references.', line);
            (question!.references ??= []).push(media(value, line)); continue;
        }
        if (!['video', 'target', 'answer', 'order', 'question xp', 'mode'].includes(key)) fail(`Unknown field ${match![1]}.`, line);
        if (qFields.has(key)) fail(`${key}: appears more than once in this question.`, line); qFields.add(key);
        if (key === 'question xp') { question!.xp = number(value, line); continue; }
        if (key === 'mode') {
            if (question!.type !== 'sequencing' || !['free_order', 'signs_to_letters', 'letters_to_signs'].includes(value)) fail('Use Mode: free_order, signs_to_letters, or letters_to_signs under sequencing.', line);
            question!.mode = value as NonNullable<StructureQuestion['mode']>; continue;
        }
        if (key === 'video') {
            if (!['multiple_choice', 'sequencing'].includes(question!.type)) fail('Video: belongs under choice or sequencing questions.', line);
            question!.video = bound(value, 100, 'Question video sign label', line); continue;
        }
        if (key === 'target') {
            if (!['camera', 'fingerspelling'].includes(question!.type) && question!.variant !== 'watch_choice') fail('Target: belongs under camera, fingerspelling, or watch_choice questions.', line);
            question!.target = bound(value, 100, 'Target', line); continue;
        }
        if (key === 'answer') {
            if (!['boolean', 'true_false'].includes(question!.variant) || !['true', 'false'].includes(value.toLowerCase())) fail('Use Answer: true or false under a true_false question.', line);
            question!.options = [{ media: { kind: 'text', value: 'True' }, correct: value.toLowerCase() === 'true' }, { media: { kind: 'text', value: 'False' }, correct: value.toLowerCase() === 'false' }]; continue;
        }
        if (key === 'order') {
            if (question!.type !== 'sequencing' || !/^\d+(\s*,\s*\d+)*$/.test(value)) fail('Use Order: 1, 2, ... under a sequencing question.', line);
            question!.order = value.split(',').map(Number);
        }
    }
    
    if (mode === 'course' && !plan.title) fail('Add Course: with a title.', 1);
    if (!plan.units.length) fail('Add at least one Unit:.', 1);
    for (const u of plan.units) {
        if (!u.lessons.length) fail(`Add a Lesson: to "${u.title}".`, u.line);
        for (const l of u.lessons) {
            if (!l.content) fail(`Add Content: for "${l.title}".`, l.line);
            const explicit = l.exercises.flatMap(e => e.questions).reduce((n, q) => n + (q.xp ?? 0), 0); if (explicit > l.xp_reward) fail('Question XP exceeds the lesson XP budget.', l.line);
            for (const e of l.exercises) {
                if (!e.questions.length) fail(`Add a Question: to "${e.title}". Omit Exercise: for reading-only lessons.`, e.line);
                for (const q of e.questions) {
                    if (q.type !== 'sequencing' && (q.options.some(o => o.media.kind === 'image') || q.pairs.some(p => p.left.kind === 'image' || p.right.kind === 'image'))) fail('Image references belong to aligned sequencing questions.', q.line);
                    if (q.type === 'multiple_choice' && (q.options.length < 2 || q.options.filter(o => o.correct).length !== 1)) fail('Use 2–20 choices and exactly one correct answer; true_false questions need Answer:.', q.line);
                    if (q.type === 'camera' && !q.target) fail('Camera questions need Target: with a published sign label.', q.line);
                    if (q.variant === 'watch_choice' && !q.target && !q.video) fail('watch_choice questions need Video: or Target:.', q.line);
                    if (q.type === 'fingerspelling') { q.target = q.target?.toUpperCase(); if (!q.target || !/^[A-IK-Y]{1,20}$/.test(q.target)) fail('Fingerspelling uses 1–20 letters excluding J and Z.', q.line); }
                    if (q.type === 'matching' && q.pairs.length < 2) fail('Matching needs at least two Pair: entries.', q.line);
                    if (q.type === 'sequencing') {
                        if (q.items.length < 2 || !q.order || q.order.length !== q.items.length || new Set(q.order).size !== q.items.length || q.order.some(n => n < 1 || n > q.items.length)) fail('Sequencing needs 2–20 items and an Order: containing each item number once.', q.line);
                        if (q.mode === 'signs_to_letters' || q.mode === 'letters_to_signs') {
                            if (q.references?.length !== q.items.length) fail('Aligned sequencing needs one Reference: for each Item:.', q.line);
                            const letters = q.mode === 'signs_to_letters' ? q.items : q.references!, signs = q.mode === 'signs_to_letters' ? q.references! : q.items;
                            if (letters.some(i => i.kind !== 'text' || !/^[A-Z]$/i.test(i.value)) || signs.some(i => !['video', 'image'].includes(i.kind))) fail('Use one-letter text tiles opposite sign image/video references.', q.line);
                        } else {
                            if (q.references?.length || q.items.some(i => i.kind === 'image')) fail('References and image items need an aligned sequencing Mode:.', q.line);
                            if (!q.video && q.items.some(i => i.kind !== 'video')) fail('Sequencing needs Video: for watched letters, or a video for every item.', q.line);
                        }
                    }
                }
            }
        }
    }
    return plan;
}

