import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Search } from 'lucide-react'
import SignPreview from './SignPreview'
import { filterSigns } from '../data/signPicker'
import { useSignPreview } from './signPreviewContext'
import { dropdownPosition } from '../data/dropdownPosition'

export default function SignPicker({ signs, value, onChange, placeholder = 'Choose a sign', allowClear = false, disabled = false, required = false, searchable = true, previews = true, multiple = false, maxSelections = 50, ...attributes }) {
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
            aria-required={required || undefined} onClick={event => { event?.preventDefault(); setActive(null); setOpen(previous => !previous) }}
            onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setActive(null); setOpen(true) } }}>
            <span>{multiple ? `${placeholder} (${value.length})` : selected ? `${selected.gloss}${selected.meaning ? ` | ${selected.meaning}` : ''}` : value ? 'Sign unavailable - choose another' : placeholder}</span>
            {open ? <ChevronDown size={17} aria-hidden="true" /> : <ChevronRight size={17} aria-hidden="true" />}
        </button>
        {open && <SignPickerPanel id={popupId} signs={signs} value={value} allowClear={allowClear} anchor={trigger} searchable={searchable} previews={previews} multiple={multiple} maxSelections={maxSelections}
            onClose={() => setOpen(false)} onSelect={id => { onChange(multiple ? value.includes(id) ? value.filter(item => item !== id) : value.length < maxSelections ? [...value,id] : value : id); if (!multiple) setOpen(false) }} />}
    </div>
}

