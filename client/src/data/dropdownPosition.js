export function dropdownPosition(anchor, panel, viewport) {
    const margin = 16, gap = 6
    const below = Math.max(0, viewport.height - anchor.bottom - margin - gap)
    const above = Math.max(0, anchor.top - margin - gap)
    const opensBelow = below >= panel.height || below >= above
    const maxHeight = Math.min(520, opensBelow ? below : above)
    const height = Math.min(panel.height, maxHeight)
    return {
        left: Math.max(margin, Math.min(anchor.left, viewport.width - panel.width - margin)),
        top: Math.max(margin, Math.min(opensBelow ? anchor.bottom + gap : anchor.top - gap - height, viewport.height - margin - height)),
        maxHeight,
    }
}
