import { useState } from 'react'
import { ArrowDown, ArrowUp, Camera, CameraOff, Check, Image, Play, RotateCcw, Hand } from 'lucide-react'
import CustomSelect from '../components/CustomSelect'

export function MediaSlot({ label = 'ASL demonstration', image = false, compact = false }) {
  const Icon = image ? Image : Play
  return <div className={`lp-media${compact ? ' is-compact' : ''}`}>
    <Icon size={compact ? 22 : 32} aria-hidden="true" />
    <strong>{label}</strong><span>{image ? 'Approved sign image' : 'Approved ASL video'}</span>
    <small>Media placement sample</small>
  </div>
}

export default function QuestionInput({ question: q, value, onChange, disabled }) {
  const [camera, setCamera] = useState('off')
  const [captured, setCaptured] = useState('')
  if (disabled && ['camera', 'fingerspelling'].includes(q.type)) return <div className="lp-camera-frame"><Check size={32} /><strong>Submitted: {value}</strong><p>Your response is saved for this sample attempt.</p></div>
  if (q.type === 'choice') return <>{q.promptMedia && <MediaSlot label={q.mediaLabel || 'Question demonstration'} image={q.promptMedia === 'image'} />}<fieldset className={`lp-choices${['image', 'video'].includes(q.optionMedia) ? ' has-media' : ''}`} disabled={disabled}>
    <legend className="lp-sr">Choose one answer</legend>
    {q.options.map((option, index) => <label key={option} className={`lp-choice${value === option ? ' is-selected' : ''}`}>
      {['image', 'video'].includes(q.optionMedia) && <MediaSlot compact image={q.optionMedia === 'image'} label={option} />}
      <span className="lp-choice-line"><input type="radio" name={`answer-${q.id}`} value={option} checked={value === option} onChange={() => onChange(option)} /><span>{['image', 'video'].includes(q.optionMedia) ? `Demonstration ${index + 1}` : option}</span></span>
    </label>)}
  </fieldset></>
  if (q.type === 'matching') return <div className="lp-matching">{q.left.map((item, index) => <div className="lp-match-row has-sign-media" key={item}><MediaSlot compact image={q.leftMedia === 'image'} label={item} /><span aria-hidden="true">→</span><CustomSelect aria-label={`Meaning of demonstration ${index + 1}`} disabled={disabled} value={value?.[index] || ''} onChange={event => { const pairs = value ? [...value] : q.left.map(() => ''); pairs[index] = event.target.value; onChange(pairs) }}><option value="">Choose its meaning</option>{q.right.map(right => <option key={right} value={right}>{right}</option>)}</CustomSelect></div>)}</div>
  if (q.type === 'sequencing') {
    const order = value || q.items.map(item => item.id)
    const move = (index, offset) => { const next = [...order]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; onChange(next) }
    return <div className="lp-sequence">{q.promptMedia && <MediaSlot label={q.mediaLabel || 'Fingerspelling demonstration'} />}<p>Use the arrows to arrange the {q.itemMedia === 'video' ? 'sign videos' : 'letter tiles'}.</p>{order.map((id, index) => <div className={`lp-sequence-row${q.itemMedia === 'video' ? ' has-sign-media' : ''}`} key={id}><span>{index + 1}</span>{q.itemMedia === 'video' ? <MediaSlot compact label={q.items.find(item => item.id === id).text} /> : <strong>{q.items.find(item => item.id === id).text}</strong>}<button type="button" className="lp-icon" aria-label={`Move ${q.items.find(item => item.id === id).text} at position ${index + 1} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)}><ArrowUp size={18} /></button><button type="button" className="lp-icon" aria-label={`Move ${q.items.find(item => item.id === id).text} at position ${index + 1} down`} disabled={disabled || index === order.length - 1} onClick={() => move(index, 1)}><ArrowDown size={18} /></button></div>)}</div>
  }
  const word = q.type === 'fingerspelling'
  return <div className="lp-camera">
    {word && <div className="lp-letter-track" aria-label="Target word HELLO">{[...q.target].map((letter, index) => <span className={camera === 'captured' ? 'is-captured' : ''} key={index}>{letter}</span>)}</div>}
    <div className={`lp-camera-frame${camera === 'error' ? ' is-error' : ''}`}>
      {camera === 'captured' ? <Check size={40} /> : camera === 'off' ? <CameraOff size={40} /> : <Hand size={40} />}
      <strong>{camera === 'off' ? 'Ready when you are' : camera === 'error' ? 'Camera unavailable' : camera === 'captured' ? 'Answer captured' : 'Keep your hand in view'}</strong>
      <p>{camera === 'error' ? 'Allow camera access, then try again.' : camera === 'captured' ? `Captured: ${captured}` : 'Good lighting and a clear view of your hand help recognition.'}</p>
      <span className="lp-camera-state">Camera simulation · no camera access</span>
    </div>
    <div role="status">{camera === 'captured' ? 'Submit your captured answer or try again.' : camera === 'error' ? 'No heart was deducted.' : 'Start the preview to explore camera states.'}</div>
    <div className="lp-actions"><button type="button" className="btn btn-secondary" disabled={disabled} onClick={() => { setCamera(camera === 'off' || camera === 'error' ? 'ready' : 'off'); onChange(null) }}><Camera size={18} />{camera === 'off' ? 'Start camera preview' : camera === 'error' ? 'Try camera again' : 'Stop camera'}</button>{camera === 'captured' && <button type="button" className="text-link" disabled={disabled} onClick={() => { setCamera('ready'); onChange(null) }}><RotateCcw size={16} /> Capture again</button>}</div>
    {camera !== 'off' && !disabled && <details className="lp-demo-controls" open><summary>Camera preview controls</summary><p>Simulated recognition outcomes for design review.</p><div className="lp-actions"><button type="button" className="btn btn-secondary" onClick={() => { setCaptured(q.target); setCamera('captured'); onChange(q.target) }}>Capture {q.target}</button><button type="button" className="btn btn-secondary" onClick={() => { setCaptured(word ? 'HELO' : 'NO'); setCamera('captured'); onChange(word ? 'HELO' : 'NO') }}>Capture a wrong answer</button><button type="button" className="text-link" onClick={() => { setCamera('error'); onChange(null) }}>Permission denied</button></div></details>}
    <p className="lp-help">{word ? 'Lower your hand briefly between repeated letters.' : 'Hold static signs steady; complete the movement for moving signs.'} Camera frames are not saved.</p>
  </div>
}

