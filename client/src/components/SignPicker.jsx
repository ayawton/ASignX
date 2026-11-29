import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import SignPreview from './SignPreview'
import { filterSigns } from '../data/signPicker'
import { useSignPreview } from './signPreviewContext'

export default function SignPicker({ signs, value, onChange, placeholder = 'Choose a sign', allowClear = false, disabled = false, required = false, searchable = true, previews = true, ...attributes }) {
    const [open, setOpen] = useState(false)
    const {setActive} = useSignPreview()
    const trigger = useRef(null)
    const popupId = useId()
    const selected = signs.find(sign => sign.id === value)
    useEffect(() => {
        function focusLabel(event) {
            if (event.target.closest?.('button,input,select,textarea,a')) return
            if (event.target.closest?.('[popover]')) { event.preventDefault(); return }
            const label = event.target.closest?.('label')
            if (label?.control !== trigger.current) return
            event.preventDefault()
            if (!disabled) trigger.current.focus()
        }
        document.addEventListener('click', focusLabel, true)
        return () => document.removeEventListener('click', focusLabel, true)
    }, [disabled])
    return <div className="sign-picker">
        <button {...attributes} ref={trigger} type="button" className="sign-picker-trigger" disabled={disabled}
            aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? popupId : undefined}
            aria-required={required || undefined} onClick={() => { setActive(null); setOpen(previous => !previous) }}
            onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setActive(null); setOpen(true) } }}>
            <span>{selected ? `${selected.gloss}${selected.meaning ? ` · ${selected.meaning}` : ''}` : value ? 'Sign unavailable — choose another' : placeholder}</span>
            <ChevronDown size={17} aria-hidden="true" />
        </button>
        {open && <SignPickerPanel id={popupId} signs={signs} value={value} allowClear={allowClear} anchor={trigger} searchable={searchable} previews={previews}
            onClose={() => setOpen(false)} onSelect={id => { onChange(id); setOpen(false) }} />}
    </div>
}

export function SignPickerPanel({ id, signs, value, allowClear, anchor, onClose, onSelect, searchable = true, previews = true }) {
    const dialog = useRef(null), searchInput = useRef(null), results = useRef(null)
    const [search, setSearch] = useState('')
    const restoreFocus = useRef(true), closeCallback = useRef(onClose)
    useEffect(() => { closeCallback.current = onClose }, [onClose])
    function dismiss(restore = true) { restoreFocus.current = restore; onClose() }
    const filtered = filterSigns(signs, search)
    useEffect(() => {
        const element = dialog.current
        const trigger = anchor.current
        function position() {
            const rect = trigger.getBoundingClientRect()
            const width = Math.min(Math.max(rect.width, searchable ? 360 : 180), window.innerWidth - 32)
            const height = Math.min(520, window.innerHeight - 32)
            const below = window.innerHeight - rect.bottom - 16
            const top = below >= Math.min(360, height) ? rect.bottom + 6 : Math.max(16, rect.top - height - 6)
            element.style.setProperty('--picker-left', `${Math.max(16, Math.min(rect.left, window.innerWidth - width - 16))}px`)
            element.style.setProperty('--picker-top', `${top}px`)
            element.style.setProperty('--picker-width', `${width}px`)
            element.style.setProperty('--picker-height', `${Math.min(height, window.innerHeight - top - 16)}px`)
        }
        position()
        if (element.showPopover) element.showPopover()
        else element.style.display = 'flex'
        if (searchable) searchInput.current.focus()
        else (results.current.querySelector('[aria-pressed=true]:not(:disabled)')||results.current.querySelector('[data-sign-choice]:not(:disabled)'))?.focus()
        function outside(event) {
            if (element.contains(event.target) || trigger.contains(event.target)) return
            restoreFocus.current = false
            closeCallback.current()
        }
        window.addEventListener('resize', position)
        window.addEventListener('scroll', position, true)
        document.addEventListener('pointerdown', outside, true)
        document.addEventListener('focusin', outside)
        return () => {
            window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true)
            document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside)
            if (element.hidePopover && element.matches(':popover-open')) element.hidePopover()
            if (restoreFocus.current && trigger.isConnected) trigger.focus()
        }
    }, [anchor, searchable])
    function navigate(event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); return }
        if (event.key === 'Enter' && event.target === searchInput.current) {
            event.preventDefault()
            if (filtered[0]) onSelect(filtered[0].id)
            return
        }
        const buttons = [...results.current.querySelectorAll('[data-sign-choice]:not(:disabled)')]
        const current = buttons.indexOf(document.activeElement)
        let next
        if (event.key === 'ArrowDown') next = Math.min(current + 1, buttons.length - 1)
        else if (event.key === 'ArrowUp') { if (current <= 0 && searchable) { event.preventDefault(); searchInput.current.focus(); return } next = Math.max(0,current - 1) }
        else if (current >= 0 && event.key === 'Home') next = 0
        else if (current >= 0 && event.key === 'End') next = buttons.length - 1
        if (next !== undefined && buttons[next]) { event.preventDefault(); buttons[next].focus() }
    }
    return <div ref={dialog} id={id} popover="manual" role="dialog" className="sign-picker-panel" aria-labelledby={`${id}-title`} onKeyDown={navigate}>
        <div className="sign-picker-heading"><h3 id={`${id}-title`}>{searchable ? 'Choose a sign' : 'Choose an option'}</h3><button type="button" className="sign-picker-close" aria-label="Close sign picker" onClick={() => dismiss()}><X size={18} aria-hidden="true" /></button></div>
        {searchable && <div className="sign-picker-search"><Search size={18} aria-hidden="true" /><input ref={searchInput} aria-label="Search signs by name or meaning" placeholder="Search signs by name or meaning…" value={search} onChange={event => setSearch(event.target.value)} /></div>}
        {searchable && <p className="sign-picker-count" role="status">{filtered.length} {filtered.length === 1 ? 'sign' : 'signs'} available</p>}
        <div ref={results} className="sign-picker-results">
            {allowClear && <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={!value} onClick={() => onSelect(null)}><span>Text only</span>{!value && <Check size={17} aria-hidden="true" />}</button>}
            {!filtered.length && <p className="sign-picker-empty">{signs.length ? 'No matching signs. Try another name or meaning.' : 'No eligible signs are available.'}</p>}
            {filtered.map(sign => <div key={sign.id} className={`sign-picker-row${value === sign.id ? ' is-selected' : ''}`}>{previews && <SignPreview sign={sign}>
                <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={value === sign.id} onClick={() => onSelect(sign.id)}>
                    <span className="sign-picker-check">{value === sign.id && <Check size={17} aria-hidden="true" />}</span>
                    <span><strong>{sign.gloss}</strong><small>{[sign.meaning, sign.category].filter(Boolean).join(' · ')}</small></span>
                </button>
            </SignPreview>}{!previews && <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={value===sign.id} disabled={sign.disabled} onClick={()=>onSelect(sign.id)}><span>{sign.gloss}</span>{value===sign.id&&<Check size={17} aria-hidden="true"/>}</button>}</div>)}
        </div>
        <div className="sign-picker-keyboard">↑ ↓ Navigate <span>Enter Select</span><span>Esc Close</span></div>
    </div>
}
