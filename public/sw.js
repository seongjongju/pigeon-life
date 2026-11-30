self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let payload = {}
  if (event.data) {
    try {
      payload = event.data.json()
    } catch {
      payload = { body: event.data.text() }
    }
  }

  const notificationOptions = {
    body: payload.body ?? '비둘기 상태를 확인해 주세요.',
    icon: payload.icon ?? '/icon-192.png',
    badge: payload.badge ?? '/icon-192.png',
    tag: payload.tag ?? 'pigeon-life',
    data: payload.data ?? { url: '/' },
  }

  event.waitUntil(
    self.registration.showNotification(payload.title ?? 'Pigeon Life', notificationOptions),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = event.notification.data?.url ?? '/'
  const targetUrl = new URL(target, self.location.origin).href

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (new URL(client.url).origin !== self.location.origin) continue
        client.focus()
        if (typeof client.navigate === 'function' && client.url !== targetUrl) {
          return client.navigate(targetUrl)
        }
        return undefined
      }
      return self.clients.openWindow(targetUrl)
    }),
  )
})
