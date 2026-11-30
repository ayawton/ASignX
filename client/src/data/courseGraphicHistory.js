const limit = 20
const graphic = value => Object.fromEntries(Object.entries(value).filter(([key]) => key.startsWith('cover_')))
const same = (a, b) => JSON.stringify(graphic(a)) === JSON.stringify(graphic(b))

export function createGraphicHistory(value) {
    return { value, past: [], future: [], gesture: null }
}

export function beginGraphicChange(state) {
    return state.gesture ? state : { ...state, gesture: graphic(state.value) }
}

export function canUndoGraphic(state) {
    return state.past.length > 0 || Boolean(state.gesture && !same(state.gesture, state.value))
}

export function endGraphicChange(state) {
    if (!state.gesture) return state
    const changed = !same(state.gesture, state.value)
    return { ...state, gesture: null, past: changed ? [...state.past, state.gesture].slice(-limit) : state.past, future: changed ? [] : state.future }
}

export function changeGraphic(state, changes) {
    const value = { ...state.value, ...changes }
    if (same(state.value, value)) return { ...state, value }
    if (state.gesture) return { ...state, value }
    return { value, past: [...state.past, graphic(state.value)].slice(-limit), future: [], gesture: null }
}

export function undoGraphic(state) {
    state = endGraphicChange(state)
    if (!state.past.length) return state
    return { value: { ...state.value, ...state.past.at(-1) }, past: state.past.slice(0, -1), future: [graphic(state.value), ...state.future].slice(0, limit), gesture: null }
}

export function redoGraphic(state) {
    state = endGraphicChange(state)
    if (!state.future.length) return state
    return { value: { ...state.value, ...state.future[0] }, past: [...state.past, graphic(state.value)].slice(-limit), future: state.future.slice(1), gesture: null }
}
