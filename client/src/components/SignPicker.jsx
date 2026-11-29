import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Play, Search, X } from 'lucide-react'
import SignVideo from './SignVideo'
import { filterSigns } from '../data/signPicker'

export default function SignPicker({ signs, value, onChange, placeholder = 'Choose a sign', allowClear = false, disabled = false, required = false, ...attributes }) {
    const [open, setOpen] = useState(false)
    const trigger = useRef(null)
    const popupId = useId()
    const selected = signs.find(sign => sign.id === value)
    return <div className="sign-picker">
        <button {...attributes} ref={trigger} type="button" className="sign-picker-trigger" disabled={disabled}
            aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? popupId : undefined}
            aria-required={required || undefined} onClick={() => setOpen(true)}>
            <span>{selected ? `${selected.gloss}${selected.meaning ? ` · ${selected.meaning}` : ''}` : value ? 'Sign unavailable — choose another' : placeholder}</span>
            <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && <SignPickerPanel id={popupId} signs={signs} value={value} allowClear={allowClear} anchor={trigger}
            onClose={() => setOpen(false)} onSelect={id => { onChange(id); setOpen(false) }} />}
    </div>
}

export function SignPickerPanel({ id, signs, value, allowClear, anchor, onClose, onSelect }) {
    const dialog = useRef(null), searchInput = useRef(null), results = useRef(null)
    const [search, setSearch] = useState(''), [preview, setPreview] = useState(null)
    const filtered = filterSigns(signs, search)
    const previewSign = signs.find(sign => sign.id === preview)
    useEffect(() => {
        const element = dialog.current
        const trigger = anchor.current
        function position() {
            const rect = trigger.getBoundingClientRect()
            const width = Math.min(Math.max(rect.width, 360), window.innerWidth - 32)
            const height = Math.min(520, window.innerHeight - 32)
            const below = window.innerHeight - rect.bottom - 16
            const top = below >= Math.min(360, height) ? rect.bottom + 6 : Math.max(16, rect.top - height - 6)
            element.style.setProperty('--picker-left', `${Math.max(16, Math.min(rect.left, window.innerWidth - width - 16))}px`)
            element.style.setProperty('--picker-top', `${top}px`)
            element.style.setProperty('--picker-width', `${width}px`)
            element.style.setProperty('--picker-height', `${Math.min(height, window.innerHeight - top - 16)}px`)
        }
        position()
        element.showModal()
        searchInput.current.focus()
        window.addEventListener('resize', position)
        window.addEventListener('scroll', position, true)
        return () => { window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true); element.close(); trigger?.focus() }
    }, [anchor])
    function navigate(event) {
        if (event.key === 'Enter' && event.target === searchInput.current) {
            event.preventDefault()
            if (filtered[0]) onSelect(filtered[0].id)
            return
        }
        const buttons = [...results.current.querySelectorAll('[data-sign-choice]')]
        const current = buttons.indexOf(document.activeElement)
        let next
        if (event.key === 'ArrowDown') next = Math.min(current + 1, buttons.length - 1)
        else if (event.key === 'ArrowUp') { if (current <= 0) { event.preventDefault(); searchInput.current.focus(); return } next = current - 1 }
        else if (current >= 0 && event.key === 'Home') next = 0
        else if (current >= 0 && event.key === 'End') next = buttons.length - 1
        if (next !== undefined && buttons[next]) { event.preventDefault(); buttons[next].focus() }
    }
    return <dialog ref={dialog} id={id} className="sign-picker-panel" aria-labelledby={`${id}-title`}
        onKeyDown={navigate} onCancel={event => { event.preventDefault(); onClose() }}
        onClick={event => { if (event.target === dialog.current) { const r = dialog.current.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose() } }}>
        <div className="sign-picker-heading"><h3 id={`${id}-title`}>Choose a sign</h3><button type="button" className="sign-picker-close" aria-label="Close sign picker" onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
        <div className="sign-picker-search"><Search size={18} aria-hidden="true" /><input ref={searchInput} aria-label="Search signs by name or meaning" placeholder="Search signs by name or meaning…" value={search} onChange={event => { setSearch(event.target.value); setPreview(null) }} /></div>
        <p className="sign-picker-count" role="status">{filtered.length} {filtered.length === 1 ? 'sign' : 'signs'} available</p>
        <div ref={results} className="sign-picker-results">
            {allowClear && <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={!value} onClick={() => onSelect(null)}><span>Text only</span>{!value && <Check size={17} aria-hidden="true" />}</button>}
            {!filtered.length && <p className="sign-picker-empty">{signs.length ? 'No matching signs. Try another name or meaning.' : 'No eligible signs are available.'}</p>}
            {filtered.map(sign => <div key={sign.id} className={`sign-picker-row${value === sign.id ? ' is-selected' : ''}`}>
                <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={value === sign.id} onClick={() => onSelect(sign.id)}>
                    <span className="sign-picker-check">{value === sign.id && <Check size={17} aria-hidden="true" />}</span>
                    <span><strong>{sign.gloss}</strong><small>{[sign.meaning, sign.category].filter(Boolean).join(' · ')}</small></span>
                </button>
                {sign.demo_path ? <button className="sign-picker-play" type="button" aria-label={`Preview ${sign.gloss}`} aria-expanded={preview === sign.id} onClick={() => setPreview(previous => previous === sign.id ? null : sign.id)}><Play size={16} aria-hidden="true" /></button> : <span className="sign-picker-no-video">No video</span>}
            </div>)}
        </div>
        {previewSign?.demo_path && <div className="sign-picker-preview"><SignVideo key={previewSign.id} path={previewSign.demo_path} label={previewSign.gloss} /></div>}
        <div className="sign-picker-keyboard">↑ ↓ Navigate <span>Enter Select</span><span>Esc Close</span></div>
    </dialog>
}
