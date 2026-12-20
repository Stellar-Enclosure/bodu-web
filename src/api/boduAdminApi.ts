import { DEFAULT_WORKSPACE_PAGE_SIZE } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { buildAuthHeaders } from '../auth/boduAuth'
import { readActiveLocale } from '../i18n/locale'
import { readBoduApiPrefix } from '../runtimeConfig'

export interface BoduApiEnvelope<T> {
  readonly success: boolean
  readonly code: number
  readonly errorCode?: string
  readonly message: string
  readonly data: T
}

export interface PageResult<T> {
  readonly items: readonly T[]
  readonly total: number
  readonly pageNo: number
  readonly pageSize: number
}

export type MemberType =
  | 'INDIVIDUAL'
  | 'ACADEMIC'
  | 'TEAM'
  | 'ENTERPRISE'
  | 'VIP'
  | string

export type BillingCycle =
  | 'FOREVER'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'YEARLY'
  | 'ONE_TIME'
  | string

export type SchemeType =
  | 'PRODUCT_SUBSCRIPTION'
  | 'API_METERING'
  | 'TEAM_SEAT'
  | 'VIP_CLUB'
  | string

export type EntitlementCategory =
  | 'QUOTA'
  | 'LIMIT'
  | 'FEATURE'
  | 'SERVICE'
  | string

export type EntitlementValueType = 'BOOLEAN' | 'NUMBER' | 'STRING' | string

export interface AdminSchemeItem {
  readonly id: number | null
  readonly tenantId: number
  readonly appCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly schemeType: SchemeType
  readonly primaryQuotaCode: string
  readonly description: string
  readonly status: 'ACTIVE' | 'INACTIVE' | string
  readonly sortOrder: number
  readonly planCount: number
  readonly entitlementCount: number
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface AdminSchemeUpsertPayload {
  readonly appCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly schemeType: SchemeType
  readonly primaryQuotaCode: string
  readonly description?: string
  readonly status: string
  readonly sortOrder: number
}

export interface AdminEntitlementDefItem {
  readonly id: number
  readonly tenantId: number
  readonly appCode: string
  readonly entitlementCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly category: EntitlementCategory
  readonly valueType: EntitlementValueType
  readonly unitZh: string
  readonly unitEn: string
  readonly defaultValue: string
  readonly status: 'ACTIVE' | 'INACTIVE' | string
  readonly sortOrder: number
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface AdminEntitlementDefUpsertPayload {
  readonly appCode: string
  readonly entitlementCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly category: EntitlementCategory
  readonly valueType: EntitlementValueType
  readonly unitZh?: string
  readonly unitEn?: string
  readonly defaultValue?: string
  readonly status: string
  readonly sortOrder: number
}

export interface PlanDistributionItem {
  readonly appCode?: string
  readonly planCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly memberType?: MemberType
  readonly tierLevel: number
  readonly billingCycle: BillingCycle
  readonly priceCents: number
  readonly currency?: string
  readonly status?: string
  readonly activeSubscriptions: number
}

export interface AdminOverviewData {
  readonly activePaidSubscriptions: number
  readonly scholarSubscriptions: number
  readonly totalSchemes?: number
  readonly totalPlans: number
  readonly activePlans?: number
  readonly totalWallets: number
  readonly totalCreditsGranted: number
  readonly totalCreditsConsumed: number
  readonly planDistribution: readonly PlanDistributionItem[]
}

export type PlanFeatureMatrix = Record<string, unknown>

export interface AdminPlanItem {
  readonly id: number
  readonly tenantId: number
  readonly appCode: string
  readonly planCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly memberType?: MemberType
  readonly tierLevel: number
  readonly billingCycle: BillingCycle
  readonly priceCents: number
  readonly currency: string
  readonly eduOnly: boolean
  readonly monthlyAiCredits: number
  readonly maxOnlineDevices: number
  readonly features: PlanFeatureMatrix
  readonly featuresJson: string
  readonly description?: string
  readonly status: 'ACTIVE' | 'INACTIVE' | string
  readonly sortOrder: number
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface AdminPlanUpsertPayload {
  readonly appCode?: string
  readonly planCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly memberType?: MemberType
  readonly tierLevel: number
  readonly billingCycle: BillingCycle
  readonly priceCents: number
  readonly currency?: string
  readonly eduOnly?: boolean
  readonly monthlyAiCredits: number
  readonly maxOnlineDevices: number
  readonly features: Record<string, unknown>
  readonly description?: string
  readonly status: string
  readonly sortOrder: number
}

export interface MatrixPlanUpdateItem {
  readonly planId: number
  readonly monthlyAiCredits?: number
  readonly maxOnlineDevices?: number
  readonly features?: Record<string, unknown>
  readonly status?: string
}

export interface CustomerSubscriptionItem {
  readonly id: number
  readonly tenantId: number
  readonly customerId: number
  readonly appCode: string
  readonly planCode: string
  readonly planNameZh: string
  readonly planNameEn: string
  readonly status: string
  readonly sourceType: string
  readonly idempotencyKey: string
  readonly startedAt: string
  readonly expiresAt: string | null
  readonly note: string
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface SubscriptionGrantPayload {
  readonly customerId: number
  readonly appCode?: string
  readonly planCode: string
  readonly durationDays: number
  readonly sourceType?: string
  readonly idempotencyKey?: string
  readonly note?: string
}

export interface QuotaBucketSnapshot {
  readonly periodicBalance: number
  readonly permanentBalance: number
  readonly totalAvailable: number
  readonly periodResetAt: string
}

export interface EntitlementSnapshotData {
  readonly tenantId: number
  readonly customerId: number
  readonly appCode: string
  readonly activePlanCode: string
  readonly activePlanName: string
  readonly tierLevel: number
  readonly expiresAt: string | null
  readonly maxOnlineDevices: number
  readonly features: PlanFeatureMatrix
  readonly quotas: Record<string, QuotaBucketSnapshot>
}

export interface QuotaWalletItem {
  readonly id: number
  readonly tenantId: number
  readonly customerId: number
  readonly appCode: string
  readonly quotaCode: string
  readonly periodicBalance: number
  readonly periodicGrantAmount: number
  readonly periodResetAt: string
  readonly permanentBalance: number
  readonly totalAvailable: number
  readonly totalConsumed: number
  readonly updatedAt: string
}

export interface QuotaLedgerItem {
  readonly id: number
  readonly tenantId: number
  readonly customerId: number
  readonly appCode: string
  readonly quotaCode: string
  readonly txType: 'GRANT_PERIODIC' | 'GRANT_PERMANENT' | 'CONSUME' | 'REFUND' | string
  readonly periodicDelta: number
  readonly permanentDelta: number
  readonly periodicAfter: number
  readonly permanentAfter: number
  readonly sourceType: string
  readonly idempotencyKey: string
  readonly note: string
  readonly createdAt: string
}

export interface QuotaCreditPayload {
  readonly customerId: number
  readonly appCode?: string
  readonly quotaCode?: string
  readonly amount: number
  readonly bucket: 'PERMANENT' | 'PERIODIC'
  readonly sourceType?: string
  readonly idempotencyKey?: string
  readonly note?: string
}

export class BoduHttpError extends Error {
  readonly status: number
  readonly errorCode?: string

