import { useId } from 'react'
import { X } from 'lucide-react'
import useModalDialog from './useModalDialog'

export default function ContentPreviewModal({ title, children, footer, onClose, className = '' }) {
    const ref = useModalDialog()
    const titleId = useId()
    return <dialog ref={ref} className={`content-preview-modal ${className}`.trim()} aria-labelledby={titleId}
        onKeyDown={event => { if (event.key === 'Enter' && event.target.matches('input')) event.preventDefault() }}
        onCancel={event => { event.preventDefault(); onClose() }}
        onClick={event => {
            if (event.target !== ref.current) return
            const rect = ref.current.getBoundingClientRect()
            if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
        }}>
        <header className="content-preview-heading"><h2 id={titleId}>{title}</h2><button autoFocus className="content-preview-close" type="button" aria-label="Close preview" onClick={onClose}><X size={20} aria-hidden="true" /></button></header>
        <div className="content-preview-body">{children}</div>
        {footer && <footer className="content-preview-footer">{footer}</footer>}
    </dialog>
}
