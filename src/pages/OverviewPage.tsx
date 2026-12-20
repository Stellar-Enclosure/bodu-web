import {
  AppstoreOutlined,
  CrownOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  DashboardLoading,
  WorkspaceEllipsisText,
  WorkspaceList,
  WorkspaceTable,
  useT,
  type WorkspaceTableColumn,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useQuery } from '@tanstack/react-query'
import {
  Card,
  Col,
  Empty,
  Input,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd'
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

interface DonutSlice {
  readonly key: string
  readonly label: string
  readonly value: number
  readonly color: string
}

const CHART_PALETTE = ['#315acb', '#722ed1', '#13c2c2', '#52c41a', '#fa8c16', '#eb2f96'] as const

function SvgDonutBreakdown({
  ariaLabel,
  centerLabel,
  centerValue,
  slices,
  emptyLabel,
}: {
  ariaLabel: string
  centerLabel: string
  centerValue: string | number
  slices: readonly DonutSlice[]
  emptyLabel: string
}) {
  const nonZero = slices.filter((s) => s.value > 0)
  const total = nonZero.reduce((sum, item) => sum + item.value, 0)
  if (total === 0) {
    return (
      <div style={{ height: 176, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyLabel} />
      </div>
    )
  }
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const segments = nonZero.reduce<
    Array<{ readonly slice: DonutSlice; readonly dash: number; readonly offset: number; readonly nextCum: number }>
  >((acc, slice) => {
    const prevCum = acc.length > 0 ? acc[acc.length - 1]!.nextCum : 0
    const fraction = slice.value / total
    acc.push({
      slice,
      dash: fraction * circumference,
      offset: -prevCum * circumference,
      nextCum: prevCum + fraction,
    })
    return acc
  }, [])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', minHeight: 176 }}>
      <svg width={132} height={132} viewBox="0 0 132 132" role="img" aria-label={ariaLabel}>
        <circle cx={66} cy={66} r={radius} fill="none" stroke="#f0f0f0" strokeWidth={18} />
        {segments.map(({ slice, dash, offset }) => (
          <circle
            key={slice.key}
            cx={66}
            cy={66}
            r={radius}
            fill="none"
            stroke={slice.color}
            strokeWidth={18}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={offset}
            transform="rotate(-90 66 66)"
          >
            <title>{`${slice.label}: ${slice.value}`}</title>
          </circle>
        ))}
        <text x={66} y={62} textAnchor="middle" style={{ fontSize: 19, fontWeight: 700, fill: '#1f2937' }}>
          {centerValue}
        </text>
        <text x={66} y={80} textAnchor="middle" style={{ fontSize: 11, fill: '#6b7280' }}>
          {centerLabel}
        </text>
      </svg>
      <div style={{ flex: 1, minWidth: 150 }}>
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value * 100) / total) : 0
          return (
            <div
              key={slice.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
                fontSize: 13,
              }}
            >
              <Space size={8}>
                <span
                  style={{
                    display: 'inline-block',
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: slice.color,
                  }}
                />
                <Typography.Text>{slice.label}</Typography.Text>
              </Space>
              <Space size={6}>
                <Typography.Text strong>{slice.value.toLocaleString()}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {`(${pct}%)`}
                </Typography.Text>
              </Space>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function OverviewPage() {
  const t = useT('bodu.overview')
  const tc = useT('common')
  const { locale, isEn } = useBoduLocale()

  const [selectedAppCode, setSelectedAppCode] = useState<string>('')
  const [rankDim, setRankDim] = useState<'plan' | 'scheme'>('plan')
  const [breakdownDim, setBreakdownDim] = useState<'memberType' | 'billingCycle' | 'credits'>('memberType')
  const [keywordDraft, setKeywordDraft] = useState<string>('')
  const [keyword, setKeyword] = useState<string>('')
  const [memberType, setMemberType] = useState<string>('')
  const [billingCycle, setBillingCycle] = useState<string>('')
  const [pageNo, setPageNo] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(DEFAULT_WORKSPACE_PAGE_SIZE)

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

  const topPlans = useMemo(
    () =>
      [...(data?.planDistribution ?? [])]
        .sort((a, b) => b.activeSubscriptions - a.activeSubscriptions)
        .slice(0, 6),
    [data?.planDistribution],
  )
  const maxPlanSubs = useMemo(
    () => Math.max(1, ...topPlans.map((p) => p.activeSubscriptions)),
    [topPlans],
  )
  const maxSchemePlans = useMemo(
    () => Math.max(1, ...schemes.map((s) => s.planCount + s.entitlementCount)),
    [schemes],
  )

  const breakdownConfig = useMemo<{
    readonly centerLabel: string
    readonly centerValue: string | number
    readonly slices: readonly DonutSlice[]
  }>(() => {
    const rows = data?.planDistribution ?? []
    if (breakdownDim === 'credits') {
      const remaining = Math.max(0, granted - consumed)
      return {
        centerLabel: t('centerCredits'),
        centerValue: granted.toLocaleString(),
        slices: [
          { key: 'consumed', label: t('creditsConsumed'), value: consumed, color: '#fa8c16' },
          { key: 'remaining', label: t('creditsRemaining'), value: remaining, color: '#315acb' },
        ],
      }
    }
    if (breakdownDim === 'billingCycle') {
      const counts = new Map<string, number>()
      for (const r of rows) {
        const key = r.billingCycle || 'MONTHLY'
        counts.set(key, (counts.get(key) ?? 0) + Math.max(r.activeSubscriptions, 0))
      }
      const totalSubs = Array.from(counts.values()).reduce((s, v) => s + v, 0)
      const usePlanCount = totalSubs === 0
      if (usePlanCount) {
        counts.clear()
        for (const r of rows) {
          const key = r.billingCycle || 'MONTHLY'
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }
      }
      const slices: DonutSlice[] = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([cycle, value], idx) => ({
          key: cycle,
          label: getBillingCycleLabel(cycle, tc),
          value,
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        }))
      return {
        centerLabel: usePlanCount ? t('centerPlans') : t('centerSubs'),
        centerValue: (usePlanCount ? rows.length : totalSubs).toLocaleString(),
        slices,
      }
    }
    const mtCounts = new Map<string, number>()
    for (const r of rows) {
      const key = r.memberType || 'INDIVIDUAL'
      mtCounts.set(key, (mtCounts.get(key) ?? 0) + Math.max(r.activeSubscriptions, 0))
    }
    const totalSubs = Array.from(mtCounts.values()).reduce((s, v) => s + v, 0)
    const usePlanCount = totalSubs === 0
    if (usePlanCount) {
      mtCounts.clear()
      for (const r of rows) {
        const key = r.memberType || 'INDIVIDUAL'
        mtCounts.set(key, (mtCounts.get(key) ?? 0) + 1)
      }
    }
    const labelMap = new Map(getMemberTypeOptions(tc).map((opt) => [opt.value, opt.label]))
    const slices: DonutSlice[] = Array.from(mtCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([mt, value], idx) => ({
        key: mt,
        label: labelMap.get(mt) ?? mt,
        value,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      }))
    return {
      centerLabel: usePlanCount ? t('centerPlans') : t('centerSubs'),
      centerValue: (usePlanCount ? rows.length : totalSubs).toLocaleString(),
      slices,
    }
  }, [breakdownDim, consumed, data?.planDistribution, granted, t, tc])

  return (
    <div className="bodu-report-page">
      <DashboardLoading
        loading={isLoading && !data}
        refreshing={isFetching && Boolean(data)}
        kpiCount={4}
        chartColumns={[13, 11]}
        tableColumns={[24]}
      >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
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

      <Row gutter={[12, 12]} style={{ flex: '0 0 auto' }}>
        <Col xs={24} lg={13}>
          <Card
            size="small"
            style={{ height: '100%' }}
            title={t('chartRankTitle')}
            extra={
              <Segmented<'plan' | 'scheme'>
                size="small"
                value={rankDim}
                onChange={setRankDim}
                options={[
                  { value: 'plan', label: t('dimByPlan') },
                  { value: 'scheme', label: t('dimByScheme') },
                ]}
              />
            }
          >
            {rankDim === 'plan' ? (
              topPlans.length === 0 ? (
                <div style={{ height: 176, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tc('emptyData')} />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {topPlans.map((plan, idx) => (
                    <div key={`${plan.appCode ?? 'default'}:${plan.planCode}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <Space size={6} style={{ minWidth: 0 }}>
                          <Typography.Text strong ellipsis>
                            {isEn ? plan.nameEn : plan.nameZh}
                          </Typography.Text>
                          <Typography.Text code style={{ fontSize: 11 }}>
                            {plan.planCode}
                          </Typography.Text>
                        </Space>
                        <Typography.Text strong>
                          {plan.activeSubscriptions.toLocaleString()}
                        </Typography.Text>
                      </div>
                      <Progress
                        percent={Math.round((plan.activeSubscriptions * 100) / maxPlanSubs)}
                        size="small"
                        showInfo={false}
                        strokeColor={CHART_PALETTE[idx % CHART_PALETTE.length]}
                        style={{ margin: 0 }}
                      />
                    </div>
                  ))}
                </div>
              )
            ) : schemes.length === 0 ? (
              <div style={{ height: 176, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tc('emptyData')} />
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {schemes.slice(0, 6).map((scheme, idx) => {
                  const total = scheme.planCount + scheme.entitlementCount
                  return (
                    <div key={scheme.appCode}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <Typography.Text strong ellipsis>
                          {isEn ? scheme.nameEn : scheme.nameZh}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {`${scheme.planCount} ${t('plansUnit')} · ${scheme.entitlementCount} ${t('entitlementsUnit')}`}
                        </Typography.Text>
                      </div>
                      <Progress
                        percent={Math.round((total * 100) / maxSchemePlans)}
                        size="small"
                        showInfo={false}
                        strokeColor={CHART_PALETTE[(idx + 1) % CHART_PALETTE.length]}
                        style={{ margin: 0 }}
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card
            size="small"
            style={{ height: '100%' }}
            title={t('chartBreakdownTitle')}
            extra={
              <Segmented<'memberType' | 'billingCycle' | 'credits'>
                size="small"
                value={breakdownDim}
                onChange={setBreakdownDim}
                options={[
                  { value: 'memberType', label: t('dimMemberType') },
                  { value: 'billingCycle', label: t('dimBillingCycle') },
                  { value: 'credits', label: t('dimCredits') },
                ]}
              />
            }
          >
            <SvgDonutBreakdown
              ariaLabel={t('chartBreakdownTitle')}
              centerLabel={breakdownConfig.centerLabel}
              centerValue={breakdownConfig.centerValue}
              slices={breakdownConfig.slices}
              emptyLabel={tc('emptyData')}
            />
          </Card>
        </Col>
      </Row>

      <div style={{ minHeight: 380, display: 'flex', flexDirection: 'column' }}>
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
          fields: [
            {
              key: 'appCode',
              label: t('colScheme'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colScheme')}
                  value={selectedAppCode || undefined}
                  options={schemeOptions}
                  onChange={(val) => {
                    setSelectedAppCode(val ?? '')
                    setPageNo(1)
                  }}
                />
              ),
            },
            {
              key: 'keyword',
              label: isEn ? 'Keyword' : '关键词',
              control: (
                <Input
                  allowClear
                  placeholder={t('filterKeyword')}
                  aria-label={isEn ? 'Keyword' : '关键词'}
                  value={keywordDraft}
                  onChange={(e) => {
                    const val = e.target.value
                    setKeywordDraft(val)
                    if (!val) {
                      setKeyword('')
                      setPageNo(1)
                    }
                  }}
                />
              ),
            },
            {
              key: 'memberType',
              label: t('colMemberType'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colMemberType')}
                  value={memberType || undefined}
                  options={getMemberTypeOptions(tc)}
                  onChange={(val) => {
                    setMemberType(val ?? '')
                    setPageNo(1)
                  }}
                />
              ),
            },
            {
              key: 'billingCycle',
              label: t('colBillingCycle'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colBillingCycle')}
                  value={billingCycle || undefined}
                  options={getBillingCycleOptions(tc)}
                  onChange={(val) => {
                    setBillingCycle(val ?? '')
                    setPageNo(1)
                  }}
                />
              ),
            },
          ],
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: filteredDistribution.length,
          showSizeChanger: true,
          pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
          showQuickJumper: true,
          onChange: (nextPage, nextSize) => {
            setPageNo(nextSize !== pageSize ? 1 : nextPage)
            setPageSize(nextSize)
          },
        }}
        pageState={{
          loading: false,
          error: error ?? null,
          empty: false,
          onRetry: () => void refetch(),
        }}
        table={
          <WorkspaceTable<PlanDistributionItem>
            rowKey={(row) => `${row.appCode ?? 'smart-reader'}:${row.planCode}`}
            scrollCacheKey="bodu-overview-distribution"
            loading={false}
            columns={columns}
            dataSource={pagedDistribution}
            rowNumberOffset={(pageNo - 1) * pageSize}
            locale={{ emptyText: tc('emptyData') }}
          />
        }
      />
      </div>
      </div>
      </DashboardLoading>
    </div>
  )
}
