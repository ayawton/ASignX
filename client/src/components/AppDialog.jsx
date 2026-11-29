import { useEffect, useId, useRef } from 'react'

export default function AppDialog({ title, children, confirmLabel = 'Continue', cancelLabel = 'Cancel', danger = false, onConfirm, onCancel }) {
    const ref = useRef(null)
    const titleId = useId()
    useEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
    }, [])
    return <dialog ref={ref} className="app-dialog" aria-labelledby={titleId}
        onCancel={event => { event.preventDefault(); (onCancel || onConfirm)() }}>
        <h2 id={titleId}>{title}</h2>
        <div>{children}</div>
        <div className="app-dialog-actions">
            {onCancel && <button autoFocus className="btn btn-secondary" type="button" onClick={onCancel}>{cancelLabel}</button>}
            <button autoFocus={!onCancel} className={`btn${danger ? ' btn-danger' : ''}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
        </div>
    </dialog>
}
