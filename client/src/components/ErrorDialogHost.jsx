import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import ErrorDialog from './ErrorDialog'
import { allowsErrorDialog } from '../data/feedbackScope'

export default function ErrorDialogHost() {
    const { pathname } = useLocation()
    return allowsErrorDialog(pathname) ? <ErrorDialogSession key={pathname} /> : null
}

function ErrorDialogSession() {
    const [error, setError] = useState(null)
    const frame = useRef(null)
    useEffect(() => {
        function receive(event) {
            // One dialog, even when parallel requests fail together. Validation
            // can upgrade a request failure after its inline fields are rendered.
            setError(current => !current || event.detail.validation ? event.detail : current)
        }
        function invalid(event) {
            if (!event.target.matches('input,select,textarea')) return
            event.preventDefault()
            const field = event.target
            field.setAttribute('aria-invalid', 'true')
            field.dataset.dialogInvalid = 'true'
            setError(current => current || { title: 'Some fields need attention', message: field.validationMessage, validation: true, focusTarget: field })
        }
        function edit(event) {
            const field = event.target
            if (field.dataset?.dialogInvalid && field.validity.valid) {
                field.removeAttribute('aria-invalid'); delete field.dataset.dialogInvalid
            }
        }
        window.addEventListener('asignx:error', receive)
        document.addEventListener('invalid', invalid, true)
        document.addEventListener('input', edit)
        document.addEventListener('change', edit)
        return () => {
            window.removeEventListener('asignx:error', receive)
            document.removeEventListener('invalid', invalid, true)
            document.removeEventListener('input', edit)
            document.removeEventListener('change', edit)
            cancelAnimationFrame(frame.current)
        }
    }, [])
    function action() {
        const current = error
        setError(null)
        frame.current = requestAnimationFrame(() => {
            if (current.validation) {
                const target = current.focusTarget?.isConnected ? current.focusTarget : document.querySelector('[aria-invalid="true"]:not(fieldset)')
                target?.focus()
            } else current.onRetry?.()
        })
    }
    return error && <ErrorDialog error={error} onClose={() => setError(null)} onAction={action} />
}
