/** Shared error popups belong to account flows and protected workspace routes. */
export function allowsErrorDialog(pathname) {
    return pathname === '/dashboard' || pathname.startsWith('/dashboard/') ||
        ['/login', '/register', '/forgot-password', '/reset-password', '/auth/callback', '/guest', '/profile', '/progress'].includes(pathname.replace(/\/+$/, ''))
}
