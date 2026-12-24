import {
  StellarConsoleApp,
  type StellarConsoleConfig,
  type TianquanLocalDevFallbackProfile,
  type WorkbenchHost,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import type { QueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { boduI18n } from '../i18n'
import { BODU_ACTION_CODES, BODU_PAGE_CODES } from '../permissions/codes'
import { BODU_CONSOLE_PAGES, BODU_CONSOLE_REDIRECTS } from './pages'

export const BODU_LOCAL_DEV_FALLBACK_PROFILE: TianquanLocalDevFallbackProfile = {
  tenantId: '1',
  tenantCode: 'control',
  superAdmin: true,
  username: 'local-ops',
  displayName: '本地运营管理员',
  subscribedApps: ['bodu'],
  pageCodes: Object.values(BODU_PAGE_CODES),
  actionCodes: Object.values(BODU_ACTION_CODES),
  permissions: Object.values(BODU_ACTION_CODES),
}

export interface BoduAppProps {
  readonly workbenchHost?: WorkbenchHost
  readonly queryClient?: QueryClient
  readonly queryRetry?: number | boolean
}

export function App({ workbenchHost, queryClient, queryRetry }: BoduAppProps = {}) {
  const config = useMemo<StellarConsoleConfig>(
    () => ({
      appCode: 'bodu',
      basePath: import.meta.env.VITE_BASE_PATH ?? import.meta.env.BASE_URL ?? '/bodu/',
      defaultPath: '/workbench',
      titleZh: '帛度 · 统一会员中台',
      titleEn: 'Bodu · Unified Membership Hub',
      shortNameZh: '帛度',
      shortNameEn: 'Bodu',
      version: '0.2.0',
      tenantTagColor: 'purple',
      langToggleTestId: 'bodu-lang-toggle',
      pages: BODU_CONSOLE_PAGES,
      redirects: BODU_CONSOLE_REDIRECTS,
      i18n: boduI18n,
      i18nNamespace: 'common',
      localDevFallbackProfile: BODU_LOCAL_DEV_FALLBACK_PROFILE,
      dashboardSkeleton: {
        kpiCount: 4,
        chartColumns: [13, 11],
        tableColumns: [24],
      },
      ...(workbenchHost ? { workbenchHost } : {}),
      ...(queryClient ? { queryClient } : {}),
      ...(queryRetry !== undefined ? { queryRetry } : {}),
    }),
    [queryClient, queryRetry, workbenchHost],
  )

  return <StellarConsoleApp config={config} />
}

export default App
