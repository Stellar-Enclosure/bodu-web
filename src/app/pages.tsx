import {
  AccountBookOutlined,
  CrownOutlined,
  DashboardOutlined,
  ScheduleOutlined,
} from '@ant-design/icons'
import type {
  StellarConsolePageDescriptor,
  StellarConsoleRedirectDescriptor,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { OverviewPage } from '../features/overview/OverviewPage'
import { PlansPage } from '../features/plans/PlansPage'
import { QuotasPage } from '../features/quotas/QuotasPage'
import { SubscriptionsPage } from '../features/subscriptions/SubscriptionsPage'
import { BODU_PAGE_CODES } from '../permissions/codes'

export const BODU_CONSOLE_PAGES: readonly StellarConsolePageDescriptor[] = [
  {
    pageId: BODU_PAGE_CODES.overview,
    pageCode: BODU_PAGE_CODES.overview,
    path: '/workbench',
    navKey: 'overview',
    labelZh: '会员经营概览',
    labelEn: 'Membership Overview',
    navLabelKey: 'navOverview',
    icon: <DashboardOutlined />,
    element: <OverviewPage />,
    isDashboard: true,
  },
  {
    pageId: BODU_PAGE_CODES.plans,
    pageCode: BODU_PAGE_CODES.plans,
    path: '/plans',
    navKey: 'plans',
    labelZh: '会员套餐与权益矩阵',
    labelEn: 'Plans & Entitlement Matrix',
    navLabelKey: 'navPlans',
    icon: <CrownOutlined />,
    queryKeys: ['appCode'],
    element: <PlansPage />,
  },
  {
    pageId: BODU_PAGE_CODES.subscriptions,
    pageCode: BODU_PAGE_CODES.subscriptions,
    path: '/subscriptions',
    navKey: 'subscriptions',
    labelZh: '会员订阅与发放',
    labelEn: 'Subscriptions & Grants',
    navLabelKey: 'navSubscriptions',
    icon: <ScheduleOutlined />,
    queryKeys: ['customerId', 'planCode', 'status'],
    element: <SubscriptionsPage />,
  },
  {
    pageId: BODU_PAGE_CODES.quotas,
    pageCode: BODU_PAGE_CODES.quotas,
    path: '/quotas',
    navKey: 'quotas',
    labelZh: '额度钱包与流水账本',
    labelEn: 'Quota Wallets & Ledger',
    navLabelKey: 'navQuotas',
    icon: <AccountBookOutlined />,
    queryKeys: ['customerId', 'tab', 'txType'],
    element: <QuotasPage />,
  },
]

export const BODU_CONSOLE_REDIRECTS: readonly StellarConsoleRedirectDescriptor[] = []
