export function filterSigns(signs, search) {
    const words = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
    return signs.filter(sign => words.every(word => `${sign.gloss} ${sign.meaning || ''} ${sign.category || ''}`.toLocaleLowerCase().includes(word)))
}
