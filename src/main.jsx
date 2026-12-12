import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import RecoveryBoundary from './components/RecoveryBoundary'
import { I18nProvider } from './lib/i18n'
import { AuthProvider } from './lib/auth'
import { AppearanceProvider } from './lib/appearance'
import './styles.css'
import './premium.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RecoveryBoundary>
    <AppearanceProvider>
    <I18nProvider>
      <AuthProvider>
        <HashRouter>
          <App />
        </HashRouter>
      </AuthProvider>
    </I18nProvider>
    </AppearanceProvider>
    </RecoveryBoundary>
  </StrictMode>,
)
