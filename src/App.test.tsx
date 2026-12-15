import {
  AdminThemeProvider,
  I18nProvider,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { resetCachedAuthStateForTest } from './auth/boduAuth'
import {
  applyStoredLocale,
  ensureBoduI18nInitialized,
  LOCALE_STORAGE_KEY,
  resetRemoteBundleCacheForTest,
  type TianshuLocaleHost,
} from './i18n/locale'

const SAMPLE_PLANS = [
  {
    id: 1,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'FREE',
    nameZh: '免费基础版',
    nameEn: 'Free Starter',
    tierLevel: 0,
    billingCycle: 'FOREVER',
    priceCents: 0,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 50,
    maxOnlineDevices: 2,
    features: {
      max_online_devices: 2,
      cross_paper_qa_max_docs: 3,
      cloud_sync_storage_mb: 512,
      ai_deep_research_enabled: false,
      pdf_ocr_pages_monthly: 50,
    },
    featuresJson: '{}',
    status: 'ACTIVE',
    sortOrder: 10,
  },
  {
    id: 2,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'SCHOLAR',
    nameZh: '学术教育版 (.edu)',
    nameEn: 'Scholar Edition (.edu)',
    tierLevel: 10,
    billingCycle: 'MONTHLY',
    priceCents: 1900,
    currency: 'CNY',
    eduOnly: true,
    monthlyAiCredits: 1000,
    maxOnlineDevices: 4,
    features: {
      max_online_devices: 4,
      cross_paper_qa_max_docs: 25,
      cloud_sync_storage_mb: 10240,
      ai_deep_research_enabled: true,
      pdf_ocr_pages_monthly: 1000,
    },
    featuresJson: '{}',
    status: 'ACTIVE',
    sortOrder: 20,
  },
  {
    id: 3,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'PRO_MONTHLY',
    nameZh: 'Pro 专业版（月付）',
    nameEn: 'Pro Monthly',
    tierLevel: 20,
    billingCycle: 'MONTHLY',
    priceCents: 3900,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 1500,
    maxOnlineDevices: 5,
    features: {
      max_online_devices: 5,
      cross_paper_qa_max_docs: 50,
      cloud_sync_storage_mb: 20480,
      ai_deep_research_enabled: true,
      pdf_ocr_pages_monthly: 3000,
    },
    featuresJson: '{}',
    status: 'ACTIVE',
    sortOrder: 30,
  },
  {
    id: 4,
    tenantId: 1,
    appCode: 'smart-reader',
    planCode: 'PRO_YEARLY',
    nameZh: 'Pro 专业版（年付）',
    nameEn: 'Pro Annual',
    tierLevel: 30,
    billingCycle: 'YEARLY',
    priceCents: 36800,
    currency: 'CNY',
    eduOnly: false,
    monthlyAiCredits: 2000,
    maxOnlineDevices: 5,
    features: {
      max_online_devices: 5,
      cross_paper_qa_max_docs: 100,
      cloud_sync_storage_mb: 51200,
      ai_deep_research_enabled: true,
      pdf_ocr_pages_monthly: 5000,
    },
    featuresJson: '{}',
    status: 'ACTIVE',
    sortOrder: 40,
  },
]

interface RecordedCall {
  readonly url: string
  readonly method: string
  readonly acceptLanguage: string | null
  readonly body: unknown
}

function createFetchMock(recorded: RecordedCall[]) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = (init?.method ?? 'GET').toUpperCase()
    const headers = new Headers(init?.headers)
    const acceptLanguage = headers.get('Accept-Language')
    const rawBody = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    recorded.push({ url, method, acceptLanguage, body: rawBody })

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

    if (url.startsWith('/tianshu/api/v1/tianshu/i18n/public/bundle')) {
      return jsonResp({ namespaces: {} })
    }

    if (url.includes('/api/v1/bodu/admin/overview')) {
      return jsonResp({
        activePaidSubscriptions: 42,
        scholarSubscriptions: 18,
        totalPlans: 4,
        totalWallets: 156,
        totalCreditsGranted: 98500,
        totalCreditsConsumed: 41200,
        planDistribution: SAMPLE_PLANS.map((p, idx) => ({
          planCode: p.planCode,
          nameZh: p.nameZh,
          nameEn: p.nameEn,
          tierLevel: p.tierLevel,
          billingCycle: p.billingCycle,
          priceCents: p.priceCents,
          activeSubscriptions: idx === 0 ? 114 : 14,
        })),
      })
    }

    if (url.includes('/api/v1/bodu/admin/plans') && method === 'GET') {
      return jsonResp(SAMPLE_PLANS)
    }

    if (url.includes('/api/v1/bodu/admin/plans') && method === 'POST') {
      const payload = rawBody as Record<string, unknown>
      return jsonResp({
        ...SAMPLE_PLANS[2],
        id: 100000,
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
        activePlanCode: 'PRO_MONTHLY',
        activePlanName: 'Pro Monthly',
        tierLevel: 20,
        expiresAt: '2027-01-15T00:00:00Z',
        maxOnlineDevices: 5,
        features: { max_online_devices: 5 },
        quotas: {
          AI_CREDITS: {
            periodicBalance: 1500,
            permanentBalance: 100,
            totalAvailable: 1600,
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
            planNameZh: '学术教育版 (.edu)',
            planNameEn: 'Scholar Edition (.edu)',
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
        pageSize: 20,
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
        pageSize: 20,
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
        pageSize: 20,
      })
    }

    return jsonResp({})
  })
}

