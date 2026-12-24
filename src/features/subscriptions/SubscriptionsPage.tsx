import { GiftOutlined } from '@ant-design/icons'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceActionBar,
  WorkspaceEllipsisText,
  WorkspaceList,
  WorkspaceTable,
  usePlatformLocale,
  useT,
  useTianquanSession,
  type WorkspaceTableColumn,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  App as AntdApp,
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Tag,
  Tooltip,
} from 'antd'
import { useMemo, useState } from 'react'
import { BODU_ACTION_CODES } from '../../permissions/codes'
import { fetchBoduPlans, fetchBoduSchemes } from '../plans/api'
import { formatUtcTimestamp } from '../shared/format'
import {
  fetchBoduSubscriptions,
  grantBoduSubscription,
  type CustomerSubscriptionItem,
} from './api'

interface GrantFormValues {
  customerId: number
  appCode: string
  planCode: string
  durationDays: number
  sourceType: string
  idempotencyKey?: string
  note?: string
}

export function SubscriptionsPage() {
  const t = useT('bodu.subscriptions')
  const tc = useT('common')
  const { locale, isEn } = usePlatformLocale()
  const { allowsAction } = useTianquanSession()
  const canGrant = allowsAction(BODU_ACTION_CODES.subscriptionGrant)
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [customerInput, setCustomerInput] = useState('')
  const [customerIdFilter, setCustomerIdFilter] = useState<number | undefined>(undefined)
  const [appCodeFilter, setAppCodeFilter] = useState<string>('')
  const [planCodeFilter, setPlanCodeFilter] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [sourceInput, setSourceInput] = useState('')
  const [sourceTypeFilter, setSourceTypeFilter] = useState<string>('')
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  const [grantModalOpen, setGrantModalOpen] = useState(false)
  const [grantForm] = Form.useForm<GrantFormValues>()
  const watchedGrantApp = Form.useWatch('appCode', grantForm)

  const schemesQuery = useQuery({
    queryKey: ['bodu', 'schemes', locale],
    queryFn: ({ signal }) => fetchBoduSchemes(signal),
  })

  const { data: plans = [] } = useQuery({
    queryKey: ['bodu', 'plans', locale],
    queryFn: ({ signal }) => fetchBoduPlans(undefined, signal),
  })

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'bodu',
      'subscriptions',
      locale,
      customerIdFilter,
      appCodeFilter,
      planCodeFilter,
      statusFilter,
      sourceTypeFilter,
      pageNo,
      pageSize,
    ],
    queryFn: ({ signal }) =>
      fetchBoduSubscriptions(
        {
          customerId: customerIdFilter,
          appCode: appCodeFilter || undefined,
          planCode: planCodeFilter || undefined,
          status: statusFilter || undefined,
          sourceType: sourceTypeFilter || undefined,
          pageNo,
          pageSize,
        },
        signal,
      ),
  })

  const schemes = useMemo(() => schemesQuery.data ?? [], [schemesQuery.data])
  const schemeOptions = useMemo(() => {
    if (schemes.length > 0) {
      return schemes.map((s) => ({
        value: s.appCode,
        label: `${isEn ? s.nameEn : s.nameZh} (${s.appCode})`,
      }))
    }
    const distinct = [...new Set(plans.map((p) => p.appCode))]
    if (distinct.length > 0) {
      return distinct.map((code) => ({ value: code, label: code }))
    }
    return [{ value: 'smart-reader', label: 'smart-reader' }]
  }, [isEn, plans, schemes])

  const filterPlanOptions = useMemo(() => {
    const candidates = appCodeFilter
      ? plans.filter((p) => p.appCode === appCodeFilter)
      : plans
    if (candidates.length > 0) {
      const seen = new Set<string>()
      return candidates
        .filter((p) => {
          if (seen.has(p.planCode)) return false
          seen.add(p.planCode)
          return true
        })
        .map((p) => ({
          value: p.planCode,
          label: `${p.planCode} · ${isEn ? p.nameEn : p.nameZh}`,
        }))
    }
    return [
      { value: 'FREE', label: 'FREE' },
      { value: 'SCHOLAR', label: 'SCHOLAR' },
      { value: 'PRO_MONTHLY', label: 'PRO_MONTHLY' },
      { value: 'PRO_YEARLY', label: 'PRO_YEARLY' },
    ]
  }, [appCodeFilter, isEn, plans])

  const grantPlanOptions = useMemo(() => {
    const targetApp = watchedGrantApp || 'smart-reader'
    const appPlans = plans.filter(
      (p) => p.appCode === targetApp && p.status === 'ACTIVE',
    )
    const nonFree = appPlans.filter(
      (p) => !(p.priceCents === 0 && p.billingCycle === 'FOREVER'),
    )
    const effective = nonFree.length > 0 ? nonFree : appPlans
    if (effective.length > 0) {
      return effective.map((p) => ({
        value: p.planCode,
        label: `${p.planCode} · ${isEn ? p.nameEn : p.nameZh}`,
      }))
    }
    return [
      { value: 'SCHOLAR', label: 'SCHOLAR' },
      { value: 'PRO_MONTHLY', label: 'PRO_MONTHLY' },
      { value: 'PRO_YEARLY', label: 'PRO_YEARLY' },
    ]
  }, [isEn, plans, watchedGrantApp])

  const grantMutation = useMutation({
    mutationFn: (values: GrantFormValues) =>
      grantBoduSubscription({
        customerId: values.customerId,
        appCode: values.appCode || 'smart-reader',
        planCode: values.planCode,
        durationDays: values.durationDays,
        sourceType: values.sourceType || 'ADMIN_MANUAL',
        idempotencyKey: values.idempotencyKey?.trim() || undefined,
        note: values.note?.trim() || '',
      }),
    onSuccess: async () => {
      message.success(t('grantSuccess'))
      setGrantModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const handleSearch = () => {
    const trimmed = customerInput.trim()
    const parsed = trimmed ? Number(trimmed) : undefined
    setCustomerIdFilter(
      parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
    )
    setSourceTypeFilter(sourceInput.trim())
    setPageNo(1)
  }

  const handleReset = () => {
    setCustomerInput('')
    setCustomerIdFilter(undefined)
    setAppCodeFilter('')
    setPlanCodeFilter('')
    setStatusFilter('')
    setSourceInput('')
    setSourceTypeFilter('')
    setPageNo(1)
  }

  const pickDefaultPlanForApp = (targetApp: string): string => {
    const appPlans = plans.filter(
      (p) =>
        p.appCode === targetApp &&
        p.status === 'ACTIVE' &&
        !(p.priceCents === 0 && p.billingCycle === 'FOREVER'),
    )
    return appPlans[0]?.planCode ?? 'PRO_MONTHLY'
  }

  const openGrantModal = (prefill?: {
    customerId?: number
    appCode?: string
    planCode?: string
  }) => {
    const targetApp =
      prefill?.appCode || appCodeFilter || schemeOptions[0]?.value || 'smart-reader'
    const targetPlan = prefill?.planCode || pickDefaultPlanForApp(targetApp)
    grantForm.setFieldsValue({
      customerId: prefill?.customerId ?? customerIdFilter ?? 100001,
      appCode: targetApp,
      planCode: targetPlan,
      durationDays: 30,
      sourceType: 'ADMIN_MANUAL',
      idempotencyKey: '',
      note: '',
    })
    setGrantModalOpen(true)
  }

  const statusTag = (st: string) => {
    if (st === 'ACTIVE') {
      return (
        <Tag color="success" style={{ margin: 0 }}>
          {tc('statusActive')}
        </Tag>
      )
    }
    if (st === 'SUPERSEDED') {
      return (
        <Tag color="processing" style={{ margin: 0 }}>
          {tc('statusSuperseded')}
        </Tag>
      )
    }
    if (st === 'EXPIRED') {
      return (
        <Tag color="warning" style={{ margin: 0 }}>
          {tc('statusExpired')}
        </Tag>
      )
    }
    return <Tag style={{ margin: 0 }}>{st}</Tag>
  }

  const columns = useMemo<
    readonly WorkspaceTableColumn<CustomerSubscriptionItem>[]
  >(
    () => [
      {
        title: t('colId'),
        dataIndex: 'id',
        key: 'id',
        width: 105,
        fieldType: 'number',
        mono: true,
      },
      {
        title: t('colCustomerId'),
        dataIndex: 'customerId',
        key: 'customerId',
        width: 120,
        fieldType: 'number',
        code: true,
      },
      {
        title: t('colAppCode'),
        dataIndex: 'appCode',
        key: 'appCode',
        width: 150,
        fieldType: 'enum',
        filterOptions: schemeOptions.map((o) => ({ label: o.value, value: o.value })),
        render: (code: string) => <Tag style={{ margin: 0 }}>{code}</Tag>,
      },
      {
        title: t('colPlan'),
        key: 'plan',
        width: 215,
        fieldType: 'text',
        sortValue: (row) => row.planCode,
        filterValue: (row) => `${row.planCode} ${row.planNameZh} ${row.planNameEn}`,
        render: (_, row) => (
          <Space size={6}>
            <Tag
              color={row.planCode === 'FREE' ? 'default' : 'purple'}
              style={{ margin: 0 }}
            >
              {row.planCode}
            </Tag>
            <WorkspaceEllipsisText
              value={isEn ? row.planNameEn : row.planNameZh}
            />
          </Space>
        ),
      },
      {
        title: t('colStatus'),
        dataIndex: 'status',
        key: 'status',
        width: 115,
        fieldType: 'enum',
        filterOptions: [
          { value: 'ACTIVE', label: tc('statusActive') },
          { value: 'SUPERSEDED', label: tc('statusSuperseded') },
          { value: 'EXPIRED', label: tc('statusExpired') },
        ],
        render: (st: string) => statusTag(st),
      },
      {
        title: t('colSourceType'),
        dataIndex: 'sourceType',
        key: 'sourceType',
        width: 145,
        fieldType: 'text',
        render: (src: string) => (
          <Tag color="geekblue" style={{ margin: 0 }}>
            {src}
          </Tag>
        ),
      },
      {
        title: t('colStartedAt'),
        dataIndex: 'startedAt',
        key: 'startedAt',
        width: 185,
        fieldType: 'datetime',
        mono: true,
        render: (iso: string) => formatUtcTimestamp(iso),
      },
      {
        title: t('colExpiresAt'),
        dataIndex: 'expiresAt',
        key: 'expiresAt',
        width: 185,
        fieldType: 'datetime',
        mono: true,
        sortValue: (row) => row.expiresAt ?? '9999-12-31T23:59:59Z',
        render: (iso: string | null) =>
          iso ? (
            formatUtcTimestamp(iso)
          ) : (
            <Tag style={{ margin: 0 }}>{tc('forever')}</Tag>
          ),
      },
      {
        title: t('colIdempotencyKey'),
        dataIndex: 'idempotencyKey',
        key: 'idempotencyKey',
        width: 190,
        fieldType: 'text',
        mono: true,
        render: (key: string) => <WorkspaceEllipsisText value={key} mono />,
      },
      {
        title: t('colNote'),
        dataIndex: 'note',
        key: 'note',
        width: 170,
        fieldType: 'text',
        render: (note: string) => <WorkspaceEllipsisText value={note} />,
      },
      {
        title: t('colActions'),
        key: 'actions',
        isAction: true,
        width: 95,
        render: (_, row) => (
          <WorkspaceActionBar>
            <Button
              type="link"
              size="small"
              disabled={!canGrant}
              onClick={() =>
                openGrantModal({
                  customerId: row.customerId,
                  appCode: row.appCode,
                  planCode:
                    row.planCode === 'FREE'
                      ? pickDefaultPlanForApp(row.appCode)
                      : row.planCode,
                })
              }
            >
              {t('extendAction')}
            </Button>
          </WorkspaceActionBar>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canGrant, isEn, plans, schemeOptions, t, tc],
  )

  return (
    <div className="bodu-page">
      <WorkspaceList
        ariaLabel={tc('navSubscriptions')}
        preserveTableOnEmpty
        refreshLabel={tc('refresh')}
        onRefresh={() => refetch()}
        search={{
          defaultVisibleCount: 4,
          loading: isFetching,
          searchLabel: tc('search'),
          resetLabel: tc('reset'),
          onSearch: handleSearch,
          onReset: handleReset,
          fields: [
            {
              key: 'customerId',
              label: t('colCustomerId'),
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Enter' : '请输入'}
                  aria-label={t('colCustomerId')}
                  data-testid="sub-filter-customer"
                  value={customerInput}
                  onChange={(e) => {
                    const v = e.target.value
                    setCustomerInput(v)
                    if (!v) {
                      setCustomerIdFilter(undefined)
                      setPageNo(1)
                    }
                  }}
                />
              ),
            },
            {
              key: 'appCode',
              label: t('colAppCode'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colAppCode')}
                  value={appCodeFilter || undefined}
                  options={schemeOptions}
                  onChange={(val) => {
                    setAppCodeFilter(val ?? '')
                    setPlanCodeFilter('')
                    setPageNo(1)
                  }}
                />
              ),
            },
            {
              key: 'planCode',
              label: t('colPlan'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colPlan')}
                  value={planCodeFilter || undefined}
                  options={filterPlanOptions}
                  onChange={(val) => {
                    setPlanCodeFilter(val ?? '')
                    setPageNo(1)
                  }}
                />
              ),
            },
            {
              key: 'status',
              label: t('colStatus'),
              control: (
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colStatus')}
                  value={statusFilter || undefined}
                  options={[
                    { value: 'ACTIVE', label: tc('statusActive') },
                    { value: 'SUPERSEDED', label: tc('statusSuperseded') },
                    { value: 'EXPIRED', label: tc('statusExpired') },
                  ]}
                  onChange={(val) => {
                    setStatusFilter(val ?? '')
                    setPageNo(1)
                  }}
                />
              ),
            },
            {
              key: 'sourceType',
              label: t('filterSourceType'),
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Enter' : '请输入'}
                  aria-label={t('filterSourceType')}
                  value={sourceInput}
                  onChange={(e) => {
                    const v = e.target.value
                    setSourceInput(v)
                    if (!v) {
                      setSourceTypeFilter('')
                      setPageNo(1)
                    }
                  }}
                />
              ),
            },
          ],
        }}
        actions={
          <Tooltip title={!canGrant ? tc('noPermission') : undefined}>
            <Button
              type="primary"
              icon={<GiftOutlined />}
              disabled={!canGrant}
              data-permission={BODU_ACTION_CODES.subscriptionGrant}
              data-testid="grant-subscription-btn"
              onClick={() => openGrantModal()}
            >
              {t('grantButton')}
            </Button>
          </Tooltip>
        }
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: data?.total ?? 0,
          showSizeChanger: true,
          pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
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
          <WorkspaceTable<CustomerSubscriptionItem>
            rowKey="id"
            scrollCacheKey="bodu-subscriptions"
            loading={isLoading}
            columns={columns}
            dataSource={data ? [...data.items] : []}
            rowNumberOffset={(pageNo - 1) * pageSize}
            locale={{ emptyText: tc('emptyData') }}
          />
        }
      />

      <Modal
        open={grantModalOpen}
        title={t('modalTitle')}
        okText={tc('confirm')}
        cancelText={tc('cancel')}
        confirmLoading={grantMutation.isPending}
        onCancel={() => setGrantModalOpen(false)}
        onOk={() => {
          void grantForm.validateFields().then((values) => {
            grantMutation.mutate(values)
          })
        }}
        width={560}
        destroyOnHidden
      >
        <Form<GrantFormValues> form={grantForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="customerId"
                label={t('fieldCustomerId')}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="appCode"
                label={t('fieldAppCode')}
                rules={[{ required: true }]}
              >
                <Select
                  options={schemeOptions}
                  onChange={(nextApp) => {
                    grantForm.setFieldsValue({
                      planCode: pickDefaultPlanForApp(nextApp),
                    })
                  }}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={14}>
              <Form.Item
                name="planCode"
                label={t('fieldPlanCode')}
                rules={[{ required: true }]}
              >
                <Select options={grantPlanOptions} />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                name="durationDays"
                label={t('fieldDurationDays')}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} max={3650} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="sourceType"
                label={t('fieldSourceType')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="idempotencyKey" label={t('fieldIdempotencyKey')}>
                <Input placeholder="ops-grant-2026-001" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="note" label={t('fieldNote')}>
            <Input.TextArea rows={2} maxLength={240} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
