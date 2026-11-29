import { useEffect, useId } from 'react'
import { Play, X } from 'lucide-react'
import { useSignPreview } from './signPreviewContext'
import SignVideo from './SignVideo'

export default function SignPreview({ sign, children, enabled = true, beforeToggle, afterToggle }) {
    const key = useId()
    const { active, setActive } = useSignPreview()
    const path = sign?.demo_path
    const signId = sign?.id
    const open = enabled && Boolean(path) && active?.key === key && active.path === path && active.signId === signId
    useEffect(() => () => setActive(previous => previous?.key === key ? null : previous), [key, path, signId, enabled, setActive])
    return <div className={`sign-preview-control${beforeToggle ? ' has-reorder-actions' : ''}`}>
        {children}
        {beforeToggle}
        <button type="button" className="sign-preview-toggle" disabled={!path || !enabled}
            aria-label={`${open ? 'Hide' : 'Preview'} ${sign?.gloss || 'sign'} video`}
            title={path ? (open ? 'Hide video preview' : 'Preview sign video') : 'No video available'}
            aria-expanded={open} aria-controls={open ? `${key}-video` : undefined}
            onClick={() => setActive(open ? null : { key, path, signId })}>
            {open ? <X size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
        </button>
        {afterToggle}
        {open && <div id={`${key}-video`} className="sign-inline-preview"><SignVideo key={path} path={path} label={sign.gloss} autoPlay loop /></div>}
    </div>
}
