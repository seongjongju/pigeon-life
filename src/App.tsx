import { useCallback, useEffect, useRef, useState } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameApi } from './game/createGame'
import './App.css'

const HUNGER_GAIN = 20
const MOOD_GAIN = 12
const CLEANLINESS_GAIN = 20
const STAT_ANIMATION_MS = 1200
const STAT_DECAY = 2
const STAT_DECAY_MS = 60000

let cachedReconnect: boolean | undefined
function isReconnectVisit() {
  if (cachedReconnect !== undefined) return cachedReconnect
  try {
    const visited = window.localStorage.getItem('pigeon-life-visited') === '1'
    window.localStorage.setItem('pigeon-life-visited', '1')
    cachedReconnect = visited
  } catch {
    cachedReconnect = false
  }
  return cachedReconnect
}

// 실제 값은 즉시 바뀌고, 게이지와 숫자만 부드럽게 따라가도록 한다.
function useAnimatedStat(target: number) {
  const [display, setDisplay] = useState(target)
  const displayRef = useRef(target)

  useEffect(() => {
    const from = displayRef.current
    if (from === target) return

    const startedAt = performance.now()
    let frame = 0

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / STAT_ANIMATION_MS)
      const value = progress === 1 ? target : from + (target - from) * progress
      displayRef.current = value
      setDisplay(value)
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return display
}

function App() {
  const [hunger, setHunger] = useState(80)
  const [mood, setMood] = useState(72)
  const [cleanliness, setCleanliness] = useState(90)
  const [busy, setBusy] = useState(false)
  const [gameApi, setGameApi] = useState<GameApi | null>(null)
  const [reconnect] = useState(isReconnectVisit)
  const [loadProgress, setLoadProgress] = useState(0)
  const [gameReady, setGameReady] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const hungerRef = useRef(hunger)
  const displayHunger = useAnimatedStat(hunger)
  const displayMood = useAnimatedStat(mood)
  const displayCleanliness = useAnimatedStat(cleanliness)

  useEffect(() => {
    hungerRef.current = hunger
  }, [hunger])

  useEffect(() => {
    const id = window.setInterval(() => {
      setHunger((value) => Math.max(0, value - STAT_DECAY))
      setMood((value) => Math.max(0, value - STAT_DECAY))
      setCleanliness((value) => Math.max(0, value - STAT_DECAY))
    }, STAT_DECAY_MS)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (loadProgress < 100 || !gameReady) return
    const id = window.setTimeout(() => setShowSplash(false), 700)
    return () => window.clearTimeout(id)
  }, [loadProgress, gameReady])

  const handlePigeonFed = useCallback(
    () => setHunger((value) => Math.min(100, value + HUNGER_GAIN)),
    [],
  )
  const handlePigeonPetted = useCallback(
    () => setMood((value) => Math.min(100, value + MOOD_GAIN)),
    [],
  )
  const handlePigeonBathed = useCallback(
    () => setCleanliness((value) => Math.min(100, value + CLEANLINESS_GAIN)),
    [],
  )
  const handleBusyChange = useCallback((value: boolean) => setBusy(value), [])
  const handleGetHunger = useCallback(() => hungerRef.current, [])
  const handleReady = useCallback((api: GameApi) => {
    setGameApi(api)
    setGameReady(true)
  }, [])
  const handleLoadProgress = useCallback((value: number) => {
    setLoadProgress((current) =>
      Math.max(current, Math.min(99, Math.round(value * 100))),
    )
  }, [])
  const handleLoadComplete = useCallback(() => setLoadProgress(100), [])

  const stats = [
    {
      key: 'hunger',
      label: '포만감',
      value: Math.round(displayHunger),
      fill: displayHunger,
    },
    {
      key: 'mood',
      label: '기분',
      value: Math.round(displayMood),
      fill: displayMood,
    },
    {
      key: 'cleanliness',
      label: '청결도',
      value: Math.round(displayCleanliness),
      fill: displayCleanliness,
    },
  ] as const

  return (
    <div className="app">
      {showSplash && (
        <div
          className={`splash${loadProgress === 100 && gameReady ? ' splash--done' : ''}`}
          role="status"
          aria-label="게임 로딩 중"
        >
          <div className="splash__pigeon" aria-hidden="true" />
          <div className="splash__bar" aria-hidden="true">
            <span style={{ width: `${loadProgress}%` }} />
          </div>
          <div className="splash__percent">{loadProgress}%</div>
        </div>
      )}

      <header className="app-header">
        <h1 className="app-title">Pigeon Life</h1>
        <button type="button" className="settings-button" aria-label="설정">
          ⚙
        </button>
      </header>

      <main className="game-area">
        <GameCanvas
          onPigeonFed={handlePigeonFed}
          onPigeonPetted={handlePigeonPetted}
          onPigeonBathed={handlePigeonBathed}
          onBusyChange={handleBusyChange}
          onReady={handleReady}
          getHunger={handleGetHunger}
          reconnect={reconnect}
          onLoadProgress={handleLoadProgress}
          onLoadComplete={handleLoadComplete}
        />
      </main>

      <section className="status-panel" aria-label="비둘기 상태">
        {stats.map((stat) => (
          <div key={stat.key} className={`status-item status-${stat.key}`}>
            <div className="status-label">
              <span>{stat.label}</span>
              <span className="status-value">{stat.value}</span>
            </div>
            <div className="status-bar">
              <span
                className="status-fill"
                style={{ width: `${stat.fill}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      <nav className="action-bar" aria-label="비둘기 돌보기">
        <button
          type="button"
          className="action-button"
          disabled={!gameApi || busy}
          onClick={() => gameApi?.feed()}
        >
          먹이 주기
        </button>
        <button
          type="button"
          className="action-button"
          disabled={!gameApi || busy}
          onClick={() => gameApi?.pet()}
        >
          쓰다듬기
        </button>
        <button
          type="button"
          className="action-button"
          disabled={!gameApi || busy}
          onClick={() => gameApi?.bathe()}
        >
          목욕하기
        </button>
      </nav>
    </div>
  )
}

export default App
