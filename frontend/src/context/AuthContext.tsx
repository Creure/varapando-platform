import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from '../services/api'
import type { User } from '../services/types'

const LOGIN_HISTORY_WINDOW = 30 * 24 * 60 * 60 * 1000

function recordSuccessfulLogin(userId: number) {
  const key = `varapando-promotion-login-history-${userId}`
  const now = Date.now()
  try {
    const saved = localStorage.getItem(key)
    const parsed: unknown = saved ? JSON.parse(saved) : []
    const history = Array.isArray(parsed) ? parsed as number[] : []
    const recent = history.filter((timestamp) => Number.isFinite(timestamp) && timestamp <= now && now - timestamp < LOGIN_HISTORY_WINDOW)
    recent.push(now)
    localStorage.setItem(key, JSON.stringify(recent))
  } catch { /* Login should work even if browser storage is disabled. */ }
  window.dispatchEvent(new CustomEvent('varapando:session-start', { detail: { userId } }))
}

export interface RegisterData {
  username: string
  email: string
  password: string
  birth_date: string
  invite?: string
  transfer_reference?: string
}

interface AuthState {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(!!getToken())

  const refresh = useCallback(async () => {
    try {
      setUser(await api.get<User>('/auth/me/'))
    } catch {
      setToken(null)
      setUser(null)
    }
  }, [])

  useEffect(() => {
    if (getToken()) refresh().finally(() => setLoading(false))
  }, [refresh])

  const enter = (r: { token: string; user: User }) => {
    setToken(r.token)
    setUser(r.user)
  }

  const value: AuthState = {
    user,
    loading,
    refresh,
    login: async (username, password) => {
      const result = await api.post<{ token: string; user: User }>('/auth/login/', { username, password })
      recordSuccessfulLogin(result.user.id)
      enter(result)
    },
    register: async (data) => {
      const result = await api.post<{ token: string; user: User }>('/auth/register/', data)
      recordSuccessfulLogin(result.user.id)
      enter(result)
    },
    logout: () => {
      setToken(null)
      setUser(null)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return v
}
