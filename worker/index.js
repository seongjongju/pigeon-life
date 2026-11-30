// Pigeon Life push API for Cloudflare Workers.
// server/index.js는 로컬 개발용으로 유지하고, 운영 푸시만 이 Worker가 담당한다.

const CLIENT_PREFIX = 'client:'
const DEFAULT_ALLOWED_ORIGINS = [
  'https://pigeon-life.pages.dev',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:5199',
]
const STAT_KEYS = ['hunger', 'mood', 'cleanliness']
const NOTIFICATION_BODIES = {
  hunger: '주인님 배고파요~',
  mood: '주인님 보고싶어요~',
  cleanliness: '목욕 준비중...',
}
const NOTIFICATION_THRESHOLD = 60
const STAT_DECAY_MS = 60000
const STAT_DECAY = 2
const OFFLINE_DECAY_LIMIT_MS = 24 * 60 * 60 * 1000
const RETRY_MS = 60000
const VAPID_EXPIRATION_SECONDS = 12 * 60 * 60
const PUSH_TTL_SECONDS = 3600
const RECORD_SIZE = 4096
const MAX_BODY_BYTES = 64 * 1024

const encoder = new TextEncoder()

export function concatBytes(...arrays) {
  const total = arrays.reduce((sum, array) => sum + array.length, 0)
  const result = new Uint8Array(total)
  let offset = 0
  for (const array of arrays) {
    result.set(array, offset)
    offset += array.length
  }
  return result
}

export function base64UrlEncode(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function base64UrlDecode(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(base64 + padding)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function hmacSha256(key, data) {
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, data))
}

async function hkdfExpand(prk, info, length) {
  const output = []
  let block = new Uint8Array(0)
  for (let counter = 1; output.length < length; counter += 1) {
    block = await hmacSha256(prk, concatBytes(block, info, new Uint8Array([counter])))
    output.push(...block)
  }
  return Uint8Array.from(output.slice(0, length))
}

export function rawPublicKeyToJwk(publicKey) {
  const raw = base64UrlDecode(publicKey)
  if (raw.length !== 65 || raw[0] !== 4) throw new Error('Invalid VAPID public key')
  return {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(raw.slice(1, 33)),
    y: base64UrlEncode(raw.slice(33, 65)),
  }
}

export function rawPrivateKeyToJwk(privateKey, publicKey) {
  const jwk = rawPublicKeyToJwk(publicKey)
  const raw = base64UrlDecode(privateKey)
  if (raw.length !== 32) throw new Error('Invalid VAPID private key')
  return { ...jwk, d: base64UrlEncode(raw) }
}

function derInteger(bytes) {
  let start = 0
  while (start < bytes.length - 1 && bytes[start] === 0) start += 1
  let value = bytes.slice(start)
  if (value[0] & 0x80) value = concatBytes(new Uint8Array([0]), value)
  return concatBytes(new Uint8Array([0x02, value.length]), value)
}

export function rawSignatureToDer(raw) {
  if (raw.length !== 64) throw new Error('Invalid ECDSA signature length')
  const r = derInteger(raw.slice(0, 32))
  const s = derInteger(raw.slice(32, 64))
  return concatBytes(new Uint8Array([0x30, r.length + s.length]), r, s)
}

export async function createVapidAuthorization(endpoint, env, now = Date.now()) {
  const publicKey = env.VAPID_PUBLIC_KEY
  const privateKey = env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) throw new Error('VAPID keys are not configured')

  const subject = env.VAPID_SUBJECT || 'mailto:pigeon-life@example.com'
  const audience = new URL(endpoint).origin
  const expiration = Math.floor(now / 1000) + VAPID_EXPIRATION_SECONDS
  const header = base64UrlEncode(
    encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })),
  )
  const payload = base64UrlEncode(
    encoder.encode(
      JSON.stringify({ aud: audience, exp: expiration, sub: subject }),
    ),
  )
  const signingInput = `${header}.${payload}`

  const key = await crypto.subtle.importKey(
    'jwk',
    rawPrivateKeyToJwk(privateKey, publicKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      encoder.encode(signingInput),
    ),
  )
  return `vapid t=${signingInput}.${base64UrlEncode(rawSignatureToDer(signature))}, k=${publicKey}`
}

