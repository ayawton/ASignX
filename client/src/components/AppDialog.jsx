import { useId } from 'react'
import useModalDialog from './useModalDialog'

export default function AppDialog({ title, children, confirmLabel = 'Continue', cancelLabel = 'Cancel', danger = false, busy = false, onConfirm, onCancel }) {
    const ref = useModalDialog()
    const titleId = useId()
    return <dialog ref={ref} className="app-dialog" aria-labelledby={titleId}
        aria-busy={busy || undefined} onCancel={event => { event.preventDefault(); if (!busy) (onCancel || onConfirm)() }}>
        <h2 id={titleId}>{title}</h2>
        <div>{children}</div>
        <div className="app-dialog-actions">
            {onCancel && <button disabled={busy} autoFocus className="btn btn-secondary" type="button" onClick={onCancel}>{cancelLabel}</button>}
            <button disabled={busy} autoFocus={!onCancel} className={`btn${danger ? ' btn-danger' : ''}`} type="button" onClick={onConfirm}>{busy ? 'Deleting…' : confirmLabel}</button>
        </div>
    </dialog>
}
