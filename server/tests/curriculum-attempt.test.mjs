import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startAttempt, submitAnswer, acknowledgeAnswer, attemptAccuracy } from '../dist/curriculumAttempt.js';

const event = (id, questionId, version, correct) => ({ submissionId: id, questionId, version, correct, payloadDigest: `digest-${id}` });
test('corrections persist, repeatedly cost hearts, and completion retains first accuracy', () => {
    let state = startAttempt(['a', 'b']);
    let hearts = 3;
    for (const answer of [event('1','a',0,false), event('2','b',1,true), event('3','a',2,false), event('4','a',3,true)]) {
        const result = submitAnswer(state, answer, hearts);
        hearts = result.hearts;
        state = JSON.parse(JSON.stringify(result.state));
        assert.throws(() => submitAnswer(state, event('other',state.queue[0],state.version,true), hearts), /stale_submission/);
        const retry = submitAnswer(state, answer, hearts);
        assert.equal(retry.hearts, hearts);
        assert.equal(retry.duplicate, true);
        state = acknowledgeAnswer(state, state.version);
    }
    assert.equal(hearts, 1);
    assert.equal(state.completed, true);
    assert.deepEqual(attemptAccuracy(state), { firstCorrect: 1, firstAnswered: 2, mistakes: 2, perfect: false });
});
test('zero hearts, stale versions and changed retry payloads do not mutate state', () => {
    const state = startAttempt(['a']);
    const answer = event('1','a',0,false);
    assert.throws(() => submitAnswer(state, answer, 0), /no_hearts/);
    assert.throws(() => submitAnswer(state, {...answer, version: 1}, 3), /stale_submission/);
    const result = submitAnswer(state, answer, 1);
    assert.deepEqual(result.state.queue, ['a']);
    assert.equal(result.state.completed, false);
    assert.throws(() => submitAnswer(result.state, {...answer, payloadDigest:'changed'}, 0), /submission_conflict/);
    assert.deepEqual(state.events, []);
});