export async function encryptPayload(subscription, payload) {
  const userPublicKey = base64UrlDecode(subscription.keys.p256dh)
  const authSecret = base64UrlDecode(subscription.keys.auth)
  if (userPublicKey.length !== 65 || userPublicKey[0] !== 4) {
    throw new Error('Invalid p256dh key')
  }
  if (authSecret.length < 16) throw new Error('Invalid auth secret')

  const ephemeral = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )
  const ephemeralPublicKey = new Uint8Array(
    await crypto.subtle.exportKey('raw', ephemeral.publicKey),
  )
  const userKey = await crypto.subtle.importKey(
    'raw',
    userPublicKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: userKey }, ephemeral.privateKey, 256),
  )

  const keyInfo = concatBytes(
    encoder.encode('WebPush: info\0'),
    userPublicKey,
    ephemeralPublicKey,
  )
  const inputKey = await hkdfExpand(await hmacSha256(authSecret, sharedSecret), keyInfo, 32)

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmacSha256(salt, inputKey)
  const contentKey = await hkdfExpand(
    prk,
    encoder.encode('Content-Encoding: aes128gcm\0'),
    16,
  )
  const nonce = await hkdfExpand(prk, encoder.encode('Content-Encoding: nonce\0'), 12)

  const aesKey = await crypto.subtle.importKey('raw', contentKey, { name: 'AES-GCM' }, false, [
    'encrypt',
  ])
  const plaintext = concatBytes(encoder.encode(payload), new Uint8Array([2]))
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext),
  )

  const recordSize = new Uint8Array(4)
  new DataView(recordSize.buffer).setUint32(0, RECORD_SIZE, false)
  return concatBytes(
    salt,
    recordSize,
    new Uint8Array([ephemeralPublicKey.length]),
    ephemeralPublicKey,
    ciphertext,
  )
}

export async function sendPushSubscription(subscription, payload, env, now = Date.now()) {
  const authorization = await createVapidAuthorization(subscription.endpoint, env, now)
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: String(PUSH_TTL_SECONDS),
      Urgency: 'high',
    },
    body: await encryptPayload(subscription, payload),
  })
  if (!response.ok) {
    const error = new Error(`Push service responded with ${response.status}`)
    error.statusCode = response.status
    throw error
  }
}

function clientKey(id) {
  return `${CLIENT_PREFIX}${id}`
}

export async function listClients(env) {
  const clients = []
  let cursor
  do {
    const page = await env.PIGEON_PUSH.list({ prefix: CLIENT_PREFIX, cursor, limit: 1000 })
    for (const key of page.keys) {
      const raw = await env.PIGEON_PUSH.get(key.name)
      if (!raw) continue
      try {
        const client = JSON.parse(raw)
        client.id = key.name.slice(CLIENT_PREFIX.length)
        clients.push(client)
      } catch {
        // 손상된 항목은 무시한다.
      }
    }
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return clients
}

async function putClient(env, client) {
  await env.PIGEON_PUSH.put(clientKey(client.id), JSON.stringify(client))
}

async function deleteClient(env, id) {
  await env.PIGEON_PUSH.delete(clientKey(id))
}

function clampStat(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(100, Math.max(0, value))
}

function normalizeStats(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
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

function currentStats(client, now) {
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

export async function checkClient(client, env, now = Date.now()) {
  if (!isValidSubscription(client.subscription)) return { changed: false }
  const stats = currentStats(client, now)
  client.notified ??= {}
  client.lastAttempt ??= {}
  let changed = false

  for (const key of STAT_KEYS) {
    if (stats[key] > NOTIFICATION_THRESHOLD) {
      if (client.notified[key] || client.lastAttempt[key]) {
        client.notified[key] = false
        delete client.lastAttempt[key]
        changed = true
      }
      continue
    }
    if (client.notified[key]) continue
    const previousAttempt = client.lastAttempt[key] ?? 0
    if (now - previousAttempt < RETRY_MS) continue

    client.lastAttempt[key] = now
    changed = true
    const payload = JSON.stringify({
      title: 'Pigeon Life',
      body: NOTIFICATION_BODIES[key],
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: `pigeon-life-${key}`,
      data: { url: '/' },
    })

    try {
      await sendPushSubscription(client.subscription, payload, env, now)
      client.notified[key] = true
    } catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        await deleteClient(env, client.id)
        return { changed: false, deleted: true }
      }
      console.error(`[push] ${key} 전송 실패:`, error?.message ?? error)
    }
  }
  return { changed }
}

function corsHeaders(origin) {
  if (!origin) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    Vary: 'Origin',
  }
}

