import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  type StellarPageResult,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { boduApiClient } from '../shared/apiClient'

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

export function fetchBoduQuotaWallets(
  filters: {
    readonly customerId?: number
    readonly appCode?: string
    readonly quotaCode?: string
    readonly pageNo?: number
    readonly pageSize?: number
  },
  signal?: AbortSignal,
): Promise<StellarPageResult<QuotaWalletItem>> {
  return boduApiClient.get<StellarPageResult<QuotaWalletItem>>(
    '/quotas',
    {
      customerId: filters.customerId,
      appCode: filters.appCode,
      quotaCode: filters.quotaCode,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  )
}

export function creditBoduQuota(payload: QuotaCreditPayload): Promise<QuotaWalletItem> {
  return boduApiClient.post<QuotaWalletItem>('/quotas/credit', payload)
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
): Promise<StellarPageResult<QuotaLedgerItem>> {
  return boduApiClient.get<StellarPageResult<QuotaLedgerItem>>(
    '/quotas/ledger',
    {
      customerId: filters.customerId,
      appCode: filters.appCode,
      quotaCode: filters.quotaCode,
      txType: filters.txType,
      sourceType: filters.sourceType,
      pageNo: filters.pageNo ?? 1,
      pageSize: filters.pageSize ?? DEFAULT_WORKSPACE_PAGE_SIZE,
    },
    signal,
  )
}
