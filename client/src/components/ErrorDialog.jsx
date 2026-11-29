import { useId } from 'react'
import { CircleAlert, X } from 'lucide-react'
import useModalDialog from './useModalDialog'

export default function ErrorDialog({ error, onClose, onAction }) {
    const ref = useModalDialog()
    const id = useId()
    const action = error.validation ? 'Review errors' : error.onRetry ? 'Try again' : null
    return <dialog ref={ref} className="app-dialog error-dialog" role="alertdialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`}
        onCancel={event => { event.preventDefault(); onClose() }}>
        <div className="error-dialog-top"><CircleAlert size={28} aria-hidden="true" /><button type="button" className="content-preview-close" aria-label="Close error dialog" onClick={onClose}><X size={20} aria-hidden="true" /></button></div>
        <h2 id={`${id}-title`}>{error.title}</h2>
        <p id={`${id}-message`}>{error.message}</p>
        <div className="app-dialog-actions"><button autoFocus={!action} type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
            {action && <button autoFocus type="button" className="btn" onClick={onAction}>{action}</button>}</div>
    </dialog>
}
