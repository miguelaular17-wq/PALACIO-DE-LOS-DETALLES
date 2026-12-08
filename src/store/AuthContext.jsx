import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'

// Claves de la versión anterior, que guardaba usuarios y contraseñas en el navegador.
const LEGACY_KEYS = ['palacio-auth-v1', 'palacio-users-v1']

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true))
  }, [])

  async function call(path, method, body) {
    try {
      const data = await api(path, { method, body })
      setUser(data.user)
      return { ok: true, user: data.user }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }

  const login = ({ email, password }) => call('/auth/login', 'POST', { email, password })
  const register = (data) => call('/auth/register', 'POST', data)
  const updateProfile = (patch) => call('/auth/me', 'PATCH', patch)

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setUser(null)
  }

  const value = {
    user,
    ready,
    isAdmin: user?.role === 'admin',
    isCliente: user?.role === 'cliente',
    isLoggedIn: !!user,
    login,
    register,
    logout,
    updateProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