function json(body, status = 200, origin = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(origin),
    },
  })
}

function getCors(request, env) {
  const origin = request.headers.get('Origin')
  if (!origin) return { ok: true, origin: null }
  const allowed = env.PUSH_ALLOWED_ORIGINS
    ? env.PUSH_ALLOWED_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS
  return { ok: allowed.includes(origin), origin }
}

async function readJson(request) {
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) throw new Error('body too large')
  if (!text) return {}
  const value = JSON.parse(text)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid JSON')
  return value
}

async function checkAndPersist(client, env, ctx, now) {
  ctx.waitUntil(
    (async () => {
      const result = await checkClient(client, env, now)
      if (result.deleted || !result.changed) return
      await putClient(env, client)
    })(),
  )
}

async function runScheduled(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return
  const clients = await listClients(env)
  await Promise.all(
    clients.map(async (client) => {
      const result = await checkClient(client, env, Date.now())
      if (result.deleted || !result.changed) return
      await putClient(env, client)
    }),
  )
}

export default {
  async fetch(request, env, ctx) {
    const cors = getCors(request, env)
    if (!cors.ok) return json({ error: 'Origin not allowed' }, 403)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(cors.origin) })
    }

    const url = new URL(request.url)
    const path = url.pathname

    if (request.method === 'GET' && path === '/api/health') {
      const clients = await listClients(env)
      return json({ ok: true, clients: clients.length }, 200, cors.origin)
    }

    if (request.method === 'GET' && path === '/api/vapid-public-key') {
      if (!env.VAPID_PUBLIC_KEY) {
        return json({ error: 'VAPID keys are not configured' }, 500, cors.origin)
      }
      return json({ publicKey: env.VAPID_PUBLIC_KEY }, 200, cors.origin)
    }

    if (request.method === 'POST' && path === '/api/subscribe') {
      let body
      try {
        body = await readJson(request)
      } catch {
        return json({ error: 'Invalid request body' }, 400, cors.origin)
      }
      if (!isValidSubscription(body.subscription)) {
        return json({ error: 'Invalid push subscription' }, 400, cors.origin)
      }
      const stats = normalizeStats(body.stats)
      if (!stats) return json({ error: 'Invalid stats' }, 400, cors.origin)

      const id = crypto.randomUUID()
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
      const existing = await listClients(env)
      await Promise.all(
        existing
          .filter((item) => item.id !== id && item.subscription?.endpoint === client.subscription.endpoint)
          .map((item) => deleteClient(env, item.id)),
      )
      await putClient(env, client)
      await checkAndPersist(client, env, ctx, now)
      return json({ clientId: id }, 200, cors.origin)
    }

    if (request.method === 'POST' && path === '/api/state') {
      let body
      try {
        body = await readJson(request)
      } catch {
        return json({ error: 'Invalid request body' }, 400, cors.origin)
      }
      const raw = typeof body.clientId === 'string' ? await env.PIGEON_PUSH.get(clientKey(body.clientId)) : null
      if (!raw) return json({ error: 'Unknown client' }, 404, cors.origin)

      const stats = normalizeStats(body.stats)
      if (!stats) return json({ error: 'Invalid stats' }, 400, cors.origin)

      let client
      try {
        client = JSON.parse(raw)
      } catch {
        return json({ error: 'Unknown client' }, 404, cors.origin)
      }
      client.id = body.clientId
      client.stats = stats
      client.savedAt = Date.now()
      client.updatedAt = client.savedAt
      client.notified ??= {}
      client.lastAttempt ??= {}
      for (const key of STAT_KEYS) {
        if (stats[key] > NOTIFICATION_THRESHOLD) {
          client.notified[key] = false
          delete client.lastAttempt[key]
        }
      }
      await putClient(env, client)
      await checkAndPersist(client, env, ctx, Date.now())
      return json({ ok: true }, 200, cors.origin)
    }

    if (request.method === 'DELETE' && path === '/api/subscribe') {
      let body
      try {
        body = await readJson(request)
      } catch {
        return json({ error: 'Invalid request body' }, 400, cors.origin)
      }
      if (typeof body.clientId === 'string') await deleteClient(env, body.clientId)
      return json({ ok: true }, 200, cors.origin)
    }

    return json({ error: 'Not found' }, 404, cors.origin)
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runScheduled(env))
  },
}
