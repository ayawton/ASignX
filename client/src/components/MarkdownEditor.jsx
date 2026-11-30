import { useState } from 'react'
import MarkdownContent from './MarkdownContent'

export default function MarkdownEditor({ label, value, onChange, error, ...input }) {
    const [preview, setPreview] = useState(false)
    const showingPreview = preview && !input['aria-invalid']
    return <div className="markdown-editor">
        <div className="markdown-editor-heading">
            <label htmlFor={input.id}>{label}</label>
            <div className="markdown-editor-actions" role="group" aria-label={`${label} view`}>
                <button className="markdown-mode-button" type="button" aria-pressed={!showingPreview} onClick={() => setPreview(false)}>Write</button>
                <button className="markdown-mode-button" type="button" aria-pressed={showingPreview} onClick={() => setPreview(true)}>Preview</button>
            </div>
        </div>
        <textarea {...input} hidden={showingPreview} value={value || ''} onChange={event=>{setPreview(false);onChange(event)}} />
        {showingPreview && <div className="markdown-editor-preview"><MarkdownContent>{value || 'No content yet.'}</MarkdownContent></div>}
        {error}
        <small>Markdown supported: headings, bold, lists and links.</small>
    </div>
}
