import type { Environment } from './constants'

export interface PigeonStats {
  hunger: number
  mood: number
  cleanliness: number
}

export interface StoredPigeonStats extends PigeonStats {
  name: string
  lastPlayedAt: number
}

export interface StoredGameSave extends StoredPigeonStats {
  environment: Environment
}

export interface GameSave extends PigeonStats {
  version: number
  name: string
  environment: Environment
  lastPlayedAt: number
}

const DB_NAME = 'pigeon-life'
const DB_VERSION = 1
const STORE_NAME = 'game'
const SAVE_KEY = 'save'
export const SAVE_VERSION = 3
export const DEFAULT_PIGEON_NAME = '비둘기'
export const MAX_PIGEON_NAME_LENGTH = 12
const SAVE_LOAD_TIMEOUT_MS = 2000

// IndexedDB가 첫 생성/권한 문제로 응답하지 않아도 게임 시작을 막지 않는다.
function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(fallback), SAVE_LOAD_TIMEOUT_MS)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export function normalizePigeonName(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_PIGEON_NAME
  const trimmed = value.trim()
  const characters = Array.from(trimmed)
  if (!characters.length || characters.length > MAX_PIGEON_NAME_LENGTH) {
    return DEFAULT_PIGEON_NAME
  }
  return characters.join('')
}

let databasePromise: Promise<IDBDatabase> | null = null

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'))
      return
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'))
  })
}

function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDatabase()
    // 연결 실패 후 다음 시도에서 다시 열 수 있도록 캐시를 비운다.
    databasePromise.catch(() => {
      databasePromise = null
    })
  }
  return databasePromise
}

function readSave(): Promise<unknown> {
  return getDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readonly')
        const request = transaction.objectStore(STORE_NAME).get(SAVE_KEY)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () =>
          reject(request.error ?? new Error('Failed to read save data'))
      }),
  )
}

function writeSave(save: GameSave): Promise<void> {
  return getDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite')
        transaction.objectStore(STORE_NAME).put(save, SAVE_KEY)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('Failed to write save data'))
      }),
  )
}

function isValidStat(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

// 형식이 다르거나 손상된 저장 데이터는 기본 상태로 되돌린다.
// 버전 1(배경 저장 전)은 정원으로, 버전 2(이름 저장 전)는 기본 이름으로 이어서 사용한다.
function parseSave(value: unknown): StoredGameSave | null {
  if (typeof value !== 'object' || value === null) return null

  const save = value as Partial<GameSave>
  if (
    save.version !== 1 &&
    save.version !== 2 &&
    save.version !== SAVE_VERSION
  ) {
    return null
  }
  if (
    !isValidStat(save.hunger) ||
    !isValidStat(save.mood) ||
    !isValidStat(save.cleanliness) ||
    !isValidStat(save.lastPlayedAt)
  ) {
    return null
  }

  return {
    hunger: Math.min(100, Math.max(0, save.hunger)),
    mood: Math.min(100, Math.max(0, save.mood)),
    cleanliness: Math.min(100, Math.max(0, save.cleanliness)),
    name: normalizePigeonName(save.name),
    environment: save.environment === 'indoor' ? 'indoor' : 'garden',
    lastPlayedAt: save.lastPlayedAt,
  }
}

export async function loadGameSave(): Promise<StoredGameSave | null> {
  try {
    const value = await withTimeout(readSave(), undefined)
    return parseSave(value)
  } catch {
    return null
  }
}

export function saveGameSave(
  stats: PigeonStats & { environment: Environment; name: string },
): void {
  const save: GameSave = {
    version: SAVE_VERSION,
    hunger: stats.hunger,
    mood: stats.mood,
    cleanliness: stats.cleanliness,
    name: normalizePigeonName(stats.name),
    environment: stats.environment,
    lastPlayedAt: Date.now(),
  }
  writeSave(save).catch(() => {
    // 저장 실패는 게임 진행을 막지 않는다.
  })
}
