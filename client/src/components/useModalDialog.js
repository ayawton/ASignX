import { useEffect, useRef } from 'react'

export default function useModalDialog() {
    const ref = useRef(null)
    useEffect(() => {
        const dialog = ref.current
        const trigger = document.activeElement
        dialog.showModal()
        return () => {
            dialog.querySelectorAll('video').forEach(video => video.pause())
            dialog.close()
            if (trigger?.isConnected) trigger.focus()
        }
    }, [])
    return ref
}
