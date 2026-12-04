// A new fixture revision leaves the original preview's browser data untouched.
// It cannot reinterpret old typed-question answers as responses to new sign media.
export const storageKey = 'asignx:curriculum-design-preview:v2'
export const types = {
  choice: 'Choose an answer', matching: 'Match signs and meanings', sequencing: 'Arrange a sequence',
  camera: 'Perform a sign', fingerspelling: 'Fingerspell a word',
}
export const questionLabel = q => q.label || types[q.type]
const letters = () => [{ id: 'o', text: 'O' }, { id: 'l2', text: 'L' }, { id: 'h', text: 'H' }, { id: 'e', text: 'E' }, { id: 'l1', text: 'L' }]
export const questions = [
  { id: 'choice', type: 'choice', label: 'Text multiple choice', format: 'multiple', optionMedia: 'text', prompt: 'What does ASL stand for?', options: ['American Sign Language', 'American Spoken Language', 'Alphabet Sign Learning'], answer: 'American Sign Language', explanation: 'ASL stands for American Sign Language.' },
  { id: 'boolean', type: 'choice', label: 'True / false', format: 'boolean', optionMedia: 'text', prompt: 'Fingerspelling a word and performing its ASL sign are the same activity.', options: ['True', 'False'], answer: 'False', explanation: 'Fingerspelling uses a sequence of letters. A lexical ASL sign represents the word or concept.' },
  { id: 'watch', type: 'choice', label: 'Watch and choose a meaning', format: 'multiple', optionMedia: 'text', promptMedia: 'video', mediaLabel: 'HELLO demonstration', prompt: 'Watch the sign. What does it mean?', options: ['HELLO', 'PLEASE', 'THANK YOU'], answer: 'HELLO', explanation: 'The demonstration represents HELLO. Use the whole movement to identify the sign.' },
  { id: 'image', type: 'choice', label: 'Choose a sign image', format: 'multiple', optionMedia: 'image', prompt: 'Choose the demonstration of A.', options: ['A', 'B', 'C'], answer: 'A', explanation: 'This sample uses labelled media slots. Approved sign images will replace them.' },
  { id: 'video', type: 'choice', label: 'Choose a sign video', format: 'multiple', optionMedia: 'video', prompt: 'Choose the demonstration of PLEASE.', options: ['HELLO', 'PLEASE', 'THANK YOU'], answer: 'PLEASE', explanation: 'Observe the complete sign demonstration before choosing.' },
  { id: 'matching', type: 'matching', label: 'Match sign videos to meanings', leftMedia: 'video', prompt: 'Match each sign to its meaning.', left: ['HELLO', 'PLEASE', 'THANK YOU'], right: ['PLEASE', 'THANK YOU', 'HELLO'], answer: ['HELLO', 'PLEASE', 'THANK YOU'], explanation: 'Match the demonstrated signs with HELLO, PLEASE and THANK YOU.' },
  { id: 'sequencing', type: 'sequencing', label: 'Arrange fingerspelling videos', itemMedia: 'video', prompt: 'Fingerspell HELLO with videos.', items: letters(), answer: 'HELLO', explanation: 'The letter demonstrations must form H, E, L, L, O. Each L has its own tile.' },
  { id: 'sequence-letters', type: 'sequencing', label: 'Watch and arrange letter tiles', itemMedia: 'text', promptMedia: 'video', mediaLabel: 'HELLO fingerspelling demonstration', prompt: 'Arrange the fingerspelled word.', items: letters(), answer: 'HELLO', explanation: 'The demonstration spells H, E, L, L, O. Fingerspelling is different from the lexical sign HELLO.' },
  { id: 'camera', type: 'camera', prompt: 'Show the ASL sign for HELLO.', answer: 'HELLO', explanation: 'Keep your hand and the full movement in view.', target: 'HELLO' },
  { id: 'fingerspelling', type: 'fingerspelling', prompt: 'Fingerspell HELLO.', answer: 'HELLO', explanation: 'Release your hand briefly between the two Ls so each letter can be captured.', target: 'HELLO' },
]
export const exercises = [
  { id: 'recognize', title: 'Recognize and recall', description: 'Check your understanding and recognize a signed meaning.', questions: ['choice', 'boolean', 'watch'], xp: 9 },
  { id: 'visual', title: 'Make the connections', description: 'Choose sign media, match meanings and follow fingerspelling.', questions: ['image', 'video', 'matching', 'sequencing', 'sequence-letters'], xp: 12 },
  { id: 'sign', title: 'Put it into practice', description: 'Practice signing and spelling with your camera.', questions: ['camera', 'fingerspelling'], xp: 9 },
  { id: 'mixed', title: 'Letters A–C challenge', description: 'Try every interaction in one sample session.', questions: questions.map(q => q.id), optional: true },
  { id: 'practice', title: 'Restore a heart', description: 'Answer three practice questions correctly.', questions: ['choice', 'boolean', 'watch'], practice: true },
  ...questions.map(q => ({ id: `type-${q.id}`, title: questionLabel(q), description: 'Interaction design sample.', questions: [q.id], sample: true })),
]
export const initialOutline = [
  { id: 'foundations', title: 'Alphabet foundations', lessons: [
    { id: 'intro', title: 'Getting ready to sign', materialOnly: true, exercises: [] },
    { id: 'abc', title: 'Letters A–C', exercises: exercises.slice(0, 4).map(e => ({ ...e, questions: e.questions.map(id => ({ ...questions.find(q => q.id === id) })) })) },
    { id: 'def', title: 'Letters D–F', exercises: [] },
  ] },
  { id: 'building', title: 'Building your alphabet skills', lessons: [{ id: 'ghi', title: 'Letters G–I', exercises: [] }] },
]
export function freshState(now = Date.now()) {
  return { version: 1, hearts: 3, regeneratedAt: now, runs: {}, completed: ['intro'], xp: 0, role: 'learner' }
}
export function regenerate(state, now = Date.now()) {
  const elapsed = Math.max(0, Math.floor((now - state.regeneratedAt) / 1800000))
  if (!elapsed || state.hearts === 3) return state
  const hearts = Math.min(3, state.hearts + elapsed)
  return { ...state, hearts, regeneratedAt: hearts === 3 ? now : state.regeneratedAt + elapsed * 1800000 }
}
export function startRun(state, exerciseId, now = Date.now()) {
  state = regenerate(state, now)
  const exercise = exercises.find(e => e.id === exerciseId)
  if (!exercise || state.runs[exerciseId] && !state.runs[exerciseId].completed) return state
  const previous = state.runs[exerciseId]
  const run = { id: `${exerciseId}:${(previous?.number || 0) + 1}`, number: (previous?.number || 0) + 1, queue: [...exercise.questions], resolved: [], responses: [], feedback: null, version: 0, completed: false, replay: state.completed.includes(exerciseId), xp: 0 }
  return { ...state, runs: { ...state.runs, [exerciseId]: run } }
}
export function isCorrect(question, value) {
  if (question.type === 'matching') return Array.isArray(value) && JSON.stringify(value) === JSON.stringify(question.answer)
  if (question.type === 'sequencing') return Array.isArray(value) && value.length === question.items.length && new Set(value).size === value.length && value.map(id => question.items.find(item => item.id === id)?.text || '').join('') === question.answer
  return value === question.answer
}
export function submit(state, exerciseId, value, submissionId, expectedVersion, now = Date.now()) {
  state = regenerate(state, now)
  const run = state.runs[exerciseId]
  const exercise = exercises.find(e => e.id === exerciseId)
  if (!run || !exercise || run.completed || run.feedback || run.version !== expectedVersion || run.responses.some(r => r.id === submissionId) || !exercise.practice && state.hearts === 0) return state
  const question = questions.find(q => q.id === run.queue[0])
  const correct = isCorrect(question, value)
  const queue = [...run.queue.slice(1), ...correct ? [] : [question.id]]
  const responses = [...run.responses, { id: submissionId, questionId: question.id, correct, value }]
  const resolved = [...run.resolved, ...correct ? [question.id] : []]
  const completed = queue.length === 0
  // Proposed sample rewards only. No server XP or account state is touched.
  const earned = completed && !exercise.practice && !exercise.sample ? run.replay ? Math.floor((exercise.xp || 0) * .25) : exercise.xp || 0 : 0
  const hearts = exercise.practice ? completed ? Math.min(3, state.hearts + 1) : state.hearts : correct ? state.hearts : Math.max(0, state.hearts - 1)
  const next = { ...run, queue, resolved, responses, version: run.version + 1, completed, xp: earned, heartRestored: exercise.practice && completed && state.hearts < 3, feedback: { correct, questionId: question.id } }
  const completions = completed && !state.completed.includes(exerciseId) ? [...state.completed, exerciseId] : state.completed
  const lessonComplete = ['recognize', 'visual', 'sign'].every(id => completions.includes(id))
  return { ...state, hearts, regeneratedAt: state.hearts === 3 && hearts < 3 || exercise.practice && completed && hearts === 3 ? now : state.regeneratedAt, xp: state.xp + earned, completed: lessonComplete && !completions.includes('abc') ? [...completions, 'abc'] : completions, runs: { ...state.runs, [exerciseId]: next } }
}
export function clearFeedback(state, exerciseId) {
  const run = state.runs[exerciseId]
  return run ? { ...state, runs: { ...state.runs, [exerciseId]: { ...run, feedback: null } } } : state
}
export function firstAccuracy(run) {
  const seen = new Set()
  const first = run.responses.filter(r => { if (seen.has(r.questionId)) return false; seen.add(r.questionId); return true })
  return first.length ? Math.round(first.filter(r => r.correct).length / first.length * 100) : 0
}

export function answerReady(q, value) {
  if (q.type === 'sequencing') return true
  if (q.type === 'matching') return value?.length === q.left.length && value.every(Boolean)
  return typeof value === 'string' && value.trim().length > 0
}
