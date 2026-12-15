import {
  GiftOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { PageTemplate, useT } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import {
  fetchBoduPlans,
  fetchBoduSubscriptions,
  grantBoduSubscription,
  type CustomerSubscriptionItem,
} from '../api/boduAdminApi'
import { useAuth } from '../auth/AuthContext'
import { useBoduLocale } from '../i18n/locale'
import { formatUtcTimestamp } from '../lib/format'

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
  const { locale, isEn } = useBoduLocale()
  const { can } = useAuth()
  const canGrant = can('bodu:subscription:grant')
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [customerInput, setCustomerInput] = useState('')
  const [customerIdFilter, setCustomerIdFilter] = useState<number | undefined>(undefined)
  const [planCodeFilter, setPlanCodeFilter] = useState<string | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const [grantModalOpen, setGrantModalOpen] = useState(false)
  const [grantForm] = Form.useForm<GrantFormValues>()

  const { data: plans = [] } = useQuery({
    queryKey: ['bodu', 'plans', locale],
    queryFn: ({ signal }) => fetchBoduPlans(undefined, signal),
  })

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [
      'bodu',
      'subscriptions',
      locale,
      customerIdFilter,
      planCodeFilter,
      statusFilter,
      pageNo,
      pageSize,
    ],
    queryFn: ({ signal }) =>
      fetchBoduSubscriptions(
        {
          customerId: customerIdFilter,
          planCode: planCodeFilter,
          status: statusFilter,
          pageNo,
          pageSize,
        },
        signal,
      ),
  })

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
    setCustomerIdFilter(parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined)
    setPageNo(1)
  }

  const handleReset = () => {
    setCustomerInput('')
    setCustomerIdFilter(undefined)
    setPlanCodeFilter(undefined)
    setStatusFilter(undefined)
    setPageNo(1)
  }

  const openGrantModal = () => {
    grantForm.setFieldsValue({
      customerId: customerIdFilter ?? 100001,
      appCode: 'smart-reader',
      planCode: 'PRO_MONTHLY',
      durationDays: 30,
      sourceType: 'ADMIN_MANUAL',
      idempotencyKey: '',
      note: '',
    })
    setGrantModalOpen(true)
  }

  const statusTag = (st: string) => {
    if (st === 'ACTIVE') return <Tag color="success">{tc('statusActive')}</Tag>
    if (st === 'SUPERSEDED') return <Tag color="processing">{tc('statusSuperseded')}</Tag>
    if (st === 'EXPIRED') return <Tag color="warning">{tc('statusExpired')}</Tag>
    return <Tag>{st}</Tag>
  }

  const columns: ColumnsType<CustomerSubscriptionItem> = [
    {
      title: t('colId'),
      dataIndex: 'id',
      key: 'id',
      width: 110,
    },
    {
      title: t('colCustomerId'),
      dataIndex: 'customerId',
      key: 'customerId',
      render: (cid: number) => <Typography.Text code>{cid}</Typography.Text>,
    },
    {
      title: t('colAppCode'),
      dataIndex: 'appCode',
      key: 'appCode',
    },
    {
      title: t('colPlan'),
      key: 'plan',
      render: (_, row) => (
        <Space size={6}>
          <Tag
            color={
              row.planCode === 'FREE'
                ? 'default'
                : row.planCode === 'SCHOLAR'
                  ? 'cyan'
                  : 'purple'
            }
          >
            {row.planCode}
          </Tag>
          <span>{isEn ? row.planNameEn : row.planNameZh}</span>
        </Space>
      ),
    },
    {
      title: t('colStatus'),
      dataIndex: 'status',
      key: 'status',
      render: (st: string) => statusTag(st),
    },
    {
      title: t('colSourceType'),
      dataIndex: 'sourceType',
      key: 'sourceType',
      render: (src: string) => <Tag color="geekblue">{src}</Tag>,
    },
    {
      title: t('colStartedAt'),
      dataIndex: 'startedAt',
      key: 'startedAt',
      render: (iso: string) => formatUtcTimestamp(iso),
    },
    {
      title: t('colExpiresAt'),
      dataIndex: 'expiresAt',
      key: 'expiresAt',
      render: (iso: string | null) =>
        iso ? formatUtcTimestamp(iso) : <Tag>{tc('forever')}</Tag>,
    },
    {
      title: t('colIdempotencyKey'),
      dataIndex: 'idempotencyKey',
      key: 'idempotencyKey',
      render: (key: string) => (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {key}
        </Typography.Text>
      ),
    },
    {
      title: t('colNote'),
      dataIndex: 'note',
      key: 'note',
      render: (note: string) => note || '—',
    },
  ]

  const planOptions =
    plans.length > 0
      ? plans.map((p) => ({
          value: p.planCode,
          label: `${p.planCode} · ${isEn ? p.nameEn : p.nameZh}`,
        }))
      : [
          { value: 'FREE', label: 'FREE' },
          { value: 'SCHOLAR', label: 'SCHOLAR' },
          { value: 'PRO_MONTHLY', label: 'PRO_MONTHLY' },
          { value: 'PRO_YEARLY', label: 'PRO_YEARLY' },
        ]

  return (
    <PageTemplate
      title={t('title')}
      subtitle={t('subtitle')}
      pageState={{
        loading: isLoading && !data,
        error,
        empty: false,
        showPartial: true,
        onRetry: () => void refetch(),
      }}
      extra={
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void refetch()}
            loading={isLoading}
          >
            {tc('refresh')}
          </Button>
          <Tooltip
            title={
              !canGrant
                ? `${tc('noPermission')} (bodu:subscription:grant)`
                : undefined
            }
          >
            <Button
              type="primary"
              icon={<GiftOutlined />}
              disabled={!canGrant}
              data-permission="bodu:subscription:grant"
              data-testid="grant-subscription-btn"
              onClick={openGrantModal}
            >
              {t('grantButton')}
            </Button>
          </Tooltip>
        </Space>
      }
    >
      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        {error && (
          <Alert
            type="error"
            showIcon
            message={tc('loadFailed')}
            description={error instanceof Error ? error.message : String(error)}
            action={
              <Button size="small" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            }
          />
        )}

        <Card size="small">
          <Space wrap size={12}>
            <Input
              allowClear
              style={{ width: 200 }}
              placeholder={t('filterCustomerId')}
              data-testid="sub-filter-customer"
              value={customerInput}
              onChange={(e) => setCustomerInput(e.target.value)}
              onPressEnter={handleSearch}
            />
            <Select
              allowClear
              style={{ width: 220 }}
              placeholder={t('filterPlanCode')}
              value={planCodeFilter}
              options={planOptions}
              onChange={(val) => {
                setPlanCodeFilter(val)
                setPageNo(1)
              }}
            />
            <Select
              allowClear
              style={{ width: 170 }}
              placeholder={t('filterStatus')}
              value={statusFilter}
              options={[
                { value: 'ACTIVE', label: tc('statusActive') },
                { value: 'SUPERSEDED', label: tc('statusSuperseded') },
                { value: 'EXPIRED', label: tc('statusExpired') },
              ]}
              onChange={(val) => {
                setStatusFilter(val)
                setPageNo(1)
              }}
            />
            <Button
              type="primary"
              icon={<SearchOutlined />}
              data-testid="sub-search-btn"
              onClick={handleSearch}
            >
              {tc('search')}
            </Button>
            <Button onClick={handleReset}>{tc('reset')}</Button>
          </Space>
        </Card>

        <Card>
          <Table<CustomerSubscriptionItem>
            rowKey="id"
            loading={isLoading}
            columns={columns}
            dataSource={data ? [...data.items] : []}
            pagination={{
              current: pageNo,
              pageSize,
              total: data?.total ?? 0,
              onChange: (nextPage, nextSize) => {
                setPageNo(nextPage)
                setPageSize(nextSize)
              },
            }}
            size="middle"
          />
        </Card>
      </Space>

      <Modal
        open={grantModalOpen}
        title={
          <Space>
            <span>{t('modalTitle')}</span>
            <Tag color="purple">bodu:subscription:grant</Tag>
          </Space>
        }
        okText={tc('confirm')}
        cancelText={tc('cancel')}
        confirmLoading={grantMutation.isPending}
        onCancel={() => setGrantModalOpen(false)}
        onOk={() => {
          void grantForm.validateFields().then((values) => {
            grantMutation.mutate(values)
          })
        }}
        destroyOnHidden
      >
        <Form<GrantFormValues> form={grantForm} layout="vertical">
          <Form.Item
            name="customerId"
            label={t('fieldCustomerId')}
            rules={[{ required: true }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="appCode"
            label={t('fieldAppCode')}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="planCode"
            label={t('fieldPlanCode')}
            rules={[{ required: true }]}
          >
            <Select options={planOptions.filter((o) => o.value !== 'FREE')} />
          </Form.Item>
          <Form.Item
            name="durationDays"
            label={t('fieldDurationDays')}
            rules={[{ required: true }]}
          >
            <InputNumber min={1} max={3650} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="sourceType"
            label={t('fieldSourceType')}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="idempotencyKey" label={t('fieldIdempotencyKey')}>
            <Input placeholder="ops-grant-2026-001" />
          </Form.Item>
          <Form.Item name="note" label={t('fieldNote')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </PageTemplate>
  )
}
