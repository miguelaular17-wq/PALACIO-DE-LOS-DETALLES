import { Routes, Route } from 'react-router-dom'
import StorePage from './pages/StorePage'
import CatalogPage from './pages/CatalogPage'
import AdminPage from './pages/AdminPage'
import LoginPage from './pages/LoginPage'
import AccountPage from './pages/AccountPage'
import CheckoutPage from './pages/CheckoutPage'
import JoinPage from './pages/JoinPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProtectedRoute from './components/ProtectedRoute'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StorePage />} />
      <Route path="/catalogo" element={<CatalogPage />} />
      <Route path="/producto/:id" element={<ProductDetailPage />} />
      <Route path="/unete" element={<JoinPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/cuenta"
        element={
          <ProtectedRoute role="cliente">
            <AccountPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/checkout"
        element={
          <ProtectedRoute role="cliente">
            <CheckoutPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <AdminPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}
