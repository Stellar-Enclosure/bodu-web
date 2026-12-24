import { createStellarApiClient } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { boduI18n } from '../../i18n'

export const boduApiClient = createStellarApiClient({
  defaultBasePath: '/bodu/',
  apiPathPrefix: '/api/v1/bodu/admin',
  appCode: 'bodu',
  getLocale: () => boduI18n.getLocale(),
})
