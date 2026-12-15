import {
  CrownOutlined,
  ExperimentOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { PageTemplate, useT } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Card,
  Col,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  fetchBoduOverview,
  type PlanDistributionItem,
} from '../api/boduAdminApi'
import { useBoduLocale } from '../i18n/locale'
import { formatPriceCents } from '../lib/format'

export function OverviewPage() {
  const t = useT('bodu.overview')
  const tc = useT('common')
  const { locale, isEn } = useBoduLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['bodu', 'overview', locale],
    queryFn: ({ signal }) => fetchBoduOverview(signal),
  })

  const cycleLabel = (cycle: string): string => {
    if (cycle === 'FOREVER') return tc('cycleForever')
    if (cycle === 'MONTHLY') return tc('cycleMonthly')
    if (cycle === 'YEARLY') return tc('cycleYearly')
    return cycle
  }

  const columns: ColumnsType<PlanDistributionItem> = [
    {
      title: t('colPlanCode'),
      dataIndex: 'planCode',
      key: 'planCode',
      render: (code: string) => (
        <Tag color={code === 'FREE' ? 'default' : code === 'SCHOLAR' ? 'cyan' : 'purple'}>
          {code}
        </Tag>
      ),
    },
    {
      title: t('colPlanName'),
      key: 'planName',
      render: (_, row) => (
        <Typography.Text strong>{isEn ? row.nameEn : row.nameZh}</Typography.Text>
      ),
    },
    {
      title: t('colTierLevel'),
      dataIndex: 'tierLevel',
      key: 'tierLevel',
      render: (level: number) => `L${level}`,
    },
    {
      title: t('colBillingCycle'),
      dataIndex: 'billingCycle',
      key: 'billingCycle',
      render: (cycle: string) => cycleLabel(cycle),
    },
    {
      title: t('colPrice'),
      dataIndex: 'priceCents',
      key: 'priceCents',
      render: (cents: number) => formatPriceCents(cents, tc('freePrice')),
    },
    {
      title: t('colActiveCount'),
      dataIndex: 'activeSubscriptions',
      key: 'activeSubscriptions',
      render: (count: number) => <Typography.Text strong>{count}</Typography.Text>,
    },
  ]

  const granted = data?.totalCreditsGranted ?? 0
  const consumed = data?.totalCreditsConsumed ?? 0
  const consumePercent = granted > 0 ? Math.min(100, Math.round((consumed / granted) * 100)) : 0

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
        <Button
          icon={<ReloadOutlined />}
          onClick={() => void refetch()}
          loading={isLoading}
        >
          {tc('refresh')}
        </Button>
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
          <Col xs={24} sm={12} lg={6}>
            <Card loading={isLoading} data-testid="kpi-active-paid">
              <Statistic
                title={t('kpiActivePaid')}
                value={data?.activePaidSubscriptions ?? 0}
                prefix={<CrownOutlined style={{ color: '#722ed1' }} />}
              />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('kpiActivePaidHint')}
              </Typography.Text>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card loading={isLoading} data-testid="kpi-scholar-subs">
              <Statistic
                title={t('kpiScholar')}
                value={data?.scholarSubscriptions ?? 0}
                prefix={<ExperimentOutlined style={{ color: '#13c2c2' }} />}
              />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('kpiScholarHint')}
              </Typography.Text>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card loading={isLoading} data-testid="kpi-total-wallets">
              <Statistic
                title={t('kpiTotalWallets')}
                value={data?.totalWallets ?? 0}
                prefix={<WalletOutlined style={{ color: '#1677ff' }} />}
              />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {`${data?.totalPlans ?? 0} ${t('kpiTotalPlansSuffix')}`}
              </Typography.Text>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card loading={isLoading} data-testid="kpi-credits-flow">
              <Statistic
                title={t('kpiCreditsFlow')}
                value={consumed}
                suffix={`/ ${granted}`}
                prefix={<ThunderboltOutlined style={{ color: '#fa8c16' }} />}
              />
              <Progress
                percent={consumePercent}
                size="small"
                strokeColor="#722ed1"
                style={{ marginTop: 4, marginBottom: 0 }}
              />
            </Card>
          </Col>
        </Row>

        <Card title={t('distributionTitle')}>
          <Table<PlanDistributionItem>
            rowKey="planCode"
            loading={isLoading}
            columns={columns}
            dataSource={data ? [...data.planDistribution] : []}
            pagination={false}
            size="middle"
          />
        </Card>
      </Space>
    </PageTemplate>
  )
}
