import { capRepeatedLetters } from './spellingEdits.js'

const compact = text => capRepeatedLetters(String(text).toUpperCase().replace(/\s+/g, ''))

// Sentence context may repair spaces, but must not invent or remove letters.
// Letter corrections have already been considered by the word stage.
export function guardSentenceCorrection(result, fallback, groups) {
 if (!Array.isArray(groups)) return result
 const signs = groups.filter(group => group.wholeSign).flatMap(group => group.text.toUpperCase().split(/\s+/))
 const suggestions = (result.suggestions ?? []).map(suggestion => {
  const tokens = suggestion.text.toUpperCase().split(/\s+/)
  let cursor = 0
  const preservesSigns = signs.every(sign => {
   const index = tokens.indexOf(sign, cursor)
   if (index < 0) return false
   cursor = index + 1
   return true
  })
  return compact(suggestion.text) === compact(fallback) && preservesSigns
   ? suggestion
   : { ...suggestion, uncertain: true }
 })
 return { ...result, suggestions }
}
