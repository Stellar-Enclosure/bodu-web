import {
  AppstoreOutlined,
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceActionBar,
  WorkspaceEllipsisText,
  WorkspaceList,
  WorkspaceOverflowTags,
  WorkspaceTable,
  usePlatformLocale,
  useT,
  useTianquanSession,
  type WorkspaceOverflowTagItem,
  type WorkspaceTableColumn,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  App as AntdApp,
  Button,
  Col,
  Divider,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Splitter,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { useMemo, useState } from 'react'
import { BODU_ACTION_CODES } from '../../permissions/codes'
import { formatPriceCents, formatStorageMb } from '../shared/format'
import {
  getBillingCycleLabel,
  getBillingCycleOptions,
  getCategoryOptions,
  getMemberTypeOptions,
  getSchemeTypeLabel,
  getSchemeTypeOptions,
  getValueTypeLabel,
  getValueTypeOptions,
  renderCategoryTag,
  renderMemberTypeTag,
} from '../shared/membershipLabels'
import {
  createBoduEntitlement,
  createBoduPlan,
  createBoduScheme,
  fetchBoduEntitlements,
  fetchBoduPlans,
  fetchBoduSchemes,
  updateBoduEntitlement,
  updateBoduPlan,
  updateBoduPlanMatrix,
  updateBoduScheme,
  type AdminEntitlementDefItem,
  type AdminEntitlementDefUpsertPayload,
  type AdminPlanItem,
  type AdminPlanUpsertPayload,
  type AdminSchemeItem,
  type AdminSchemeUpsertPayload,
  type MatrixPlanUpdateItem,
} from './api'

type PlansViewMode = 'plans' | 'matrix' | 'entitlements'

interface SchemeFormValues {
  appCode: string
  nameZh: string
  nameEn: string
  schemeType: string
  primaryQuotaCode: string
  description?: string
  sortOrder: number
  status: string
}

interface EntitlementFormValues {
  appCode: string
  entitlementCode: string
  nameZh: string
  nameEn: string
  category: string
  valueType: string
  unitZh?: string
  unitEn?: string
  defaultValue?: string
  sortOrder: number
  status: string
}

interface CustomFeatureRow {
  key: string
  value: string
}

interface PlanFormValues {
  appCode: string
  planCode: string
  nameZh: string
  nameEn: string
  memberType: string
  tierLevel: number
  billingCycle: string
  priceCents: number
  currency: string
  monthlyAiCredits: number
  maxOnlineDevices: number
  description?: string
  sortOrder: number
  status: string
  dynamicFeatures?: Record<string, unknown>
  customFeatures?: CustomFeatureRow[]
}

interface MatrixRow {
  readonly id: string
  readonly defId: number | null
  readonly appCode: string
  readonly entitlementCode: string
  readonly nameZh: string
  readonly nameEn: string
  readonly category: string
  readonly valueType: 'BOOLEAN' | 'NUMBER' | 'STRING' | string
  readonly unitZh: string
  readonly unitEn: string
  readonly sortOrder: number
  readonly definition: AdminEntitlementDefItem | null
}

interface PlanDraftPatch {
  readonly monthlyAiCredits?: number
  readonly maxOnlineDevices?: number
  readonly features?: Record<string, unknown>
}

function parseFeatureTypedValue(raw: string, valueType?: string): unknown {
  const trimmed = raw.trim()
  if (valueType === 'BOOLEAN' || trimmed === 'true' || trimmed === 'false') {
    return trimmed === 'true'
  }
  if (valueType === 'NUMBER' || (trimmed !== '' && !Number.isNaN(Number(trimmed)))) {
    return Number(trimmed)
  }
  return trimmed
}

function formatEntitlementDisplayValue(
  code: string,
  val: unknown,
  unit: string,
  yesLabel: string,
  noLabel: string,
): string {
  if (typeof val === 'boolean') {
    return val ? yesLabel : noLabel
  }
  if (typeof val === 'number') {
    if (code.endsWith('_mb') && (!unit || unit.toUpperCase() === 'MB')) {
      return formatStorageMb(val)
    }
    return unit ? `${val} ${unit}` : String(val)
  }
  if (val === null || val === undefined || val === '') {
    return '—'
  }
  return unit ? `${String(val)} ${unit}` : String(val)
}

export function PlansPage() {
  const t = useT('bodu.plans')
  const tc = useT('common')
  const { locale, isEn } = usePlatformLocale()
  const { allowsAction } = useTianquanSession()
  const canWritePlan = allowsAction(BODU_ACTION_CODES.planWrite)
  const { message } = AntdApp.useApp()
  const queryClient = useQueryClient()

  const [selectedScheme, setSelectedScheme] = useState<string>('ALL')
  const [viewMode, setViewMode] = useState<PlansViewMode>('plans')

  // Plans list filters & pagination
  const [planDraftFilters, setPlanDraftFilters] = useState({
    keyword: '',
    appCode: '',
    memberType: '',
    billingCycle: '',
    status: '',
  })
  const [planFilters, setPlanFilters] = useState(planDraftFilters)
  const [planPageNo, setPlanPageNo] = useState(1)
  const [planPageSize, setPlanPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  // Matrix filters & inline drafts
  const [matrixSchemeOverride, setMatrixSchemeOverride] = useState<string>('')
  const [matrixFilters, setMatrixFilters] = useState({
    keyword: '',
    category: '',
    valueType: '',
  })
  const [matrixDrafts, setMatrixDrafts] = useState<Record<number, PlanDraftPatch>>({})

  // Entitlement catalog filters & pagination
  const [entDraftFilters, setEntDraftFilters] = useState({
    keyword: '',
    appCode: '',
    category: '',
    valueType: '',
    status: '',
  })
  const [entFilters, setEntFilters] = useState(entDraftFilters)
  const [entPageNo, setEntPageNo] = useState(1)
  const [entPageSize, setEntPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  // Modals
  const [schemeModalOpen, setSchemeModalOpen] = useState(false)
  const [editingScheme, setEditingScheme] = useState<AdminSchemeItem | null>(null)
  const [schemeForm] = Form.useForm<SchemeFormValues>()

  const [entModalOpen, setEntModalOpen] = useState(false)
  const [editingEnt, setEditingEnt] = useState<AdminEntitlementDefItem | null>(null)
  const [entForm] = Form.useForm<EntitlementFormValues>()

  const [planModalOpen, setPlanModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<AdminPlanItem | null>(null)
  const [planForm] = Form.useForm<PlanFormValues>()
  const watchedPlanAppCode = Form.useWatch('appCode', planForm)

  const schemesQuery = useQuery({
    queryKey: ['bodu', 'schemes', locale],
    queryFn: ({ signal }) => fetchBoduSchemes(signal),
  })

  const plansQuery = useQuery({
    queryKey: ['bodu', 'plans', locale],
    queryFn: ({ signal }) => fetchBoduPlans(undefined, signal),
  })

  const entitlementsQuery = useQuery({
    queryKey: ['bodu', 'entitlements', locale],
    queryFn: ({ signal }) => fetchBoduEntitlements(undefined, signal),
  })

  const allPlans = useMemo(() => plansQuery.data ?? [], [plansQuery.data])
  const allEntitlements = useMemo(
    () => entitlementsQuery.data ?? [],
    [entitlementsQuery.data],
  )

  const schemes = useMemo<readonly AdminSchemeItem[]>(() => {
    const raw = schemesQuery.data ?? []
    if (raw.length > 0) return raw
    if (schemesQuery.isLoading || plansQuery.isLoading) return []
    const grouped = new Map<string, number>()
    for (const p of allPlans) {
      grouped.set(p.appCode, (grouped.get(p.appCode) ?? 0) + 1)
    }
    if (grouped.size === 0) {
      return [
        {
          id: null,
          tenantId: 1,
          appCode: 'smart-reader',
          nameZh: 'Smart Reader 阅读会员',
          nameEn: 'Smart Reader Membership',
          schemeType: 'PRODUCT_SUBSCRIPTION',
          primaryQuotaCode: 'AI_CREDITS',
          description: '',
          status: 'ACTIVE',
          sortOrder: 10,
          planCount: 0,
          entitlementCount: 0,
        },
      ]
    }
    return [...grouped.entries()].map(([code, count], idx) => ({
      id: null,
      tenantId: 1,
      appCode: code,
      nameZh: code,
      nameEn: code,
      schemeType: 'PRODUCT_SUBSCRIPTION',
      primaryQuotaCode: 'AI_CREDITS',
      description: '',
      status: 'ACTIVE',
      sortOrder: (idx + 1) * 10,
      planCount: count,
      entitlementCount: allEntitlements.filter((e) => e.appCode === code).length,
    }))
  }, [
    allEntitlements,
    allPlans,
    plansQuery.isLoading,
    schemesQuery.data,
    schemesQuery.isLoading,
  ])

  const schemeMap = useMemo(() => {
    const map = new Map<string, AdminSchemeItem>()
    for (const s of schemes) {
      map.set(s.appCode, s)
    }
    return map
  }, [schemes])

  const schemeOptions = useMemo(
    () =>
      schemes.map((s) => ({
        value: s.appCode,
        label: `${isEn ? s.nameEn : s.nameZh} (${s.appCode})`,
      })),
    [isEn, schemes],
  )

  const entDefsByScheme = useMemo(() => {
    const map = new Map<string, AdminEntitlementDefItem[]>()
    for (const def of allEntitlements) {
      const list = map.get(def.appCode) ?? []
      list.push(def)
      map.set(def.appCode, list)
    }
    return map
  }, [allEntitlements])

  // Mutations
  const saveSchemeMutation = useMutation({
    mutationFn: async (values: SchemeFormValues) => {
      const payload: AdminSchemeUpsertPayload = {
        appCode: values.appCode.trim().toLowerCase(),
        nameZh: values.nameZh.trim(),
        nameEn: values.nameEn.trim(),
        schemeType: values.schemeType,
        primaryQuotaCode: values.primaryQuotaCode.trim().toUpperCase(),
        description: values.description?.trim() ?? '',
        status: values.status,
        sortOrder: values.sortOrder,
      }
      if (editingScheme && editingScheme.id !== null) {
        return updateBoduScheme(editingScheme.id, payload)
      }
      return createBoduScheme(payload)
    },
    onSuccess: async (saved) => {
      message.success(t('schemeSaved'))
      setSchemeModalOpen(false)
      setEditingScheme(null)
      setSelectedScheme(saved.appCode)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const saveEntMutation = useMutation({
    mutationFn: async (values: EntitlementFormValues) => {
      const payload: AdminEntitlementDefUpsertPayload = {
        appCode: values.appCode.trim().toLowerCase(),
        entitlementCode: values.entitlementCode.trim().toLowerCase(),
        nameZh: values.nameZh.trim(),
        nameEn: values.nameEn.trim(),
        category: values.category,
        valueType: values.valueType,
        unitZh: values.unitZh?.trim() ?? '',
        unitEn: values.unitEn?.trim() ?? '',
        defaultValue: values.defaultValue?.trim() ?? '',
        status: values.status,
        sortOrder: values.sortOrder,
      }
      if (editingEnt) {
        return updateBoduEntitlement(editingEnt.id, payload)
      }
      return createBoduEntitlement(payload)
    },
    onSuccess: async () => {
      message.success(t('entitlementSaved'))
      setEntModalOpen(false)
      setEditingEnt(null)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const savePlanMutation = useMutation({
    mutationFn: async (values: PlanFormValues) => {
      const features: Record<string, unknown> = {
        max_online_devices: values.maxOnlineDevices,
      }
      if (values.dynamicFeatures) {
        for (const [k, v] of Object.entries(values.dynamicFeatures)) {
          if (v !== undefined && k !== 'monthly_ai_credits' && k !== 'max_online_devices') {
            features[k] = v
          }
        }
      }
      if (values.customFeatures) {
        for (const row of values.customFeatures) {
          const cleanKey = row?.key?.trim()
          if (cleanKey && cleanKey !== 'monthly_ai_credits' && cleanKey !== 'max_online_devices') {
            features[cleanKey] = parseFeatureTypedValue(String(row.value ?? ''))
          }
        }
      }

      const payload: AdminPlanUpsertPayload = {
        appCode: (values.appCode || 'smart-reader').trim().toLowerCase(),
        planCode: values.planCode.trim().toUpperCase(),
        nameZh: values.nameZh.trim(),
        nameEn: values.nameEn.trim(),
        memberType: values.memberType,
        tierLevel: values.tierLevel,
        billingCycle: values.billingCycle,
        priceCents: values.priceCents,
        currency: (values.currency || 'CNY').trim().toUpperCase(),
        eduOnly: values.memberType === 'ACADEMIC',
        monthlyAiCredits: values.monthlyAiCredits,
        maxOnlineDevices: values.maxOnlineDevices,
        features,
        description: values.description?.trim() ?? '',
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
      setPlanModalOpen(false)
      setEditingPlan(null)
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const togglePlanStatusMutation = useMutation({
    mutationFn: (plan: AdminPlanItem) =>
      updateBoduPlan(plan.id, {
        appCode: plan.appCode,
        planCode: plan.planCode,
        nameZh: plan.nameZh,
        nameEn: plan.nameEn,
        memberType: plan.memberType,
        tierLevel: plan.tierLevel,
        billingCycle: plan.billingCycle,
        priceCents: plan.priceCents,
        currency: plan.currency,
        eduOnly: plan.eduOnly,
        monthlyAiCredits: plan.monthlyAiCredits,
        maxOnlineDevices: plan.maxOnlineDevices,
        features: plan.features,
        description: plan.description,
        status: plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
        sortOrder: plan.sortOrder,
      }),
    onSuccess: async () => {
      message.success(t('saveSuccess'))
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const toggleEntStatusMutation = useMutation({
    mutationFn: (ent: AdminEntitlementDefItem) =>
      updateBoduEntitlement(ent.id, {
        appCode: ent.appCode,
        entitlementCode: ent.entitlementCode,
        nameZh: ent.nameZh,
        nameEn: ent.nameEn,
        category: ent.category,
        valueType: ent.valueType,
        unitZh: ent.unitZh,
        unitEn: ent.unitEn,
        defaultValue: ent.defaultValue,
        status: ent.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
        sortOrder: ent.sortOrder,
      }),
    onSuccess: async () => {
      message.success(t('entitlementSaved'))
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  const saveMatrixMutation = useMutation({
    mutationFn: (items: readonly MatrixPlanUpdateItem[]) => updateBoduPlanMatrix(items),
    onSuccess: async () => {
      message.success(t('matrixSaved'))
      setMatrixDrafts({})
      await queryClient.invalidateQueries({ queryKey: ['bodu'] })
    },
    onError: (err: unknown) => {
      message.error(err instanceof Error ? err.message : String(err))
    },
  })

  // Modal openers
  const openCreateSchemeModal = () => {
    setEditingScheme(null)
    schemeForm.setFieldsValue({
      appCode: '',
      nameZh: '',
      nameEn: '',
      schemeType: 'PRODUCT_SUBSCRIPTION',
      primaryQuotaCode: 'AI_CREDITS',
      description: '',
      sortOrder: (schemes.length + 1) * 10,
      status: 'ACTIVE',
    })
    setSchemeModalOpen(true)
  }

  const openEditSchemeModal = (scheme: AdminSchemeItem) => {
    setEditingScheme(scheme)
    schemeForm.setFieldsValue({
      appCode: scheme.appCode,
      nameZh: scheme.nameZh,
      nameEn: scheme.nameEn,
      schemeType: scheme.schemeType,
      primaryQuotaCode: scheme.primaryQuotaCode,
      description: scheme.description,
      sortOrder: scheme.sortOrder,
      status: scheme.status,
    })
    setSchemeModalOpen(true)
  }

  const activeMatrixSchemeCode = useMemo(() => {
    if (selectedScheme !== 'ALL') return selectedScheme
    if (matrixSchemeOverride && schemeMap.has(matrixSchemeOverride)) {
      return matrixSchemeOverride
    }
    return schemes[0]?.appCode ?? 'smart-reader'
  }, [matrixSchemeOverride, schemeMap, schemes, selectedScheme])

  const openCreateEntModal = (defaultApp?: string) => {
    setEditingEnt(null)
    const targetApp =
      defaultApp ||
      (selectedScheme !== 'ALL' ? selectedScheme : activeMatrixSchemeCode)
    entForm.setFieldsValue({
      appCode: targetApp,
      entitlementCode: '',
      nameZh: '',
      nameEn: '',
      category: 'FEATURE',
      valueType: 'BOOLEAN',
      unitZh: '',
      unitEn: '',
      defaultValue: 'false',
      sortOrder: 50,
      status: 'ACTIVE',
    })
    setEntModalOpen(true)
  }

  const openEditEntModal = (ent: AdminEntitlementDefItem) => {
    setEditingEnt(ent)
    entForm.setFieldsValue({
      appCode: ent.appCode,
      entitlementCode: ent.entitlementCode,
      nameZh: ent.nameZh,
      nameEn: ent.nameEn,
      category: ent.category,
      valueType: ent.valueType,
      unitZh: ent.unitZh,
      unitEn: ent.unitEn,
      defaultValue: ent.defaultValue,
      sortOrder: ent.sortOrder,
      status: ent.status,
    })
    setEntModalOpen(true)
  }

  const populatePlanModalFields = (
    targetApp: string,
    sourcePlan: AdminPlanItem | null,
    isClone: boolean,
  ) => {
    const schemeDefs = entDefsByScheme.get(targetApp) ?? []
    const definedKeys = new Set(schemeDefs.map((d) => d.entitlementCode))
    definedKeys.add('monthly_ai_credits')
    definedKeys.add('max_online_devices')

    const dynamicFeatures: Record<string, unknown> = {}
    for (const def of schemeDefs) {
      if (
        def.entitlementCode === 'monthly_ai_credits' ||
        def.entitlementCode === 'max_online_devices'
      ) {
        continue
      }
      const existingVal = sourcePlan?.features[def.entitlementCode]
      if (existingVal !== undefined) {
        dynamicFeatures[def.entitlementCode] = existingVal
      } else {
        dynamicFeatures[def.entitlementCode] = parseFeatureTypedValue(
          def.defaultValue || '',
          def.valueType,
        )
      }
    }

    const customFeatures: CustomFeatureRow[] = []
    if (sourcePlan) {
      for (const [k, v] of Object.entries(sourcePlan.features)) {
        if (!definedKeys.has(k) && v !== undefined && v !== null) {
          customFeatures.push({ key: k, value: String(v) })
        }
      }
    }

    const resolvedMemberType =
      sourcePlan?.memberType || (sourcePlan?.eduOnly ? 'ACADEMIC' : 'INDIVIDUAL')

    planForm.setFieldsValue({
      appCode: targetApp,
      planCode: sourcePlan
        ? isClone
          ? `${sourcePlan.planCode}_COPY`
          : sourcePlan.planCode
        : '',
      nameZh: sourcePlan
        ? isClone
          ? `${sourcePlan.nameZh} (${t('copyPlanSuffix')})`
          : sourcePlan.nameZh
        : '',
      nameEn: sourcePlan
        ? isClone
          ? `${sourcePlan.nameEn} (${t('copyPlanSuffix')})`
          : sourcePlan.nameEn
        : '',
      memberType: resolvedMemberType,
      tierLevel: sourcePlan ? sourcePlan.tierLevel : 20,
      billingCycle: sourcePlan ? sourcePlan.billingCycle : 'MONTHLY',
      priceCents: sourcePlan ? sourcePlan.priceCents : 2900,
      currency: sourcePlan?.currency || 'CNY',
      monthlyAiCredits: sourcePlan ? sourcePlan.monthlyAiCredits : 1000,
      maxOnlineDevices: sourcePlan ? sourcePlan.maxOnlineDevices : 4,
      description: sourcePlan?.description ?? '',
      sortOrder: sourcePlan ? sourcePlan.sortOrder : 50,
      status: sourcePlan ? sourcePlan.status : 'ACTIVE',
      dynamicFeatures,
      customFeatures,
    })
  }

  const openCreatePlanModal = (defaultApp?: string) => {
    setEditingPlan(null)
    const targetApp =
      defaultApp ||
      (selectedScheme !== 'ALL' ? selectedScheme : schemes[0]?.appCode ?? 'smart-reader')
    populatePlanModalFields(targetApp, null, false)
    setPlanModalOpen(true)
  }

  const openEditPlanModal = (plan: AdminPlanItem) => {
    setEditingPlan(plan)
    populatePlanModalFields(plan.appCode, plan, false)
    setPlanModalOpen(true)
  }

  const openClonePlanModal = (plan: AdminPlanItem) => {
    setEditingPlan(null)
    populatePlanModalFields(plan.appCode, plan, true)
    setPlanModalOpen(true)
  }

  // Filtered plans for View 1 (Plans Table)
  const filteredPlans = useMemo(() => {
    const effApp =
      selectedScheme !== 'ALL' ? selectedScheme : planFilters.appCode || undefined
    const kw = planFilters.keyword.trim().toLowerCase()
    return allPlans.filter((p) => {
      if (effApp && p.appCode !== effApp) return false
      const resolvedMember = p.memberType || (p.eduOnly ? 'ACADEMIC' : 'INDIVIDUAL')
      if (planFilters.memberType && resolvedMember !== planFilters.memberType) {
        return false
      }
      if (planFilters.billingCycle && p.billingCycle !== planFilters.billingCycle) {
        return false
      }
      if (planFilters.status && p.status !== planFilters.status) {
        return false
      }
      if (
        kw &&
        !p.planCode.toLowerCase().includes(kw) &&
        !p.nameZh.toLowerCase().includes(kw) &&
        !p.nameEn.toLowerCase().includes(kw) &&
        !p.appCode.toLowerCase().includes(kw)
      ) {
        return false
      }
      return true
    })
  }, [allPlans, planFilters, selectedScheme])

  const pagedPlans = useMemo(() => {
    const start = (planPageNo - 1) * planPageSize
    return filteredPlans.slice(start, start + planPageSize)
  }, [filteredPlans, planPageNo, planPageSize])

  // Matrix data for View 2 (Cross-Tier Entitlement Matrix)
  const matrixPlans = useMemo(
    () =>
      allPlans
        .filter((p) => p.appCode === activeMatrixSchemeCode)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.tierLevel - b.tierLevel || a.id - b.id),
    [activeMatrixSchemeCode, allPlans],
  )

  const matrixRows = useMemo<readonly MatrixRow[]>(() => {
    const defs = entDefsByScheme.get(activeMatrixSchemeCode) ?? []
    const rowMap = new Map<string, MatrixRow>()

    for (const d of defs) {
      rowMap.set(d.entitlementCode, {
        id: `${d.appCode}:${d.entitlementCode}`,
        defId: d.id,
        appCode: d.appCode,
        entitlementCode: d.entitlementCode,
        nameZh: d.nameZh,
        nameEn: d.nameEn,
        category: d.category,
        valueType: d.valueType,
        unitZh: d.unitZh,
        unitEn: d.unitEn,
        sortOrder: d.sortOrder,
        definition: d,
      })
    }

    const schemeMeta = schemeMap.get(activeMatrixSchemeCode)
    if (!rowMap.has('monthly_ai_credits')) {
      rowMap.set('monthly_ai_credits', {
        id: `${activeMatrixSchemeCode}:monthly_ai_credits`,
        defId: null,
        appCode: activeMatrixSchemeCode,
        entitlementCode: 'monthly_ai_credits',
        nameZh: t('colPeriodicQuota'),
        nameEn: t('colPeriodicQuota'),
        category: 'QUOTA',
        valueType: 'NUMBER',
        unitZh: schemeMeta?.primaryQuotaCode ?? '',
        unitEn: schemeMeta?.primaryQuotaCode ?? '',
        sortOrder: 10,
        definition: null,
      })
    }
    if (!rowMap.has('max_online_devices')) {
      rowMap.set('max_online_devices', {
        id: `${activeMatrixSchemeCode}:max_online_devices`,
        defId: null,
        appCode: activeMatrixSchemeCode,
        entitlementCode: 'max_online_devices',
        nameZh: t('colMaxDevices'),
        nameEn: t('colMaxDevices'),
        category: 'LIMIT',
        valueType: 'NUMBER',
        unitZh: '',
        unitEn: '',
        sortOrder: 20,
        definition: null,
      })
    }

    for (const plan of matrixPlans) {
      for (const [featKey, featVal] of Object.entries(plan.features)) {
        if (!rowMap.has(featKey)) {
          const inferredType =
            typeof featVal === 'boolean'
              ? 'BOOLEAN'
              : typeof featVal === 'number'
                ? 'NUMBER'
                : 'STRING'
          rowMap.set(featKey, {
            id: `${activeMatrixSchemeCode}:${featKey}`,
            defId: null,
            appCode: activeMatrixSchemeCode,
            entitlementCode: featKey,
            nameZh: featKey,
            nameEn: featKey,
            category: inferredType === 'BOOLEAN' ? 'FEATURE' : 'LIMIT',
            valueType: inferredType,
            unitZh: '',
            unitEn: '',
            sortOrder: 100,
            definition: null,
          })
        }
      }
    }

    const kw = matrixFilters.keyword.trim().toLowerCase()
    return [...rowMap.values()]
      .filter((r) => {
        if (matrixFilters.category && r.category !== matrixFilters.category) {
          return false
        }
        if (matrixFilters.valueType && r.valueType !== matrixFilters.valueType) {
          return false
        }
        if (
          kw &&
          !r.entitlementCode.toLowerCase().includes(kw) &&
          !r.nameZh.toLowerCase().includes(kw) &&
          !r.nameEn.toLowerCase().includes(kw)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.entitlementCode.localeCompare(b.entitlementCode))
  }, [activeMatrixSchemeCode, entDefsByScheme, matrixFilters, matrixPlans, schemeMap, t])

  const readPlanEntitlementValue = (plan: AdminPlanItem, entCode: string): unknown => {
    const patch = matrixDrafts[plan.id]
    if (entCode === 'monthly_ai_credits') {
      return patch?.monthlyAiCredits ?? plan.monthlyAiCredits
    }
    if (entCode === 'max_online_devices') {
      return patch?.maxOnlineDevices ?? plan.maxOnlineDevices
    }
    if (patch?.features && entCode in patch.features) {
      return patch.features[entCode]
    }
    return plan.features[entCode]
  }

  const isMatrixCellDirty = (plan: AdminPlanItem, entCode: string): boolean => {
    const patch = matrixDrafts[plan.id]
    if (!patch) return false
    if (entCode === 'monthly_ai_credits') {
      return (
        patch.monthlyAiCredits !== undefined &&
        patch.monthlyAiCredits !== plan.monthlyAiCredits
      )
    }
    if (entCode === 'max_online_devices') {
      return (
        patch.maxOnlineDevices !== undefined &&
        patch.maxOnlineDevices !== plan.maxOnlineDevices
      )
    }
    if (patch.features && entCode in patch.features) {
      return patch.features[entCode] !== plan.features[entCode]
    }
    return false
  }

  const updateMatrixCell = (
    plan: AdminPlanItem,
    entCode: string,
    nextVal: unknown,
  ) => {
    setMatrixDrafts((prev) => {
      const curr = prev[plan.id] ?? {}
      if (entCode === 'monthly_ai_credits') {
        const numeric = typeof nextVal === 'number' ? Math.max(0, nextVal) : 0
        return {
          ...prev,
          [plan.id]: { ...curr, monthlyAiCredits: numeric },
        }
      }
      if (entCode === 'max_online_devices') {
        const numeric = typeof nextVal === 'number' ? Math.max(1, nextVal) : 1
        return {
          ...prev,
          [plan.id]: {
            ...curr,
            maxOnlineDevices: numeric,
            features: {
              ...(curr.features ?? plan.features),
              max_online_devices: numeric,
            },
          },
        }
      }
      return {
        ...prev,
        [plan.id]: {
          ...curr,
          features: {
            ...(curr.features ?? plan.features),
            [entCode]: nextVal,
          },
        },
      }
    })
  }

  const dirtyMatrixPayload = useMemo<readonly MatrixPlanUpdateItem[]>(() => {
    const items: MatrixPlanUpdateItem[] = []
    for (const plan of matrixPlans) {
      const patch = matrixDrafts[plan.id]
      if (!patch) continue
      const creditsChanged =
        patch.monthlyAiCredits !== undefined &&
        patch.monthlyAiCredits !== plan.monthlyAiCredits
      const devicesChanged =
        patch.maxOnlineDevices !== undefined &&
        patch.maxOnlineDevices !== plan.maxOnlineDevices
      const featuresChanged =
        patch.features !== undefined &&
        Object.entries(patch.features).some(([k, v]) => plan.features[k] !== v)
      if (creditsChanged || devicesChanged || featuresChanged) {
        items.push({
          planId: plan.id,
          monthlyAiCredits: patch.monthlyAiCredits ?? plan.monthlyAiCredits,
          maxOnlineDevices: patch.maxOnlineDevices ?? plan.maxOnlineDevices,
          features: {
            ...plan.features,
            ...(patch.features ?? {}),
            max_online_devices: patch.maxOnlineDevices ?? plan.maxOnlineDevices,
          },
        })
      }
    }
    return items
  }, [matrixDrafts, matrixPlans])

  // Filtered entitlements for View 3 (Entitlements Table)
  const filteredEntitlements = useMemo(() => {
    const effApp =
      selectedScheme !== 'ALL' ? selectedScheme : entFilters.appCode || undefined
    const kw = entFilters.keyword.trim().toLowerCase()
    return allEntitlements.filter((e) => {
      if (effApp && e.appCode !== effApp) return false
      if (entFilters.category && e.category !== entFilters.category) return false
      if (entFilters.valueType && e.valueType !== entFilters.valueType) return false
      if (entFilters.status && e.status !== entFilters.status) return false
      if (
        kw &&
        !e.entitlementCode.toLowerCase().includes(kw) &&
        !e.nameZh.toLowerCase().includes(kw) &&
        !e.nameEn.toLowerCase().includes(kw)
      ) {
        return false
      }
      return true
    })
  }, [allEntitlements, entFilters, selectedScheme])

  const pagedEntitlements = useMemo(() => {
    const start = (entPageNo - 1) * entPageSize
    return filteredEntitlements.slice(start, start + entPageSize)
  }, [entPageNo, entPageSize, filteredEntitlements])

  // Table columns: View 1 (Plans)
  const planColumns = useMemo<readonly WorkspaceTableColumn<AdminPlanItem>[]>(
    () => [
      {
        title: t('colScheme'),
        dataIndex: 'appCode',
        key: 'appCode',
        width: 170,
        fieldType: 'enum',
        filterOptions: schemes.map((s) => ({
          label: isEn ? s.nameEn : s.nameZh,
          value: s.appCode,
        })),
        render: (code: string) => {
          const scheme = schemeMap.get(code)
          return (
            <div>
              <WorkspaceEllipsisText
                value={scheme ? (isEn ? scheme.nameEn : scheme.nameZh) : code}
                strong
              />
              <div>
                <Typography.Text type="secondary" className="se-workspace-table-mono">
                  {code}
                </Typography.Text>
              </div>
            </div>
          )
        },
      },
      {
        title: t('colCode'),
        dataIndex: 'planCode',
        key: 'planCode',
        width: 140,
        fieldType: 'text',
        code: true,
      },
      {
        title: t('colName'),
        key: 'names',
        width: 190,
        fieldType: 'text',
        sortValue: (row) => (isEn ? row.nameEn : row.nameZh),
        filterValue: (row) => `${row.nameZh} ${row.nameEn}`,
        render: (_, row) => (
          <div>
            <WorkspaceEllipsisText value={isEn ? row.nameEn : row.nameZh} strong />
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {isEn ? row.nameZh : row.nameEn}
              </Typography.Text>
            </div>
          </div>
        ),
      },
      {
        title: t('colMemberType'),
        key: 'memberType',
        width: 120,
        fieldType: 'enum',
        filterOptions: getMemberTypeOptions(tc),
        filterValue: (row) => row.memberType || (row.eduOnly ? 'ACADEMIC' : 'INDIVIDUAL'),
        sortValue: (row) => row.memberType || (row.eduOnly ? 'ACADEMIC' : 'INDIVIDUAL'),
        render: (_, row) =>
          renderMemberTypeTag(
            row.memberType || (row.eduOnly ? 'ACADEMIC' : 'INDIVIDUAL'),
            tc,
          ),
      },
      {
        title: t('colTier'),
        dataIndex: 'tierLevel',
        key: 'tierLevel',
        width: 85,
        fieldType: 'number',
        mono: true,
        render: (tier: number) => `L${tier}`,
      },
      {
        title: t('colCycle'),
        dataIndex: 'billingCycle',
        key: 'billingCycle',
        width: 105,
        fieldType: 'enum',
        filterOptions: getBillingCycleOptions(tc),
        render: (c: string) => getBillingCycleLabel(c, tc),
      },
      {
        title: t('colPrice'),
        dataIndex: 'priceCents',
        key: 'priceCents',
        width: 115,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (cents: number, row) =>
          formatPriceCents(cents, tc('freePrice'), row.currency),
      },
      {
        title: t('colPeriodicQuota'),
        dataIndex: 'monthlyAiCredits',
        key: 'monthlyAiCredits',
        width: 145,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (credits: number, row) => {
          const defs = entDefsByScheme.get(row.appCode) ?? []
          const quotaDef = defs.find((d) => d.entitlementCode === 'monthly_ai_credits')
          const unit = quotaDef
            ? isEn
              ? quotaDef.unitEn
              : quotaDef.unitZh
            : schemeMap.get(row.appCode)?.primaryQuotaCode ?? ''
          return unit ? `${credits.toLocaleString()} ${unit}` : credits.toLocaleString()
        },
      },
      {
        title: t('colMaxDevices'),
        dataIndex: 'maxOnlineDevices',
        key: 'maxOnlineDevices',
        width: 115,
        align: 'right',
        fieldType: 'number',
        mono: true,
        render: (devices: number, row) => {
          const defs = entDefsByScheme.get(row.appCode) ?? []
          const devDef = defs.find((d) => d.entitlementCode === 'max_online_devices')
          const unit = devDef ? (isEn ? devDef.unitEn : devDef.unitZh) : ''
          return unit ? `${devices} ${unit}` : String(devices)
        },
      },
      {
        title: t('colEntitlements'),
        key: 'features',
        width: 260,
        columnFilter: 'none',
        sortable: false,
        render: (_, row) => {
          const defs = entDefsByScheme.get(row.appCode) ?? []
          const defMap = new Map(defs.map((d) => [d.entitlementCode, d]))
          const tagItems: WorkspaceOverflowTagItem[] = []
          for (const [k, v] of Object.entries(row.features)) {
            if (k === 'max_online_devices' || v === undefined || v === null) continue
            const def = defMap.get(k)
            const labelName = def ? (isEn ? def.nameEn : def.nameZh) : k
            const unit = def ? (isEn ? def.unitEn : def.unitZh) : ''
            const formatted = formatEntitlementDisplayValue(
              k,
              v,
              unit,
              tc('yes'),
              tc('no'),
            )
            const color =
              typeof v === 'boolean' ? (v ? 'green' : 'default') : 'blue'
            tagItems.push({
              key: k,
              label: `${labelName}: ${formatted}`,
              color,
            })
          }
          return <WorkspaceOverflowTags items={tagItems} maxVisible={2} tagMaxWidth={165} />
        },
      },
      {
        title: t('colSortOrder'),
        dataIndex: 'sortOrder',
        key: 'sortOrder',
        width: 80,
        align: 'right',
        fieldType: 'number',
        mono: true,
      },
      {
        title: t('colStatus'),
        dataIndex: 'status',
        key: 'status',
        width: 95,
        fieldType: 'enum',
        filterOptions: [
          { value: 'ACTIVE', label: tc('statusActive') },
          { value: 'INACTIVE', label: tc('statusInactive') },
        ],
        render: (st: string) => (
          <Tag color={st === 'ACTIVE' ? 'success' : 'default'} style={{ margin: 0 }}>
            {st === 'ACTIVE' ? tc('statusActive') : tc('statusInactive')}
          </Tag>
        ),
      },
      {
        title: t('colActions'),
        key: 'actions',
        isAction: true,
        width: 185,
        render: (_, row) => (
          <WorkspaceActionBar>
            <Tooltip title={!canWritePlan ? tc('noPermission') : undefined}>
              <Button
                type="link"
                size="small"
                icon={<EditOutlined />}
                disabled={!canWritePlan}
                data-testid={`edit-plan-${row.planCode}`}
                onClick={() => openEditPlanModal(row)}
              >
                {tc('edit')}
              </Button>
            </Tooltip>
            <Button
              type="link"
              size="small"
              icon={<CopyOutlined />}
              disabled={!canWritePlan}
              onClick={() => openClonePlanModal(row)}
            >
              {tc('copy')}
            </Button>
            <Button
              type="link"
              size="small"
              danger={row.status === 'ACTIVE'}
              disabled={!canWritePlan}
              loading={
                togglePlanStatusMutation.isPending &&
                togglePlanStatusMutation.variables?.id === row.id
              }
              onClick={() => togglePlanStatusMutation.mutate(row)}
            >
              {row.status === 'ACTIVE' ? tc('disable') : tc('enable')}
            </Button>
          </WorkspaceActionBar>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWritePlan, entDefsByScheme, isEn, schemeMap, schemes, t, tc, togglePlanStatusMutation.isPending],
  )

  // Table columns: View 2 (Matrix)
  const matrixColumns = useMemo<readonly WorkspaceTableColumn<MatrixRow>[]>(() => {
    const baseCols: WorkspaceTableColumn<MatrixRow>[] = [
      {
        title: t('colEntItem'),
        key: 'entitlement',
        width: 215,
        fixed: 'left',
        fieldType: 'text',
        sortValue: (row) => row.sortOrder,
        filterValue: (row) => `${row.entitlementCode} ${row.nameZh} ${row.nameEn}`,
        render: (_, row) => (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <div style={{ minWidth: 0 }}>
              <WorkspaceEllipsisText
                value={isEn ? row.nameEn : row.nameZh}
                strong
              />
              <div>
                <Typography.Text type="secondary" className="se-workspace-table-mono">
                  {row.entitlementCode}
                </Typography.Text>
              </div>
            </div>
            {row.definition && canWritePlan && (
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => openEditEntModal(row.definition!)}
              />
            )}
          </div>
        ),
      },
      {
        title: t('colEntCategory'),
        dataIndex: 'category',
        key: 'category',
        width: 140,
        fieldType: 'enum',
        filterOptions: getCategoryOptions(tc),
        render: (cat: string, row) => {
          const unit = isEn ? row.unitEn : row.unitZh
          return (
            <Space size={4}>
              {renderCategoryTag(cat, tc)}
              <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                {unit || getValueTypeLabel(row.valueType, tc)}
              </Typography.Text>
            </Space>
          )
        },
      },
    ]

    const planCols: WorkspaceTableColumn<MatrixRow>[] = matrixPlans.map((plan) => ({
      title: (
        <Space size={4}>
          <span>{isEn ? plan.nameEn : plan.nameZh}</span>
          <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
            {plan.planCode}
          </Tag>
          <Typography.Text type="secondary" style={{ fontSize: 11, fontWeight: 400 }}>
            {`L${plan.tierLevel}`}
          </Typography.Text>
          {canWritePlan && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ fontSize: 11 }} />}
              onClick={(e) => {
                e.stopPropagation()
                openEditPlanModal(plan)
              }}
            />
          )}
        </Space>
      ),
      key: `plan-${plan.id}`,
      width: 175,
      columnFilter: 'none',
      sortable: false,
      render: (_, row) => {
        const val = readPlanEntitlementValue(plan, row.entitlementCode)
        const dirty = isMatrixCellDirty(plan, row.entitlementCode)
        const unit = isEn ? row.unitEn : row.unitZh

        let control
        if (row.valueType === 'BOOLEAN') {
          control = (
            <Switch
              size="small"
              checked={Boolean(val)}
              disabled={!canWritePlan}
              data-testid={`matrix-cell-${plan.planCode}-${row.entitlementCode}`}
              onChange={(checked) =>
                updateMatrixCell(plan, row.entitlementCode, checked)
              }
            />
          )
        } else if (row.valueType === 'NUMBER') {
          const numVal =
            typeof val === 'number'
              ? val
              : val !== undefined && val !== '' && !Number.isNaN(Number(val))
                ? Number(val)
                : 0
          control = (
            <Space.Compact size="small">
              <InputNumber
                size="small"
                min={row.entitlementCode === 'max_online_devices' ? 1 : 0}
                controls={false}
                value={numVal}
                disabled={!canWritePlan}
                data-testid={`matrix-cell-${plan.planCode}-${row.entitlementCode}`}
                style={{ width: unit ? 88 : 120 }}
                onChange={(next) =>
                  updateMatrixCell(
                    plan,
                    row.entitlementCode,
                    typeof next === 'number' ? next : 0,
                  )
                }
              />
              {unit && (
                <span
                  style={{
                    padding: '0 6px',
                    fontSize: 11.5,
                    lineHeight: '22px',
                    background: '#f8fafc',
                    border: '1px solid #d9d9d9',
                    borderLeft: 'none',
                    borderRadius: '0 4px 4px 0',
                    color: '#64748b',
                  }}
                >
                  {unit}
                </span>
              )}
            </Space.Compact>
          )
        } else {
          control = (
            <Input
              size="small"
              value={val === undefined || val === null ? '' : String(val)}
              disabled={!canWritePlan}
              data-testid={`matrix-cell-${plan.planCode}-${row.entitlementCode}`}
              style={{ width: 132 }}
              onChange={(e) =>
                updateMatrixCell(plan, row.entitlementCode, e.target.value)
              }
            />
          )
        }

        return dirty ? <span className="bodu-matrix-dirty">{control}</span> : control
      },
    }))

    return [...baseCols, ...planCols]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWritePlan, isEn, matrixDrafts, matrixPlans, t, tc])

  // Table columns: View 3 (Entitlement Definitions)
  const entitlementColumns = useMemo<
    readonly WorkspaceTableColumn<AdminEntitlementDefItem>[]
  >(
    () => [
      {
        title: t('colScheme'),
        dataIndex: 'appCode',
        key: 'appCode',
        width: 155,
        fieldType: 'enum',
        filterOptions: schemes.map((s) => ({
          label: isEn ? s.nameEn : s.nameZh,
          value: s.appCode,
        })),
        render: (code: string) => <Tag style={{ margin: 0 }}>{code}</Tag>,
      },
      {
        title: t('colEntCode'),
        dataIndex: 'entitlementCode',
        key: 'entitlementCode',
        width: 195,
        fieldType: 'text',
        code: true,
      },
      {
        title: t('colEntName'),
        key: 'name',
        width: 195,
        fieldType: 'text',
        sortValue: (row) => (isEn ? row.nameEn : row.nameZh),
        filterValue: (row) => `${row.nameZh} ${row.nameEn}`,
        render: (_, row) => (
          <div>
            <WorkspaceEllipsisText value={isEn ? row.nameEn : row.nameZh} strong />
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {isEn ? row.nameZh : row.nameEn}
              </Typography.Text>
            </div>
          </div>
        ),
      },
      {
        title: t('colEntCategory'),
        dataIndex: 'category',
        key: 'category',
        width: 115,
        fieldType: 'enum',
        filterOptions: getCategoryOptions(tc),
        render: (cat: string) => renderCategoryTag(cat, tc),
      },
      {
        title: t('colEntType'),
        dataIndex: 'valueType',
        key: 'valueType',
        width: 115,
        fieldType: 'enum',
        filterOptions: getValueTypeOptions(tc),
        render: (vt: string) => getValueTypeLabel(vt, tc),
      },
      {
        title: t('colEntUnit'),
        key: 'unit',
        width: 105,
        fieldType: 'text',
        render: (_, row) => (isEn ? row.unitEn : row.unitZh) || '—',
      },
      {
        title: t('colEntDefault'),
        dataIndex: 'defaultValue',
        key: 'defaultValue',
        width: 110,
        fieldType: 'text',
        mono: true,
        render: (v: string) => v || '—',
      },
      {
        title: t('colSortOrder'),
        dataIndex: 'sortOrder',
        key: 'sortOrder',
        width: 80,
        align: 'right',
        fieldType: 'number',
        mono: true,
      },
      {
        title: t('colStatus'),
        dataIndex: 'status',
        key: 'status',
        width: 95,
        fieldType: 'enum',
        filterOptions: [
          { value: 'ACTIVE', label: tc('statusActive') },
          { value: 'INACTIVE', label: tc('statusInactive') },
        ],
        render: (st: string) => (
          <Tag color={st === 'ACTIVE' ? 'success' : 'default'} style={{ margin: 0 }}>
            {st === 'ACTIVE' ? tc('statusActive') : tc('statusInactive')}
          </Tag>
        ),
      },
      {
        title: t('colActions'),
        key: 'actions',
        isAction: true,
        width: 140,
        render: (_, row) => (
          <WorkspaceActionBar>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              disabled={!canWritePlan}
              data-testid={`edit-entitlement-${row.entitlementCode}`}
              onClick={() => openEditEntModal(row)}
            >
              {tc('edit')}
            </Button>
            <Button
              type="link"
              size="small"
              danger={row.status === 'ACTIVE'}
              disabled={!canWritePlan}
              onClick={() => toggleEntStatusMutation.mutate(row)}
            >
              {row.status === 'ACTIVE' ? tc('disable') : tc('enable')}
            </Button>
          </WorkspaceActionBar>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canWritePlan, isEn, schemes, t, tc],
  )

  const modalActiveApp = watchedPlanAppCode || 'smart-reader'
  const modalEntDefs = useMemo(
    () =>
      (entDefsByScheme.get(modalActiveApp) ?? []).filter(
        (d) =>
          d.status === 'ACTIVE' &&
          d.entitlementCode !== 'monthly_ai_credits' &&
          d.entitlementCode !== 'max_online_devices',
      ),
    [entDefsByScheme, modalActiveApp],
  )
  const modalPrimaryQuotaDef = useMemo(
    () =>
      (entDefsByScheme.get(modalActiveApp) ?? []).find(
        (d) => d.entitlementCode === 'monthly_ai_credits',
      ),
    [entDefsByScheme, modalActiveApp],
  )
  const modalDeviceDef = useMemo(
    () =>
      (entDefsByScheme.get(modalActiveApp) ?? []).find(
        (d) => d.entitlementCode === 'max_online_devices',
      ),
    [entDefsByScheme, modalActiveApp],
  )

  const refreshAll = async () => {
    await Promise.all([
      schemesQuery.refetch(),
      plansQuery.refetch(),
      entitlementsQuery.refetch(),
    ])
  }

  const viewSwitcher = (
    <Segmented<PlansViewMode>
      value={viewMode}
      onChange={(next) => setViewMode(next)}
      options={[
        { value: 'plans', label: t('viewPlans') },
        { value: 'matrix', label: t('viewMatrix') },
        { value: 'entitlements', label: t('viewEntitlements') },
      ]}
    />
  )

  const activeError =
    plansQuery.error ?? schemesQuery.error ?? entitlementsQuery.error ?? null
  const isFetchingAny =
    plansQuery.isFetching || schemesQuery.isFetching || entitlementsQuery.isFetching

  return (
    <div className="bodu-page">
      <Splitter className="bodu-splitter">
        <Splitter.Panel
          defaultSize={232}
          min={188}
          max={320}
          className="bodu-splitter-left"
        >
          <div className="bodu-scheme-pane">
            <div className="bodu-scheme-head">
              <Space size={6}>
                <AppstoreOutlined style={{ color: '#315acb' }} />
                <span>{t('schemeHeader')}</span>
              </Space>
              <Tooltip title={!canWritePlan ? tc('noPermission') : undefined}>
                <Button
                  type="link"
                  size="small"
                  icon={<PlusOutlined />}
                  disabled={!canWritePlan}
                  data-testid="create-scheme-btn"
                  style={{ padding: 0 }}
                  onClick={openCreateSchemeModal}
                >
                  {t('addScheme')}
                </Button>
              </Tooltip>
            </div>

            <div className="bodu-scheme-list">
              <button
                type="button"
                data-testid="scheme-item-ALL"
                className={`bodu-scheme-item${selectedScheme === 'ALL' ? ' active' : ''}`}
                onClick={() => {
                  setSelectedScheme('ALL')
                  setPlanPageNo(1)
                  setEntPageNo(1)
                }}
              >
                <div className="bodu-scheme-item-top">
                  <span className="bodu-scheme-item-title">{tc('allSchemes')}</span>
                  <Tag style={{ margin: 0, fontSize: 11 }}>{allPlans.length}</Tag>
                </div>
              </button>

              {schemes.map((scheme) => {
                const isActive = selectedScheme === scheme.appCode
                return (
                  <div
                    key={scheme.appCode}
                    role="button"
                    tabIndex={0}
                    data-testid={`scheme-item-${scheme.appCode}`}
                    className={`bodu-scheme-item${isActive ? ' active' : ''}`}
                    onClick={() => {
                      setSelectedScheme(scheme.appCode)
                      setMatrixSchemeOverride(scheme.appCode)
                      setPlanPageNo(1)
                      setEntPageNo(1)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setSelectedScheme(scheme.appCode)
                        setMatrixSchemeOverride(scheme.appCode)
                        setPlanPageNo(1)
                        setEntPageNo(1)
                      }
                    }}
                  >
                    <div className="bodu-scheme-item-top">
                      <span className="bodu-scheme-item-title">
                        {isEn ? scheme.nameEn : scheme.nameZh}
                      </span>
                      <Space size={2}>
                        {scheme.id !== null && canWritePlan && (
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined style={{ fontSize: 11 }} />}
                            data-testid={`edit-scheme-${scheme.appCode}`}
                            style={{ width: 20, height: 20 }}
                            onClick={(e) => {
                              e.stopPropagation()
                              openEditSchemeModal(scheme)
                            }}
                          />
                        )}
                      </Space>
                    </div>
                    <div className="bodu-scheme-item-meta">
                      <span className="se-workspace-table-mono">{scheme.appCode}</span>
                      <span>
                        {getSchemeTypeLabel(scheme.schemeType, tc)} · {scheme.planCount}{' '}
                        {t('plansCountUnit')}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </Splitter.Panel>

        <Splitter.Panel className="bodu-splitter-right">
          {viewMode === 'plans' && (
            <WorkspaceList
              ariaLabel={t('viewPlans')}
              preserveTableOnEmpty
              refreshLabel={tc('refresh')}
              onRefresh={refreshAll}
              search={{
                defaultVisibleCount: 4,
                loading: isFetchingAny,
                searchLabel: tc('search'),
                resetLabel: tc('reset'),
                onSearch: () => {
                  setPlanFilters(planDraftFilters)
                  setPlanPageNo(1)
                },
                onReset: () => {
                  const empty = {
                    keyword: '',
                    appCode: '',
                    memberType: '',
                    billingCycle: '',
                    status: '',
                  }
                  setPlanDraftFilters(empty)
                  setPlanFilters(empty)
                  setPlanPageNo(1)
                },
                fields: [
                  {
                    key: 'keyword',
                    label: isEn ? 'Keyword' : '关键词',
                    control: (
                      <Input
                        allowClear
                        placeholder={t('filterKeyword')}
                        aria-label={isEn ? 'Keyword' : '关键词'}
                        value={planDraftFilters.keyword}
                        onChange={(e) => {
                          const val = e.target.value
                          setPlanDraftFilters((prev) => ({ ...prev, keyword: val }))
                          if (!val) {
                            setPlanFilters((prev) => ({ ...prev, keyword: '' }))
                            setPlanPageNo(1)
                          }
                        }}
                      />
                    ),
                  },
                  ...(selectedScheme === 'ALL'
                    ? [
                        {
                          key: 'appCode',
                          label: t('colScheme'),
                          control: (
                            <Select
                              allowClear
                              style={{ width: '100%' }}
                              placeholder={isEn ? 'Select' : '请选择'}
                              aria-label={t('colScheme')}
                              value={planDraftFilters.appCode || undefined}
                              options={schemeOptions}
                              onChange={(val) => {
                                const next = val ?? ''
                                setPlanDraftFilters((prev) => ({ ...prev, appCode: next }))
                                setPlanFilters((prev) => ({ ...prev, appCode: next }))
                                setPlanPageNo(1)
                              }}
                            />
                          ),
                        },
                      ]
                    : []),
                  {
                    key: 'memberType',
                    label: t('colMemberType'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colMemberType')}
                        value={planDraftFilters.memberType || undefined}
                        options={getMemberTypeOptions(tc)}
                        onChange={(val) => {
                          const next = val ?? ''
                          setPlanDraftFilters((prev) => ({ ...prev, memberType: next }))
                          setPlanFilters((prev) => ({ ...prev, memberType: next }))
                          setPlanPageNo(1)
                        }}
                      />
                    ),
                  },
                  {
                    key: 'billingCycle',
                    label: t('colCycle'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colCycle')}
                        value={planDraftFilters.billingCycle || undefined}
                        options={getBillingCycleOptions(tc)}
                        onChange={(val) => {
                          const next = val ?? ''
                          setPlanDraftFilters((prev) => ({ ...prev, billingCycle: next }))
                          setPlanFilters((prev) => ({ ...prev, billingCycle: next }))
                          setPlanPageNo(1)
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
                        value={planDraftFilters.status || undefined}
                        options={[
                          { value: 'ACTIVE', label: tc('statusActive') },
                          { value: 'INACTIVE', label: tc('statusInactive') },
                        ]}
                        onChange={(val) => {
                          const next = val ?? ''
                          setPlanDraftFilters((prev) => ({ ...prev, status: next }))
                          setPlanFilters((prev) => ({ ...prev, status: next }))
                          setPlanPageNo(1)
                        }}
                      />
                    ),
                  },
                ],
              }}
              actions={
                <Space wrap size={8}>
                  {viewSwitcher}
                  <Tooltip title={!canWritePlan ? tc('noPermission') : undefined}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      disabled={!canWritePlan}
                      data-permission={BODU_ACTION_CODES.planWrite}
                      data-testid="create-plan-btn"
                      onClick={() => openCreatePlanModal()}
                    >
                      {t('createPlan')}
                    </Button>
                  </Tooltip>
                </Space>
              }
              pagination={{
                mode: 'page',
                current: planPageNo,
                pageSize: planPageSize,
                total: filteredPlans.length,
                showSizeChanger: true,
                pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
                showQuickJumper: true,
                onChange: (nextPage, nextSize) => {
                  setPlanPageNo(nextSize !== planPageSize ? 1 : nextPage)
                  setPlanPageSize(nextSize)
                },
              }}
              pageState={{
                loading: plansQuery.isLoading && allPlans.length === 0,
                error: activeError,
                empty: false,
                onRetry: () => void refreshAll(),
              }}
              table={
                <WorkspaceTable<AdminPlanItem>
                  rowKey="id"
                  scrollCacheKey="bodu-plans"
                  loading={plansQuery.isLoading}
                  columns={planColumns}
                  dataSource={pagedPlans}
                  rowNumberOffset={(planPageNo - 1) * planPageSize}
                  locale={{ emptyText: tc('emptyData') }}
                />
              }
            />
          )}

          {viewMode === 'matrix' && (
            <WorkspaceList
              ariaLabel={t('viewMatrix')}
              preserveTableOnEmpty
              refreshLabel={tc('refresh')}
              onRefresh={refreshAll}
              search={{
                defaultVisibleCount: 4,
                loading: isFetchingAny,
                searchLabel: tc('search'),
                resetLabel: tc('reset'),
                onSearch: () => void refreshAll(),
                onReset: () =>
                  setMatrixFilters({ keyword: '', category: '', valueType: '' }),
                fields: [
                  ...(selectedScheme === 'ALL'
                    ? [
                        {
                          key: 'matrixScheme',
                          label: t('colScheme'),
                          control: (
                            <Select
                              style={{ width: '100%' }}
                              aria-label={t('colScheme')}
                              value={activeMatrixSchemeCode}
                              options={schemeOptions}
                              onChange={(val) => {
                                setMatrixSchemeOverride(val)
                                setMatrixDrafts({})
                              }}
                            />
                          ),
                        },
                      ]
                    : []),
                  {
                    key: 'keyword',
                    label: isEn ? 'Keyword' : '关键词',
                    control: (
                      <Input
                        allowClear
                        placeholder={t('filterEntKeyword')}
                        aria-label={isEn ? 'Keyword' : '关键词'}
                        value={matrixFilters.keyword}
                        onChange={(e) =>
                          setMatrixFilters((prev) => ({
                            ...prev,
                            keyword: e.target.value,
                          }))
                        }
                      />
                    ),
                  },
                  {
                    key: 'category',
                    label: t('colEntCategory'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colEntCategory')}
                        value={matrixFilters.category || undefined}
                        options={getCategoryOptions(tc)}
                        onChange={(val) =>
                          setMatrixFilters((prev) => ({
                            ...prev,
                            category: val ?? '',
                          }))
                        }
                      />
                    ),
                  },
                  {
                    key: 'valueType',
                    label: t('colEntType'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colEntType')}
                        value={matrixFilters.valueType || undefined}
                        options={getValueTypeOptions(tc)}
                        onChange={(val) =>
                          setMatrixFilters((prev) => ({
                            ...prev,
                            valueType: val ?? '',
                          }))
                        }
                      />
                    ),
                  },
                ],
              }}
              actions={
                <Space wrap size={8}>
                  {viewSwitcher}
                  <Button
                    icon={<PlusOutlined />}
                    disabled={!canWritePlan}
                    data-testid="matrix-add-entitlement-btn"
                    onClick={() => openCreateEntModal(activeMatrixSchemeCode)}
                  >
                    {t('createEntitlement')}
                  </Button>
                  <Button
                    icon={<PlusOutlined />}
                    disabled={!canWritePlan}
                    onClick={() => openCreatePlanModal(activeMatrixSchemeCode)}
                  >
                    {t('createPlan')}
                  </Button>
                  {dirtyMatrixPayload.length > 0 && (
                    <>
                      <Button
                        icon={<UndoOutlined />}
                        onClick={() => setMatrixDrafts({})}
                      >
                        {t('discardMatrix')}
                      </Button>
                      <Button
                        type="primary"
                        icon={<SaveOutlined />}
                        loading={saveMatrixMutation.isPending}
                        data-testid="save-matrix-btn"
                        onClick={() => saveMatrixMutation.mutate(dirtyMatrixPayload)}
                      >
                        {`${t('saveMatrix')} (${dirtyMatrixPayload.length})`}
                      </Button>
                    </>
                  )}
                </Space>
              }
              pageState={{
                loading: plansQuery.isLoading && allPlans.length === 0,
                error: activeError,
                empty: false,
                onRetry: () => void refreshAll(),
              }}
              table={
                matrixPlans.length === 0 ? (
                  <div style={{ padding: 48 }}>
                    <Empty description={t('noPlansInScheme')}>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        disabled={!canWritePlan}
                        onClick={() => openCreatePlanModal(activeMatrixSchemeCode)}
                      >
                        {t('createPlan')}
                      </Button>
                    </Empty>
                  </div>
                ) : (
                  <WorkspaceTable<MatrixRow>
                    rowKey="id"
                    selectable={false}
                    scrollCacheKey={`bodu-matrix-${activeMatrixSchemeCode}`}
                    loading={plansQuery.isLoading || entitlementsQuery.isLoading}
                    columns={matrixColumns}
                    dataSource={matrixRows}
                    locale={{ emptyText: tc('emptyData') }}
                  />
                )
              }
            />
          )}

          {viewMode === 'entitlements' && (
            <WorkspaceList
              ariaLabel={t('viewEntitlements')}
              preserveTableOnEmpty
              refreshLabel={tc('refresh')}
              onRefresh={refreshAll}
              search={{
                defaultVisibleCount: 4,
                loading: isFetchingAny,
                searchLabel: tc('search'),
                resetLabel: tc('reset'),
                onSearch: () => {
                  setEntFilters(entDraftFilters)
                  setEntPageNo(1)
                },
                onReset: () => {
                  const empty = {
                    keyword: '',
                    appCode: '',
                    category: '',
                    valueType: '',
                    status: '',
                  }
                  setEntDraftFilters(empty)
                  setEntFilters(empty)
                  setEntPageNo(1)
                },
                fields: [
                  {
                    key: 'keyword',
                    label: isEn ? 'Keyword' : '关键词',
                    control: (
                      <Input
                        allowClear
                        placeholder={t('filterEntKeyword')}
                        aria-label={isEn ? 'Keyword' : '关键词'}
                        value={entDraftFilters.keyword}
                        onChange={(e) => {
                          const val = e.target.value
                          setEntDraftFilters((prev) => ({ ...prev, keyword: val }))
                          if (!val) {
                            setEntFilters((prev) => ({ ...prev, keyword: '' }))
                            setEntPageNo(1)
                          }
                        }}
                      />
                    ),
                  },
                  ...(selectedScheme === 'ALL'
                    ? [
                        {
                          key: 'appCode',
                          label: t('colScheme'),
                          control: (
                            <Select
                              allowClear
                              style={{ width: '100%' }}
                              placeholder={isEn ? 'Select' : '请选择'}
                              aria-label={t('colScheme')}
                              value={entDraftFilters.appCode || undefined}
                              options={schemeOptions}
                              onChange={(val) => {
                                const next = val ?? ''
                                setEntDraftFilters((prev) => ({ ...prev, appCode: next }))
                                setEntFilters((prev) => ({ ...prev, appCode: next }))
                                setEntPageNo(1)
                              }}
                            />
                          ),
                        },
                      ]
                    : []),
                  {
                    key: 'category',
                    label: t('colEntCategory'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colEntCategory')}
                        value={entDraftFilters.category || undefined}
                        options={getCategoryOptions(tc)}
                        onChange={(val) => {
                          const next = val ?? ''
                          setEntDraftFilters((prev) => ({ ...prev, category: next }))
                          setEntFilters((prev) => ({ ...prev, category: next }))
                          setEntPageNo(1)
                        }}
                      />
                    ),
                  },
                  {
                    key: 'valueType',
                    label: t('colEntType'),
                    control: (
                      <Select
                        allowClear
                        style={{ width: '100%' }}
                        placeholder={isEn ? 'Select' : '请选择'}
                        aria-label={t('colEntType')}
                        value={entDraftFilters.valueType || undefined}
                        options={getValueTypeOptions(tc)}
                        onChange={(val) => {
                          const next = val ?? ''
                          setEntDraftFilters((prev) => ({ ...prev, valueType: next }))
                          setEntFilters((prev) => ({ ...prev, valueType: next }))
                          setEntPageNo(1)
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
                        value={entDraftFilters.status || undefined}
                        options={[
                          { value: 'ACTIVE', label: tc('statusActive') },
                          { value: 'INACTIVE', label: tc('statusInactive') },
                        ]}
                        onChange={(val) => {
                          const next = val ?? ''
                          setEntDraftFilters((prev) => ({ ...prev, status: next }))
                          setEntFilters((prev) => ({ ...prev, status: next }))
                          setEntPageNo(1)
                        }}
                      />
                    ),
                  },
                ],
              }}
              actions={
                <Space wrap size={8}>
                  {viewSwitcher}
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    disabled={!canWritePlan}
                    data-testid="create-entitlement-btn"
                    onClick={() => openCreateEntModal()}
                  >
                    {t('createEntitlement')}
                  </Button>
                </Space>
              }
              pagination={{
                mode: 'page',
                current: entPageNo,
                pageSize: entPageSize,
                total: filteredEntitlements.length,
                showSizeChanger: true,
                pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
                showQuickJumper: true,
                onChange: (nextPage, nextSize) => {
                  setEntPageNo(nextSize !== entPageSize ? 1 : nextPage)
                  setEntPageSize(nextSize)
                },
              }}
              pageState={{
                loading: entitlementsQuery.isLoading && allEntitlements.length === 0,
                error: activeError,
                empty: false,
                onRetry: () => void refreshAll(),
              }}
              table={
                <WorkspaceTable<AdminEntitlementDefItem>
                  rowKey="id"
                  scrollCacheKey="bodu-entitlements"
                  loading={entitlementsQuery.isLoading}
                  columns={entitlementColumns}
                  dataSource={pagedEntitlements}
                  rowNumberOffset={(entPageNo - 1) * entPageSize}
                  locale={{ emptyText: tc('emptyData') }}
                />
              }
            />
          )}
        </Splitter.Panel>
      </Splitter>

      {/* Membership Scheme Modal */}
      <Modal
        open={schemeModalOpen}
        title={editingScheme ? t('editSchemeTitle') : t('createSchemeTitle')}
        okText={tc('save')}
        cancelText={tc('cancel')}
        confirmLoading={saveSchemeMutation.isPending}
        onCancel={() => {
          setSchemeModalOpen(false)
          setEditingScheme(null)
        }}
        onOk={() => {
          void schemeForm.validateFields().then((values) => {
            saveSchemeMutation.mutate(values)
          })
        }}
        width={560}
        destroyOnHidden
      >
        <Form<SchemeFormValues> form={schemeForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="appCode"
                label={t('fieldAppCode')}
                rules={[{ required: true }]}
              >
                <Input disabled={Boolean(editingScheme)} placeholder="creator-vip" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="schemeType"
                label={t('fieldSchemeType')}
                rules={[{ required: true }]}
              >
                <Select options={getSchemeTypeOptions(tc)} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="nameZh"
                label={t('fieldSchemeNameZh')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="nameEn"
                label={t('fieldSchemeNameEn')}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item
                name="primaryQuotaCode"
                label={t('fieldPrimaryQuota')}
                rules={[{ required: true }]}
              >
                <Input placeholder="AI_CREDITS" />
              </Form.Item>
            </Col>
            <Col span={7}>
              <Form.Item
                name="sortOrder"
                label={t('fieldSortOrder')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={7}>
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
          <Form.Item name="description" label={t('fieldDescription')}>
            <Input.TextArea rows={2} maxLength={240} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Entitlement Definition Modal */}
      <Modal
        open={entModalOpen}
        title={editingEnt ? t('editEntitlement') : t('createEntitlement')}
        okText={tc('save')}
        cancelText={tc('cancel')}
        confirmLoading={saveEntMutation.isPending}
        onCancel={() => {
          setEntModalOpen(false)
          setEditingEnt(null)
        }}
        onOk={() => {
          void entForm.validateFields().then((values) => {
            saveEntMutation.mutate(values)
          })
        }}
        width={600}
        destroyOnHidden
      >
        <Form<EntitlementFormValues> form={entForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="appCode"
                label={t('fieldAppCode')}
                rules={[{ required: true }]}
              >
                <Select disabled={Boolean(editingEnt)} options={schemeOptions} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="entitlementCode"
                label={t('fieldEntCode')}
                rules={[{ required: true }]}
              >
                <Input
                  disabled={Boolean(editingEnt)}
                  placeholder="uhd_export_enabled"
                />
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
                name="category"
                label={t('fieldEntCategory')}
                rules={[{ required: true }]}
              >
                <Select options={getCategoryOptions(tc)} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="valueType"
                label={t('fieldEntValueType')}
                rules={[{ required: true }]}
              >
                <Select options={getValueTypeOptions(tc)} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="defaultValue" label={t('fieldDefaultValue')}>
                <Input placeholder="false / 100 / STANDARD" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="unitZh" label={t('fieldUnitZh')}>
                <Input placeholder="席 / GB / 次" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="unitEn" label={t('fieldUnitEn')}>
                <Input placeholder="seats / GB" />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="sortOrder"
                label={t('fieldSortOrder')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={4}>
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
        </Form>
      </Modal>

      {/* Membership Plan Modal */}
      <Modal
        open={planModalOpen}
        title={editingPlan ? t('editPlan') : t('createPlan')}
        okText={tc('save')}
        cancelText={tc('cancel')}
        confirmLoading={savePlanMutation.isPending}
        onCancel={() => {
          setPlanModalOpen(false)
          setEditingPlan(null)
        }}
        onOk={() => {
          void planForm.validateFields().then((values) => {
            savePlanMutation.mutate(values)
          })
        }}
        width={740}
        destroyOnHidden
      >
        <Form<PlanFormValues> form={planForm} layout="vertical">
          <Typography.Text strong style={{ display: 'block', marginBottom: 10 }}>
            {t('sectionBasic')}
          </Typography.Text>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="appCode"
                label={t('fieldAppCode')}
                rules={[{ required: true }]}
              >
                <Select
                  disabled={Boolean(editingPlan)}
                  options={schemeOptions}
                  onChange={(nextApp) => {
                    if (!editingPlan) {
                      const curr = planForm.getFieldsValue()
                      populatePlanModalFields(nextApp, null, false)
                      planForm.setFieldsValue({
                        appCode: nextApp,
                        planCode: curr.planCode,
                        nameZh: curr.nameZh,
                        nameEn: curr.nameEn,
                      })
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="planCode"
                label={t('fieldPlanCode')}
                rules={[{ required: true }]}
              >
                <Input disabled={Boolean(editingPlan)} placeholder="TEAM_LAB" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="memberType"
                label={t('fieldMemberType')}
                rules={[{ required: true }]}
              >
                <Select options={getMemberTypeOptions(tc)} />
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
            <Col span={6}>
              <Form.Item
                name="billingCycle"
                label={t('fieldBillingCycle')}
                rules={[{ required: true }]}
              >
                <Select options={getBillingCycleOptions(tc)} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                name="priceCents"
                label={t('fieldPriceCents')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="currency"
                label={t('fieldCurrency')}
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'CNY', label: 'CNY' },
                    { value: 'USD', label: 'USD' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="tierLevel"
                label={t('fieldTierLevel')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="sortOrder"
                label={t('fieldSortOrder')}
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={18}>
              <Form.Item name="description" label={t('fieldDescription')}>
                <Input maxLength={240} />
              </Form.Item>
            </Col>
            <Col span={6}>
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

          <Divider style={{ margin: '6px 0 12px' }} />

          <Typography.Text strong style={{ display: 'block', marginBottom: 10 }}>
            {t('sectionEntitlements')}
          </Typography.Text>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="monthlyAiCredits"
                label={
                  modalPrimaryQuotaDef
                    ? `${isEn ? modalPrimaryQuotaDef.nameEn : modalPrimaryQuotaDef.nameZh}${
                        (isEn ? modalPrimaryQuotaDef.unitEn : modalPrimaryQuotaDef.unitZh)
                          ? ` (${isEn ? modalPrimaryQuotaDef.unitEn : modalPrimaryQuotaDef.unitZh})`
                          : ''
                      }`
                    : t('fieldMonthlyCredits')
                }
                rules={[{ required: true }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="maxOnlineDevices"
                label={
                  modalDeviceDef
                    ? `${isEn ? modalDeviceDef.nameEn : modalDeviceDef.nameZh}${
                        (isEn ? modalDeviceDef.unitEn : modalDeviceDef.unitZh)
                          ? ` (${isEn ? modalDeviceDef.unitEn : modalDeviceDef.unitZh})`
                          : ''
                      }`
                    : t('fieldMaxDevices')
                }
                rules={[{ required: true }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {modalEntDefs.length > 0 && (
            <Row gutter={12}>
              {modalEntDefs.map((def) => {
                const unit = isEn ? def.unitEn : def.unitZh
                const labelText = `${isEn ? def.nameEn : def.nameZh}${unit ? ` (${unit})` : ''}`
                if (def.valueType === 'BOOLEAN') {
                  return (
                    <Col span={8} key={def.entitlementCode}>
                      <Form.Item
                        name={['dynamicFeatures', def.entitlementCode]}
                        label={labelText}
                        valuePropName="checked"
                      >
                        <Switch
                          checkedChildren={<CheckOutlined />}
                        />
                      </Form.Item>
                    </Col>
                  )
                }
                if (def.valueType === 'NUMBER') {
                  return (
                    <Col span={8} key={def.entitlementCode}>
                      <Form.Item
                        name={['dynamicFeatures', def.entitlementCode]}
                        label={labelText}
                      >
                        <InputNumber min={0} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                  )
                }
                return (
                  <Col span={8} key={def.entitlementCode}>
                    <Form.Item
                      name={['dynamicFeatures', def.entitlementCode]}
                      label={labelText}
                    >
                      <Input />
                    </Form.Item>
                  </Col>
                )
              })}
            </Row>
          )}

          <Form.List name="customFeatures">
            {(fields, { add, remove }) => (
              <div>
                {fields.map((field) => (
                  <Row gutter={8} key={field.key} align="middle">
                    <Col span={11}>
                      <Form.Item
                        name={[field.name, 'key']}
                        style={{ marginBottom: 8 }}
                        rules={[{ required: true }]}
                      >
                        <Input placeholder={t('customKeyPlaceholder')} />
                      </Form.Item>
                    </Col>
                    <Col span={11}>
                      <Form.Item
                        name={[field.name, 'value']}
                        style={{ marginBottom: 8 }}
                      >
                        <Input placeholder={t('customValPlaceholder')} />
                      </Form.Item>
                    </Col>
                    <Col span={2}>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        style={{ marginBottom: 8 }}
                        onClick={() => remove(field.name)}
                      />
                    </Col>
                  </Row>
                ))}
                <Button
                  type="dashed"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => add({ key: '', value: '' })}
                >
                  {t('addCustomKey')}
                </Button>
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>
    </div>
  )
}
