import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  type StellarPageResult,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import type { PlanFeatureMatrix } from '../plans/api'
import { boduApiClient } from '../shared/apiClient'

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
): Promise<StellarPageResult<CustomerSubscriptionItem>> {
  return boduApiClient.get<StellarPageResult<CustomerSubscriptionItem>>(
    '/subscriptions',
    {
      customerId: filters.customerId,
      appCode: filters.appCode,
      planCode: filters.planCode,
      status: filters.status,
      sourceType: filters.sourceType,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  )
}

export function grantBoduSubscription(
  payload: SubscriptionGrantPayload,
): Promise<EntitlementSnapshotData> {
  return boduApiClient.post<EntitlementSnapshotData>('/subscriptions/grant', payload)
}
