export function liveOutputProcessing(result, words, sentence) {
 if (result.pendingText && !words.response && !words.failed) return 'word'
 if (!result.pendingText && result.sentenceWords.length && !sentence.response && !sentence.failed) return 'sentence'
 return null
}
