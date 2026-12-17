import {
  AppstoreOutlined,
  CrownOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import {
  WorkspaceEllipsisText,
  WorkspaceList,
  WorkspaceTable,
  useT,
  type WorkspaceTableColumn,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useQuery } from '@tanstack/react-query'
import { Input, Progress, Select, Tag, Typography } from 'antd'
import { useMemo, useState } from 'react'
import {
  fetchBoduOverview,
  fetchBoduSchemes,
  type PlanDistributionItem,
} from '../api/boduAdminApi'
import { useBoduLocale } from '../i18n/locale'
import { formatPriceCents } from '../lib/format'
import {
  getBillingCycleLabel,
  getBillingCycleOptions,
  getMemberTypeOptions,
  renderMemberTypeTag,
} from '../lib/membershipLabels'

export function OverviewPage() {
  const t = useT('bodu.overview')
  const tc = useT('common')
  const { locale, isEn } = useBoduLocale()

  const [selectedAppCode, setSelectedAppCode] = useState<string>('')
  const [keywordDraft, setKeywordDraft] = useState<string>('')
  const [keyword, setKeyword] = useState<string>('')
  const [memberType, setMemberType] = useState<string>('')
  const [billingCycle, setBillingCycle] = useState<string>('')
  const [pageNo, setPageNo] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(20)

  const schemesQuery = useQuery({
    queryKey: ['bodu', 'schemes', locale],
    queryFn: ({ signal }) => fetchBoduSchemes(signal),
  })

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['bodu', 'overview', locale, selectedAppCode],
    queryFn: ({ signal }) =>
      fetchBoduOverview(selectedAppCode || undefined, signal),
  })

  const schemes = useMemo(() => schemesQuery.data ?? [], [schemesQuery.data])
  const schemeMap = useMemo(
    () => new Map(schemes.map((s) => [s.appCode, s])),
    [schemes],
  )
  const schemeOptions = useMemo(
    () =>
      schemes.map((s) => ({
        value: s.appCode,
        label: `${isEn ? s.nameEn : s.nameZh} (${s.appCode})`,
      })),
    [isEn, schemes],
  )

  const filteredDistribution = useMemo(() => {
    const rows = data?.planDistribution ?? []
    const kw = keyword.trim().toLowerCase()
    return rows.filter((r) => {
      if (memberType && (r.memberType || 'INDIVIDUAL') !== memberType) return false
      if (billingCycle && r.billingCycle !== billingCycle) return false
      if (
        kw &&
        !r.planCode.toLowerCase().includes(kw) &&
        !r.nameZh.toLowerCase().includes(kw) &&
        !r.nameEn.toLowerCase().includes(kw) &&
        !(r.appCode ?? '').toLowerCase().includes(kw)
      ) {
        return false
      }
      return true
    })
  }, [billingCycle, data?.planDistribution, keyword, memberType])

  const pagedDistribution = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return filteredDistribution.slice(start, start + pageSize)
  }, [filteredDistribution, pageNo, pageSize])

  const columns = useMemo<
    readonly WorkspaceTableColumn<PlanDistributionItem>[]
  >(
    () => [
      {
        title: t('colScheme'),
        dataIndex: 'appCode',
        key: 'appCode',
        width: 175,
        fieldType: 'enum',
        filterOptions: schemes.map((s) => ({
          label: isEn ? s.nameEn : s.nameZh,
          value: s.appCode,
        })),
        render: (code?: string) => {
          const resolved = code || 'smart-reader'
          const scheme = schemeMap.get(resolved)
          return (
            <WorkspaceEllipsisText
              value={
                scheme
                  ? `${isEn ? scheme.nameEn : scheme.nameZh} (${resolved})`
                  : resolved
              }
            />
          )
        },
      },
      {
        title: t('colPlanCode'),
        dataIndex: 'planCode',
        key: 'planCode',
        width: 150,
        fieldType: 'text',
        code: true,
      },
      {
        title: t('colPlanName'),
        key: 'planName',
        width: 200,
        fieldType: 'text',
        sortValue: (row) => (isEn ? row.nameEn : row.nameZh),
        filterValue: (row) => `${row.nameZh} ${row.nameEn}`,
        render: (_, row) => (
          <WorkspaceEllipsisText value={isEn ? row.nameEn : row.nameZh} strong />
        ),
      },
      {
        title: t('colMemberType'),
        dataIndex: 'memberType',
        key: 'memberType',
        width: 125,
        fieldType: 'enum',
        filterOptions: getMemberTypeOptions(tc),
        render: (mt?: string) => renderMemberTypeTag(mt, tc),
      },
      {
        title: t('colTierLevel'),
        dataIndex: 'tierLevel',
        key: 'tierLevel',
        width: 90,
        fieldType: 'number',
        mono: true,
        render: (level: number) => `L${level}`,
      },
      {
        title: t('colBillingCycle'),
        dataIndex: 'billingCycle',
        key: 'billingCycle',
        width: 115,
        fieldType: 'enum',
        filterOptions: getBillingCycleOptions(tc),
        render: (cycle: string) => getBillingCycleLabel(cycle, tc),
      },
      {
        title: t('colPrice'),
        dataIndex: 'priceCents',
        key: 'priceCents',
        width: 120,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (cents: number, row) =>
          formatPriceCents(cents, tc('freePrice'), row.currency),
      },
      {
        title: t('colStatus'),
        dataIndex: 'status',
        key: 'status',
        width: 100,
        fieldType: 'enum',
        filterOptions: [
          { value: 'ACTIVE', label: tc('statusActive') },
          { value: 'INACTIVE', label: tc('statusInactive') },
        ],
        render: (st?: string) => {
          const active = (st ?? 'ACTIVE') === 'ACTIVE'
          return (
            <Tag color={active ? 'success' : 'default'} style={{ margin: 0 }}>
              {active ? tc('statusActive') : tc('statusInactive')}
            </Tag>
          )
        },
      },
      {
        title: t('colActiveCount'),
        dataIndex: 'activeSubscriptions',
        key: 'activeSubscriptions',
        width: 130,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (count: number) => (
          <Typography.Text strong>{count.toLocaleString()}</Typography.Text>
        ),
      },
    ],
    [isEn, schemeMap, schemes, t, tc],
  )

  const granted = data?.totalCreditsGranted ?? 0
  const consumed = data?.totalCreditsConsumed ?? 0
  const consumePercent =
    granted > 0 ? Math.min(100, Math.round((consumed / granted) * 100)) : 0
  const totalSchemesCount =
    data?.totalSchemes ??
    (schemes.length > 0 ? (selectedAppCode ? 1 : schemes.length) : 1)
  const activePlansCount = data?.activePlans ?? data?.totalPlans ?? 0

  return (
    <div className="bodu-page">
      <div className="bodu-kpi-grid">
        <div className="bodu-kpi-card" data-testid="kpi-active-paid">
          <div className="bodu-kpi-label">
            <span>{t('kpiActivePaid')}</span>
            <CrownOutlined style={{ color: '#722ed1' }} />
          </div>
          <div className="bodu-kpi-value">
            {(data?.activePaidSubscriptions ?? 0).toLocaleString()}
          </div>
        </div>

        <div className="bodu-kpi-card" data-testid="kpi-schemes-plans">
          <div className="bodu-kpi-label">
            <span>{t('kpiSchemesPlans')}</span>
            <AppstoreOutlined style={{ color: '#315acb' }} />
          </div>
          <div className="bodu-kpi-value">
            {`${totalSchemesCount} / ${activePlansCount}`}
          </div>
        </div>

        <div className="bodu-kpi-card" data-testid="kpi-total-wallets">
          <div className="bodu-kpi-label">
            <span>{t('kpiTotalWallets')}</span>
            <WalletOutlined style={{ color: '#1677ff' }} />
          </div>
          <div className="bodu-kpi-value">
            {(data?.totalWallets ?? 0).toLocaleString()}
          </div>
        </div>

        <div className="bodu-kpi-card" data-testid="kpi-credits-flow">
          <div className="bodu-kpi-label">
            <span>{t('kpiCreditsFlow')}</span>
            <ThunderboltOutlined style={{ color: '#fa8c16' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span className="bodu-kpi-value">{consumed.toLocaleString()}</span>
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              {`/ ${granted.toLocaleString()}`}
            </Typography.Text>
          </div>
          <Progress
            percent={consumePercent}
            size="small"
            showInfo={false}
            strokeColor="#315acb"
            style={{ margin: 0 }}
          />
        </div>
      </div>

      <WorkspaceList
        ariaLabel={tc('navOverview')}
        preserveTableOnEmpty
        refreshLabel={tc('refresh')}
        onRefresh={async () => {
          await Promise.all([refetch(), schemesQuery.refetch()])
        }}
        search={{
          defaultVisibleCount: 4,
          loading: isFetching,
          searchLabel: tc('search'),
          resetLabel: tc('reset'),
          onSearch: () => {
            setKeyword(keywordDraft)
            setPageNo(1)
            void refetch()
          },
          onReset: () => {
            setSelectedAppCode('')
            setKeywordDraft('')
            setKeyword('')
            setMemberType('')
            setBillingCycle('')
            setPageNo(1)
          },
          items: [
            <Select
              key="appCode"
              allowClear
              style={{ width: '100%' }}
              placeholder={tc('allSchemes')}
              value={selectedAppCode || undefined}
              options={schemeOptions}
              onChange={(val) => {
                setSelectedAppCode(val ?? '')
                setPageNo(1)
              }}
            />,
            <Input
              key="keyword"
              allowClear
              placeholder={t('filterKeyword')}
              value={keywordDraft}
              onChange={(e) => {
                const val = e.target.value
                setKeywordDraft(val)
                if (!val) {
                  setKeyword('')
                  setPageNo(1)
                }
              }}
            />,
            <Select
              key="memberType"
              allowClear
              style={{ width: '100%' }}
              placeholder={t('colMemberType')}
              value={memberType || undefined}
              options={getMemberTypeOptions(tc)}
              onChange={(val) => {
                setMemberType(val ?? '')
                setPageNo(1)
              }}
            />,
            <Select
              key="billingCycle"
              allowClear
              style={{ width: '100%' }}
              placeholder={t('colBillingCycle')}
              value={billingCycle || undefined}
              options={getBillingCycleOptions(tc)}
              onChange={(val) => {
                setBillingCycle(val ?? '')
                setPageNo(1)
              }}
            />,
          ],
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: filteredDistribution.length,
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: (nextPage, nextSize) => {
            setPageNo(nextSize !== pageSize ? 1 : nextPage)
            setPageSize(nextSize)
          },
        }}
        pageState={{
          loading: isLoading && !data,
          error: error ?? null,
          empty: false,
          onRetry: () => void refetch(),
        }}
        table={
          <WorkspaceTable<PlanDistributionItem>
            rowKey={(row) => `${row.appCode ?? 'smart-reader'}:${row.planCode}`}
            scrollCacheKey="bodu-overview-distribution"
            loading={isLoading}
            columns={columns}
            dataSource={pagedDistribution}
            rowNumberOffset={(pageNo - 1) * pageSize}
            locale={{ emptyText: tc('emptyData') }}
          />
        }
      />
    </div>
  )
}
