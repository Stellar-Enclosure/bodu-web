import {
  PlusCircleOutlined,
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
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import {
  creditBoduQuota,
  fetchBoduQuotaLedger,
  fetchBoduQuotaWallets,
  type QuotaLedgerItem,
  type QuotaWalletItem,
} from '../api/boduAdminApi'
import { useAuth } from '../auth/AuthContext'
import { useBoduLocale } from '../i18n/locale'
import { formatUtcTimestamp } from '../lib/format'

interface CreditFormValues {
  customerId: number
  appCode: string
  quotaCode: string
  bucket: 'PERMANENT' | 'PERIODIC'
  amount: number
  sourceType: string
  idempotencyKey?: string
  note?: string
}

export function QuotasPage() {
  const t = useT('bodu.quotas')
  const tc = useT('common')
  const { locale } = useBoduLocale()
  const { can } = useAuth()
  const canCredit = can('bodu:quota:credit')
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<'wallets' | 'ledger'>('wallets')
  const [customerInput, setCustomerInput] = useState('')
  const [customerIdFilter, setCustomerIdFilter] = useState<number | undefined>(undefined)
  const [txTypeFilter, setTxTypeFilter] = useState<string | undefined>(undefined)
  const [walletPage, setWalletPage] = useState(1)
  const [ledgerPage, setLedgerPage] = useState(1)

  const [creditModalOpen, setCreditModalOpen] = useState(false)
  const [creditForm] = Form.useForm<CreditFormValues>()

  const walletsQuery = useQuery({
    queryKey: ['bodu', 'quotas', 'wallets', locale, customerIdFilter, walletPage],
    queryFn: ({ signal }) =>
      fetchBoduQuotaWallets(
        {
          customerId: customerIdFilter,
          pageNo: walletPage,
          pageSize: 20,
        },
        signal,
      ),
  })

  const ledgerQuery = useQuery({
    queryKey: [
      'bodu',
      'quotas',
      'ledger',
      locale,
      customerIdFilter,
      txTypeFilter,
      ledgerPage,
    ],
    queryFn: ({ signal }) =>
      fetchBoduQuotaLedger(
        {
          customerId: customerIdFilter,
          txType: txTypeFilter,
          pageNo: ledgerPage,
          pageSize: 20,
        },
        signal,
      ),
  })

  const creditMutation = useMutation({
    mutationFn: (values: CreditFormValues) =>
      creditBoduQuota({
        customerId: values.customerId,
        appCode: values.appCode || 'smart-reader',
        quotaCode: values.quotaCode || 'AI_CREDITS',
        bucket: values.bucket,
        amount: values.amount,
        sourceType: values.sourceType || 'ADMIN_MANUAL',
        idempotencyKey: values.idempotencyKey?.trim() || undefined,
        note: values.note?.trim() || '',
      }),
    onSuccess: async () => {
      message.success(t('creditSuccess'))
      setCreditModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const openCreditModal = (prefillCustomerId?: number) => {
    creditForm.setFieldsValue({
      customerId: prefillCustomerId ?? customerIdFilter ?? 100001,
      appCode: 'smart-reader',
      quotaCode: 'AI_CREDITS',
      bucket: 'PERMANENT',
      amount: 300,
      sourceType: 'ADMIN_MANUAL',
      idempotencyKey: '',
      note: '',
    })
    setCreditModalOpen(true)
  }

  const handleSearch = () => {
    const trimmed = customerInput.trim()
    const parsed = trimmed ? Number(trimmed) : undefined
    setCustomerIdFilter(parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined)
    setWalletPage(1)
    setLedgerPage(1)
  }

  const handleReset = () => {
    setCustomerInput('')
    setCustomerIdFilter(undefined)
    setTxTypeFilter(undefined)
    setWalletPage(1)
    setLedgerPage(1)
  }

  const formatDelta = (delta: number) => {
    if (delta > 0) return <Tag color="success">{`+${delta}`}</Tag>
    if (delta < 0) return <Tag color="volcano">{String(delta)}</Tag>
    return <Typography.Text type="secondary">0</Typography.Text>
  }

  const renderTxType = (tx: string) => {
    if (tx === 'GRANT_PERIODIC') return <Tag color="blue">{t('txGrantPeriodic')}</Tag>
    if (tx === 'GRANT_PERMANENT') return <Tag color="purple">{t('txGrantPermanent')}</Tag>
    if (tx === 'CONSUME') return <Tag color="orange">{t('txConsume')}</Tag>
    if (tx === 'REFUND') return <Tag color="cyan">{t('txRefund')}</Tag>
    return <Tag>{tx}</Tag>
  }

  const walletColumns: ColumnsType<QuotaWalletItem> = [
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
      title: t('colQuotaCode'),
      dataIndex: 'quotaCode',
      key: 'quotaCode',
      render: (code: string) => <Tag color="gold">{code}</Tag>,
    },
    {
      title: t('colPeriodicBalance'),
      dataIndex: 'periodicBalance',
      key: 'periodicBalance',
      render: (bal: number) => <Tag color="blue">{bal}</Tag>,
    },
    {
      title: t('colPermanentBalance'),
      dataIndex: 'permanentBalance',
      key: 'permanentBalance',
      render: (bal: number) => <Tag color="purple">{bal}</Tag>,
    },
    {
      title: t('colTotalAvailable'),
      dataIndex: 'totalAvailable',
      key: 'totalAvailable',
      render: (total: number) => <Typography.Text strong>{total}</Typography.Text>,
    },
    {
      title: t('colTotalConsumed'),
      dataIndex: 'totalConsumed',
      key: 'totalConsumed',
    },
    {
      title: t('colPeriodResetAt'),
      dataIndex: 'periodResetAt',
      key: 'periodResetAt',
      render: (iso: string) => formatUtcTimestamp(iso),
    },
    {
      title: t('colActions'),
      key: 'actions',
      render: (_, row) => (
        <Button
          size="small"
          type="link"
          disabled={!canCredit}
          onClick={() => openCreditModal(row.customerId)}
        >
          {t('quickCredit')}
        </Button>
      ),
    },
  ]

  const ledgerColumns: ColumnsType<QuotaLedgerItem> = [
    {
      title: t('colLedgerId'),
      dataIndex: 'id',
      key: 'id',
      width: 105,
    },
    {
      title: t('colCustomerId'),
      dataIndex: 'customerId',
      key: 'customerId',
      render: (cid: number) => <Typography.Text code>{cid}</Typography.Text>,
    },
    {
      title: t('colTxType'),
      dataIndex: 'txType',
      key: 'txType',
      render: (tx: string) => renderTxType(tx),
    },
    {
      title: t('colPeriodicDelta'),
      dataIndex: 'periodicDelta',
      key: 'periodicDelta',
      render: (d: number) => formatDelta(d),
    },
    {
      title: t('colPermanentDelta'),
      dataIndex: 'permanentDelta',
      key: 'permanentDelta',
      render: (d: number) => formatDelta(d),
    },
    {
      title: t('colBalanceAfter'),
      key: 'balanceAfter',
      render: (_, row) => `${row.periodicAfter} / ${row.permanentAfter}`,
    },
    {
      title: t('colSourceType'),
      dataIndex: 'sourceType',
      key: 'sourceType',
      render: (src: string) => <Tag color="geekblue">{src}</Tag>,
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
    {
      title: t('colCreatedAt'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (iso: string) => formatUtcTimestamp(iso),
    },
  ]

  const activeError =
    activeTab === 'wallets' ? walletsQuery.error : ledgerQuery.error
  const isRefreshing =
    walletsQuery.isLoading || ledgerQuery.isLoading

  const refreshAll = () => {
    void walletsQuery.refetch()
    void ledgerQuery.refetch()
  }

  return (
    <PageTemplate
      title={t('title')}
      subtitle={t('subtitle')}
      pageState={{
        loading: isRefreshing && !walletsQuery.data && !ledgerQuery.data,
        error: activeError,
        empty: false,
        showPartial: true,
        onRetry: refreshAll,
      }}
      extra={
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
            loading={isRefreshing}
          >
            {tc('refresh')}
          </Button>
          <Tooltip
            title={
              !canCredit ? `${tc('noPermission')} (bodu:quota:credit)` : undefined
            }
          >
            <Button
              type="primary"
              icon={<PlusCircleOutlined />}
              disabled={!canCredit}
              data-permission="bodu:quota:credit"
              data-testid="credit-quota-btn"
              onClick={() => openCreditModal()}
            >
              {t('creditButton')}
            </Button>
          </Tooltip>
        </Space>
      }
    >
      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        {activeError && (
          <Alert
            type="error"
            showIcon
            message={tc('loadFailed')}
            description={
              activeError instanceof Error
                ? activeError.message
                : String(activeError)
            }
            action={
              <Button size="small" onClick={refreshAll}>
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
              data-testid="quota-filter-customer"
              value={customerInput}
              onChange={(e) => setCustomerInput(e.target.value)}
              onPressEnter={handleSearch}
            />
            {activeTab === 'ledger' && (
              <Select
                allowClear
                style={{ width: 220 }}
                placeholder={t('filterTxType')}
                value={txTypeFilter}
                options={[
                  { value: 'GRANT_PERIODIC', label: t('txGrantPeriodic') },
                  { value: 'GRANT_PERMANENT', label: t('txGrantPermanent') },
                  { value: 'CONSUME', label: t('txConsume') },
                  { value: 'REFUND', label: t('txRefund') },
                ]}
                onChange={(val) => {
                  setTxTypeFilter(val)
                  setLedgerPage(1)
                }}
              />
            )}
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
            >
              {tc('search')}
            </Button>
            <Button onClick={handleReset}>{tc('reset')}</Button>
          </Space>
        </Card>

        <Card>
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key === 'ledger' ? 'ledger' : 'wallets')}
            items={[
              {
                key: 'wallets',
                label: t('tabWallets'),
                children: (
                  <Table<QuotaWalletItem>
                    rowKey="id"
                    loading={walletsQuery.isLoading}
                    columns={walletColumns}
                    dataSource={
                      walletsQuery.data ? [...walletsQuery.data.items] : []
                    }
                    pagination={{
                      current: walletPage,
                      pageSize: 20,
                      total: walletsQuery.data?.total ?? 0,
                      onChange: (next) => setWalletPage(next),
                    }}
                    size="middle"
                  />
                ),
              },
              {
                key: 'ledger',
                label: t('tabLedger'),
                children: (
                  <Table<QuotaLedgerItem>
                    rowKey="id"
                    loading={ledgerQuery.isLoading}
                    columns={ledgerColumns}
                    dataSource={
                      ledgerQuery.data ? [...ledgerQuery.data.items] : []
                    }
                    pagination={{
                      current: ledgerPage,
                      pageSize: 20,
                      total: ledgerQuery.data?.total ?? 0,
                      onChange: (next) => setLedgerPage(next),
                    }}
                    size="middle"
                  />
                ),
              },
            ]}
          />
        </Card>
      </Space>

      <Modal
        open={creditModalOpen}
        title={
          <Space>
            <span>{t('modalTitle')}</span>
            <Tag color="purple">bodu:quota:credit</Tag>
          </Space>
        }
        okText={tc('confirm')}
        cancelText={tc('cancel')}
        confirmLoading={creditMutation.isPending}
        onCancel={() => setCreditModalOpen(false)}
        onOk={() => {
          void creditForm.validateFields().then((values) => {
            creditMutation.mutate(values)
          })
        }}
        destroyOnHidden
      >
        <Form<CreditFormValues> form={creditForm} layout="vertical">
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
            name="quotaCode"
            label={t('fieldQuotaCode')}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="bucket"
            label={t('fieldBucket')}
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: 'PERMANENT', label: t('bucketPermanentOption') },
                { value: 'PERIODIC', label: t('bucketPeriodicOption') },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="amount"
            label={t('fieldAmount')}
            rules={[{ required: true }]}
          >
            <InputNumber min={1} max={1000000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="sourceType"
            label={t('fieldSourceType')}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="idempotencyKey" label={t('fieldIdempotencyKey')}>
            <Input placeholder="ops-credit-2026-001" />
          </Form.Item>
          <Form.Item name="note" label={t('fieldNote')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </PageTemplate>
  )
}
