export function showErrorDialog({ title = 'Unable to complete the action', message = 'Please try again.', fields, onRetry, focusTarget } = {}) {
    if (typeof window === 'undefined' || !window.dispatchEvent || typeof CustomEvent === 'undefined') return
    const validation = fields && Object.keys(fields).length > 0
    window.dispatchEvent(new CustomEvent('asignx:error', { detail: {
        title: validation ? 'Some fields need attention' : title,
        message: validation ? 'Please correct the highlighted fields before saving.' : message,
        validation, onRetry, focusTarget,
    } }))
}
