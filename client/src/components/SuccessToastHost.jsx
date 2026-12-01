import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CircleCheck, X } from 'lucide-react'
import { dismissSuccessToast, getServerSuccessToasts, getSuccessToasts, subscribeSuccessToasts } from '../data/successToast'

function SuccessToast({ item }) {
    const [focused, setFocused] = useState(false)
    const remaining = useRef(5000)
    const paused = focused
    useEffect(() => {
        if (paused) return
        const started = Date.now()
        const timer = setTimeout(() => dismissSuccessToast(item.id), remaining.current)
        return () => { clearTimeout(timer); remaining.current = Math.max(0, remaining.current - (Date.now() - started)) }
    }, [paused, item.id])
    return <li className="success-toast"
        onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}>
        <CircleCheck className="success-toast-check" size={20} aria-hidden="true" />
        <span>{item.message}</span>
        <button type="button" className="success-toast-dismiss" aria-label="Dismiss success notification" onClick={() => dismissSuccessToast(item.id)}><X size={18} aria-hidden="true" /></button>
        <div className="success-toast-timer" aria-hidden="true"><div className="success-toast-timer-fill" style={{ animationPlayState: paused ? 'paused' : 'running' }} /></div>
    </li>
}

export default function SuccessToastHost() {
    const messages = useSyncExternalStore(subscribeSuccessToasts, getSuccessToasts, getServerSuccessToasts)
    return <div className="success-toast-host" role="status" aria-live="polite" aria-relevant="additions" aria-label="Success notifications">
        <ul>{messages.map(item => <SuccessToast key={item.id} item={item} />)}</ul>
    </div>
}