function renderBoduApp(initialPath = '/bodu/overview') {
  window.history.pushState({}, '', initialPath)
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return render(
    <I18nProvider>
      <AdminThemeProvider>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </AdminThemeProvider>
    </I18nProvider>,
  )
}

describe('Bodu Operations Workbench App', () => {
  let recordedCalls: RecordedCall[]

  beforeEach(async () => {
    recordedCalls = []
    window.localStorage.clear()
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN')
    delete window.$wujie
    resetCachedAuthStateForTest()
    resetRemoteBundleCacheForTest()
    vi.stubGlobal('fetch', createFetchMock(recordedCalls))
    await ensureBoduI18nInitialized()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('renders overview KPIs and switches Tianshu zh-CN / en-US locale with Accept-Language header and tianshuLocaleHost bridge', async () => {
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
    window.$wujie = { props: { tianshuLocaleHost: localeHost } }

    renderBoduApp('/bodu/overview')

    await waitFor(() => {
      expect(screen.getByText('生效付费订阅数')).toBeInTheDocument()
    })
    expect(screen.getByText('学术教育版 (.edu) 订阅')).toBeInTheDocument()
    expect(screen.getByText('免费基础版')).toBeInTheDocument()

    const zhOverviewCall = recordedCalls.find(
      (c) =>
        c.url.startsWith('/bodu/api/v1/bodu/admin/overview') &&
        c.acceptLanguage === 'zh-CN',
    )
    expect(zhOverviewCall).toBeDefined()

    // Switch via Portal TianshuLocaleHost bridge to en-US
    expect(connectedChangeLocale).toBeTypeOf('function')
    await act(async () => {
      await connectedChangeLocale!('en-US')
    })

    await waitFor(() => {
      expect(screen.getByText('Active Paid Subscriptions')).toBeInTheDocument()
    })
    expect(screen.getByText('Free Starter')).toBeInTheDocument()
    expect(screen.getByText('Scholar Edition (.edu)')).toBeInTheDocument()

    const enOverviewCall = recordedCalls.find(
      (c) =>
        c.url.startsWith('/bodu/api/v1/bodu/admin/overview') &&
        c.acceptLanguage === 'en-US',
    )
    expect(enOverviewCall).toBeDefined()

    // Switch back to zh-CN via language toggle / storage event
    currentHostLocale = 'zh-CN'
    await act(async () => {
      applyStoredLocale('zh-CN')
    })
    await waitFor(() => {
      expect(screen.getByText('生效付费订阅数')).toBeInTheDocument()
    })
  })

  it('renders Smart Reader 4-plan entitlement matrix and creates a new plan via bodu:plan:write modal', async () => {
    renderBoduApp('/bodu/plans')

    await waitFor(() => {
      expect(screen.getByTestId('plan-card-FREE')).toBeInTheDocument()
    })
    expect(screen.getByTestId('plan-card-SCHOLAR')).toBeInTheDocument()
    expect(screen.getByTestId('plan-card-PRO_MONTHLY')).toBeInTheDocument()
    expect(screen.getByTestId('plan-card-PRO_YEARLY')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('create-plan-btn'))

    const codeInput = await screen.findByPlaceholderText('TEAM_LAB')
    fireEvent.change(codeInput, { target: { value: 'TEAM_LAB' } })
    fireEvent.change(screen.getByLabelText('中文名称'), {
      target: { value: '课题组团队版' },
    })
    fireEvent.change(screen.getByLabelText('英文名称'), {
      target: { value: 'Lab Team Plan' },
    })

    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => {
      const postCall = recordedCalls.find(
        (c) =>
          c.url === '/bodu/api/v1/bodu/admin/plans' && c.method === 'POST',
      )
      expect(postCall).toBeDefined()
      expect((postCall?.body as Record<string, unknown>).planCode).toBe(
        'TEAM_LAB',
      )
    })
  })

  it('renders subscriptions and submits manual membership grant via bodu:subscription:grant modal', async () => {
    renderBoduApp('/bodu/subscriptions')

    await waitFor(() => {
      expect(screen.getByText('liesi-sub-100001')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('grant-subscription-btn'))

    const keyInput = await screen.findByPlaceholderText('ops-grant-2026-001')
    fireEvent.change(keyInput, { target: { value: 'ops-manual-sub-99' } })

    fireEvent.click(screen.getByRole('button', { name: /确认提交/ }))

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

  it('renders dual-bucket quota wallets, immutable ledger tab, and submits credit grant via bodu:quota:credit modal', async () => {
    renderBoduApp('/bodu/quotas')

    await waitFor(() => {
      expect(screen.getByText('1100')).toBeInTheDocument()
    })

    // Switch to Immutable Quota Ledger tab
    fireEvent.click(screen.getByRole('tab', { name: '不可变幂等流水账本' }))

    await waitFor(() => {
      expect(screen.getByText('qa-dual-bucket-01')).toBeInTheDocument()
    })
    expect(screen.getByText('-50')).toBeInTheDocument()
    expect(screen.getByText('-10')).toBeInTheDocument()

    // Open Manual Credit Grant modal
    fireEvent.click(screen.getByTestId('credit-quota-btn'))
    const keyInput = await screen.findByPlaceholderText('ops-credit-2026-001')
    fireEvent.change(keyInput, { target: { value: 'ops-credit-bonus-88' } })

    fireEvent.click(screen.getByRole('button', { name: /确认提交/ }))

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
