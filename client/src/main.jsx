import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './auth'
import ErrorDialogHost from './components/ErrorDialogHost'
import SuccessToastHost from './components/SuccessToastHost'
import './design-system.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider><App /><ErrorDialogHost /><SuccessToastHost /></AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

