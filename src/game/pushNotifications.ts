import type { PigeonStats } from './gameSave'

export type PushStatus = 'unsupported' | 'idle' | 'enabled' | 'denied' | 'error'

export type PushResult = {
  status: PushStatus
  message: string
}

const CLIENT_ID_KEY = 'pigeon-life-push-client'
const API_BASE = (import.meta.env.VITE_PUSH_API_BASE ?? '/api').replace(/\/$/, '')

function apiUrl(path: string) {
  return `${API_BASE}${path}`
}

function isSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

function getClientId() {
  try {
    return window.localStorage.getItem(CLIENT_ID_KEY)
  } catch {
    return null
  }
}

function setClientId(id: string) {
  try {
    window.localStorage.setItem(CLIENT_ID_KEY, id)
  } catch {
    // 저장 실패 시에도 현재 세션의 알림은 동작할 수 있다.
  }
}

function clearClientId() {
  try {
    window.localStorage.removeItem(CLIENT_ID_KEY)
  } catch {
    // 저장소를 사용할 수 없으면 무시한다.
  }
}

export function getInitialPushStatus(): PushStatus {
  if (!isSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission === 'granted' && getClientId()) return 'enabled'
  return 'idle'
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null

export function registerServiceWorker() {
  if (!isSupported()) return Promise.resolve(null)
  if (!registrationPromise) {
    registrationPromise = navigator.serviceWorker.register('/sw.js').catch(() => {
      registrationPromise = null
      return null
    })
  }
  return registrationPromise
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = `${base64String}${padding}`.replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

async function requestJson<T>(url: string, options: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as T
}

export async function enablePushNotifications(stats: PigeonStats): Promise<PushResult> {
  if (!isSupported()) {
    return {
      status: 'unsupported',
      message: '이 브라우저는 웹 알림을 지원하지 않습니다.',
    }
  }

  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      return {
        status: 'denied',
        message: '브라우저 알림을 허용하지 않으면 알림을 받을 수 없습니다.',
      }
    }

    const registration = await registerServiceWorker()
    if (!registration) throw new Error('service worker registration failed')

    const { publicKey } = await requestJson<{ publicKey: string }>(
      apiUrl('/vapid-public-key'),
      { method: 'GET' },
    )
    if (!publicKey) throw new Error('missing VAPID public key')

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
    const { clientId } = await requestJson<{ clientId: string }>(apiUrl('/subscribe'), {
      method: 'POST',
      body: JSON.stringify({ subscription, stats }),
    })
    setClientId(clientId)

    return { status: 'enabled', message: '알림을 켰습니다.' }
  } catch {
    return {
      status: 'error',
      message: '알림을 켜지 못했습니다. 푸시 서버 실행 상태를 확인해 주세요.',
    }
  }
}

export async function disablePushNotifications(): Promise<PushResult> {
  const clientId = getClientId()

  try {
    if (clientId) {
      await requestJson(apiUrl('/subscribe'), {
        method: 'DELETE',
        body: JSON.stringify({ clientId }),
      })
    }
    const registration = await navigator.serviceWorker?.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    await subscription?.unsubscribe()
  } catch {
    // 서버가 꺼져 있어도 로컬 구독은 해제한다.
  }

  clearClientId()
  return { status: 'idle', message: '알림을 껐습니다.' }
}

export async function syncPushState(stats: PigeonStats): Promise<void> {
  const clientId = getClientId()
  if (!clientId || !isSupported()) return

  try {
    const response = await fetch(apiUrl('/state'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, stats }),
      keepalive: true,
    })
    if (response.status === 404 || response.status === 410) clearClientId()
  } catch {
    // 오프라인 중 상태 전송 실패는 게임 진행을 막지 않는다.
  }
}