export function SignPickerPanel({ id, signs, value, allowClear, anchor, onClose, onSelect, searchable = true, previews = true, multiple = false, maxSelections = 50 }) {
    const dialog = useRef(null), searchInput = useRef(null), results = useRef(null)
    const [search, setSearch] = useState('')
    const restoreFocus = useRef(true), closeCallback = useRef(onClose)
    useEffect(() => { closeCallback.current = onClose }, [onClose])
    function dismiss(restore = true) { restoreFocus.current = restore; onClose() }
    const filtered = filterSigns(signs, search)
    const isSelected = id => multiple ? value.includes(id) : value === id
    const atLimit = multiple && value.length >= maxSelections
    useEffect(() => {
        const element = dialog.current
        const trigger = anchor.current
        let lastAnchor, placed
        function position() {
            const rect = trigger.getBoundingClientRect()
            let width = Math.min(Math.max(rect.width, searchable ? 360 : 260), window.innerWidth - 32)
            element.style.setProperty('--picker-width', `${width}px`)
            if (!searchable) {
                const contentWidth = Math.max(0, ...[...results.current.querySelectorAll('[data-sign-choice]')].map(option => option.scrollWidth), element.querySelector('.sign-picker-keyboard')?.scrollWidth || 0)
                width = Math.min(Math.max(width, contentWidth + 18), window.innerWidth - 32)
                element.style.setProperty('--picker-width', `${width}px`)
            }
            const measured = element.getBoundingClientRect()
            const height = Math.min(520, measured.height + Math.max(0, results.current.scrollHeight - results.current.clientHeight))
            const placement = dropdownPosition(rect, { width, height }, { width: window.innerWidth, height: window.innerHeight })
            lastAnchor = rect
            placed = placement
            element.style.setProperty('--picker-left', `${placement.left}px`)
            element.style.setProperty('--picker-top', `${placement.top}px`)
            element.style.setProperty('--picker-height', `${placement.maxHeight}px`)
        }
        function followScroll(event) {
            if (element.contains(event.target?.nodeType ? event.target : null)) return
            const rect = trigger.getBoundingClientRect()
            if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) {
                restoreFocus.current = false
                closeCallback.current()
                return
            }
            // Preserve the opening side/height while scrolling; viewport clamping
            // here would pin the popup to an edge rather than to its field.
            placed = { ...placed, left: placed.left + rect.left - lastAnchor.left, top: placed.top + rect.top - lastAnchor.top }
            lastAnchor = rect
            element.style.setProperty('--picker-left', `${placed.left}px`)
            element.style.setProperty('--picker-top', `${placed.top}px`)
        }
        if (element.showPopover) element.showPopover()
        else element.style.display = 'flex'
        position()
        const observer = new ResizeObserver(position)
        observer.observe(element)
        if (searchable) searchInput.current.focus()
        else (results.current.querySelector('[aria-pressed=true]:not(:disabled)')||results.current.querySelector('[data-sign-choice]:not(:disabled)'))?.focus()
        function outside(event) {
            if (element.contains(event.target) || trigger.contains(event.target)) return
            restoreFocus.current = false
            closeCallback.current()
        }
        window.addEventListener('resize', position)
        window.addEventListener('scroll', followScroll, true)
        document.addEventListener('pointerdown', outside, true)
        document.addEventListener('focusin', outside)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', position); window.removeEventListener('scroll', followScroll, true)
            document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside)
            if (element.hidePopover && element.matches(':popover-open')) element.hidePopover()
            if (restoreFocus.current && trigger.isConnected) trigger.focus()
        }
    }, [anchor, searchable])
    function navigate(event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); return }
        if (event.key === 'Enter' && event.target === searchInput.current) {
            event.preventDefault()
            const eligible=filtered.find(sign=>!sign.disabled&&(!atLimit||isSelected(sign.id)))
            if (eligible) onSelect(eligible.id)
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
    return <div ref={dialog} id={id} popover="manual" role="dialog" className={`sign-picker-panel${searchable ? '' : ' is-compact'}`} aria-label={searchable ? 'Choose a sign' : 'Choose an option'} onKeyDown={navigate}>
        {searchable && <div className="sign-picker-search"><Search size={18} aria-hidden="true" /><input ref={searchInput} aria-label="Search signs by name or meaning" placeholder="Search signs by name or meaning…" value={search} onChange={event => setSearch(event.target.value)} /></div>}
        {searchable && <p className="sign-picker-count" role="status">{filtered.length} {filtered.length === 1 ? 'sign' : 'signs'} available</p>}
        <div ref={results} className="sign-picker-results">
            {allowClear && <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={!value} onClick={() => onSelect(null)}><span>Text only</span>{!value && <Check size={17} aria-hidden="true" />}</button>}
            {!filtered.length && <p className="sign-picker-empty">{signs.length ? 'No matching signs. Try another name or meaning.' : 'No eligible signs are available.'}</p>}
            {filtered.map(sign => <div key={sign.id} className={`sign-picker-row${isSelected(sign.id) ? ' is-selected' : ''}`}>{previews && <SignPreview sign={sign}>
                <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={isSelected(sign.id)} disabled={sign.disabled || (atLimit && !isSelected(sign.id))} onClick={() => onSelect(sign.id)}>
                    <span className="sign-picker-check">{isSelected(sign.id) && <Check size={17} aria-hidden="true" />}</span>
                    <span><strong>{sign.gloss}</strong><small>{[sign.meaning, sign.category, multiple&&!sign.demo_path?'No video':null].filter(Boolean).join(' | ')}</small></span>
                </button>
            </SignPreview>}{!previews && <button className="sign-picker-option" type="button" data-sign-choice aria-pressed={isSelected(sign.id)} disabled={sign.disabled || (atLimit && !isSelected(sign.id))} onClick={()=>onSelect(sign.id)}><span>{sign.gloss}</span>{sign.isCurrent&&<span className="dropdown-current-tag">Current</span>}{isSelected(sign.id)&&<Check size={17} aria-hidden="true"/>}</button>}</div>)}
        </div>
        {multiple && <div className="sign-picker-selection"><span role="status">{value.length} of {maxSelections} selected</span><button className="btn" type="button" onClick={() => dismiss()}>Done</button></div>}
        <div className="sign-picker-keyboard">↑ ↓ Navigate <span>Enter Select</span><span>Esc Close</span></div>
    </div>
}
