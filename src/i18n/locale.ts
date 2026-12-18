import { changeLanguage, initI18n } from '@stellar-enclosure/stellar-enclosure-web-shared'
import i18next from 'i18next'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { boduCatalogs, type BoduLocale } from './catalogs'

export type { BoduLocale }

export const LOCALE_STORAGE_KEY = 'stellar.portal.tianshu.locale'
export const LOCALE_CHANGE_EVENT = 'stellar:locale-change'
export const SUPPORTED_LOCALES: readonly BoduLocale[] = ['zh-CN', 'en-US']
export const BODU_APP_CODE = 'bodu'
export const BODU_RUNTIME_PAGE_CODES: readonly string[] = [
  'common',
  'bodu.common',
  'bodu.overview',
  'bodu.plans',
  'bodu.subscriptions',
  'bodu.quotas',
]

const RUNTIME_CACHE_TTL_MS = 30_000

export interface TianshuLocaleHost {
  readonly getPreferredLocale?: () => string | undefined
  readonly connect?: (options: {
    locale: string
    locales: readonly string[]
    changeLocale: (locale: string) => Promise<boolean>
  }) => () => void
}

export interface TianshuRuntimePagesPayload {
  readonly locale: string
  readonly defaultLocale: string
  readonly pages: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly elements: Readonly<Record<string, string>>
}

interface CachedRuntimePages {
  readonly data: TianshuRuntimePagesPayload
  readonly expiresAt: number
}

function isStringRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
}

export function normalizeBoduLocale(raw: unknown): BoduLocale {
  if (typeof raw === 'string') {
    return raw.trim().toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN'
  }
  if (isStringRecord(raw) && typeof raw.locale === 'string') {
    return raw.locale.trim().toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN'
  }
  return 'zh-CN'
}

export function getPortalLocaleHost(): TianshuLocaleHost | undefined {
  if (typeof window === 'undefined') return undefined
  return window.$wujie?.props?.tianshuLocaleHost
}

function resolveAccessToken(): string | null {
  const keys = ['stellar.tianquan.access_token', 'tianquan_access_token', 'access_token']
  for (const key of keys) {
    try {
      const val = window.sessionStorage.getItem(key) || window.localStorage.getItem(key)
      if (val && val.trim()) return val.trim()
    } catch {
      // Ignore storage restrictions
    }
  }
  return null
}

export function readStoredOrHostLocale(): BoduLocale {
  const hostPref = getPortalLocaleHost()?.getPreferredLocale?.()
  if (hostPref) {
    return normalizeBoduLocale(hostPref)
  }
  try {
    const own = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (own) return normalizeBoduLocale(own)
  } catch {
    // Ignore storage access restrictions
  }
  try {
    if (window.parent && window.parent !== window) {
      const parentVal = window.parent.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (parentVal) return normalizeBoduLocale(parentVal)
    }
  } catch {
    // Ignore cross-origin parent restrictions
  }
  return 'zh-CN'
}

let activeLocale: BoduLocale =
  typeof window !== 'undefined' ? readStoredOrHostLocale() : 'zh-CN'
let runtimeOverlayRevision = 0
const localeListeners = new Set<() => void>()

export function readActiveLocale(): BoduLocale {
  return activeLocale
}

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener()
  }
}

function subscribeLocaleStore(listener: () => void): () => void {
  localeListeners.add(listener)
  return () => {
    localeListeners.delete(listener)
  }
}

function getLocaleSnapshotKey(): string {
  return `${activeLocale}:${runtimeOverlayRevision}`
}

let initialized = false
const runtimePagesCache = new Map<string, CachedRuntimePages>()
const inflightRuntimePages = new Map<string, Promise<TianshuRuntimePagesPayload>>()

function extractCleanStringMap(raw: unknown): Record<string, string> {
  if (!isStringRecord(raw)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim()) {
      out[k] = v
    }
  }
  return out
}

