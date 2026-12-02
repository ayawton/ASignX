import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearFeedback, exercises, firstAccuracy, freshState, isCorrect, questions, regenerate, startRun, submit, types } from '../src/preview/model.js'

const now = 10000000
function answer(state, id, value, requestId) {
  const result = submit(state, id, value, requestId, state.runs[id].version, now)
  return clearFeedback(result, id)
}

test('wrong answers requeue, including repeated mistakes, until hearts run out', () => {
  let state = startRun(freshState(now), 'recognize', now)
  state = answer(state, 'recognize', 'wrong', 'a')
  assert.deepEqual(state.runs.recognize.queue, ['boolean', 'watch', 'choice'])
  state = answer(state, 'recognize', 'False', 'b')
  state = answer(state, 'recognize', 'HELLO', 'c')
  state = answer(state, 'recognize', 'wrong', 'd')
  assert.equal(state.hearts, 1)
  assert.deepEqual(state.runs.recognize.queue, ['choice'])
  state = answer(state, 'recognize', 'wrong', 'e')
  assert.equal(state.hearts, 0)
  assert.equal(state.runs.recognize.completed, false)
  assert.equal(state.runs.recognize.resolved.length, 2)
  assert.equal(submit(state, 'recognize', 'American Sign Language', 'f', state.runs.recognize.version, now), state)
})

test('network retry and stale concurrent answers do not repeat heart or queue mutations', () => {
  const start = startRun(freshState(now), 'recognize', now)
  const saved = submit(start, 'recognize', 'wrong', 'same-request', 0, now)
  assert.equal(submit(saved, 'recognize', 'wrong', 'same-request', 0, now), saved)
  const continued = clearFeedback(saved, 'recognize')
  assert.equal(submit(continued, 'recognize', 'False', 'stale-tab', 0, now), continued)
  assert.equal(continued.hearts, 2)
})

test('serialized attempts restore feedback, queue and correctness across browser reloads', () => {
  let state = startRun(freshState(now), 'recognize', now)
  state = submit(state, 'recognize', 'wrong', 'a', 0, now)
  const restored = JSON.parse(JSON.stringify(state))
  assert.deepEqual(startRun(restored, 'recognize', now), restored)
  assert.equal(restored.runs.recognize.feedback.correct, false)
  assert.deepEqual(restored.runs.recognize.queue, ['boolean', 'watch', 'choice'])
})

test('completion requires all questions resolved; corrections do not make a perfect attempt', () => {
  let state = startRun(freshState(now), 'recognize', now)
  state = answer(state, 'recognize', 'wrong', 'a')
  state = answer(state, 'recognize', 'False', 'b')
  state = answer(state, 'recognize', 'HELLO', 'c')
  assert.equal(state.runs.recognize.completed, false)
  state = answer(state, 'recognize', 'American Sign Language', 'd')
  assert.equal(state.runs.recognize.completed, true)
  assert.equal(firstAccuracy(state.runs.recognize), 67)
  assert.equal(state.xp, 9)
  const once = state
  state = answer(state, 'recognize', 'American Sign Language', 'd')
  assert.equal(state.xp, once.xp)
  state = startRun(state, 'recognize', now)
  for (const [index, qid] of exercises[0].questions.entries()) state = answer(state, 'recognize', questions.find(q => q.id === qid).answer, `replay-${index}`)
  assert.equal(state.runs.recognize.xp, 2)
  assert.equal(state.xp, 11)
})

test('heart restoration is capped, Practice is heart-free, and saved graded runs survive', () => {
  let state = { ...startRun(freshState(now), 'recognize', now), hearts: 0 }
  const graded = state.runs.recognize
  state = startRun(state, 'practice', now)
  state = answer(state, 'practice', 'wrong', 'a')
  assert.equal(state.hearts, 0)
  for (const [index, qid] of ['boolean', 'watch', 'choice'].entries()) state = answer(state, 'practice', questions.find(q => q.id === qid).answer, `practice-${index}`)
  assert.equal(state.hearts, 1)
  assert.equal(state.runs.practice.heartRestored, true)
  assert.deepEqual(state.runs.recognize, graded)
  assert.equal(state.xp, 0)
  assert.equal(regenerate({ ...state, hearts: 2 }, now + 7200000).hearts, 3)
})

test('sequence item identity handles repeated letters, and matching checks the whole set', () => {
  const sequence = questions.find(q => q.type === 'sequencing')
  assert.equal(isCorrect(sequence, ['h', 'e', 'l1', 'l2', 'o']), true)
  assert.equal(isCorrect(sequence, ['h', 'e', 'l1', 'l1', 'o']), false)
  assert.equal(isCorrect(questions.find(q => q.type === 'matching'), ['HELLO', 'PLEASE', 'THANK YOU']), true)
  assert.equal(isCorrect(questions.find(q => q.type === 'matching'), ['HELLO', 'PLEASE', 'HELLO']), false)
})

test('Practice at full hearts reports no restoration and does not exceed capacity', () => {
  let state = startRun(freshState(now), 'practice', now)
  for (const [index, qid] of ['choice', 'boolean', 'watch'].entries()) state = answer(state, 'practice', questions.find(q => q.id === qid).answer, `full-${index}`)
  assert.equal(state.hearts, 3)
  assert.equal(state.runs.practice.heartRestored, false)
  assert.equal(state.xp, 0)
})

test('lesson completion is saved on the last correct answer before Continue or navigation', () => {
  let state = { ...freshState(now), completed: ['intro', 'recognize', 'visual'] }
  state = startRun(state, 'sign', now)
  state = answer(state, 'sign', 'HELLO', 'camera')
  state = submit(state, 'sign', 'HELLO', 'word', state.runs.sign.version, now)
  assert.equal(state.runs.sign.completed, true)
  assert.equal(state.runs.sign.feedback.correct, true)
  assert.ok(state.completed.includes('abc'))
  assert.ok(JSON.parse(JSON.stringify(state)).completed.includes('abc'))
})

test('five interaction families retain comprehension choices and require sign media in matching/sequences', () => {
  assert.equal(Object.keys(types).length, 5)
  assert.equal(questions.some(q => q.type === 'text'), false)
  const comprehension = questions.find(q => q.id === 'choice')
  const boolean = questions.find(q => q.id === 'boolean')
  assert.equal(comprehension.optionMedia, 'text')
  assert.equal(boolean.type, 'choice')
  assert.equal(boolean.format, 'boolean')
  assert.deepEqual(boolean.options, ['True', 'False'])
  const image = questions.find(q => q.id === 'image'), video = questions.find(q => q.id === 'video')
  assert.equal(image.type, video.type)
  assert.equal(image.optionMedia, 'image')
  assert.equal(video.optionMedia, 'video')
  assert.equal(questions.find(q => q.id === 'watch').promptMedia, 'video')
  for (const q of questions.filter(q => q.type === 'matching')) assert.ok(['image', 'video'].includes(q.leftMedia))
  for (const q of questions.filter(q => q.type === 'sequencing')) assert.ok(q.itemMedia === 'video' || q.promptMedia === 'video')
})
