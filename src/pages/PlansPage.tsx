import {
  CheckCircleFilled,
  CloseCircleOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { PageTemplate, useT } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState } from 'react'
import {
  createBoduPlan,
  fetchBoduPlans,
  updateBoduPlan,
  type AdminPlanItem,
  type AdminPlanUpsertPayload,
} from '../api/boduAdminApi'
import { useAuth } from '../auth/AuthContext'
import { useBoduLocale } from '../i18n/locale'
import { formatPriceCents, formatStorageMb } from '../lib/format'

interface PlanFormValues {
  appCode: string
  planCode: string
  nameZh: string
  nameEn: string
  tierLevel: number
  billingCycle: string
  priceCents: number
  eduOnly: boolean
  monthlyAiCredits: number
  maxOnlineDevices: number
  crossPaperQaMaxDocs: number
  cloudSyncStorageMb: number
  aiDeepResearchEnabled: boolean
  pdfOcrPagesMonthly: number
  sortOrder: number
  status: string
}

export function PlansPage() {
  const t = useT('bodu.plans')
  const tc = useT('common')
  const { locale, isEn } = useBoduLocale()
  const { can } = useAuth()
  const canWritePlan = can('bodu:plan:write')
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<AdminPlanItem | null>(null)
  const [form] = Form.useForm<PlanFormValues>()

  const { data: plans = [], isLoading, error, refetch } = useQuery({
    queryKey: ['bodu', 'plans', locale],
    queryFn: ({ signal }) => fetchBoduPlans(undefined, signal),
  })

  const saveMutation = useMutation({
    mutationFn: async (values: PlanFormValues) => {
      const payload: AdminPlanUpsertPayload = {
        appCode: values.appCode || 'smart-reader',
        planCode: values.planCode.trim().toUpperCase(),
        nameZh: values.nameZh.trim(),
        nameEn: values.nameEn.trim(),
        tierLevel: values.tierLevel,
        billingCycle: values.billingCycle,
        priceCents: values.priceCents,
        currency: 'CNY',
        eduOnly: Boolean(values.eduOnly),
        monthlyAiCredits: values.monthlyAiCredits,
        maxOnlineDevices: values.maxOnlineDevices,
        features: {
          max_online_devices: values.maxOnlineDevices,
          cross_paper_qa_max_docs: values.crossPaperQaMaxDocs,
          cloud_sync_storage_mb: values.cloudSyncStorageMb,
          ai_deep_research_enabled: Boolean(values.aiDeepResearchEnabled),
          pdf_ocr_pages_monthly: values.pdfOcrPagesMonthly,
        },
        status: values.status,
        sortOrder: values.sortOrder,
      }
      if (editingPlan) {
        return updateBoduPlan(editingPlan.id, payload)
      }
      return createBoduPlan(payload)
    },
    onSuccess: async () => {
      message.success(t('saveSuccess'))
      setModalOpen(false)
      setEditingPlan(null)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const openCreateModal = () => {
    setEditingPlan(null)
    form.setFieldsValue({
      appCode: 'smart-reader',
      planCode: '',
      nameZh: '',
      nameEn: '',
      tierLevel: 25,
      billingCycle: 'MONTHLY',
      priceCents: 2900,
      eduOnly: false,
      monthlyAiCredits: 1200,
      maxOnlineDevices: 4,
      crossPaperQaMaxDocs: 30,
      cloudSyncStorageMb: 10240,
      aiDeepResearchEnabled: true,
      pdfOcrPagesMonthly: 1500,
      sortOrder: 50,
      status: 'ACTIVE',
    })
    setModalOpen(true)
  }

  const openEditModal = (plan: AdminPlanItem) => {
    setEditingPlan(plan)
    form.setFieldsValue({
      appCode: plan.appCode,
      planCode: plan.planCode,
      nameZh: plan.nameZh,
      nameEn: plan.nameEn,
      tierLevel: plan.tierLevel,
      billingCycle: plan.billingCycle,
      priceCents: plan.priceCents,
      eduOnly: plan.eduOnly,
      monthlyAiCredits: plan.monthlyAiCredits,
      maxOnlineDevices: plan.maxOnlineDevices,
      crossPaperQaMaxDocs:
        typeof plan.features.cross_paper_qa_max_docs === 'number'
          ? plan.features.cross_paper_qa_max_docs
          : 10,
      cloudSyncStorageMb:
        typeof plan.features.cloud_sync_storage_mb === 'number'
          ? plan.features.cloud_sync_storage_mb
          : 1024,
      aiDeepResearchEnabled: Boolean(plan.features.ai_deep_research_enabled),
      pdfOcrPagesMonthly:
        typeof plan.features.pdf_ocr_pages_monthly === 'number'
          ? plan.features.pdf_ocr_pages_monthly
          : 100,
      sortOrder: plan.sortOrder,
      status: plan.status,
    })
    setModalOpen(true)
  }

  const cycleLabel = (cycle: string): string => {
    if (cycle === 'FOREVER') return tc('cycleForever')
    if (cycle === 'MONTHLY') return tc('cycleMonthly')
    if (cycle === 'YEARLY') return tc('cycleYearly')
    return cycle
  }

  const columns: ColumnsType<AdminPlanItem> = [
    {
      title: t('colCode'),
      dataIndex: 'planCode',
      key: 'planCode',
      render: (code: string, row) => (
        <Space size={6}>
          <Tag color={code === 'FREE' ? 'default' : row.eduOnly ? 'cyan' : 'purple'}>
            {code}
          </Tag>
          {row.eduOnly && <Tag color="geekblue">.edu</Tag>}
        </Space>
      ),
    },
    {
      title: t('colName'),
      key: 'names',
      render: (_, row) => (
        <div>
          <Typography.Text strong>{isEn ? row.nameEn : row.nameZh}</Typography.Text>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {isEn ? row.nameZh : row.nameEn}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: t('colTier'),
      dataIndex: 'tierLevel',
      key: 'tierLevel',
      render: (tier: number) => `L${tier}`,
    },
    {
      title: t('colCycle'),
      dataIndex: 'billingCycle',
      key: 'billingCycle',
      render: (c: string) => cycleLabel(c),
    },
    {
      title: t('colPrice'),
      dataIndex: 'priceCents',
      key: 'priceCents',
      render: (cents: number, row) =>
        formatPriceCents(cents, tc('freePrice'), row.currency),
    },
    {
      title: t('colMonthlyCredits'),
      dataIndex: 'monthlyAiCredits',
      key: 'monthlyAiCredits',
      render: (credits: number) => (
        <Tag color="gold">{`${credits} ${t('monthlyCreditsUnit')}`}</Tag>
      ),
    },
    {
      title: t('colMaxDevices'),
      dataIndex: 'maxOnlineDevices',
      key: 'maxOnlineDevices',
      render: (devices: number) => `${devices} ${t('devicesUnit')}`,
    },
    {
      title: t('colFeatures'),
      key: 'features',
      render: (_, row) => {
        const qaDocs = row.features.cross_paper_qa_max_docs
        const storageMb =
          typeof row.features.cloud_sync_storage_mb === 'number'
            ? row.features.cloud_sync_storage_mb
            : undefined
        const deepResearch = Boolean(row.features.ai_deep_research_enabled)
        return (
          <Space wrap size={[4, 4]}>
            {typeof qaDocs === 'number' && (
              <Tag>{`${t('qaDocsLabel')}: ${qaDocs}`}</Tag>
            )}
            {storageMb !== undefined && (
              <Tag>{`${t('cloudSyncLabel')}: ${formatStorageMb(storageMb)}`}</Tag>
            )}
            <Tag color={deepResearch ? 'green' : 'default'}>
              {deepResearch ? (
                <>
                  <CheckCircleFilled /> {t('deepResearchLabel')}
                </>
              ) : (
                <>
                  <CloseCircleOutlined /> {t('deepResearchLabel')}
                </>
              )}
            </Tag>
          </Space>
        )
      },
    },
    {
      title: t('colStatus'),
      dataIndex: 'status',
      key: 'status',
      render: (st: string) => (
        <Tag color={st === 'ACTIVE' ? 'success' : 'default'}>
          {st === 'ACTIVE' ? tc('statusActive') : tc('statusInactive')}
        </Tag>
      ),
    },
    {
      title: t('colActions'),
      key: 'actions',
      render: (_, row) => (
        <Tooltip title={!canWritePlan ? `${tc('noPermission')} (bodu:plan:write)` : undefined}>
          <Button
            size="small"
            icon={<EditOutlined />}
            disabled={!canWritePlan}
            data-testid={`edit-plan-${row.planCode}`}
            onClick={() => openEditModal(row)}
          >
            {tc('edit')}
          </Button>
        </Tooltip>
      ),
    },
  ]

  return (
    <PageTemplate
      title={t('title')}
      subtitle={t('subtitle')}
      pageState={{
        loading: isLoading && plans.length === 0,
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
            title={!canWritePlan ? `${tc('noPermission')} (bodu:plan:write)` : undefined}
          >
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!canWritePlan}
              data-permission="bodu:plan:write"
              data-testid="create-plan-btn"
              onClick={openCreateModal}
            >
              {t('createPlan')}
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

        <Row gutter={[16, 16]}>
          {plans.map((plan) => (
            <Col xs={24} sm={12} lg={6} key={plan.id}>
              <Card
                size="small"
                data-testid={`plan-card-${plan.planCode}`}
                title={
                  <Space>
                    <Typography.Text strong>
                      {isEn ? plan.nameEn : plan.nameZh}
                    </Typography.Text>
                    {plan.eduOnly && <Tag color="cyan">{t('eduBadge')}</Tag>}
                  </Space>
                }
                extra={<Tag color="purple">{plan.planCode}</Tag>}
              >
                <Typography.Title level={4} style={{ marginTop: 4, marginBottom: 12 }}>
                  {formatPriceCents(plan.priceCents, tc('freePrice'), plan.currency)}
                  <Typography.Text
                    type="secondary"
                    style={{ fontSize: 12, fontWeight: 400, marginLeft: 6 }}
                  >
                    / {cycleLabel(plan.billingCycle)}
                  </Typography.Text>
                </Typography.Title>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label={t('colMonthlyCredits')}>
                    {`${plan.monthlyAiCredits} ${t('monthlyCreditsUnit')}`}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('colMaxDevices')}>
                    {`${plan.maxOnlineDevices} ${t('devicesUnit')}`}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('qaDocsLabel')}>
                    {`${String(plan.features.cross_paper_qa_max_docs ?? '—')} ${t('qaDocsUnit')}`}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('cloudSyncLabel')}>
                    {formatStorageMb(
                      typeof plan.features.cloud_sync_storage_mb === 'number'
                        ? plan.features.cloud_sync_storage_mb
                        : undefined,
                    )}
                  </Descriptions.Item>
                </Descriptions>
              </Card>
            </Col>
          ))}
        </Row>

        <Card title={t('tableSectionTitle')}>
          <Table<AdminPlanItem>
            rowKey="id"
            loading={isLoading}
            columns={columns}
            dataSource={[...plans]}
            pagination={false}
            size="middle"
          />
        </Card>
      </Space>

      <Modal
        open={modalOpen}
        title={
          <Space>
            <span>{editingPlan ? t('editPlan') : t('createPlan')}</span>
            <Tag color="purple">bodu:plan:write</Tag>
          </Space>
        }
        okText={tc('save')}
        cancelText={tc('cancel')}
        confirmLoading={saveMutation.isPending}
        onCancel={() => {
          setModalOpen(false)
          setEditingPlan(null)
        }}
        onOk={() => {
          void form.validateFields().then((values) => {
            saveMutation.mutate(values)
          })
        }}
        width={680}
        destroyOnHidden
      >
        <Form<PlanFormValues> form={form} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="planCode"
                label={t('fieldPlanCode')}
                rules={[{ required: true }]}
              >
                <Input disabled={Boolean(editingPlan)} placeholder="TEAM_LAB" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="appCode"
                label={t('fieldAppCode')}
                rules={[{ required: true }]}
              >
                <Input disabled={Boolean(editingPlan)} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="nameZh"
                label={t('fieldNameZh')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="nameEn"
                label={t('fieldNameEn')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="billingCycle"
                label={t('fieldBillingCycle')}
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'FOREVER', label: tc('cycleForever') },
                    { value: 'MONTHLY', label: tc('cycleMonthly') },
                    { value: 'YEARLY', label: tc('cycleYearly') },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="priceCents"
                label={t('fieldPriceCents')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="tierLevel"
                label={t('fieldTierLevel')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="monthlyAiCredits"
                label={t('fieldMonthlyCredits')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="maxOnlineDevices"
                label={t('fieldMaxDevices')}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="crossPaperQaMaxDocs"
                label={t('fieldCrossPaperDocs')}
                rules={[{ required: true }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="cloudSyncStorageMb"
                label={t('fieldCloudStorageMb')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="pdfOcrPagesMonthly"
                label={t('fieldPdfOcrPages')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="status"
                label={t('fieldStatus')}
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'ACTIVE', label: tc('statusActive') },
                    { value: 'INACTIVE', label: tc('statusInactive') },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="eduOnly"
                label={t('fieldEduOnly')}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="aiDeepResearchEnabled"
                label={t('fieldDeepResearch')}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="sortOrder"
                label={t('fieldSortOrder')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </PageTemplate>
  )
}
