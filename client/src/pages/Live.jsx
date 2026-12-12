import { useState } from 'react'
import { Eye, EyeOff, Hand, HelpCircle, LoaderCircle, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react'
import CameraPanel from '../components/CameraPanel'
import LandmarkOverlay from '../components/LandmarkOverlay'
import SpeakButton from '../components/SpeakButton'
import useRecognition from '../recognition/useRecognition'
import useRecognitionSound from '../recognition/useRecognitionSound'
import useWordSuggestions from '../recognition/nlp/useWordSuggestions'
import './Live.css'
import { liveOutputProcessing } from '../data/liveOutputProcessing'
import { canFinishSentence } from '../recognition/nlp/sentences'
export default function Live() {
 const [active, setActive] = useState(false)
 const [video, setVideo] = useState(null)
 const [sessionKey, setSessionKey] = useState(0)
 const [showLandmarks, setShowLandmarks] = useState(false)
 const sound = useRecognitionSound()
 const result = useRecognition(video, sessionKey, sound.play)
 const words = useWordSuggestions(result.pendingText, result.revision, result.finishWord, { previous: result.sentenceWords, letters: result.pendingLetters })
 const sentenceFallback = result.sentenceWords.map(item => item.text).join(' ')
 const sentence = useWordSuggestions(result.sentenceWords.map(item => item.detected).join(' '), result.revision, result.finishSentence, { mode: 'sentence', pauseMs: 4000, fallback: sentenceFallback, groups: result.sentenceWords, preserveSigns: result.sentenceWords.some(item => item.wholeSign), enabled: !result.pendingText, canFinish: canFinishSentence({ active, status: result.status, hands: result.hands, pendingText: result.pendingText }) })
 const sentenceSuggestions = sentence.response?.result?.suggestions || []
 const sentenceUncertain = Boolean(sentenceSuggestions[0]?.uncertain)
 const sentencePreview = (!sentenceUncertain && sentenceSuggestions[0]?.text) || sentenceFallback
 const suggestions = words.response?.result?.suggestions || []
 const finalText = result.sentences.map(item => item.text).join(' ')
 const latestSentence = result.sentences.at(-1)
 const latest = result.history.at(-1)
 const readings = result.dynamic?.stable ? [result.dynamic] : result.readings.filter(reading => reading.stable)
 const status = result.status === 'waiting' ? 'Recognition is recovering. Keep your camera open.' : result.status === 'loading' ? 'Loading recognition models…' : result.status === 'error' ? 'Recognition unavailable' : result.status === 'off' ? 'Start your camera to recognize signs.' : result.moving ? 'Following your movement…' : result.hands.length ? (result.allSigns && !result.bodyVisible ? `${result.hands.length} ${result.hands.length === 1 ? 'hand' : 'hands'} detected. Show your face and shoulders for whole signs, or hold a letter steady.` : `${result.hands.length} ${result.hands.length === 1 ? 'hand' : 'hands'} detected. Hold your sign steady.`) : 'Show your hand inside the camera frame.'
 const processing = liveOutputProcessing(result, words, sentence)
 return <section className="container studio-section studio-page live-workspace">
  <header className="live-heading"><div><h1>ASignLive</h1><p>Practise fingerspelling and supported signs.</p></div></header>
  <details className="live-help"><summary><HelpCircle size={18} aria-hidden="true" />How to use</summary>
   <div><p>Try A–Z, HELLO, PLEASE, YES, NO and THANK YOU. Keep your face, shoulders, elbows and hands in view for whole signs.</p><p>Hold a letter steadily or perform a complete moving sign. To repeat a letter, lower your hand out of frame for at least half a second, then sign it again. Holding a sign records it once.</p><p>Pause for 2 seconds between words. After the last word finishes, lower your hands out of frame for 4 seconds to finish a sentence. Holding a sign keeps the sentence open.</p><p>Suggestions can change or add letters. Check the text against what you intended. This is a recognition preview, not a full ASL translator.</p></div>
  </details>
  <div className="live-columns"><div className="live-camera-column">
   <CameraPanel welcome active={active} onStart={() => { sound.unlock(); setActive(true) }} onStop={() => { setVideo(null); setActive(false) }} onVideoReady={setVideo} overlay={showLandmarks && active ? <LandmarkOverlay video={video} landmarkFrame={result.landmarkFrame} /> : null} />
   <p className="live-privacy"><ShieldCheck size={16} aria-hidden="true" />Camera frames stay on this device.</p>
   <div className="recognition-toggles live-options">
    <button type="button" className="recognition-sound-toggle" aria-pressed={sound.enabled} aria-label={sound.enabled ? 'Mute recognition sound' : 'Enable recognition sound'} onClick={sound.toggle}>{sound.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}{sound.enabled ? 'Sound on' : 'Sound off'}</button>
    <button type="button" className="recognition-sound-toggle" aria-pressed={showLandmarks} aria-label={showLandmarks ? 'Hide hand landmarks' : 'Show hand landmarks'} onClick={() => setShowLandmarks(value => !value)}>{showLandmarks ? <Eye size={16} /> : <EyeOff size={16} />}{showLandmarks ? 'Hand guides on' : 'Hand guides off'}</button>
   </div>
   <ol className="live-quick-guide"><li>Sign clearly</li><li>Pause 2 seconds between words</li><li>Lower hands 4 seconds to finish</li></ol>
  </div><aside className="live-results" aria-label="Recognition output">
   <section className="live-text-panel" aria-labelledby="live-text-heading">
    <div className="live-text-heading"><h2 id="live-text-heading">Your text</h2><button type="button" className="recognition-sound-toggle" disabled={!result.history.length && !result.accepted.length && !result.pendingText && !finalText} onClick={result.clear}><RotateCcw size={16} />Clear text</button></div>
    <div className="live-text-output">
     <p className={finalText ? 'live-final-text' : 'live-output-empty'} aria-live="polite">{finalText || 'Your sentences will appear here.'}</p>
     {(result.pendingText || sentencePreview) && <div className="live-provisional"><h3>In progress</h3><p>{[sentencePreview, result.pendingText].filter(Boolean).join(' ')}</p></div>}
    </div>
    {processing && <p className="live-processing" role="status"><LoaderCircle size={20} aria-hidden="true" />Processing {processing}…</p>}
    {(words.failed || words.response?.error || sentence.failed || sentence.response?.error) && <p className="live-fallback" role="status">Some suggestions are unavailable. Your detected text is preserved.</p>}
    {result.wordFull && <p role="alert">The current letter group is full. Pause to let it finish.</p>}
    <SpeakButton key={Boolean(finalText)} text={finalText} autoSpeakText={latestSentence?.text || ''} autoSpeakKey={latestSentence ?? null} label="Read aloud" />
   </section>
   <section className="live-current" aria-labelledby="live-current-heading"><h2 id="live-current-heading">Current sign</h2><strong aria-live="polite">{readings.length ? readings.map(reading => reading.stable).join(' / ') : '—'}</strong>
    <p className="live-recognition-status" role="status">{result.status === 'loading' && <LoaderCircle className="live-model-spinner" size={18} aria-hidden="true" />}{status}</p>
    {result.status === 'error' && result.error && <div className="recognition-error" role="alert"><p>{result.error}</p><button type="button" className="text-link" onClick={() => setSessionKey(key => key + 1)}>Retry recognition</button></div>}
   </section>
   <details className="live-details"><summary>Recognition details</summary><div>
    <p>{result.status === 'ready' ? (result.allSigns ? 'Whole signs enabled' : 'Alphabet only') : 'Browser recognition'}</p>
    {readings.length > 0 && <p>{readings.map(reading => reading.hand + ': ' + Math.round(reading.confidence * 100) + '% confidence').join(' | ')}</p>}
   <div className="studio-sentence"><span>Raw recognition</span><p className="recognized-text">{result.history.length ? result.history.map(item => item.label).join(' ') : 'Recognized signs will appear here.'}</p>{latest && <p className="recognition-last">Last recognized: {latest.label} | {latest.time}</p>}</div>

   <div className="studio-sentence"><span>Current letters</span><p className="recognized-text" aria-live="polite">{result.pendingText || 'Sign the next word, one letter at a time.'}</p><p className="recognition-last">Pause for 2 seconds between words. Words are formed automatically.</p>{result.wordFull && <p role="alert">The current letter group is full. Pause to let it finish before continuing.</p>}</div>
   <div className="studio-sentence"><span>1 | Automatic word recognition</span><div aria-live="polite">{!result.pendingText ? <p>Ready for your next word.</p> : words.failed || words.response?.error ? <p>Word suggestions unavailable. Detected spelling will be kept automatically.</p> : !words.response ? <p>Checking spelling…</p> : <p className="recognized-text"><strong>{suggestions[0]?.uncertain ? result.pendingText : suggestions[0]?.text || result.pendingText}</strong>{suggestions[0]?.uncertain && <small> Possible matches: {suggestions.slice(0, 3).map(item => item.text).join(", ")}</small>}</p>}</div><p className="recognition-last">After your pause, a clear match is applied automatically. If the match is uncertain, your detected spelling is kept.</p></div>
   <div className="studio-sentence"><span>2 | Sentence assembly</span><p className="recognized-text" aria-live="polite">{sentencePreview || 'Provisional words collect here before the sentence finishes.'}{sentenceUncertain && sentenceSuggestions.length > 0 && <small> Possible matches: {sentenceSuggestions.slice(0, 3).map(item => item.text).join(' | ')}</small>}</p><p className="recognition-last">Spelling syntaxing runs in your browser to separate stuck words and arrange letters using English bigram context. To finish the sentence, lower your hands out of frame for 4 seconds after the last word finishes. Holding a sign keeps the sentence open; uncertain matches preserve your provisional words.</p>{result.sentenceWords.length > 0 && (sentence.failed || sentence.response?.error) && <p className="recognition-last">Sentence correction unavailable; provisional words will be preserved.</p>}</div>

{result.sentences.length > 0 && <details className="word-audit"><summary>Compare sentences with detected letters</summary><ol>{result.sentences.map((item, index) => <li key={index}><strong>{item.text}</strong> | Detected: {item.detected}</li>)}</ol></details>}{result.accepted.length > 0 && <details className="word-audit"><summary>Word-stage groups (before sentence repair)</summary><ol>{result.accepted.map((item, index) => <li key={index}><strong>{item.text}</strong> | Detected: {item.detected}</li>)}</ol></details>}
  <div className="studio-session"><div className="section-title compact"><h2>This session</h2><span>{result.history.length} recognized {result.history.length === 1 ? 'sign' : 'signs'}</span></div>{result.history.length ? <div className="studio-history">{result.history.map((item, i) => <div key={i}><span className="history-sign"><Hand size={17} /></span><strong>{item.label}</strong><span>{item.hand} | {Math.round(item.confidence * 100)}%</span><time>{item.time}</time></div>)}</div> : <p className="studio-empty-inline">No recognized signs yet. Start your camera to begin.</p>}</div>
    <p className="live-technical-note">Recognition runs in your browser at up to 15 frames per second. Word suggestions use local dictionaries and WebAssembly, with backend fallback when needed. This session retains up to 200 recent signs, 200 letters per group, 200 recent words and 50 sentences in browser memory. Clear text removes the session text.</p>
   </div></details>
  </aside></div>
  <p className="live-scope-note">Supports A–Z and selected signs. This is a recognition preview, not a full ASL translator.</p>
 </section>
}
