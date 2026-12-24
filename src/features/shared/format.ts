export function formatPriceCents(
  priceCents: number,
  freeLabel: string,
  currency = 'CNY',
): string {
  if (!priceCents || priceCents <= 0) {
    return freeLabel
  }
  const major = (priceCents / 100).toFixed(2)
  const symbol = currency.toUpperCase() === 'CNY' ? '¥' : `${currency} `
  return `${symbol}${major}`
}

export function formatUtcTimestamp(iso: string | null | undefined, emptyLabel = '—'): string {
  if (!iso) return emptyLabel
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC')
}

export function formatStorageMb(mb: number | undefined): string {
  if (typeof mb !== 'number' || mb <= 0) return '—'
  if (mb >= 1024 && mb % 1024 === 0) {
    return `${mb / 1024} GB`
  }
  return `${mb} MB`
}
