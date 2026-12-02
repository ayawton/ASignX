import { useEffect, useId } from 'react'
import { Play, X } from 'lucide-react'
import { useSignPreview } from './signPreviewContext'
import SignMedia from './SignMedia'

export default function SignPreview({ sign, children, enabled = true, beforeToggle, afterToggle }) {
    const key = useId()
    const { active, setActive } = useSignPreview()
    const path = sign?.demo_path || (sign?.images?.length ? `images:${sign.id}` : null)
    const signId = sign?.id
    const open = enabled && Boolean(path) && active?.key === key && active.path === path && active.signId === signId
    useEffect(() => () => setActive(previous => previous?.key === key ? null : previous), [key, path, signId, enabled, setActive])
    return <div className={`sign-preview-control${beforeToggle ? ' has-reorder-actions' : ''}`}>
        {children}
        {beforeToggle}
        <button type="button" className="sign-preview-toggle" disabled={!path || !enabled}
            aria-label={`${open ? 'Hide' : 'Preview'} ${sign?.gloss || 'sign'} demonstration`}
            title={path ? (open ? 'Hide media preview' : 'Preview sign media') : 'No demonstration available'}
            aria-expanded={open} aria-controls={open ? `${key}-video` : undefined}
            onClick={() => setActive(open ? null : { key, path, signId })}>
            {open ? <X size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
        </button>
        {afterToggle}
        {open && <div id={`${key}-video`} className="sign-inline-preview"><SignMedia key={path} sign={sign} autoPlay loop /></div>}
    </div>
}