export async function fetchTianshuRuntimePages(options: {
  readonly locale: BoduLocale
  readonly pageCodes?: readonly string[]
  readonly appCode?: string
  readonly signal?: AbortSignal
  readonly force?: boolean
}): Promise<TianshuRuntimePagesPayload> {
  const locale = normalizeBoduLocale(options.locale)
  const appCode = (options.appCode ?? BODU_APP_CODE).trim()
  const codes = [
    ...new Set(
      (options.pageCodes ?? BODU_RUNTIME_PAGE_CODES).map((c) => c.trim()).filter(Boolean),
    ),
  ]
  if (codes.length === 0 || typeof globalThis.fetch !== 'function') {
    return { locale, defaultLocale: 'zh-CN', pages: {}, elements: {} }
  }

  const cacheKey = `${appCode}|${locale}|${codes.join(',')}`
  const now = Date.now()
  if (!options.force) {
    const cached = runtimePagesCache.get(cacheKey)
    if (cached && cached.expiresAt > now) {
      return cached.data
    }
    const inflight = inflightRuntimePages.get(cacheKey)
    if (inflight) {
      return inflight
    }
  }

  const query = `pageCodes=${codes.map((c) => encodeURIComponent(c)).join(',')}&locale=${encodeURIComponent(locale)}&appCode=${encodeURIComponent(appCode)}`
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': locale,
  }
  const token = resolveAccessToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const req = globalThis
    .fetch(`/tianshu/api/v1/tianshu/i18n/runtime/pages?${query}`, {
      method: 'GET',
      headers,
      credentials: 'same-origin',
      signal: options.signal,
    })
    .then(async (resp) => {
      if (!resp.ok) {
        throw new Error(`Tianshu runtime i18n failed (${resp.status})`)
      }
      const raw: unknown = await resp.json()
      if (!isStringRecord(raw) || raw.success === false || !isStringRecord(raw.data)) {
        throw new Error('Invalid Tianshu runtime i18n payload')
      }
      const data = raw.data
      const pages: Record<string, Record<string, string>> = {}
      if (isStringRecord(data.pages)) {
        for (const [pageCode, entries] of Object.entries(data.pages)) {
          const clean = extractCleanStringMap(entries)
          if (Object.keys(clean).length > 0) {
            pages[pageCode] = clean
          }
        }
      }
      const elements = extractCleanStringMap(data.elements)
      const result: TianshuRuntimePagesPayload = {
        locale: typeof data.locale === 'string' ? data.locale : locale,
        defaultLocale: typeof data.defaultLocale === 'string' ? data.defaultLocale : 'zh-CN',
        pages,
        elements,
      }
      runtimePagesCache.set(cacheKey, { data: result, expiresAt: Date.now() + RUNTIME_CACHE_TTL_MS })
      return result
    })
    .finally(() => {
      inflightRuntimePages.delete(cacheKey)
    })

  inflightRuntimePages.set(cacheKey, req)
  return req
}

export async function ensureBoduI18nInitialized(): Promise<BoduLocale> {
  const initialLocale =
    typeof window !== 'undefined' ? readStoredOrHostLocale() : 'zh-CN'
  activeLocale = initialLocale
  if (!initialized) {
    initialized = true
    await initI18n({
      defaultNS: 'common',
      lng: initialLocale,
      resources: {
        'zh-CN': {},
        'en-US': {},
      },
    })
  }
  for (const lng of SUPPORTED_LOCALES) {
    const namespaces = boduCatalogs[lng]
    for (const [ns, entries] of Object.entries(namespaces)) {
      if (i18next.isInitialized) {
        i18next.addResourceBundle(lng, ns, entries, true, true)
      }
    }
  }
  await changeLanguage(initialLocale)
  notifyLocaleListeners()
  void mergeRemoteTianshuBundle(initialLocale)
  return initialLocale
}

void ensureBoduI18nInitialized()

export async function mergeRemoteTianshuBundle(
  locale: BoduLocale,
  signal?: AbortSignal,
): Promise<void> {
  try {
    const payload = await fetchTianshuRuntimePages({
      locale,
      pageCodes: BODU_RUNTIME_PAGE_CODES,
      appCode: BODU_APP_CODE,
      signal,
    })
    if (!i18next.isInitialized) return
    let mergedAny = false
    for (const [pageCode, entries] of Object.entries(payload.pages)) {
      if (Object.keys(entries).length === 0) continue
      i18next.addResourceBundle(locale, pageCode, entries, true, true)
      if (pageCode === `${BODU_APP_CODE}.common`) {
        i18next.addResourceBundle(locale, 'common', entries, true, true)
      }
      mergedAny = true
    }
    if (!mergedAny && Object.keys(payload.elements).length > 0) {
      i18next.addResourceBundle(locale, 'common', payload.elements, true, true)
      mergedAny = true
    }
    if (mergedAny) {
      runtimeOverlayRevision += 1
      i18next.emit('loaded', { [locale]: true })
      notifyLocaleListeners()
    }
  } catch {
    // Non-blocking remote Tianshu bundle merge: silently keep built-in catalog when offline
  }
}

export function resetRemoteBundleCacheForTest(): void {
  runtimePagesCache.clear()
  inflightRuntimePages.clear()
  runtimeOverlayRevision = 0
}

