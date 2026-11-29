import { useMemo, useState } from 'react'
import { SignPreviewContext } from './signPreviewContext'

export default function SignPreviewProvider({ children }) {
    const [active, setActive] = useState(null)
    const value = useMemo(() => ({ active, setActive }), [active])
    return <SignPreviewContext.Provider value={value}>{children}</SignPreviewContext.Provider>
}
