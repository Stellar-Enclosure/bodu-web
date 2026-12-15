import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  getOAuthClient,
  isEmbeddedInPortal,
  loadTianquanSessionProfile,
  readTianquanAccessToken,
  restoreAuthSession,
  TIANQUAN_TOKEN_KEY,
} from './boduAuth'

export type BoduPermissionCode =
  | 'bodu:plan:write'
  | 'bodu:subscription:grant'
  | 'bodu:quota:credit'

export interface BoduAuthValue {
  readonly loading: boolean
  readonly authorized: boolean
  readonly identity: string
  readonly username: string
  readonly tenantId: string
  readonly tenantCode: string
  readonly superAdmin: boolean
  readonly error?: string
  readonly can: (permissionCode: BoduPermissionCode) => boolean
  readonly login: () => Promise<void>
  readonly logout: () => void
  readonly refresh: () => Promise<void>
}

const AuthContext = createContext<BoduAuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [identity, setIdentity] = useState('运营管理员')
  const [username, setUsername] = useState('admin')
  const [tenantId, setTenantId] = useState('1')
  const [tenantCode, setTenantCode] = useState('control')
  const [superAdmin, setSuperAdmin] = useState(false)
  const [permissions, setPermissions] = useState<readonly string[]>([])
  const [error, setError] = useState<string | undefined>(undefined)

  const bootstrap = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(undefined)
    try {
      const profile = await loadTianquanSessionProfile(signal)
      if (profile) {
        if (signal?.aborted) return
        setIdentity(profile.displayName)
        setUsername(profile.username)
        setTenantId(profile.tenantId)
        setTenantCode(profile.tenantCode || (profile.tenantId === '1' ? 'control' : ''))
        setSuperAdmin(profile.superAdmin)
        setPermissions(profile.permissions)
        setAuthorized(true)
        return
      }

      const oauthClient = getOAuthClient()
      if (oauthClient) {
        const oauthIdentity = await restoreAuthSession()
        if (signal?.aborted) return
        if (oauthIdentity) {
          setIdentity(oauthIdentity.subject)
          setUsername(oauthIdentity.subject)
          setTenantId(oauthIdentity.tenantId)
          setTenantCode(oauthIdentity.tenantId === '1' ? 'control' : '')
          setSuperAdmin(oauthIdentity.tenantId === '1')
          setPermissions([])
          setAuthorized(true)
          return
        }
      }

      if (!readTianquanAccessToken() && !oauthClient && !isEmbeddedInPortal()) {
        setIdentity('本地运营管理员')
        setUsername('local-ops')
        setTenantId('1')
        setTenantCode('control')
        setSuperAdmin(true)
        setPermissions([
          'bodu:plan:write',
          'bodu:subscription:grant',
          'bodu:quota:credit',
        ])
        setAuthorized(true)
        return
      }

      setAuthorized(false)
    } catch (err) {
      if (signal?.aborted) return
      setAuthorized(false)
      setError(err instanceof Error ? err.message : '身份认证校验失败')
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void bootstrap(controller.signal)
      }
    })
    return () => controller.abort()
  }, [bootstrap])

  const login = useCallback(async () => {
    setError(undefined)
    if (window.location.pathname.startsWith('/bodu')) {
      window.location.assign('/portal/')
      return
    }
    const client = getOAuthClient()
    if (client) {
      try {
        await client.login('/')
        return
      } catch (err) {
        setError(err instanceof Error ? err.message : '无法发起统一身份登录')
      }
    }
    window.location.assign('/portal/')
  }, [])

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TIANQUAN_TOKEN_KEY)
    } catch {
      // Ignore storage error
    }
    const client = getOAuthClient()
    client?.logout({ sso: false })
    setAuthorized(false)
    if (!isEmbeddedInPortal()) {
      window.location.assign('/portal/')
    }
  }, [])

  const refresh = useCallback(async () => {
    await bootstrap()
  }, [bootstrap])

  const permSet = useMemo(() => new Set(permissions), [permissions])

  const can = useCallback(
    (code: BoduPermissionCode): boolean => {
      if (!authorized) return false
      if (superAdmin || permSet.size === 0) return true
      return permSet.has(code) || permSet.has('bodu:*')
    },
    [authorized, permSet, superAdmin],
  )

  const value = useMemo<BoduAuthValue>(
    () => ({
      loading,
      authorized,
      identity,
      username,
      tenantId,
      tenantCode,
      superAdmin,
      error,
      can,
      login,
      logout,
      refresh,
    }),
    [
      authorized,
      can,
      error,
      identity,
      loading,
      login,
      logout,
      refresh,
      superAdmin,
      tenantCode,
      tenantId,
      username,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): BoduAuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
