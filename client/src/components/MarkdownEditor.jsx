import { useState } from 'react'
import MarkdownContent from './MarkdownContent'

export default function MarkdownEditor({ label, value, onChange, error, variant = 'document', ...input }) {
    const [preview, setPreview] = useState(false)
    const showingPreview = preview && !input['aria-invalid']
    return <div className="markdown-editor">
        <div className="markdown-editor-heading">
            <label htmlFor={input.id}><span className="field-label">{label}{input.required && <span className="field-required" role="img" aria-label="Required"> *</span>}</span></label>
            <div className="markdown-editor-actions" role="group" aria-label={`${label} view`}>
                <button className="markdown-mode-button" type="button" aria-pressed={!showingPreview} onClick={() => setPreview(false)}>Write</button>
                <button className="markdown-mode-button" type="button" aria-pressed={showingPreview} onClick={() => setPreview(true)}>Preview</button>
            </div>
        </div>
        <textarea {...input} hidden={showingPreview} value={value || ''} onChange={event=>{setPreview(false);onChange(event)}} />
        {showingPreview && <div className="markdown-editor-preview"><MarkdownContent variant={variant}>{value || 'No content yet.'}</MarkdownContent></div>}
        {error}
        <small>{variant === 'document' ? 'Markdown supported: headings, bold, italics, lists and links.' : 'Markdown supported: bold, italics and lists. Links are disabled in questions.'}</small>
    </div>
}
