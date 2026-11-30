import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
} from 'web-push'

const PORT = Number(process.env.PORT ?? 8787)
const DATA_FILE =
  process.env.PUSH_DATA_FILE ?? join(process.cwd(), 'server', 'data', 'push-state.json')
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? 'mailto:pigeon-life@example.com'
const ENV_VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY
const ENV_VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY
const ALLOWED_ORIGINS = new Set(
  (
    process.env.PUSH_ALLOWED_ORIGINS ??
    'https://pigeon-life.pages.dev,http://localhost:5173,http://localhost:4173,http://localhost:5199'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)
const CHECK_MS = 10000
const STAT_DECAY_MS = 60000
const STAT_DECAY = 2
const OFFLINE_DECAY_LIMIT_MS = 24 * 60 * 60 * 1000
const NOTIFICATION_THRESHOLD = 60
const RETRY_MS = 60000

const NOTIFICATION_BODIES = {
  hunger: '주인님 배고파요~',
  mood: '주인님 보고싶어요~',
  cleanliness: '목욕 준비중...',
}
const STAT_KEYS = Object.keys(NOTIFICATION_BODIES)

function emptyState() {
  return { vapid: null, clients: {} }
}

function loadState() {
  if (!existsSync(DATA_FILE)) return emptyState()
  try {
    const parsed = JSON.parse(readFileSync(DATA_FILE, 'utf8'))
    if (!parsed || typeof parsed !== 'object') return emptyState()
    return {
      vapid: parsed.vapid ?? null,
      clients: parsed.clients && typeof parsed.clients === 'object' ? parsed.clients : {},
    }
  } catch {
    return emptyState()
  }
}

let state = loadState()
let saveTimer = null

function persistState() {
  mkdirSync(dirname(DATA_FILE), { recursive: true })
  const temporary = `${DATA_FILE}.tmp`
  writeFileSync(temporary, JSON.stringify(state, null, 2), 'utf8')
  renameSync(temporary, DATA_FILE)
}

function schedulePersist() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    persistState()
  }, 200)
}

function ensureVapid() {
  if (ENV_VAPID_PUBLIC_KEY && ENV_VAPID_PRIVATE_KEY) {
    if (state.vapid) {
      state.vapid = null
      schedulePersist()
    }
    const vapid = {
      publicKey: ENV_VAPID_PUBLIC_KEY,
      privateKey: ENV_VAPID_PRIVATE_KEY,
      subject: VAPID_SUBJECT,
    }
    setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
    return vapid
  }

  if (
    !state.vapid ||
    typeof state.vapid.publicKey !== 'string' ||
    typeof state.vapid.privateKey !== 'string'
  ) {
    state.vapid = {
      ...generateVAPIDKeys(),
      subject: VAPID_SUBJECT,
    }
    schedulePersist()
  }
  setVapidDetails(
    state.vapid.subject || VAPID_SUBJECT,
    state.vapid.publicKey,
    state.vapid.privateKey,
  )
  return state.vapid
}

function clampStat(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(100, Math.max(0, value))
}

function normalizeStats(value) {
  if (!value || typeof value !== 'object') return null
  const stats = {}
  for (const key of STAT_KEYS) {
    const stat = clampStat(value[key])
    if (stat === null) return null
    stats[key] = stat
  }
  return stats
}

function isValidSubscription(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.endpoint === 'string' &&
      value.keys &&
      typeof value.keys.p256dh === 'string' &&
      typeof value.keys.auth === 'string',
  )
}

function currentStats(client, now = Date.now()) {
  const elapsed = Math.min(
    OFFLINE_DECAY_LIMIT_MS,
    Math.max(0, now - Number(client.savedAt ?? now)),
  )
  const decay = Math.floor(elapsed / STAT_DECAY_MS) * STAT_DECAY
  const result = {}
  for (const key of STAT_KEYS) {
    result[key] = Math.max(0, Number(client.stats?.[key] ?? 0) - decay)
  }
  return result
}

function resetNotificationsAboveThreshold(client, stats) {
  for (const key of STAT_KEYS) {
    if (stats[key] > NOTIFICATION_THRESHOLD) {
      client.notified[key] = false
      if (client.lastAttempt) delete client.lastAttempt[key]
    }
  }
}

