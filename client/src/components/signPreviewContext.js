import { createContext, useContext, useState } from 'react'

export const SignPreviewContext = createContext(null)

export function useSignPreview() {
    const shared = useContext(SignPreviewContext)
    const [active, setActive] = useState(null)
    return shared || { active, setActive }
}
