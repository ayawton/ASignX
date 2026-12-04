import MarkdownContent from './MarkdownContent'
import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import SignPicker from './SignPicker'
import SignPreview from './SignPreview'

export default function LessonSigns({ signs, signIds, questions, readOnly, active, onChange, ...attributes }) {
    return <div {...attributes} className="lesson-signs-content" role="group" aria-label="Lesson signs" tabIndex={-1}>
        {!readOnly && <SignPicker multiple value={signIds} signs={signs.filter(sign=>sign.is_published)}
            placeholder="Add signs" aria-label="Add lesson signs" maxSelections={50} onChange={onChange} />}
        {!signIds.length && <p>No signs linked yet. Add published signs from the library.</p>}
        <ol className="lesson-sign-rows">
            {signIds.map((id,index)=>{
                const sign=signs.find(item=>item.id===id)
                const used=questions.filter(question=>question.sign_id===id||question.options.some(option=>option.sign_id===id)).length
                return <li key={id} className="lesson-sign-row">
                    <SignPreview sign={sign} enabled={active} beforeToggle={!readOnly && <>
                        <button type="button" className="reorder-icon-button" disabled={index===0} aria-label={`Move ${sign?.gloss||'sign'} up`} title="Move sign up" onClick={()=>{
                            const ordered=[...signIds];[ordered[index-1],ordered[index]]=[ordered[index],ordered[index-1]];onChange(ordered)
                        }}><ArrowUp size={17} aria-hidden="true" /></button>
                        <button type="button" className="reorder-icon-button" disabled={index===signIds.length-1} aria-label={`Move ${sign?.gloss||'sign'} down`} title="Move sign down" onClick={()=>{
                            const ordered=[...signIds];[ordered[index+1],ordered[index]]=[ordered[index],ordered[index+1]];onChange(ordered)
                        }}><ArrowDown size={17} aria-hidden="true" /></button>
                    </>} afterToggle={!readOnly && <button type="button" className="danger-icon-button" aria-label={`Remove ${sign?.gloss||'unavailable sign'} from lesson`} title="Remove sign link" onClick={()=>onChange(signIds.filter(value=>value!==id))}><Trash2 size={17} aria-hidden="true" /></button>}>
                        <span className="lesson-sign-copy"><strong>{sign?.gloss||'Unavailable sign'}</strong><MarkdownContent variant="inline">{sign?.meaning}</MarkdownContent>
                            <small>{!sign?.is_published?'Unavailable sign | ':!sign?.demo_path&&!sign?.images?.length?'No demonstration | ':''}{used?`Used in ${used} ${used===1?'question':'questions'}`:'Not used in questions'}</small></span>
                    </SignPreview>
                </li>
            })}
        </ol>
    </div>
}
