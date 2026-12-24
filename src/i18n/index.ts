import { createStellarAppI18n } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { boduCatalogs } from './catalogs'

export const BODU_RUNTIME_PAGE_CODES = [
  'common',
  'bodu.common',
  'bodu.overview',
  'bodu.plans',
  'bodu.subscriptions',
  'bodu.quotas',
] as const

export const boduI18n = createStellarAppI18n({
  appCode: 'bodu',
  catalogs: boduCatalogs,
  runtimePageCodes: BODU_RUNTIME_PAGE_CODES,
})

export { boduCatalogs }
