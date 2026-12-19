import {
  DashboardLoading,
  EmbeddedWorkbench,
  useEmbeddedWorkbench,
  useT,
  type AppCatalogStatus,
  type BridgeResult,
  type Presentation,
  type RouteTarget,
  type WorkbenchHost,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { App as AntdApp, Button, ConfigProvider, Result, Spin } from 'antd'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  createBrowserRouter,
  createMemoryRouter,
  Navigate,
  RouterProvider,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import {
  getOAuthClient,
  LOGIN_CALLBACK,
  POPUP_CALLBACK,
  relayPopupCallback,
} from './auth/boduAuth'
import { useBoduLocale } from './i18n/locale'
import { BoduLayout } from './layouts/BoduLayout'
import { OverviewPage } from './pages/OverviewPage'
import { PlansPage } from './pages/PlansPage'
import { QuotasPage } from './pages/QuotasPage'
import { SubscriptionsPage } from './pages/SubscriptionsPage'
import {
  buildBoduCatalogPages,
  matchBoduRoute,
  normalizeBoduRouteTarget,
} from './workbench/routes'

const configuredBase: string =
  import.meta.env.VITE_BASE_PATH ?? import.meta.env.BASE_URL ?? '/bodu/'
const basePath =
  configuredBase === '/' ? '/' : configuredBase.replace(/\/?$/, '/')

function OidcCallbackPage() {
  const navigate = useNavigate()
  const { isEn } = useBoduLocale()
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const client = getOAuthClient()
    if (!client) {
      void navigate('/overview', { replace: true })
      return
    }
    client
      .completeRedirect(window.location.href)
      .then((res) => {
        client.enableSilentRenewal()
        void navigate(res.returnTo || '/overview', { replace: true })
      })
      .catch((err: unknown) =>
        setError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'OIDC callback processing failed'
              : 'OIDC 回调处理失败',
        ),
      )
  }, [navigate, isEn])

  if (error) {
    return (
      <Result
        status="error"
        title={isEn ? 'Sign-In Callback Failed' : '登录回调失败'}
        subTitle={error}
        extra={
          <Button
            type="primary"
            onClick={() => void navigate('/overview', { replace: true })}
          >
            {isEn ? 'Back to Workbench' : '返回工作台'}
          </Button>
        }
      />
    )
  }
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        flex: '1 1 0%',
        width: '100%',
        height: '100%',
        minHeight: 320,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        boxSizing: 'border-box',
      }}
    >
      <Spin size="large" description={isEn ? 'Completing sign-in...' : '正在完成身份认证...'} />
    </div>
  )
}

function OidcPopupPage() {
  const { registrationId = '' } = useParams()
  const { isEn } = useBoduLocale()
  useEffect(() => {
    relayPopupCallback(registrationId)
  }, [registrationId])
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        flex: '1 1 0%',
        width: '100%',
        height: '100%',
        minHeight: 240,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        boxSizing: 'border-box',
      }}
    >
      <Spin size="large" description={isEn ? 'Syncing authentication state...' : '正在同步认证状态...'} />
    </div>
  )
}

function isDashboardPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return normalized === '/' || normalized === '/workbench' || normalized === '/dashboard' || normalized === '/overview'
}

function RequireBoduAuth({ children }: { children: ReactNode }) {
  const { loading, authorized, error, login } = useAuth()
  const tc = useT('common')
  const { pathname } = useLocation()
  if (loading) {
    const description = tc('authLoading')
    if (isDashboardPath(pathname)) {
      return (
        <div style={{ width: '100%', height: '100%', padding: 12, boxSizing: 'border-box', overflowY: 'auto' }}>
          <DashboardLoading
            loading
            description={description}
            kpiCount={4}
            chartColumns={[13, 11]}
            tableColumns={[24]}
          />
        </div>
      )
    }
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          flex: '1 1 0%',
          width: '100%',
          height: '100%',
          minHeight: 320,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          boxSizing: 'border-box',
        }}
      >
        <Spin size="large" description={description} />
      </div>
    )
  }
  if (!authorized) {
    return (
      <Result
        status="info"
        title={tc('platformTitle')}
        subTitle={error || tc('authPromptSubTitle')}
        extra={
          <Button type="primary" size="large" onClick={() => void login()}>
            {tc('signInPortal')}
          </Button>
        }
      />
    )
  }
  return <>{children}</>
}

