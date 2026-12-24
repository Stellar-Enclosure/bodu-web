import { PlusCircleOutlined } from '@ant-design/icons'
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
  Segmented,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { useMemo, useState } from 'react'
import { BODU_ACTION_CODES } from '../../permissions/codes'
import { fetchBoduSchemes } from '../plans/api'
import { formatUtcTimestamp } from '../shared/format'
import {
  creditBoduQuota,
  fetchBoduQuotaLedger,
  fetchBoduQuotaWallets,
  type QuotaLedgerItem,
  type QuotaWalletItem,
} from './api'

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
  const { locale, isEn } = usePlatformLocale()
  const { allowsAction } = useTianquanSession()
  const canCredit = allowsAction(BODU_ACTION_CODES.quotaCredit)
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<'wallets' | 'ledger'>('wallets')
  const [customerInput, setCustomerInput] = useState('')
  const [customerIdFilter, setCustomerIdFilter] = useState<number | undefined>(undefined)
  const [appCodeFilter, setAppCodeFilter] = useState<string>('')
  const [quotaInput, setQuotaInput] = useState('')
  const [quotaCodeFilter, setQuotaCodeFilter] = useState<string>('')
  const [txTypeFilter, setTxTypeFilter] = useState<string>('')
  const [sourceInput, setSourceInput] = useState('')
  const [sourceTypeFilter, setSourceTypeFilter] = useState<string>('')

  const [walletPage, setWalletPage] = useState(1)
  const [walletPageSize, setWalletPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [ledgerPage, setLedgerPage] = useState(1)
  const [ledgerPageSize, setLedgerPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  const [creditModalOpen, setCreditModalOpen] = useState(false)
  const [creditForm] = Form.useForm<CreditFormValues>()

  const schemesQuery = useQuery({
    queryKey: ['bodu', 'schemes', locale],
    queryFn: ({ signal }) => fetchBoduSchemes(signal),
  })

  const walletsQuery = useQuery({
    queryKey: [
      'bodu',
      'quotas',
      'wallets',
      locale,
      customerIdFilter,
      appCodeFilter,
      quotaCodeFilter,
      walletPage,
      walletPageSize,
    ],
    queryFn: ({ signal }) =>
      fetchBoduQuotaWallets(
        {
          customerId: customerIdFilter,
          appCode: appCodeFilter || undefined,
          quotaCode: quotaCodeFilter || undefined,
          pageNo: walletPage,
          pageSize: walletPageSize,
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
      appCodeFilter,
      quotaCodeFilter,
      txTypeFilter,
      sourceTypeFilter,
      ledgerPage,
      ledgerPageSize,
    ],
    queryFn: ({ signal }) =>
      fetchBoduQuotaLedger(
        {
          customerId: customerIdFilter,
          appCode: appCodeFilter || undefined,
          quotaCode: quotaCodeFilter || undefined,
          txType: txTypeFilter || undefined,
          sourceType: sourceTypeFilter || undefined,
          pageNo: ledgerPage,
          pageSize: ledgerPageSize,
        },
        signal,
      ),
  })

  const schemes = useMemo(() => schemesQuery.data ?? [], [schemesQuery.data])
  const schemeMap = useMemo(
    () => new Map(schemes.map((s) => [s.appCode, s])),
    [schemes],
  )
  const schemeOptions = useMemo(() => {
    if (schemes.length > 0) {
      return schemes.map((s) => ({
        value: s.appCode,
        label: `${isEn ? s.nameEn : s.nameZh} (${s.appCode})`,
      }))
    }
    return [{ value: 'smart-reader', label: 'smart-reader' }]
  }, [isEn, schemes])

  const creditMutation = useMutation({
    mutationFn: (values: CreditFormValues) =>
      creditBoduQuota({
        customerId: values.customerId,
        appCode: values.appCode || 'smart-reader',
        quotaCode: values.quotaCode.trim().toUpperCase() || 'AI_CREDITS',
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

  const openCreditModal = (prefill?: {
    customerId?: number
    appCode?: string
    quotaCode?: string
  }) => {
    const targetApp =
      prefill?.appCode || appCodeFilter || schemeOptions[0]?.value || 'smart-reader'
    const targetQuota =
      prefill?.quotaCode ||
      quotaCodeFilter ||
      schemeMap.get(targetApp)?.primaryQuotaCode ||
      'AI_CREDITS'
    creditForm.setFieldsValue({
      customerId: prefill?.customerId ?? customerIdFilter ?? 100001,
      appCode: targetApp,
      quotaCode: targetQuota,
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
    setCustomerIdFilter(
      parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
    )
    setQuotaCodeFilter(quotaInput.trim().toUpperCase())
    setSourceTypeFilter(sourceInput.trim())
    setWalletPage(1)
    setLedgerPage(1)
  }

  const handleReset = () => {
    setCustomerInput('')
    setCustomerIdFilter(undefined)
    setAppCodeFilter('')
    setQuotaInput('')
    setQuotaCodeFilter('')
    setTxTypeFilter('')
    setSourceInput('')
    setSourceTypeFilter('')
    setWalletPage(1)
    setLedgerPage(1)
  }

  const formatDelta = (delta: number) => {
    if (delta > 0) {
      return (
        <Tag color="success" style={{ margin: 0 }}>
          {`+${delta}`}
        </Tag>
      )
    }
    if (delta < 0) {
      return (
        <Tag color="volcano" style={{ margin: 0 }}>
          {String(delta)}
        </Tag>
      )
    }
    return <Typography.Text type="secondary">0</Typography.Text>
  }

  const renderTxType = (tx: string) => {
    if (tx === 'GRANT_PERIODIC') {
      return (
        <Tag color="blue" style={{ margin: 0 }}>
          {t('txGrantPeriodic')}
        </Tag>
      )
    }
    if (tx === 'GRANT_PERMANENT') {
      return (
        <Tag color="purple" style={{ margin: 0 }}>
          {t('txGrantPermanent')}
        </Tag>
      )
    }
    if (tx === 'CONSUME') {
      return (
        <Tag color="orange" style={{ margin: 0 }}>
          {t('txConsume')}
        </Tag>
      )
    }
    if (tx === 'REFUND') {
      return (
        <Tag color="cyan" style={{ margin: 0 }}>
          {t('txRefund')}
        </Tag>
      )
    }
    return <Tag style={{ margin: 0 }}>{tx}</Tag>
  }

  const walletColumns = useMemo<
    readonly WorkspaceTableColumn<QuotaWalletItem>[]
  >(
    () => [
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
        title: t('colQuotaCode'),
        dataIndex: 'quotaCode',
        key: 'quotaCode',
        width: 150,
        fieldType: 'text',
        render: (code: string) => (
          <Tag color="gold" style={{ margin: 0 }}>
            {code}
          </Tag>
        ),
      },
      {
        title: t('colPeriodicBalance'),
        dataIndex: 'periodicBalance',
        key: 'periodicBalance',
        width: 125,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (bal: number) => (
          <Tag color="blue" style={{ margin: 0 }}>
            {bal}
          </Tag>
        ),
      },
      {
        title: t('colPermanentBalance'),
        dataIndex: 'permanentBalance',
        key: 'permanentBalance',
        width: 125,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (bal: number) => (
          <Tag color="purple" style={{ margin: 0 }}>
            {bal}
          </Tag>
        ),
      },
      {
        title: t('colTotalAvailable'),
        dataIndex: 'totalAvailable',
        key: 'totalAvailable',
        width: 125,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (total: number) => <Typography.Text strong>{total}</Typography.Text>,
      },
      {
        title: t('colTotalConsumed'),
        dataIndex: 'totalConsumed',
        key: 'totalConsumed',
        width: 125,
        align: 'right',
        fieldType: 'number',
        mono: true,
      },
      {
        title: t('colPeriodResetAt'),
        dataIndex: 'periodResetAt',
        key: 'periodResetAt',
        width: 190,
        fieldType: 'datetime',
        mono: true,
        render: (iso: string) => formatUtcTimestamp(iso),
      },
      {
        title: t('colActions'),
        key: 'actions',
        isAction: true,
        width: 95,
        render: (_, row) => (
          <WorkspaceActionBar>
            <Button
              size="small"
              type="link"
              disabled={!canCredit}
              onClick={() =>
                openCreditModal({
                  customerId: row.customerId,
                  appCode: row.appCode,
                  quotaCode: row.quotaCode,
                })
              }
            >
              {t('quickCredit')}
            </Button>
          </WorkspaceActionBar>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canCredit, schemeOptions, t],
  )

  const ledgerColumns = useMemo<
    readonly WorkspaceTableColumn<QuotaLedgerItem>[]
  >(
    () => [
      {
        title: t('colLedgerId'),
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
        width: 145,
        fieldType: 'enum',
        filterOptions: schemeOptions.map((o) => ({ label: o.value, value: o.value })),
        render: (code: string) => <Tag style={{ margin: 0 }}>{code}</Tag>,
      },
      {
        title: t('colQuotaCode'),
        dataIndex: 'quotaCode',
        key: 'quotaCode',
        width: 140,
        fieldType: 'text',
        render: (code: string) => (
          <Tag color="gold" style={{ margin: 0 }}>
            {code}
          </Tag>
        ),
      },
      {
        title: t('colTxType'),
        dataIndex: 'txType',
        key: 'txType',
        width: 125,
        fieldType: 'enum',
        filterOptions: [
          { value: 'GRANT_PERIODIC', label: t('txGrantPeriodic') },
          { value: 'GRANT_PERMANENT', label: t('txGrantPermanent') },
          { value: 'CONSUME', label: t('txConsume') },
          { value: 'REFUND', label: t('txRefund') },
        ],
        render: (tx: string) => renderTxType(tx),
      },
      {
        title: t('colPeriodicDelta'),
        dataIndex: 'periodicDelta',
        key: 'periodicDelta',
        width: 110,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (d: number) => formatDelta(d),
      },
      {
        title: t('colPermanentDelta'),
        dataIndex: 'permanentDelta',
        key: 'permanentDelta',
        width: 110,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (d: number) => formatDelta(d),
      },
      {
        title: t('colBalanceAfter'),
        key: 'balanceAfter',
        width: 170,
        align: 'right',
        fieldType: 'number',
        mono: true,
        sortValue: (row) => row.periodicAfter + row.permanentAfter,
        render: (_, row) => `${row.periodicAfter} / ${row.permanentAfter}`,
      },
      {
        title: t('colSourceType'),
        dataIndex: 'sourceType',
        key: 'sourceType',
        width: 140,
        fieldType: 'text',
        render: (src: string) => (
          <Tag color="geekblue" style={{ margin: 0 }}>
            {src}
          </Tag>
        ),
      },
      {
        title: t('colIdempotencyKey'),
        dataIndex: 'idempotencyKey',
        key: 'idempotencyKey',
        width: 185,
        fieldType: 'text',
        mono: true,
        render: (key: string) => <WorkspaceEllipsisText value={key} mono />,
      },
      {
        title: t('colNote'),
        dataIndex: 'note',
        key: 'note',
        width: 165,
        fieldType: 'text',
        render: (note: string) => <WorkspaceEllipsisText value={note} />,
      },
      {
        title: t('colCreatedAt'),
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 185,
        fieldType: 'datetime',
        mono: true,
        render: (iso: string) => formatUtcTimestamp(iso),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [schemeOptions, t],
  )

  const activeQuery = activeTab === 'wallets' ? walletsQuery : ledgerQuery
  const refreshAll = async () => {
    await Promise.all([walletsQuery.refetch(), ledgerQuery.refetch()])
  }

  return (
    <div className="bodu-page">
      <WorkspaceList
        ariaLabel={tc('navQuotas')}
        preserveTableOnEmpty
        refreshLabel={tc('refresh')}
        onRefresh={refreshAll}
        search={{
          defaultVisibleCount: 4,
          loading: activeQuery.isFetching,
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
                  data-testid="quota-filter-customer"
                  value={customerInput}
                  onChange={(e) => {
                    const v = e.target.value
                    setCustomerInput(v)
                    if (!v) {
                      setCustomerIdFilter(undefined)
                      setWalletPage(1)
                      setLedgerPage(1)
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
                    setWalletPage(1)
                    setLedgerPage(1)
                  }}
                />
              ),
            },
            {
              key: 'quotaCode',
              label: t('colQuotaCode'),
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Enter' : '请输入'}
                  aria-label={t('colQuotaCode')}
                  value={quotaInput}
                  onChange={(e) => {
                    const v = e.target.value
                    setQuotaInput(v)
                    if (!v) {
                      setQuotaCodeFilter('')
                      setWalletPage(1)
                      setLedgerPage(1)
                    }
                  }}
                />
              ),
            },
            ...(activeTab === 'ledger'
              ? [
                  {
                    key: 'txType',
                    label: t('colTxType'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colTxType')}
                        value={txTypeFilter || undefined}
                        options={[
                          { value: 'GRANT_PERIODIC', label: t('txGrantPeriodic') },
                          { value: 'GRANT_PERMANENT', label: t('txGrantPermanent') },
                          { value: 'CONSUME', label: t('txConsume') },
                          { value: 'REFUND', label: t('txRefund') },
                        ]}
                        onChange={(val) => {
                          setTxTypeFilter(val ?? '')
                          setLedgerPage(1)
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
                            setLedgerPage(1)
                          }
                        }}
                      />
                    ),
                  },
                ]
              : []),
          ],
        }}
        actions={
          <Space wrap size={8}>
            <Segmented<'wallets' | 'ledger'>
              value={activeTab}
              onChange={(key) => setActiveTab(key)}
              options={[
                { value: 'wallets', label: t('tabWallets') },
                { value: 'ledger', label: t('tabLedger') },
              ]}
            />
            <Tooltip title={!canCredit ? tc('noPermission') : undefined}>
              <Button
                type="primary"
                icon={<PlusCircleOutlined />}
                disabled={!canCredit}
                data-permission={BODU_ACTION_CODES.quotaCredit}
                data-testid="credit-quota-btn"
                onClick={() => openCreditModal()}
              >
                {t('creditButton')}
              </Button>
            </Tooltip>
          </Space>
        }
        pagination={
          activeTab === 'wallets'
            ? {
                mode: 'page',
                current: walletPage,
                pageSize: walletPageSize,
                total: walletsQuery.data?.total ?? 0,
                showSizeChanger: true,
                pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
                showQuickJumper: true,
                onChange: (nextPage, nextSize) => {
                  setWalletPage(nextSize !== walletPageSize ? 1 : nextPage)
                  setWalletPageSize(nextSize)
                },
              }
            : {
                mode: 'page',
                current: ledgerPage,
                pageSize: ledgerPageSize,
                total: ledgerQuery.data?.total ?? 0,
                showSizeChanger: true,
                pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
                showQuickJumper: true,
                onChange: (nextPage, nextSize) => {
                  setLedgerPage(nextSize !== ledgerPageSize ? 1 : nextPage)
                  setLedgerPageSize(nextSize)
                },
              }
        }
        pageState={{
          loading: activeQuery.isLoading && !activeQuery.data,
          error: activeQuery.error ?? null,
          empty: false,
          onRetry: () => void refreshAll(),
        }}
        table={
          activeTab === 'wallets' ? (
            <WorkspaceTable<QuotaWalletItem>
              rowKey="id"
              scrollCacheKey="bodu-quota-wallets"
              loading={walletsQuery.isLoading}
              columns={walletColumns}
              dataSource={walletsQuery.data ? [...walletsQuery.data.items] : []}
              rowNumberOffset={(walletPage - 1) * walletPageSize}
              locale={{ emptyText: tc('emptyData') }}
            />
          ) : (
            <WorkspaceTable<QuotaLedgerItem>
              rowKey="id"
              scrollCacheKey="bodu-quota-ledger"
              loading={ledgerQuery.isLoading}
              columns={ledgerColumns}
              dataSource={ledgerQuery.data ? [...ledgerQuery.data.items] : []}
              rowNumberOffset={(ledgerPage - 1) * ledgerPageSize}
              locale={{ emptyText: tc('emptyData') }}
            />
          )
        }
      />

      <Modal
        open={creditModalOpen}
        title={t('modalTitle')}
        okText={tc('confirm')}
        cancelText={tc('cancel')}
        confirmLoading={creditMutation.isPending}
        onCancel={() => setCreditModalOpen(false)}
        onOk={() => {
          void creditForm.validateFields().then((values) => {
            creditMutation.mutate(values)
          })
        }}
        width={560}
        destroyOnHidden
      >
        <Form<CreditFormValues> form={creditForm} layout="vertical">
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
                    const defaultQuota =
                      schemeMap.get(nextApp)?.primaryQuotaCode || 'AI_CREDITS'
                    creditForm.setFieldsValue({ quotaCode: defaultQuota })
                  }}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item
                name="quotaCode"
                label={t('fieldQuotaCode')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={14}>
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
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item
                name="amount"
                label={t('fieldAmount')}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} max={1000000} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item
                name="sourceType"
                label={t('fieldSourceType')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="idempotencyKey" label={t('fieldIdempotencyKey')}>
            <Input placeholder="ops-credit-2026-001" />
          </Form.Item>
          <Form.Item name="note" label={t('fieldNote')}>
            <Input.TextArea rows={2} maxLength={240} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