export async function applyLocaleEverywhere(
  next: BoduLocale,
  persistAndDispatch = true,
): Promise<void> {
  const normalized = normalizeBoduLocale(next)
  activeLocale = normalized
  if (persistAndDispatch) {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized)
    } catch {
      // Ignore storage access errors
    }
    try {
      document.documentElement.lang = normalized
      window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, { detail: normalized }))
    } catch {
      // Ignore DOM event errors
    }
    try {
      if (window.parent && window.parent !== window) {
        window.parent.localStorage.setItem(LOCALE_STORAGE_KEY, normalized)
        window.parent.dispatchEvent(
          new CustomEvent(LOCALE_CHANGE_EVENT, { detail: normalized }),
        )
      }
    } catch {
      // Ignore cross-origin parent restrictions
    }
  } else {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized)
      document.documentElement.lang = normalized
    } catch {
      // Ignore storage restrictions
    }
  }
  if (i18next.isInitialized) {
    await changeLanguage(normalized)
  }
  notifyLocaleListeners()
  void mergeRemoteTianshuBundle(normalized)
}

export function applyStoredLocale(next: BoduLocale): void {
  void applyLocaleEverywhere(next, true)
}

let bridgeConsumers = 0
let bridgeCleanup: (() => void) | undefined

function attachGlobalLocaleBridge(): () => void {
  bridgeConsumers += 1
  if (bridgeConsumers === 1) {
    const initial = readStoredOrHostLocale()
    if (initial !== activeLocale) {
      void applyLocaleEverywhere(initial, false)
    } else {
      if (i18next.isInitialized && i18next.language !== activeLocale) {
        void changeLanguage(activeLocale)
      }
      void mergeRemoteTianshuBundle(activeLocale)
    }

    const handleStorage = (ev: StorageEvent) => {
      if (!ev.key || ev.key === LOCALE_STORAGE_KEY) {
        const next = readStoredOrHostLocale()
        void applyLocaleEverywhere(next, false)
      }
    }
    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<unknown>).detail
      const next = detail ? normalizeBoduLocale(detail) : readStoredOrHostLocale()
      if (next !== activeLocale) {
        void applyLocaleEverywhere(next, false)
      }
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener(LOCALE_CHANGE_EVENT, handleCustom)

    let removeParentListener: (() => void) | undefined
    try {
      if (window.parent && window.parent !== window) {
        const parentWin = window.parent
        parentWin.addEventListener(LOCALE_CHANGE_EVENT, handleCustom)
        removeParentListener = () =>
          parentWin.removeEventListener(LOCALE_CHANGE_EVENT, handleCustom)
      }
    } catch {
      // Ignore cross-origin parent
    }

    const host = getPortalLocaleHost()
    const disconnectHost = host?.connect?.({
      locale: activeLocale,
      locales: SUPPORTED_LOCALES,
      changeLocale: async (incoming: string) => {
        const normalized = normalizeBoduLocale(incoming)
        await applyLocaleEverywhere(normalized, false)
        return true
      },
    })

    bridgeCleanup = () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleCustom)
      removeParentListener?.()
      disconnectHost?.()
    }
  }

  return () => {
    bridgeConsumers = Math.max(0, bridgeConsumers - 1)
    if (bridgeConsumers === 0) {
      bridgeCleanup?.()
      bridgeCleanup = undefined
    }
  }
}

export function useBoduLocale() {
  const snapshotKey = useSyncExternalStore(
    subscribeLocaleStore,
    getLocaleSnapshotKey,
    getLocaleSnapshotKey,
  )
  const locale = (snapshotKey.split(':')[0] || activeLocale) as BoduLocale

  useEffect(() => attachGlobalLocaleBridge(), [])

  const setLocale = useCallback((next: BoduLocale) => {
    void applyLocaleEverywhere(next, true)
  }, [])

  const toggleLocale = useCallback(() => {
    const next: BoduLocale = activeLocale === 'en-US' ? 'zh-CN' : 'en-US'
    void applyLocaleEverywhere(next, true)
  }, [])

  return {
    locale,
    isEn: locale === 'en-US',
    setLocale,
    toggleLocale,
  }
}

export function useBoduPageI18n(pageCodes: readonly string[] = BODU_RUNTIME_PAGE_CODES) {
  const { locale, isEn, setLocale, toggleLocale } = useBoduLocale()
  const codesKey = pageCodes.join(',')
  const [elements, setElements] = useState<Readonly<Record<string, string>>>({})

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const codes = codesKey.split(',').filter(Boolean)
    void fetchTianshuRuntimePages({
      locale,
      pageCodes: codes,
      appCode: BODU_APP_CODE,
      signal: controller.signal,
    })
      .then((payload) => {
        if (active) setElements(payload.elements)
      })
      .catch(() => {
        if (active) setElements({})
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [locale, codesKey])

  const t = useCallback(
    (key: string, fallbackText?: string): string => elements[key] ?? fallbackText ?? key,
    [elements],
  )

  return useMemo(
    () => ({ locale, isEn, setLocale, toggleLocale, elements, t }),
    [locale, isEn, setLocale, toggleLocale, elements, t],
  )
}
