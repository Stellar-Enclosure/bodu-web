import { changeLanguage, initI18n } from '@stellar-enclosure/stellar-enclosure-web-shared'
import i18next from 'i18next'
import { useCallback, useEffect, useState } from 'react'
import { boduCatalogs, type BoduLocale } from './catalogs'

export type { BoduLocale }

export const LOCALE_STORAGE_KEY = 'stellar.portal.tianshu.locale'
export const LOCALE_CHANGE_EVENT = 'stellar:locale-change'
export const SUPPORTED_LOCALES: readonly BoduLocale[] = ['zh-CN', 'en-US']

export interface TianshuLocaleHost {
  readonly getPreferredLocale?: () => string | undefined
  readonly connect?: (options: {
    locale: string
    locales: readonly string[]
    changeLocale: (locale: string) => Promise<boolean>
  }) => () => void
}

export function normalizeBoduLocale(raw: unknown): BoduLocale {
  return typeof raw === 'string' && raw.trim().toLowerCase().startsWith('en')
    ? 'en-US'
    : 'zh-CN'
}

export function getPortalLocaleHost(): TianshuLocaleHost | undefined {
  if (typeof window === 'undefined') return undefined
  return window.$wujie?.props?.tianshuLocaleHost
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
const localeListeners = new Set<(next: BoduLocale) => void>()

export function readActiveLocale(): BoduLocale {
  return activeLocale
}

function broadcastActiveLocale(next: BoduLocale): void {
  activeLocale = next
  for (const listener of localeListeners) {
    listener(next)
  }
}

let initialized = false
const loadedRemoteBundles = new Set<string>()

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
  broadcastActiveLocale(initialLocale)
  void mergeRemoteTianshuBundle(initialLocale)
  return initialLocale
}

void ensureBoduI18nInitialized()

function isStringRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
}

export async function mergeRemoteTianshuBundle(
  locale: BoduLocale,
  signal?: AbortSignal,
): Promise<void> {
  if (typeof globalThis.fetch !== 'function') return
  if (loadedRemoteBundles.has(locale)) return
  try {
    const resp = await globalThis.fetch(
      `/tianshu/api/v1/tianshu/i18n/public/bundle?locale=${encodeURIComponent(locale)}`,
      {
        headers: {
          Accept: 'application/json',
          'Accept-Language': locale,
        },
        signal,
      },
    )
    if (!resp.ok) return
    const payload: unknown = await resp.json()
    if (!isStringRecord(payload)) return

    const candidate = isStringRecord(payload.data) ? payload.data : payload
    const namespacesNode = isStringRecord(candidate.namespaces)
      ? candidate.namespaces
      : isStringRecord(candidate.messages)
        ? candidate.messages
        : candidate

    const knownNamespaces = Object.keys(boduCatalogs[locale])
    let mergedAny = false

    for (const [key, val] of Object.entries(namespacesNode)) {
      if (knownNamespaces.includes(key) && isStringRecord(val)) {
        const cleanEntries: Record<string, string> = {}
        for (const [entryKey, entryVal] of Object.entries(val)) {
          if (typeof entryVal === 'string' && entryVal.trim()) {
            cleanEntries[entryKey] = entryVal
          }
        }
        if (Object.keys(cleanEntries).length > 0 && i18next.isInitialized) {
          i18next.addResourceBundle(locale, key, cleanEntries, true, true)
          mergedAny = true
        }
      }
    }
    if (mergedAny) {
      loadedRemoteBundles.add(locale)
      await changeLanguage(locale)
    }
  } catch {
    // Non-blocking remote Tianshu bundle merge: silently keep built-in catalog when offline
  }
}

export function resetRemoteBundleCacheForTest(): void {
  loadedRemoteBundles.clear()
}

export async function applyLocaleEverywhere(
  next: BoduLocale,
  persistAndDispatch = true,
): Promise<void> {
  activeLocale = next
  if (persistAndDispatch) {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // Ignore storage access errors
    }
    try {
      document.documentElement.lang = next
      window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, { detail: next }))
    } catch {
      // Ignore DOM event errors
    }
    try {
      if (window.parent && window.parent !== window) {
        window.parent.localStorage.setItem(LOCALE_STORAGE_KEY, next)
        window.parent.dispatchEvent(
          new CustomEvent(LOCALE_CHANGE_EVENT, { detail: next }),
        )
      }
    } catch {
      // Ignore cross-origin parent restrictions
    }
  } else {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
      document.documentElement.lang = next
    } catch {
      // Ignore storage restrictions
    }
  }
  await changeLanguage(next)
  broadcastActiveLocale(next)
  void mergeRemoteTianshuBundle(next)
}

export function applyStoredLocale(next: BoduLocale): void {
  void applyLocaleEverywhere(next, true)
}

export function useBoduLocale() {
  const [locale, setLocaleState] = useState<BoduLocale>(() => activeLocale)

  useEffect(() => {
    const listener = (next: BoduLocale) => {
      setLocaleState(next)
    }
    localeListeners.add(listener)

    void changeLanguage(activeLocale)
    void mergeRemoteTianshuBundle(activeLocale)

    const handleStorage = () => {
      const next = readStoredOrHostLocale()
      void applyLocaleEverywhere(next, false)
    }
    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<unknown>).detail
      const next =
        typeof detail === 'string'
          ? normalizeBoduLocale(detail)
          : isStringRecord(detail) && typeof detail.locale === 'string'
            ? normalizeBoduLocale(detail.locale)
            : readStoredOrHostLocale()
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

    return () => {
      localeListeners.delete(listener)
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleCustom)
      removeParentListener?.()
      disconnectHost?.()
    }
  }, [])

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
