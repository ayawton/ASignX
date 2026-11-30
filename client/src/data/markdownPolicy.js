import { defaultUrlTransform } from 'react-markdown'

export function safeMarkdownUrl(value) {
    if (typeof value !== 'string' || value.startsWith('//')) return undefined
    // Reject controls, unescaped whitespace and backslashes before URL parsing.
    if ([...value].some(character => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127 || character === '\\')) return undefined
    const safe = defaultUrlTransform(value)
    if (!safe || (/^[a-z][a-z\d+.-]*:/i.test(safe) && !/^(https?:|mailto:)/i.test(safe))) return undefined
    return safe
}
