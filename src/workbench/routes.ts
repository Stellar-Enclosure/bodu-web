import {
  validateRelativeRoutePath,
  type AppPageDescriptor,
} from '@stellar-enclosure/stellar-enclosure-web-shared'

export interface BoduRouteDefinition {
  readonly pageId: string
  readonly pattern: string
  readonly labelZh: string
  readonly labelEn: string
  readonly queryKeys?: readonly string[]
}

export const boduWorkbenchRoutes: readonly BoduRouteDefinition[] = [
  {
    pageId: 'bodu.page.overview',
    pattern: '/workbench',
    labelZh: '会员经营概览',
    labelEn: 'Membership Overview',
  },
  {
    pageId: 'bodu.page.plans',
    pattern: '/plans',
    labelZh: '会员套餐与权益矩阵',
    labelEn: 'Plans & Entitlement Matrix',
    queryKeys: ['appCode'],
  },
  {
    pageId: 'bodu.page.subscriptions',
    pattern: '/subscriptions',
    labelZh: '会员订阅与发放',
    labelEn: 'Subscriptions & Grants',
    queryKeys: ['customerId', 'planCode', 'status'],
  },
  {
    pageId: 'bodu.page.quotas',
    pattern: '/quotas',
    labelZh: '额度钱包与流水账本',
    labelEn: 'Quota Wallets & Ledger',
    queryKeys: ['customerId', 'tab', 'txType'],
  },
]

export function normalizeBoduRouteTarget(rawPath: string): string {
  const trimmed = rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath
  if (!trimmed || trimmed === '/' || trimmed === '/overview' || trimmed === '/workbench') {
    return '/workbench'
  }
  return trimmed
}

export function matchBoduRoute(rawPath: string): BoduRouteDefinition | null {
  if (!validateRelativeRoutePath(rawPath)) return null
  const normalized = normalizeBoduRouteTarget(rawPath)
  return boduWorkbenchRoutes.find((r) => r.pattern === normalized) ?? null
}

export function buildBoduCatalogPages(isEn: boolean): readonly AppPageDescriptor[] {
  return boduWorkbenchRoutes.map((route) => ({
    pageId: route.pageId,
    pattern: route.pattern,
    label: isEn ? route.labelEn : route.labelZh,
    identityParams: [],
    queryKeys: route.queryKeys ?? [],
  }))
}
