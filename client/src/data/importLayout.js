// A tall source card scrolls normally until its bottom fits, then follows the
// preview. A short source card stays just below the workspace header.
export function sourceStickyTop(cardHeight, viewportHeight, headerHeight) {
 return Math.min(headerHeight + 16, viewportHeight - cardHeight - 16)
}

export function contentRemainsBelow(contentEnd, footerTop, viewportHeight) {
 return contentEnd > Math.min(footerTop, viewportHeight) + 2
}

export function shouldShowPreviewReturn(cardHeight, viewportHeight, headerHeight, headingTop) {
 return cardHeight > viewportHeight - headerHeight - 24 + 2 && headingTop < headerHeight + 24 - 100
}
