import { useCallback, useEffect, useState } from 'react'
import { api, useAuth } from '../auth'

export default function useLeaderboard(limit = 20) {
    const { user } = useAuth()
    const [state, setState] = useState({ data: null, error: '', refreshing: true, key: '' })
    const [attempt, setAttempt] = useState(0)
    const retry = useCallback(() => {
        setState(previous => ({ ...previous, error: '', refreshing: true }))
        setAttempt(value => value + 1)
    }, [])
    const key = `${user?.id}:${limit}:${attempt}`
    useEffect(() => {
        let active = true
        if (user?.role === 'guest') return
        api(`/me/leaderboard?limit=${limit}`, { silentErrorDialog: true })
            .then(data => { if (active) setState({ data, error: '', refreshing: false, key }) })
            .catch(() => { if (active) setState(previous => ({ ...previous, error: 'We could not load the leaderboard. Please try again.', refreshing: false, key })) })
        return () => { active = false }
    }, [user?.id, user?.role, limit, key])
    useEffect(() => {
        const visible = () => { if (document.visibilityState === 'visible') retry() }
        window.addEventListener('asignx-learning-activity', retry)
        window.addEventListener('asignx:leaderboard-visibility', retry)
        document.addEventListener('visibilitychange', visible)
        return () => {
            window.removeEventListener('asignx-learning-activity', retry)
            window.removeEventListener('asignx:leaderboard-visibility', retry)
            document.removeEventListener('visibilitychange', visible)
        }
    }, [retry])
    useEffect(() => {
        if (!state.data?.resets_at) return
        const timer = setTimeout(retry, Math.max(1000, new Date(state.data.resets_at).getTime() - Date.now() + 1000))
        return () => clearTimeout(timer)
    }, [state.data?.resets_at, retry])
    return user?.role === 'guest' ? { data: { guest: true }, error: '', refreshing: false, retry }
        : { ...state, refreshing: state.refreshing || state.key !== key, retry }
}
