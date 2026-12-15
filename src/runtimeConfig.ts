import type {
  PublicOAuthRegistration,
  WorkbenchHost,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import type { TianshuLocaleHost } from './i18n/locale'

export interface BoduRegistration extends PublicOAuthRegistration {
  readonly embeddedPopupRedirectUri?: string
}

export interface BoduOAuthConfig {
  readonly webOrigin: string
  readonly embeddedOrigin?: string
  readonly resource: string
  readonly apiBaseUrl: string
  readonly activeResource: string
  readonly registrations: readonly BoduRegistration[]
}

declare global {
  interface Window {
    __STELLAR_CONFIG__?: {
      readonly oauthConfig?: BoduOAuthConfig | string
      readonly apiBaseUrl?: string
      readonly permissionEnvironment?: string
      readonly permissionNamespace?: string
    }
    __POWERED_BY_WUJIE__?: boolean
    __WUJIE_MOUNT?: () => void
    __WUJIE_UNMOUNT?: () => void
    __WUJIE?: { mount?: () => void }
    $wujie?: {
      props?: {
        embedded?: boolean
        workbenchHost?: WorkbenchHost
        tianshuLocaleHost?: TianshuLocaleHost
      }
    }
  }
}

export function readRuntimeOAuthConfig(): BoduOAuthConfig | undefined {
  const configured = window.__STELLAR_CONFIG__?.oauthConfig
  if (!configured) return undefined
  if (typeof configured === 'string') {
    const trimmed = configured.trim()
    if (!trimmed) return undefined
    return JSON.parse(trimmed) as BoduOAuthConfig
  }
  return configured
}

export function readBoduApiPrefix(): string {
  const oauth = readRuntimeOAuthConfig()
  if (oauth?.apiBaseUrl) {
    return oauth.apiBaseUrl.replace(/\/$/, '')
  }
  const explicit = window.__STELLAR_CONFIG__?.apiBaseUrl
  if (explicit) {
    return explicit.replace(/\/$/, '')
  }
  const base = (import.meta.env.BASE_URL || '/bodu/').replace(/\/$/, '')
  return base || '/bodu'
}
