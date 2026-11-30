// Share only simultaneous identical reads. Completed responses and auth decisions
// are never cached, and credentials form part of the private in-memory key.
const reads = new Map()
export async function apiRequest(path, options = {}) {
    const { silentErrorDialog: _silent, ...request } = options
    const method = (request.method || 'GET').toUpperCase()
    const share = method === 'GET' && Object.keys(request).every(key => ['method', 'headers'].includes(key))
    if (method !== 'GET') reads.clear()
    const headers = new Headers(request.headers)
    const key = share ? JSON.stringify([path, [...headers.entries()]]) : null
    let pending = key && reads.get(key)
    if (!pending) {
        pending = (async () => {
            const response = await fetch(path, { ...request, headers })
            return { status: response.status, ok: response.ok, body: await response.json() }
        })()
        if (key) {
            reads.set(key, pending)
            const cleanup = () => { if (reads.get(key) === pending) reads.delete(key) }
            pending.then(cleanup, cleanup)
        }
    }
    const result = await pending
    return { ...result, body: structuredClone(result.body) }
}
