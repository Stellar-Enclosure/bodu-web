export const BODU_PAGE_CODES = {
  overview: 'bodu.page.overview',
  plans: 'bodu.page.plans',
  subscriptions: 'bodu.page.subscriptions',
  quotas: 'bodu.page.quotas',
} as const

export const BODU_ACTION_CODES = {
  planWrite: 'bodu:plan:write',
  subscriptionGrant: 'bodu:subscription:grant',
  quotaCredit: 'bodu:quota:credit',
} as const

export type BoduPageCode = (typeof BODU_PAGE_CODES)[keyof typeof BODU_PAGE_CODES]
export type BoduActionCode = (typeof BODU_ACTION_CODES)[keyof typeof BODU_ACTION_CODES]