const businessChildren = [
  { path: 'workbench', element: <OverviewPage /> },
  { path: 'overview', element: <Navigate to="/workbench" replace /> },
  { path: 'plans', element: <PlansPage /> },
  { path: 'subscriptions', element: <SubscriptionsPage /> },
  { path: 'quotas', element: <QuotasPage /> },
]

const standaloneRoutes = [
  { path: LOGIN_CALLBACK, element: <OidcCallbackPage /> },
  { path: POPUP_CALLBACK, element: <OidcPopupPage /> },
  {
    path: '/',
    element: (
      <AuthProvider>
        <RequireBoduAuth>
          <BoduLayout />
        </RequireBoduAuth>
      </AuthProvider>
    ),
    children: [
      { index: true, element: <Navigate to="/workbench" replace /> },
      ...businessChildren,
      { path: '*', element: <Navigate to="/workbench" replace /> },
    ],
  },
]

type NavigationRequestFn = (
  mode: 'push' | 'replace',
  target: { readonly path: string; readonly search?: string },
) => BridgeResult

function WorkbenchNavigationSync({
  requestNavRef,
}: {
  requestNavRef: { current: NavigationRequestFn | null }
}) {
  const { requestNavigation } = useEmbeddedWorkbench()
  useEffect(() => {
    requestNavRef.current = requestNavigation
    return () => {
      if (requestNavRef.current === requestNavigation) {
        requestNavRef.current = null
      }
    }
  }, [requestNavRef, requestNavigation])
  return null
}

function BoduWorkbenchBridge({
  workbenchHost,
  onPresent,
  requestNavRef,
  children,
}: {
  workbenchHost: WorkbenchHost
  onPresent: (
    presentation: Presentation,
    authorized: boolean,
  ) => Promise<BridgeResult> | BridgeResult
  requestNavRef: { current: NavigationRequestFn | null }
  children: ReactNode
}) {
  const { loading, authorized, error } = useAuth()
  const { isEn } = useBoduLocale()

  const status: AppCatalogStatus = loading
    ? 'authorizing'
    : error
      ? 'failed'
      : authorized
        ? 'ready'
        : 'denied'

  const pages = useMemo(() => {
    if (status !== 'ready') return []
    return buildBoduCatalogPages(isEn)
  }, [isEn, status])

  const handlePresent = useCallback(
    (presentation: Presentation) => onPresent(presentation, authorized),
    [authorized, onPresent],
  )

  return (
    <EmbeddedWorkbench
      host={workbenchHost}
      status={status}
      pages={pages}
      onPresent={handlePresent}
    >
      <WorkbenchNavigationSync requestNavRef={requestNavRef} />
      {children}
    </EmbeddedWorkbench>
  )
}