async function checkClient(client, now = Date.now()) {
  if (!isValidSubscription(client.subscription)) return
  const stats = currentStats(client, now)
  client.notified ??= {}
  client.lastAttempt ??= {}

  await Promise.all(
    STAT_KEYS.map(async (key) => {
      if (stats[key] > NOTIFICATION_THRESHOLD) {
        client.notified[key] = false
        delete client.lastAttempt[key]
        return
      }
      if (client.notified[key]) return
      const previousAttempt = client.lastAttempt[key] ?? 0
      if (now - previousAttempt < RETRY_MS) return

      client.lastAttempt[key] = now
      const payload = JSON.stringify({
        title: 'Pigeon Life',
        body: NOTIFICATION_BODIES[key],
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: `pigeon-life-${key}`,
        data: { url: '/' },
      })

      try {
        await sendNotification(client.subscription, payload, {
          TTL: 3600,
          urgency: 'high',
        })
        client.notified[key] = true
        schedulePersist()
      } catch (error) {
        const status = error?.statusCode
        if (status === 404 || status === 410) {
          delete state.clients[client.id]
          schedulePersist()
          return
        }
        console.error(`[push] ${key} 전송 실패:`, error?.message ?? error)
      }
    }),
  )
}

function json(res, status, body) {
  const data = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  })
  res.end(data)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 64 * 1024) {
        reject(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {})
      } catch {
        reject(new Error('invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

function removeDuplicateSubscriptions(endpoint, keepId) {
  for (const [id, client] of Object.entries(state.clients)) {
    if (id !== keepId && client.subscription?.endpoint === endpoint) {
      delete state.clients[id]
    }
  }
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    json(res, 403, { error: 'Origin not allowed' })
    return
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Headers', 'content-type')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
    res.setHeader('Vary', 'Origin')
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)

  if (req.method === 'GET' && url.pathname === '/api/health') {
    json(res, 200, { ok: true, clients: Object.keys(state.clients).length })
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/vapid-public-key') {
    json(res, 200, { publicKey: ensureVapid().publicKey })
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/subscribe') {
    let body
    try {
      body = await readBody(req)
    } catch {
      json(res, 400, { error: 'Invalid request body' })
      return
    }
    if (!isValidSubscription(body.subscription)) {
      json(res, 400, { error: 'Invalid push subscription' })
      return
    }
    const stats = normalizeStats(body.stats)
    if (!stats) {
      json(res, 400, { error: 'Invalid stats' })
      return
    }

    const id = randomUUID()
    const now = Date.now()
    const client = {
      id,
      subscription: body.subscription,
      stats,
      savedAt: now,
      notified: { hunger: false, mood: false, cleanliness: false },
      lastAttempt: {},
      createdAt: now,
      updatedAt: now,
    }
    removeDuplicateSubscriptions(client.subscription.endpoint, id)
    state.clients[id] = client
    schedulePersist()
    json(res, 200, { clientId: id })
    await checkClient(client, now)
    return
  }

  if (req.method === 'POST' && url.pathname === '/api/state') {
    let body
    try {
      body = await readBody(req)
    } catch {
      json(res, 400, { error: 'Invalid request body' })
      return
    }
    const client = state.clients[body.clientId]
    if (!client) {
      json(res, 404, { error: 'Unknown client' })
      return
    }
    const stats = normalizeStats(body.stats)
    if (!stats) {
      json(res, 400, { error: 'Invalid stats' })
      return
    }

    client.stats = stats
    client.savedAt = Date.now()
    client.updatedAt = client.savedAt
    client.notified ??= {}
    client.lastAttempt ??= {}
    resetNotificationsAboveThreshold(client, stats)
    schedulePersist()
    json(res, 200, { ok: true })
    await checkClient(client)
    return
  }

  if (req.method === 'DELETE' && url.pathname === '/api/subscribe') {
    let body
    try {
      body = await readBody(req)
    } catch {
      json(res, 400, { error: 'Invalid request body' })
      return
    }
    if (body.clientId && state.clients[body.clientId]) {
      delete state.clients[body.clientId]
      schedulePersist()
    }
    json(res, 200, { ok: true })
    return
  }

  json(res, 404, { error: 'Not found' })
})

ensureVapid()

const checkTimer = setInterval(() => {
  const now = Date.now()
  for (const client of Object.values(state.clients)) {
    void checkClient(client, now)
  }
}, CHECK_MS)

function shutdown() {
  clearInterval(checkTimer)
  if (saveTimer) clearTimeout(saveTimer)
  persistState()
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

server.listen(PORT, () => {
  console.log(`Pigeon Life push server listening on http://localhost:${PORT}`)
})
