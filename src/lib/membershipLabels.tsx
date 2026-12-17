import { Tag } from 'antd'
import type { ReactNode } from 'react'

export type TranslateFn = (key: string) => string

export function getBillingCycleLabel(cycle: string, tc: TranslateFn): string {
  switch (cycle) {
    case 'FOREVER':
      return tc('cycleForever')
    case 'MONTHLY':
      return tc('cycleMonthly')
    case 'QUARTERLY':
      return tc('cycleQuarterly')
    case 'YEARLY':
      return tc('cycleYearly')
    case 'ONE_TIME':
      return tc('cycleOneTime')
    default:
      return cycle
  }
}

export function getBillingCycleOptions(tc: TranslateFn) {
  return [
    { value: 'FOREVER', label: tc('cycleForever') },
    { value: 'MONTHLY', label: tc('cycleMonthly') },
    { value: 'QUARTERLY', label: tc('cycleQuarterly') },
    { value: 'YEARLY', label: tc('cycleYearly') },
    { value: 'ONE_TIME', label: tc('cycleOneTime') },
  ]
}

export function getMemberTypeLabel(memberType: string | undefined, tc: TranslateFn): string {
  switch (memberType) {
    case 'ACADEMIC':
      return tc('memberAcademic')
    case 'TEAM':
      return tc('memberTeam')
    case 'ENTERPRISE':
      return tc('memberEnterprise')
    case 'VIP':
      return tc('memberVip')
    case 'INDIVIDUAL':
    default:
      return tc('memberIndividual')
  }
}

export function getMemberTypeOptions(tc: TranslateFn) {
  return [
    { value: 'INDIVIDUAL', label: tc('memberIndividual') },
    { value: 'ACADEMIC', label: tc('memberAcademic') },
    { value: 'TEAM', label: tc('memberTeam') },
    { value: 'ENTERPRISE', label: tc('memberEnterprise') },
    { value: 'VIP', label: tc('memberVip') },
  ]
}

export function renderMemberTypeTag(memberType: string | undefined, tc: TranslateFn): ReactNode {
  const normalized = memberType || 'INDIVIDUAL'
  const colorMap: Record<string, string> = {
    INDIVIDUAL: 'default',
    ACADEMIC: 'cyan',
    TEAM: 'blue',
    ENTERPRISE: 'purple',
    VIP: 'gold',
  }
  return (
    <Tag color={colorMap[normalized] ?? 'default'} style={{ margin: 0 }}>
      {getMemberTypeLabel(normalized, tc)}
    </Tag>
  )
}

export function getSchemeTypeLabel(schemeType: string | undefined, tc: TranslateFn): string {
  switch (schemeType) {
    case 'API_METERING':
      return tc('schemeApi')
    case 'TEAM_SEAT':
      return tc('schemeTeam')
    case 'VIP_CLUB':
      return tc('schemeVip')
    case 'PRODUCT_SUBSCRIPTION':
    default:
      return tc('schemeProduct')
  }
}

export function getSchemeTypeOptions(tc: TranslateFn) {
  return [
    { value: 'PRODUCT_SUBSCRIPTION', label: tc('schemeProduct') },
    { value: 'API_METERING', label: tc('schemeApi') },
    { value: 'TEAM_SEAT', label: tc('schemeTeam') },
    { value: 'VIP_CLUB', label: tc('schemeVip') },
  ]
}

export function getCategoryLabel(category: string | undefined, tc: TranslateFn): string {
  switch (category) {
    case 'QUOTA':
      return tc('catQuota')
    case 'LIMIT':
      return tc('catLimit')
    case 'SERVICE':
      return tc('catService')
    case 'FEATURE':
    default:
      return tc('catFeature')
  }
}

export function getCategoryOptions(tc: TranslateFn) {
  return [
    { value: 'QUOTA', label: tc('catQuota') },
    { value: 'LIMIT', label: tc('catLimit') },
    { value: 'FEATURE', label: tc('catFeature') },
    { value: 'SERVICE', label: tc('catService') },
  ]
}

export function renderCategoryTag(category: string | undefined, tc: TranslateFn): ReactNode {
  const normalized = category || 'FEATURE'
  const colorMap: Record<string, string> = {
    QUOTA: 'gold',
    LIMIT: 'blue',
    FEATURE: 'green',
    SERVICE: 'purple',
  }
  return (
    <Tag color={colorMap[normalized] ?? 'default'} style={{ margin: 0 }}>
      {getCategoryLabel(normalized, tc)}
    </Tag>
  )
}

export function getValueTypeLabel(valueType: string | undefined, tc: TranslateFn): string {
  switch (valueType) {
    case 'NUMBER':
      return tc('typeNumber')
    case 'STRING':
      return tc('typeString')
    case 'BOOLEAN':
    default:
      return tc('typeBoolean')
  }
}

export function getValueTypeOptions(tc: TranslateFn) {
  return [
    { value: 'BOOLEAN', label: tc('typeBoolean') },
    { value: 'NUMBER', label: tc('typeNumber') },
    { value: 'STRING', label: tc('typeString') },
  ]
}
