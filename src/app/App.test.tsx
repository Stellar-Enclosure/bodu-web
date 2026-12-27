import {
  bridgeOk,
  resetTianquanSessionForTest,
  TIANSHU_LOCALE_STORAGE_KEY,
  writePlatformLocale,
  type AppCatalogUpdate,
  type RouteRequest,
  type StellarTianquanAuthBridge,
  type TianshuLocaleHost,
  type WorkbenchHost,
  type WorkbenchPort,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { boduI18n } from '../i18n'
import { BODU_ACTION_CODES, BODU_PAGE_CODES } from '../permissions/codes'
import App from './App'

interface TestWujieWindow extends Window {
  __STELLAR_TIANQUAN_AUTH__?: StellarTianquanAuthBridge
  $wujie?: {
    props?: {
      embedded?: boolean
      workbenchHost?: WorkbenchHost
      tianshuLocaleHost?: TianshuLocaleHost
    }
  }
}

const SAMPLE_SCHEMES = [
  {
    id: 1,
    tenantId: 1,
    appCode: 'smart-reader',
    nameZh: 'Smart Reader 阅读会员',
    nameEn: 'Smart Reader Membership',
    schemeType: 'PRODUCT_SUBSCRIPTION',
    primaryQuotaCode: 'AI_CREDITS',
    description: '学术阅读订阅体系',
    status: 'ACTIVE',
    sortOrder: 10,
    planCount: 2,
    entitlementCount: 3,
  },
  {
    id: 2,
    tenantId: 1,
    appCode: 'developer-api',
    nameZh: '开放平台 API 会员',
    nameEn: 'Developer API Membership',
    schemeType: 'API_METERING',
    primaryQuotaCode: 'API_TOKENS',
    description: '开放接口计量体系',
    status: 'ACTIVE',
    sortOrder: 20,
    planCount: 2,
    entitlementCount: 3,
  },
]

const SAMPLE_ENTITLEMENTS = [
  {
    id: 1,
    tenantId: 1,
    appCode: 'smart-reader',
    entitlementCode: 'monthly_ai_credits',
    nameZh: '周期 AI 额度',
    nameEn: 'Periodic AI Credits',
    category: 'QUOTA',
    valueType: 'NUMBER',
    unitZh: '积分/月',
    unitEn: 'credits/mo',
    defaultValue: '50',
    status: 'ACTIVE',
    sortOrder: 10,
  },
  {
    id: 2,
    tenantId: 1,
    appCode: 'smart-reader',
    entitlementCode: 'max_online_devices',
    nameZh: '并发在线设备上限',
    nameEn: 'Max Online Devices',
    category: 'LIMIT',
    valueType: 'NUMBER',
    unitZh: '台',
    unitEn: 'devices',
    defaultValue: '2',
    status: 'ACTIVE',
    sortOrder: 20,
  },
  {
    id: 3,
    tenantId: 1,
    appCode: 'smart-reader',
    entitlementCode: 'ai_deep_research_enabled',
    nameZh: 'AI 深度综述引擎',
    nameEn: 'AI Deep Research Engine',
    category: 'FEATURE',
    valueType: 'BOOLEAN',
    unitZh: '',
    unitEn: '',
    defaultValue: 'false',
    status: 'ACTIVE',
    sortOrder: 30,
  },
  {
    id: 11,
    tenantId: 1,
    appCode: 'developer-api',
    entitlementCode: 'rpm_rate_limit',
    nameZh: '并发速率限额',
    nameEn: 'Rate Limit (RPM)',
    category: 'LIMIT',
    valueType: 'NUMBER',
    unitZh: 'RPM',
    unitEn: 'RPM',
    defaultValue: '60',
    status: 'ACTIVE',
    sortOrder: 30,
  },
  {
    id: 12,
    tenantId: 1,
    appCode: 'developer-api',
    entitlementCode: 'webhook_push_enabled',
    nameZh: '事件 Webhook 推送',
    nameEn: 'Event Webhook Push',
    category: 'FEATURE',
    valueType: 'BOOLEAN',
    unitZh: '',
    unitEn: '',
    defaultValue: 'false',
    status: 'ACTIVE',
    sortOrder: 40,
  },
]

const SAMPLE_PLANS = [
  {
    id: 1,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'FREE',
    nameZh: '免费基础版',
    nameEn: 'Free Starter',
    memberType: 'INDIVIDUAL',
    tierLevel: 0,
    billingCycle: 'FOREVER',
    priceCents: 0,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 50,
    maxOnlineDevices: 2,
    features: {
      max_online_devices: 2,
      ai_deep_research_enabled: false,
    },
    featuresJson: '{}',
    description: '',
    status: 'ACTIVE',
    sortOrder: 10,
  },
  {
    id: 2,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'SCHOLAR',
    nameZh: '学术教育版',
    nameEn: 'Scholar Edition',
    memberType: 'ACADEMIC',
    tierLevel: 10,
    billingCycle: 'MONTHLY',
    priceCents: 1900,
    currency: 'CNY',
    eduOnly: true,
    monthlyAiCredits: 1000,
    maxOnlineDevices: 4,
    features: {
      max_online_devices: 4,
      ai_deep_research_enabled: true,
    },
    featuresJson: '{}',
    description: '',
    status: 'ACTIVE',
    sortOrder: 20,
  },
  {
    id: 11,
    tenantId: 1,
    appCode: 'developer-api',
    planCode: 'DEV_GROWTH',
    nameZh: '开发者成长版',
    nameEn: 'Developer Growth',
    memberType: 'INDIVIDUAL',
    tierLevel: 10,
    billingCycle: 'MONTHLY',
    priceCents: 9900,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 2000,
    maxOnlineDevices: 10,
    features: {
      max_online_devices: 10,
      rpm_rate_limit: 600,
      webhook_push_enabled: false,
    },
    featuresJson: '{}',
    description: '',
    status: 'ACTIVE',
    sortOrder: 10,
  },
  {
    id: 12,
    tenantId: 1,
    appCode: 'developer-api',
    planCode: 'API_ENTERPRISE',
    nameZh: '企业高并发专线版',
    nameEn: 'Enterprise Dedicated API',
    memberType: 'ENTERPRISE',
    tierLevel: 30,
    billingCycle: 'YEARLY',
    priceCents: 499900,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 50000,
    maxOnlineDevices: 50,
    features: {
      max_online_devices: 50,
      rpm_rate_limit: 6000,
      webhook_push_enabled: true,
    },
    featuresJson: '{}',
    description: '',
    status: 'ACTIVE',
    sortOrder: 20,
  },
]

interface RecordedCall {
  readonly url: string
  readonly method: string
  readonly acceptLanguage: string | null
  readonly csrfHeader: string | null
  readonly credentials?: RequestCredentials
  readonly body: unknown
}

function createFetchMock(recorded: RecordedCall[]) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = (init?.method ?? 'GET').toUpperCase()
    const headers = new Headers(init?.headers)
    const acceptLanguage = headers.get('Accept-Language')
    const csrfHeader = headers.get('X-CSRF')
    const rawBody: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    recorded.push({
      url,
      method,
      acceptLanguage,
      csrfHeader,
      credentials: init?.credentials,
      body: rawBody,
    })

    const jsonResp = (data: unknown, status = 200) =>
      new Response(
        JSON.stringify({
          success: true,
          code: status,
          message: acceptLanguage === 'en-US' ? 'Success' : '操作成功',
          data,
        }),
        {
          status,
          headers: { 'Content-Type': 'application/json' },
        },
      )

    if (url.endsWith('/bff/auth/me')) {
      return jsonResp({
        tenantId: 1,
        tenantCode: 'control',
        superAdmin: false,
        username: 'portal-ops',
        realName: '工作台运营员',
        subscribedApps: ['bodu'],
        pageCodes: Object.values(BODU_PAGE_CODES),
        actionCodes: Object.values(BODU_ACTION_CODES),
      })
    }

    if (url.startsWith('/tianshu/api/v1/tianshu/i18n/runtime/pages')) {
      const parsed = new URL(url, 'http://localhost')
      const reqLocale = parsed.searchParams.get('locale') || 'zh-CN'
      return jsonResp({
        locale: reqLocale,
        defaultLocale: 'zh-CN',
        pages: {},
        elements: {},
      })
    }

    if (url.includes('/api/v1/bodu/admin/overview')) {
      return jsonResp({
        activePaidSubscriptions: 42,
        scholarSubscriptions: 18,
        totalSchemes: 2,
        totalPlans: 4,
        activePlans: 4,
        totalWallets: 156,
        totalCreditsGranted: 98500,
        totalCreditsConsumed: 41200,
        planDistribution: SAMPLE_PLANS.map((p, idx) => ({
          appCode: p.appCode,
          planCode: p.planCode,
          nameZh: p.nameZh,
          nameEn: p.nameEn,
          memberType: p.memberType,
          tierLevel: p.tierLevel,
          billingCycle: p.billingCycle,
          priceCents: p.priceCents,
          currency: p.currency,
          status: p.status,
          activeSubscriptions: idx === 0 ? 114 : 14,
        })),
      })
    }

    if (url.includes('/api/v1/bodu/admin/schemes') && method === 'GET') {
      return jsonResp(SAMPLE_SCHEMES)
    }

    if (url.includes('/api/v1/bodu/admin/schemes') && method === 'POST') {
      const payload = rawBody as Record<string, unknown>
      return jsonResp({
        id: 100,
        tenantId: 1,
        appCode: payload.appCode,
        nameZh: payload.nameZh,
        nameEn: payload.nameEn,
        schemeType: payload.schemeType,
        primaryQuotaCode: payload.primaryQuotaCode,
        description: payload.description ?? '',
        status: 'ACTIVE',
        sortOrder: 50,
        planCount: 0,
        entitlementCount: 2,
      })
    }

    if (url.includes('/api/v1/bodu/admin/entitlements') && method === 'GET') {
      return jsonResp(SAMPLE_ENTITLEMENTS)
    }

    if (url.includes('/api/v1/bodu/admin/entitlements') && method === 'POST') {
      const payload = rawBody as Record<string, unknown>
      return jsonResp({
        id: 200,
        tenantId: 1,
        ...payload,
      })
    }

    if (url.includes('/api/v1/bodu/admin/plans/matrix') && method === 'PUT') {
      return jsonResp(SAMPLE_PLANS)
    }

    if (url.includes('/api/v1/bodu/admin/plans') && method === 'GET') {
      return jsonResp(SAMPLE_PLANS)
    }

    if (url.includes('/api/v1/bodu/admin/plans') && method === 'POST') {
      const payload = rawBody as Record<string, unknown>
      return jsonResp({
        ...SAMPLE_PLANS[1],
        id: 100000,
        appCode: payload.appCode,
        planCode: payload.planCode,
        nameZh: payload.nameZh,
        nameEn: payload.nameEn,
      })
    }

    if (url.includes('/api/v1/bodu/admin/subscriptions/grant') && method === 'POST') {
      return jsonResp({
        tenantId: 1,
        customerId: 100001,
        appCode: 'smart-reader',
        activePlanCode: 'SCHOLAR',
        activePlanName: 'Scholar Edition',
        tierLevel: 10,
        expiresAt: '2027-01-15T00:00:00Z',
        maxOnlineDevices: 4,
        features: { max_online_devices: 4 },
        quotas: {
          AI_CREDITS: {
            periodicBalance: 1000,
            permanentBalance: 100,
            totalAvailable: 1100,
            periodResetAt: '2027-01-15T00:00:00Z',
          },
        },
      })
    }

    if (url.includes('/api/v1/bodu/admin/subscriptions')) {
      return jsonResp({
        items: [
          {
            id: 100001,
            tenantId: 1,
            customerId: 100001,
            appCode: 'smart-reader',
            planCode: 'SCHOLAR',
            planNameZh: '学术教育版',
            planNameEn: 'Scholar Edition',
            status: 'ACTIVE',
            sourceType: 'LIESI_REDEEM',
            idempotencyKey: 'liesi-sub-100001',
            startedAt: '2026-12-01T00:00:00Z',
            expiresAt: '2026-12-31T00:00:00Z',
            note: 'Campus promo',
          },
        ],
        total: 1,
        pageNo: 1,
        pageSize: 50,
      })
    }

    if (url.includes('/api/v1/bodu/admin/quotas/credit') && method === 'POST') {
      return jsonResp({
        id: 100001,
        tenantId: 1,
        customerId: 100001,
        appCode: 'smart-reader',
        quotaCode: 'AI_CREDITS',
        periodicBalance: 1000,
        periodicGrantAmount: 1000,
        periodResetAt: '2027-01-01T00:00:00Z',
        permanentBalance: 400,
        totalAvailable: 1400,
        totalConsumed: 120,
        updatedAt: '2026-12-15T08:00:00Z',
      })
    }

    if (url.includes('/api/v1/bodu/admin/quotas/ledger')) {
      return jsonResp({
        items: [
          {
            id: 200001,
            tenantId: 1,
            customerId: 100001,
            appCode: 'smart-reader',
            quotaCode: 'AI_CREDITS',
            txType: 'CONSUME',
            periodicDelta: -50,
            permanentDelta: -10,
            periodicAfter: 0,
            permanentAfter: 90,
            sourceType: 'APP_CONSUME',
            idempotencyKey: 'qa-dual-bucket-01',
            note: 'Cross-paper synthesis',
            createdAt: '2026-12-15T07:30:00Z',
          },
        ],
        total: 1,
        pageNo: 1,
        pageSize: 50,
      })
    }

    if (url.includes('/api/v1/bodu/admin/quotas')) {
      return jsonResp({
        items: [
          {
            id: 100001,
            tenantId: 1,
            customerId: 100001,
            appCode: 'smart-reader',
            quotaCode: 'AI_CREDITS',
            periodicBalance: 1000,
            periodicGrantAmount: 1000,
            periodResetAt: '2027-01-01T00:00:00Z',
            permanentBalance: 100,
            totalAvailable: 1100,
            totalConsumed: 120,
            updatedAt: '2026-12-15T07:00:00Z',
          },
        ],
        total: 1,
        pageNo: 1,
        pageSize: 50,
      })
    }

    return jsonResp({})
  })
}

