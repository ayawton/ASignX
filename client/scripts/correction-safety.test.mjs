import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createWasmSyntaxEngine } from '../src/recognition/nlp/wasmSyntaxEngine.js'
import { guardSentenceCorrection } from '../src/recognition/nlp/correctionSafety.js'
import { initialWordState, wordComposer } from '../src/recognition/wordComposer.js'

for (const label of ['NO', 'YES']) {
 let state = wordComposer(initialWordState, { type: 'letters', letters: [...'ALL'].map(label => ({ label })), at: 1000 })
 const interrupted = wordComposer(state, { type: 'sign', label, confidence: 0.999, at: 5000 })
 assert.equal(interrupted, state, `${label} cannot split active spelling even after the cooldown`)
 state = wordComposer(interrupted, { type: 'letters', letters: [...'OWED'].map(label => ({ label })), at: 5100 })
 assert.equal(state.pending, 'ALLOWED')
 state = wordComposer(state, { type: 'finish', revision: state.revision })
 state = wordComposer(state, { type: 'sign', label, confidence: 0.99, at: 8000 })
 assert.equal(state.sentenceWords.at(-1).text, label, 'Intentional signs remain available after a word boundary')
}

const engine = await createWasmSyntaxEngine({
 unigrams: readFileSync(new URL('../public/dictionary/english-frequency.txt', import.meta.url), 'utf8'),
 bigrams: readFileSync(new URL('../public/dictionary/english-bigrams.txt', import.meta.url), 'utf8'),
 wasmBytes: readFileSync(new URL('../src/recognition/nlp/wasm/nlp_wasm_bg.wasm', import.meta.url)),
})
try {
 for (const raw of ['NO YELLOW NOALL OWED', 'YES YELLOW YESALL OWED']) {
  const groups = raw.split(' ').map(text => ({ text, detected: text }))
  const result = guardSentenceCorrection(engine.syntaxSentence(raw, raw, groups), raw, groups)
  const best = result.suggestions[0]
  const automaticOutput = best && !best.uncertain ? best.text : raw
  assert.equal(automaticOutput.replaceAll(' ', ''), raw.replaceAll(' ', ''), 'Context cannot invent letters to replace corrupted input')
 }
 const groups = [{ text: 'NO', wholeSign: true }, { text: 'YELLOW' }, { text: 'ALL' }, { text: 'OWED' }]
 const safe = guardSentenceCorrection({ suggestions: [{ text: 'NO YELLOW ALLOWED', uncertain: false }] }, 'NO YELLOW ALL OWED', groups)
 assert.equal(safe.suggestions[0].uncertain, false, 'Exact fragment joining is still permitted')
 for (const text of ['NO YELLOW SWALLOWED', 'YELLOW NOALLOWED']) {
  const unsafe = guardSentenceCorrection({ suggestions: [{ text, uncertain: false }] }, 'NO YELLOW ALL OWED', groups)
  assert.equal(unsafe.suggestions[0].uncertain, true, 'Changed letters and swallowed whole signs require review')
 }
} finally { engine.dispose() }
console.log('PASS conservative sentence correction and YES/NO fingerspelling interruptions')
