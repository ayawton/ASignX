// The server supplies a stable choice permutation for each attempt. Keep IDs
// intact: selection, feedback and grading must never depend on display position.
export function withChoiceOrder(question, optionIds) {
    if (!question || !optionIds?.length) return question
    const positions = new Map(optionIds.map((id, index) => [id, index]))
    return { ...question, options: [...question.options].sort((a, b) =>
        (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity)) }
}