function renderBoduApp(initialPath = '/bodu/overview', workbenchHost?: WorkbenchHost) {
  window.history.pushState({}, '', initialPath)
  return render(<App workbenchHost={workbenchHost} queryRetry={false} />)
}

describe('Bodu Unified Membership Hub Workbench App', () => {
  let recordedCalls: RecordedCall[]

  beforeEach(async () => {
    recordedCalls = []
    window.localStorage.clear()
    window.localStorage.setItem(TIANSHU_LOCALE_STORAGE_KEY, 'zh-CN')
    delete (window as TestWujieWindow).$wujie
    delete (window as TestWujieWindow).__STELLAR_TIANQUAN_AUTH__
    resetTianquanSessionForTest()
    boduI18n.resetForTest()
    vi.stubGlobal('fetch', createFetchMock(recordedCalls))
    await boduI18n.ensureInitialized()
  })

  afterEach(() => {
    cleanup()
    delete (window as TestWujieWindow).$wujie
    delete (window as TestWujieWindow).__STELLAR_TIANQUAN_AUTH__
    vi.unstubAllGlobals()
  })

  it('renders standalone shell with bodu-lang-toggle, navigation, and overview KPIs', async () => {
    const { container } = renderBoduApp('/bodu/overview')

    await waitFor(() => {
      expect(screen.getByText('生效付费订阅')).toBeInTheDocument()
      expect(screen.getAllByText('免费基础版').length).toBeGreaterThan(0)
    })

    expect(container.querySelector('[data-workbench-app-id="bodu"]')).toBeInTheDocument()
    const langToggle = screen.getByTestId('bodu-lang-toggle')
    expect(langToggle).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(langToggle)
    })

    await waitFor(() => {
      expect(screen.getByText('Active Paid Subscriptions')).toBeInTheDocument()
      expect(screen.getAllByText('Free Starter').length).toBeGreaterThan(0)
    })

    // Navigate via standalone menu to Plans page
    fireEvent.click(screen.getByText('Plans & Entitlement Matrix'))
    await waitFor(() => {
      expect(screen.getByTestId('scheme-item-smart-reader')).toBeInTheDocument()
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('bodu-lang-toggle'))
    })
    await waitFor(() => {
      expect(screen.getAllByText('会员体系').length).toBeGreaterThan(0)
    })
  })

  it('renders overview KPIs and WorkspaceList table, switching zh-CN / en-US locale via tianshuLocaleHost bridge', async () => {
    let currentHostLocale = 'zh-CN'
    let connectedChangeLocale: ((locale: string) => Promise<boolean>) | undefined
    const localeHost: TianshuLocaleHost = {
      getPreferredLocale: () => currentHostLocale,
      connect: ({ changeLocale }) => {
        connectedChangeLocale = async (next: string) => {
          currentHostLocale = next
          return changeLocale(next)
        }
        return () => {}
      },
    }
    ;(window as TestWujieWindow).$wujie = { props: { tianshuLocaleHost: localeHost } }

    renderBoduApp('/bodu/overview')

    await waitFor(() => {
      expect(screen.getByText('生效付费订阅')).toBeInTheDocument()
      expect(screen.getAllByText('免费基础版').length).toBeGreaterThan(0)
    })
    expect(screen.getAllByText('开发者成长版').length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: '会员结构与配额占比' })).toBeInTheDocument()

    const zhOverviewCall = recordedCalls.find(
      (c) =>
        c.url.startsWith('/bodu/api/v1/bodu/admin/overview') &&
        c.acceptLanguage === 'zh-CN',
    )
    expect(zhOverviewCall).toBeDefined()
    expect(zhOverviewCall?.csrfHeader).toBe('1')
    expect(zhOverviewCall?.credentials).toBe('same-origin')
    expect(
      recordedCalls.some(
        (c) => c.url.endsWith('/bff/auth/me') && c.csrfHeader === '1' && c.credentials === 'same-origin',
      ),
    ).toBe(true)

    expect(connectedChangeLocale).toBeTypeOf('function')
    await act(async () => {
      await connectedChangeLocale!('en-US')
    })

    await waitFor(() => {
      expect(screen.getByText('Active Paid Subscriptions')).toBeInTheDocument()
      expect(screen.getAllByText('Free Starter').length).toBeGreaterThan(0)
    })
    expect(screen.getAllByText('Developer Growth').length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: 'Membership & Quota Breakdown' })).toBeInTheDocument()

    const enOverviewCall = recordedCalls.find(
      (c) =>
        c.url.startsWith('/bodu/api/v1/bodu/admin/overview') &&
        c.acceptLanguage === 'en-US',
    )
    expect(enOverviewCall).toBeDefined()

    const enRuntimeI18nCall = recordedCalls.find(
      (c) =>
        c.url.includes('/tianshu/api/v1/tianshu/i18n/runtime/pages?') &&
        c.url.includes('locale=en-US') &&
        c.url.includes('appCode=bodu'),
    )
    expect(enRuntimeI18nCall).toBeDefined()

    currentHostLocale = 'zh-CN'
    await act(async () => {
      writePlatformLocale('zh-CN')
    })
    await waitFor(() => {
      expect(screen.getByText('生效付费订阅')).toBeInTheDocument()
    })
  })

  it('registers catalog and navigates across /workbench, /plans, /subscriptions, and /quotas in Wujie EmbeddedWorkbench mode', async () => {
    let attachedPort: WorkbenchPort | undefined
    const catalogUpdates: AppCatalogUpdate[] = []
    const navRequests: RouteRequest[] = []

    const workbenchHost: WorkbenchHost = {
      attach: (port) => {
        attachedPort = port
        return bridgeOk()
      },
      reportCatalog: (update) => {
        catalogUpdates.push(update)
        return bridgeOk()
      },
      requestNavigation: (req) => {
        navRequests.push(req)
        return bridgeOk()
      },
    }

    ;(window as TestWujieWindow).__STELLAR_TIANQUAN_AUTH__ = {
      getTenantCode: () => 'control',
    }
    ;(window as TestWujieWindow).$wujie = {
      props: { embedded: true, workbenchHost },
    }

    renderBoduApp('/bodu/')

    await waitFor(() => {
      const readyCatalog = catalogUpdates.find((u) => u.status === 'ready')
      expect(readyCatalog).toBeDefined()
      expect(readyCatalog?.pages.map((p) => p.pattern)).toEqual([
        '/workbench',
        '/plans',
        '/subscriptions',
        '/quotas',
      ])
    })

    expect(attachedPort).toBeDefined()
    expect(screen.queryByTestId('bodu-lang-toggle')).toBeNull()

    // Present /overview (legacy redirect -> /workbench)
    await act(async () => {
      const res = await attachedPort!.present({
        mode: 'show',
        navigationId: 1,
        tabKey: 'tab-overview',
        target: { path: '/overview', search: '' },
        signal: new AbortController().signal,
      })
      expect(res).toEqual({ ok: true })
    })
    await waitFor(() => {
      expect(screen.getByText('生效付费订阅')).toBeInTheDocument()
    })

    // Present /plans
    await act(async () => {
      const res = await attachedPort!.present({
        mode: 'show',
        navigationId: 2,
        tabKey: 'tab-plans',
        target: { path: '/plans', search: '?appCode=developer-api' },
        signal: new AbortController().signal,
      })
      expect(res).toEqual({ ok: true })
    })
    await waitFor(() => {
      expect(screen.getByTestId('scheme-item-developer-api')).toBeInTheDocument()
    })

    // Present /subscriptions
    await act(async () => {
      const res = await attachedPort!.present({
        mode: 'show',
        navigationId: 3,
        tabKey: 'tab-subs',
        target: { path: '/subscriptions', search: '' },
        signal: new AbortController().signal,
      })
      expect(res).toEqual({ ok: true })
    })
    await waitFor(() => {
      expect(screen.getByText('liesi-sub-100001')).toBeInTheDocument()
    })

    // Present /quotas
    await act(async () => {
      const res = await attachedPort!.present({
        mode: 'show',
        navigationId: 4,
        tabKey: 'tab-quotas',
        target: { path: '/quotas', search: '' },
        signal: new AbortController().signal,
      })
      expect(res).toEqual({ ok: true })
    })
    await waitFor(() => {
      expect(screen.getByText('1100')).toBeInTheDocument()
    })

    // Unknown route returns NOT_FOUND
    const notFound = await attachedPort!.present({
      mode: 'show',
      navigationId: 5,
      tabKey: 'tab-missing',
      target: { path: '/non-existent-route', search: '' },
      signal: new AbortController().signal,
    })
    expect(notFound).toEqual({ ok: false, code: 'NOT_FOUND' })

    // Close active tab returns to idle
    const leaveCheck = attachedPort!.checkLeave({ reason: 'close', tabKey: 'tab-quotas' })
    expect(leaveCheck.ok).toBe(true)
    if (leaveCheck.ok) {
      await act(async () => {
        const closed = await attachedPort!.present({
          mode: 'close',
          navigationId: 6,
          tabKey: 'tab-quotas',
          guardRevision: leaveCheck.guardRevision,
          signal: new AbortController().signal,
        })
        expect(closed).toEqual({ ok: true })
      })
    }
    expect(navRequests).toHaveLength(0)
  })

  it('supports multi-scheme plan table and inline cross-tier entitlement matrix batch editing without C-end pricing cards', async () => {
    renderBoduApp('/bodu/plans')

    await waitFor(() => {
      expect(screen.getByTestId('scheme-item-smart-reader')).toBeInTheDocument()
      expect(screen.getByTestId('scheme-item-developer-api')).toBeInTheDocument()
      expect(screen.getByText('企业高并发专线版')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('plan-card-FREE')).toBeNull()

    fireEvent.click(screen.getByTestId('scheme-item-developer-api'))
    fireEvent.click(screen.getByText('权益矩阵'))

    const webhookSwitch = await screen.findByTestId(
      'matrix-cell-DEV_GROWTH-webhook_push_enabled',
    )
    fireEvent.click(webhookSwitch)

    const saveMatrixBtn = await screen.findByTestId('save-matrix-btn')
    fireEvent.click(saveMatrixBtn)

    await waitFor(() => {
      const matrixPut = recordedCalls.find(
        (c) =>
          c.url === '/bodu/api/v1/bodu/admin/plans/matrix' && c.method === 'PUT',
      )
      expect(matrixPut).toBeDefined()
      const items = (matrixPut?.body as { items: Array<Record<string, unknown>> })
        .items
      expect(items).toHaveLength(1)
      expect(items[0]?.planId).toBe(11)
      expect(
        (items[0]?.features as Record<string, unknown>).webhook_push_enabled,
      ).toBe(true)
    })
  })

  it('creates a new plan under a selected membership scheme with dynamic entitlement fields', async () => {
    renderBoduApp('/bodu/plans')

    await waitFor(() => {
      expect(screen.getByTestId('scheme-item-developer-api')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByTestId('scheme-item-developer-api'))
    fireEvent.click(screen.getByTestId('create-plan-btn'))

    const codeInput = await screen.findByPlaceholderText('TEAM_LAB')
    fireEvent.change(codeInput, { target: { value: 'API_TEAM' } })
    fireEvent.change(screen.getByLabelText('中文名称'), {
      target: { value: '接口团队版' },
    })
    fireEvent.change(screen.getByLabelText('英文名称'), {
      target: { value: 'API Team Plan' },
    })

    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => {
      const postCall = recordedCalls.find(
        (c) =>
          c.url === '/bodu/api/v1/bodu/admin/plans' && c.method === 'POST',
      )
      expect(postCall).toBeDefined()
      expect((postCall?.body as Record<string, unknown>).appCode).toBe(
        'developer-api',
      )
      expect((postCall?.body as Record<string, unknown>).planCode).toBe(
        'API_TEAM',
      )
    })
  })

  it('renders subscriptions in WorkspaceTable and submits manual membership grant', async () => {
    renderBoduApp('/bodu/subscriptions')

    await waitFor(() => {
      expect(screen.getByText('liesi-sub-100001')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('grant-subscription-btn'))

    const keyInput = await screen.findByPlaceholderText('ops-grant-2026-001')
    fireEvent.change(keyInput, { target: { value: 'ops-manual-sub-99' } })

    fireEvent.click(screen.getByRole('button', { name: /确\s*定/ }))

    await waitFor(() => {
      const grantCall = recordedCalls.find(
        (c) =>
          c.url === '/bodu/api/v1/bodu/admin/subscriptions/grant' &&
          c.method === 'POST',
      )
      expect(grantCall).toBeDefined()
      expect((grantCall?.body as Record<string, unknown>).idempotencyKey).toBe(
        'ops-manual-sub-99',
      )
    })
  })

  it('renders quota wallets & ledger in WorkspaceTable and submits manual quota credit', async () => {
    renderBoduApp('/bodu/quotas')

    await waitFor(() => {
      expect(screen.getByText('1100')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('账本流水'))

    await waitFor(() => {
      expect(screen.getByText('qa-dual-bucket-01')).toBeInTheDocument()
    })
    expect(screen.getByText('-50')).toBeInTheDocument()
    expect(screen.getByText('-10')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('credit-quota-btn'))
    const keyInput = await screen.findByPlaceholderText('ops-credit-2026-001')
    fireEvent.change(keyInput, { target: { value: 'ops-credit-bonus-88' } })

    fireEvent.click(screen.getByRole('button', { name: /确\s*定/ }))

    await waitFor(() => {
      const creditCall = recordedCalls.find(
        (c) =>
          c.url === '/bodu/api/v1/bodu/admin/quotas/credit' &&
          c.method === 'POST',
      )
      expect(creditCall).toBeDefined()
      expect((creditCall?.body as Record<string, unknown>).bucket).toBe(
        'PERMANENT',
      )
      expect((creditCall?.body as Record<string, unknown>).idempotencyKey).toBe(
        'ops-credit-bonus-88',
      )
    })
  })
})
