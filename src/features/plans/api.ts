import { boduApiClient } from '../shared/apiClient'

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

export interface PlanQueryFilters {
  readonly appCode?: string
  readonly memberType?: string
  readonly billingCycle?: string
  readonly status?: string
  readonly keyword?: string
}

export function fetchBoduSchemes(
  signal?: AbortSignal,
): Promise<readonly AdminSchemeItem[]> {
  return boduApiClient.get<readonly AdminSchemeItem[]>('/schemes', undefined, signal)
}

export function createBoduScheme(
  payload: AdminSchemeUpsertPayload,
): Promise<AdminSchemeItem> {
  return boduApiClient.post<AdminSchemeItem>('/schemes', payload)
}

export function updateBoduScheme(
  id: number,
  payload: AdminSchemeUpsertPayload,
): Promise<AdminSchemeItem> {
  return boduApiClient.put<AdminSchemeItem>(`/schemes/${id}`, payload)
}

export function fetchBoduEntitlements(
  appCode?: string,
  signal?: AbortSignal,
): Promise<readonly AdminEntitlementDefItem[]> {
  return boduApiClient.get<readonly AdminEntitlementDefItem[]>(
    '/entitlements',
    { appCode },
    signal,
  )
}

export function createBoduEntitlement(
  payload: AdminEntitlementDefUpsertPayload,
): Promise<AdminEntitlementDefItem> {
  return boduApiClient.post<AdminEntitlementDefItem>('/entitlements', payload)
}

export function updateBoduEntitlement(
  id: number,
  payload: AdminEntitlementDefUpsertPayload,
): Promise<AdminEntitlementDefItem> {
  return boduApiClient.put<AdminEntitlementDefItem>(`/entitlements/${id}`, payload)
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
  return boduApiClient.get<readonly AdminPlanItem[]>('/plans', params, signal)
}

export function createBoduPlan(payload: AdminPlanUpsertPayload): Promise<AdminPlanItem> {
  return boduApiClient.post<AdminPlanItem>('/plans', payload)
}

export function updateBoduPlan(
  id: number,
  payload: AdminPlanUpsertPayload,
): Promise<AdminPlanItem> {
  return boduApiClient.put<AdminPlanItem>(`/plans/${id}`, payload)
}

export function updateBoduPlanMatrix(
  items: readonly MatrixPlanUpdateItem[],
): Promise<readonly AdminPlanItem[]> {
  return boduApiClient.put<readonly AdminPlanItem[]>('/plans/matrix', { items })
}
