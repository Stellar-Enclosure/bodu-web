import type { BillingCycle, MemberType } from '../plans/api'
import { boduApiClient } from '../shared/apiClient'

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

export function fetchBoduOverview(
  appCode?: string,
  signal?: AbortSignal,
): Promise<AdminOverviewData> {
  return boduApiClient.get<AdminOverviewData>('/overview', { appCode }, signal)
}
