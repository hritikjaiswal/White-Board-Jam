import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from './AuthContext'
import { fetchMe, logoutUser, sendOtpRequest, verifyOtpRequest } from '../services/api'
import { disconnectEcho, initEcho } from '../services/echo'
import type { User } from '../types/auth'

const TOKEN_KEY = 'whiteboard_token'
const USER_KEY = 'whiteboard_user'

function loadStoredAuth(): { token: string | null; user: User | null } {
  const token = localStorage.getItem(TOKEN_KEY)
  const rawUser = localStorage.getItem(USER_KEY)
  return {
    token,
    user: rawUser ? (JSON.parse(rawUser) as User) : null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = loadStoredAuth()
  const [user, setUser] = useState<User | null>(stored.user)
  const [token, setToken] = useState<string | null>(stored.token)
  const [isLoading, setIsLoading] = useState(true)

  const persistAuth = useCallback((nextUser: User, nextToken: string) => {
    setUser(nextUser)
    setToken(nextToken)
    localStorage.setItem(TOKEN_KEY, nextToken)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    initEcho(nextToken)
  }, [])

  const clearAuth = useCallback(() => {
    setUser(null)
    setToken(null)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    disconnectEcho()
  }, [])

  useEffect(() => {
    const bootstrap = async () => {
      if (!stored.token) {
        setIsLoading(false)
        return
      }

      try {
        initEcho(stored.token)
        const me = await fetchMe(stored.token)
        setUser(me)
        setToken(stored.token)
      } catch {
        clearAuth()
      } finally {
        setIsLoading(false)
      }
    }

    void bootstrap()
  }, [clearAuth, stored.token])

  const sendOtp = useCallback(async (email: string, name?: string) => {
    return sendOtpRequest(email, name)
  }, [])

  const verifyOtp = useCallback(async (email: string, otp: string) => {
    const response = await verifyOtpRequest(email, otp)
    persistAuth(response.user, response.token)
  }, [persistAuth])

  const logout = useCallback(async () => {
    if (token) {
      try {
        await logoutUser(token)
      } catch {
        // Clear local session even if API call fails
      }
    }
    clearAuth()
  }, [clearAuth, token])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    isLoading,
    sendOtp,
    verifyOtp,
    logout,
  }), [user, token, isLoading, sendOtp, verifyOtp, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
