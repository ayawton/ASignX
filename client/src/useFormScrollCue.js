import { useEffect, useState } from 'react'
import { contentRemainsBelow } from './data/importLayout'

export default function useFormScrollCue(form, end, footer, active) {
    const [more, setMore] = useState(false)
    useEffect(() => {
        if (!active || !form.current || !end.current || !footer.current) return
        let frame = null
        const measure = () => {
            frame = null
            if (end.current && footer.current) setMore(contentRemainsBelow(end.current.getBoundingClientRect().top, footer.current.getBoundingClientRect().top, window.innerHeight))
        }
        const queue = () => { if (frame === null) frame = requestAnimationFrame(measure) }
        const observer = new ResizeObserver(queue)
        observer.observe(form.current); observer.observe(footer.current)
        window.addEventListener('scroll', queue, { passive: true }); window.addEventListener('resize', queue)
        queue()
        return () => {
            observer.disconnect(); window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue)
            if (frame !== null) cancelAnimationFrame(frame)
        }
    }, [form, end, footer, active])
    return more
}
