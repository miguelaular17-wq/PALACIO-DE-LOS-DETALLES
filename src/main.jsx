import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ShopProvider } from './store/ShopContext'
import { AuthProvider } from './store/AuthContext'
import { RateProvider } from './store/RateContext'
import { BrandProvider } from './store/BrandContext'
import './styles/index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <BrandProvider>
        <AuthProvider>
          <RateProvider>
            <ShopProvider>
              <App />
            </ShopProvider>
          </RateProvider>
        </AuthProvider>
      </BrandProvider>
    </BrowserRouter>
  </StrictMode>,
)
