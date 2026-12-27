import {
  resetTianquanSessionForTest,
  StellarApiError,
  TIANSHU_LOCALE_STORAGE_KEY,
  type StellarWindowRuntimeConfig,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { boduI18n } from '../../i18n'
import { fetchBoduOverview } from '../overview/api'
import { boduApiClient } from './apiClient'

interface RuntimeConfigWindow extends Window {
  __STELLAR_CONFIG__?: StellarWindowRuntimeConfig
}

describe('boduApiClient envelope unwrapping & error handling', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    window.localStorage.setItem(TIANSHU_LOCALE_STORAGE_KEY, 'zh-CN')
    delete (window as RuntimeConfigWindow).__STELLAR_CONFIG__
    resetTianquanSessionForTest()
    boduI18n.resetForTest()
    await boduI18n.ensureInitialized()
  })

  afterEach(() => {
    delete (window as RuntimeConfigWindow).__STELLAR_CONFIG__
    vi.unstubAllGlobals()
  })

  it('builds admin URLs omitting empty query params and unwraps StellarApiEnvelope.data', async () => {
    expect(boduApiClient.buildUrl('/overview', { appCode: '', pageNo: 1 })).toBe(
      '/bodu/api/v1/bodu/admin/overview?pageNo=1',
    )

    ;(window as RuntimeConfigWindow).__STELLAR_CONFIG__ = {
      apiBaseUrl: '/custom-bodu/',
    }
    expect(boduApiClient.buildUrl('/plans', { appCode: 'smart-reader' })).toBe(
      '/custom-bodu/api/v1/bodu/admin/plans?appCode=smart-reader',
    )
    delete (window as RuntimeConfigWindow).__STELLAR_CONFIG__

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.credentials).toBe('same-origin')
      expect(new Headers(init?.headers).get('X-CSRF')).toBe('1')
      return new Response(
        JSON.stringify({
          success: true,
          code: 200,
          data: {
            activePaidSubscriptions: 12,
            scholarSubscriptions: 4,
            totalPlans: 2,
            totalWallets: 30,
            totalCreditsGranted: 5000,
            totalCreditsConsumed: 1200,
            planDistribution: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const overview = await fetchBoduOverview('smart-reader')
    expect(overview.activePaidSubscriptions).toBe(12)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('throws StellarApiError with errorCode and traceId on envelope failure or HTTP 403', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            success: false,
            code: 400,
            errorCode: 'BODU_PLAN_DUPLICATE',
            message: '套餐编码已存在',
            traceId: 'trace-bodu-001',
            data: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }),
    )

    await expect(boduApiClient.post('/plans', { planCode: 'FREE' })).rejects.toMatchObject({
      name: 'StellarApiError',
      status: 400,
      errorCode: 'BODU_PLAN_DUPLICATE',
      traceId: 'trace-bodu-001',
      message: '套餐编码已存在',
      category: 'validation',
    })

    await boduI18n.setLocale('en-US')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 403 })),
    )

    let caught: unknown
    try {
      await boduApiClient.get('/schemes')
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(StellarApiError)
    expect((caught as StellarApiError).status).toBe(403)
    expect((caught as StellarApiError).category).toBe('permission')
    expect((caught as StellarApiError).message).toContain('403')
  })
})
