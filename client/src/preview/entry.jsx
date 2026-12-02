import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import PreviewApp from './main'

createRoot(document.getElementById('root')).render(<StrictMode><HashRouter><PreviewApp /></HashRouter></StrictMode>)
