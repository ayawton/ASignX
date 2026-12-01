const empty = []
let messages = empty
let nextId = 0
const listeners = new Set()
export const getSuccessToasts = () => messages
export const getServerSuccessToasts = () => empty
export function subscribeSuccessToasts(listener) { listeners.add(listener); return () => listeners.delete(listener) }
function publish(next) { messages = next; listeners.forEach(listener => listener()) }
export function showSuccessToast(message) {
    if (typeof message !== 'string' || !message.trim()) return
    const text = message.trim()
    const existing = messages.find(item => item.message === text)
    if (existing) return existing.id
    const id = ++nextId
    publish([...messages, { id, message: text }].slice(-3))
    return id
}
export function dismissSuccessToast(id) {
    if (messages.some(item => item.id === id)) publish(messages.filter(item => item.id !== id))
}