export function App() {
  const { isEn } = useBoduLocale()
  const [router, setRouter] = useState<
    | ReturnType<typeof createBrowserRouter>
    | ReturnType<typeof createMemoryRouter>
    | null
  >(null)
  const hostNavigationDepthRef = useRef(0)
  const hostNavigationSeqRef = useRef(0)
  const lastHostUrlRef = useRef('/__workbench/idle')
  const activePresentedTabKeyRef = useRef<string | undefined>(undefined)
  const requestNavRef = useRef<NavigationRequestFn | null>(null)

  useEffect(() => {
    let currentRouter:
      | ReturnType<typeof createBrowserRouter>
      | ReturnType<typeof createMemoryRouter>
      | undefined
    let unsubscribe: (() => void) | undefined
    let active = true

    queueMicrotask(() => {
      if (!active) return
      const workbenchHost = window.$wujie?.props?.workbenchHost
      if (!workbenchHost) {
        const trimmedBase =
          basePath === '/' ? '/bodu' : basePath.replace(/\/$/, '')
        const pathname = window.location.pathname
        const basename =
          pathname === trimmedBase || pathname.startsWith(`${trimmedBase}/`)
            ? trimmedBase
            : '/'
        currentRouter = createBrowserRouter(standaloneRoutes, { basename })
        setRouter(currentRouter)
        return
      }

      const navigateFromHost = async (nextUrl: string) => {
        if (!currentRouter) return
        const seq = ++hostNavigationSeqRef.current
        lastHostUrlRef.current = nextUrl
        hostNavigationDepthRef.current += 1
        try {
          await currentRouter.navigate(nextUrl, { replace: true })
          if (hostNavigationSeqRef.current === seq) {
            lastHostUrlRef.current = nextUrl
          }
        } finally {
          hostNavigationDepthRef.current = Math.max(
            0,
            hostNavigationDepthRef.current - 1,
          )
        }
      }

      const memRouter = createMemoryRouter(
        [
          { path: LOGIN_CALLBACK, element: <OidcCallbackPage /> },
          { path: POPUP_CALLBACK, element: <OidcPopupPage /> },
          {
            path: '/',
            element: (
              <AuthProvider>
                <BoduWorkbenchBridge
                  workbenchHost={workbenchHost}
                  requestNavRef={requestNavRef}
                  onPresent={async (
                    presentation,
                    authorized,
                  ): Promise<BridgeResult> => {
                    if (presentation.signal.aborted) {
                      return { ok: false, code: 'SUPERSEDED' }
                    }
                    if (presentation.mode === 'suspend') {
                      return { ok: true }
                    }
                    if (presentation.mode === 'close') {
                      if (
                        activePresentedTabKeyRef.current === presentation.tabKey
                      ) {
                        activePresentedTabKeyRef.current = undefined
                        const currentPath =
                          currentRouter?.state.location.pathname ??
                          '/__workbench/idle'
                        if (currentPath !== '/__workbench/idle') {
                          await navigateFromHost('/__workbench/idle')
                        }
                      }
                      return { ok: true }
                    }
                    const targetPath = normalizeBoduRouteTarget(
                      presentation.target.path,
                    )
                    const matched = matchBoduRoute(targetPath)
                    if (!matched) {
                      return { ok: false, code: 'NOT_FOUND' }
                    }
                    if (!authorized) {
                      return { ok: false, code: 'DENIED' }
                    }
                    activePresentedTabKeyRef.current = presentation.tabKey
                    await navigateFromHost(
                      `${targetPath}${presentation.target.search}`,
                    )
                    return { ok: true }
                  }}
                >
                  <RequireBoduAuth>
                    <BoduLayout />
                  </RequireBoduAuth>
                </BoduWorkbenchBridge>
              </AuthProvider>
            ),
            children: [
              { path: '__workbench/idle', element: null },
              ...businessChildren,
            ],
          },
        ],
        { initialEntries: ['/__workbench/idle'] },
      )

      unsubscribe = memRouter.subscribe((state) => {
        if (hostNavigationDepthRef.current > 0) return
        if (state.location.pathname === '/__workbench/idle') return
        if (!matchBoduRoute(state.location.pathname)) return
        const mode = state.historyAction === 'REPLACE' ? 'replace' : 'push'
        const target: RouteTarget = {
          path: state.location.pathname,
          search: state.location.search,
        }
        hostNavigationDepthRef.current += 1
        void memRouter
          .navigate(lastHostUrlRef.current, { replace: true })
          .finally(() => {
            hostNavigationDepthRef.current = Math.max(
              0,
              hostNavigationDepthRef.current - 1,
            )
            requestNavRef.current?.(mode, target)
          })
      })

      currentRouter = memRouter
      setRouter(memRouter)
    })

    return () => {
      active = false
      unsubscribe?.()
      currentRouter?.dispose()
    }
  }, [])

  if (!router) return null
  return (
    <ConfigProvider locale={isEn ? enUS : zhCN}>
      <AntdApp
        style={{
          height: '100%',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <RouterProvider router={router} />
      </AntdApp>
    </ConfigProvider>
  )
}

export default App
