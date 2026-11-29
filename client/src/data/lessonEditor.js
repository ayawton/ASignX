// Symbols survive local object spreads but are omitted from JSON save payloads.
export const questionEditorKey = Symbol('questionEditorKey')
export const withQuestionEditorKey = question => ({ ...question, [questionEditorKey]: question[questionEditorKey] || question.id || crypto.randomUUID() })
export function lessonDraft(course, lesson) {
    if (!lesson) return { title: '', content: '', sort_order: Math.max(0, ...course.lessons.map(item => item.sort_order)) + 1, xp_reward: 10, exercises: [], sign_ids: [] }
    return { ...lesson, content: lesson.content || '', lesson_id: lesson.id, sign_ids: [...(lesson.sign_ids || [])], exercises: lesson.exercises.map(question => withQuestionEditorKey({ ...question, answer_type: ['watch_choice', 'video_choice'].includes(question.answer_type) ? 'choice' : question.answer_type, options: question.options.map(option => ({ ...option })) })) }
}

export function moveQuestionState(draft, errors, collapsed, index, offset) {
    const target = index + offset
    if (![-1,1].includes(offset) || index < 0 || target < 0 || index >= draft.exercises.length || target >= draft.exercises.length) return null
    const remap = value => value === index ? target : value === target ? index : value
    const exercises = [...draft.exercises]
    ;[exercises[index], exercises[target]] = [exercises[target], exercises[index]]
    return {
        draft: { ...draft, exercises },
        collapsed: collapsed.map(remap),
        errors: Object.fromEntries(Object.entries(errors).map(([key,value]) => [key.replace(/^exercises\.(\d+)(?=\.|$)/, (_,number) => `exercises.${remap(Number(number))}`),value])),
    }
}

export const lessonChanged = (draft, baseline) => Boolean(draft && JSON.stringify(draft) !== baseline)

export function lessonErrors(draft, supported) {
    const errors = {}
    if (!draft.title.trim()) errors.title = 'Enter a lesson title.'
    else if (draft.title.trim().length > 150) errors.title = 'Use at most 150 characters.'
    if (!Number.isInteger(draft.sort_order) || draft.sort_order < 1 || draft.sort_order > 2147483647) errors.sort_order = 'Enter a whole number of at least 1.'
    if (!Number.isInteger(draft.xp_reward) || draft.xp_reward < 0 || draft.xp_reward > 2147483647) errors.xp_reward = 'Enter a whole number of 0 or more.'
    if (draft.content.length > 6000) errors.content = 'Use at most 6,000 characters.'
    if (draft.exercises.length > 10) errors.exercises = 'Use at most 10 questions.'
    draft.exercises.forEach((question, index) => {
        const key = `exercises.${index}.`, type = question.answer_type || 'choice'
        const camera = ['recognition', 'fingerspelling'].includes(type)
        if (!question.prompt.trim()) errors[key + 'prompt'] = 'Enter the question text.'
        else if (question.prompt.length > 1000) errors[key + 'prompt'] = 'Use at most 1,000 characters.'
        if (type === 'recognition' && !draft.sign_ids.includes(question.sign_id)) errors[key + 'sign_id'] = 'Choose a sign linked to this lesson.'
        else if (type === 'watch_choice' && !question.sign_id) errors[key + 'sign_id'] = 'Choose a published library sign.'
        if (type === 'fingerspelling') {
            if (!/^[A-IK-Y]{1,20}$/.test(question.target_word || '')) errors[key + 'target_word'] = 'Use 1–20 letters without spaces, J or Z.'
            else if (supported && [...question.target_word].some(letter => !supported.includes(letter))) errors[key + 'target_word'] = 'Every letter must be supported by the running model.'
        }
        if (!camera) {
            if (question.options.length < 2 || question.options.length > 6) errors[key + 'options'] = 'Provide 2–6 answer choices.'
            else if (question.options.filter(option => option.is_correct).length !== 1) errors[key + 'options'] = 'Select exactly one correct answer.'
            const selected = new Set()
            question.options.forEach((option, choice) => {
                const field = key + `options.${choice}.`
                if (type === 'video_choice' || option.sign_id != null) {
                    if (!option.sign_id) errors[field + 'sign_id'] = 'Choose a published library sign.'
                    else if (selected.has(option.sign_id)) errors[field + 'sign_id'] = 'Choose a different sign for each answer.'
                    selected.add(option.sign_id)
                } else if (!option.option_text.trim()) errors[field + 'option_text'] = 'Enter this answer choice.'
                else if (option.option_text.length > 500) errors[field + 'option_text'] = 'Use at most 500 characters.'
            })
        }
    })
    return errors
}