  constructor(status: number, message: string, errorCode?: string) {
    super(message)
    this.name = 'BoduHttpError'
    this.status = status
    this.errorCode = errorCode
  }
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const prefix = readBoduApiPrefix()
  const base = `${prefix}/api/v1/bodu/admin${path}`
  if (!params) return base
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      search.set(k, String(v))
    }
  }
  const qs = search.toString()
  return qs ? `${base}?${qs}` : base
}

async function requestAdmin<T>(
  path: string,
  options: {
    readonly method?: 'GET' | 'POST' | 'PUT'
    readonly params?: Record<string, string | number | undefined>
    readonly body?: unknown
    readonly signal?: AbortSignal
  } = {},
): Promise<T> {
  const locale = readActiveLocale()
  const authHeaders = await buildAuthHeaders(options.signal)
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': locale,
    ...authHeaders,
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const resp = await globalThis.fetch(buildUrl(path, options.params), {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  let parsed: BoduApiEnvelope<T> | undefined
  try {
    parsed = (await resp.json()) as BoduApiEnvelope<T>
  } catch {
    parsed = undefined
  }

  if (!resp.ok || (parsed && !parsed.success)) {
    const defaultMsg =
      resp.status === 401
        ? locale === 'en-US'
          ? 'Session expired (401), please sign in again'
          : '登录会话已过期 (401)，请重新登录'
        : resp.status === 403
          ? locale === 'en-US'
            ? 'Insufficient permission (403)'
            : '当前账号缺少该操作权限 (403)'
          : `HTTP ${resp.status}`
    throw new BoduHttpError(
      resp.status,
      parsed?.message || defaultMsg,
      parsed?.errorCode,
    )
  }

  if (!parsed) {
    throw new BoduHttpError(500, 'Empty API response payload')
  }
  return parsed.data
}

export function fetchBoduOverview(
  appCode?: string,
  signal?: AbortSignal,
): Promise<AdminOverviewData> {
  return requestAdmin<AdminOverviewData>('/overview', {
    params: { appCode },
    signal,
  })
}

export function fetchBoduSchemes(
  signal?: AbortSignal,
): Promise<readonly AdminSchemeItem[]> {
  return requestAdmin<readonly AdminSchemeItem[]>('/schemes', { signal })
}

export function createBoduScheme(
  payload: AdminSchemeUpsertPayload,
): Promise<AdminSchemeItem> {
  return requestAdmin<AdminSchemeItem>('/schemes', {
    method: 'POST',
    body: payload,
  })
}

export function updateBoduScheme(
  id: number,
  payload: AdminSchemeUpsertPayload,
): Promise<AdminSchemeItem> {
  return requestAdmin<AdminSchemeItem>(`/schemes/${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export function fetchBoduEntitlements(
  appCode?: string,
  signal?: AbortSignal,
): Promise<readonly AdminEntitlementDefItem[]> {
  return requestAdmin<readonly AdminEntitlementDefItem[]>('/entitlements', {
    params: { appCode },
    signal,
  })
}

export function createBoduEntitlement(
  payload: AdminEntitlementDefUpsertPayload,
): Promise<AdminEntitlementDefItem> {
  return requestAdmin<AdminEntitlementDefItem>('/entitlements', {
    method: 'POST',
    body: payload,
  })
}

export function updateBoduEntitlement(
  id: number,
  payload: AdminEntitlementDefUpsertPayload,
): Promise<AdminEntitlementDefItem> {
  return requestAdmin<AdminEntitlementDefItem>(`/entitlements/${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export interface PlanQueryFilters {
  readonly appCode?: string
  readonly memberType?: string
  readonly billingCycle?: string
  readonly status?: string
  readonly keyword?: string
}

export function fetchBoduPlans(
  filters?: string | PlanQueryFilters,
  signal?: AbortSignal,
): Promise<readonly AdminPlanItem[]> {
  const params =
    typeof filters === 'string'
      ? { appCode: filters }
      : filters
        ? {
            appCode: filters.appCode,
            memberType: filters.memberType,
            billingCycle: filters.billingCycle,
            status: filters.status,
            keyword: filters.keyword,
          }
        : undefined
  return requestAdmin<readonly AdminPlanItem[]>('/plans', {
    params,
    signal,
  })
}

export function createBoduPlan(payload: AdminPlanUpsertPayload): Promise<AdminPlanItem> {
  return requestAdmin<AdminPlanItem>('/plans', {
    method: 'POST',
    body: payload,
  })
}

export function updateBoduPlan(
  id: number,
  payload: AdminPlanUpsertPayload,
): Promise<AdminPlanItem> {
  return requestAdmin<AdminPlanItem>(`/plans/${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export function updateBoduPlanMatrix(
  items: readonly MatrixPlanUpdateItem[],
): Promise<readonly AdminPlanItem[]> {
  return requestAdmin<readonly AdminPlanItem[]>('/plans/matrix', {
    method: 'PUT',
    body: { items },
  })
}

export function fetchBoduSubscriptions(
  filters: {
    readonly customerId?: number
    readonly appCode?: string
    readonly planCode?: string
    readonly status?: string
    readonly sourceType?: string
    readonly pageNo?: number
    readonly pageSize?: number
  },
  signal?: AbortSignal,
): Promise<PageResult<CustomerSubscriptionItem>> {
  return requestAdmin<PageResult<CustomerSubscriptionItem>>('/subscriptions', {
    params: {
      customerId: filters.customerId,
      appCode: filters.appCode,
      planCode: filters.planCode,
      status: filters.status,
      sourceType: filters.sourceType,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  })
}

export function grantBoduSubscription(
  payload: SubscriptionGrantPayload,
): Promise<EntitlementSnapshotData> {
  return requestAdmin<EntitlementSnapshotData>('/subscriptions/grant', {
    method: 'POST',
    body: payload,
  })
}

export function fetchBoduQuotaWallets(
  filters: {
    readonly customerId?: number
    readonly appCode?: string
    readonly quotaCode?: string
    readonly pageNo?: number
    readonly pageSize?: number
  },
  signal?: AbortSignal,
): Promise<PageResult<QuotaWalletItem>> {
  return requestAdmin<PageResult<QuotaWalletItem>>('/quotas', {
    params: {
      customerId: filters.customerId,
      appCode: filters.appCode,
      quotaCode: filters.quotaCode,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  })
}

export function creditBoduQuota(payload: QuotaCreditPayload): Promise<QuotaWalletItem> {
  return requestAdmin<QuotaWalletItem>('/quotas/credit', {
    method: 'POST',
    body: payload,
  })
}

export function fetchBoduQuotaLedger(
  filters: {
    readonly customerId?: number
    readonly appCode?: string
    readonly quotaCode?: string
    readonly txType?: string
    readonly sourceType?: string
    readonly pageNo?: number
    readonly pageSize?: number
  },
  signal?: AbortSignal,
): Promise<PageResult<QuotaLedgerItem>> {
  return requestAdmin<PageResult<QuotaLedgerItem>>('/quotas/ledger', {
    params: {
      customerId: filters.customerId,
      appCode: filters.appCode,
      quotaCode: filters.quotaCode,
      txType: filters.txType,
      sourceType: filters.sourceType,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  })
}
