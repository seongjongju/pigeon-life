import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameApi } from './game/createGame'
import { loadSoundSettings, SoundPlayer, type SfxKind } from './game/audio'
import {
  DEFAULT_PIGEON_NAME,
  loadGameSave,
  MAX_PIGEON_NAME_LENGTH,
  saveGameSave,
} from './game/gameSave'
import type { StoredPigeonStats } from './game/gameSave'
import type { Environment } from './game/constants'
import {
  disablePushNotifications,
  enablePushNotifications,
  getInitialPushStatus,
  registerServiceWorker,
  syncPushState,
  type PushStatus,
} from './game/pushNotifications'
import './App.css'

const HUNGER_GAIN = 20
const MOOD_GAIN = 12
const CLEANLINESS_GAIN = 20
const STAT_ANIMATION_MS = 1200
const STAT_DECAY = 2
const STAT_DECAY_MS = 60000
const OFFLINE_DECAY_LIMIT_MS = 24 * 60 * 60 * 1000
const SPLASH_FALLBACK_MS = 8000
const STORAGE_WARNING =
  '이 앱을 접속한 브라우저의 쿠키 또는 캐시를 삭제할 경우 기록이 지워집니다.'

// 오프라인 경과 시간은 최대 24시간까지만 반영하고, 온라인과 같은 60초당 -2를 적용한다.
function applyOfflineDecay(save: StoredPigeonStats) {
  const elapsed = Math.min(
    OFFLINE_DECAY_LIMIT_MS,
    Math.max(0, Date.now() - save.lastPlayedAt),
  )
  const decay = Math.floor(elapsed / STAT_DECAY_MS) * STAT_DECAY

  return {
    hunger: Math.max(0, save.hunger - decay),
    mood: Math.max(0, save.mood - decay),
    cleanliness: Math.max(0, save.cleanliness - decay),
  }
}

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

function getValidName(value: string) {
  const characters = Array.from(value.trim())
  if (!characters.length || characters.length > MAX_PIGEON_NAME_LENGTH) {
    return null
  }
  return characters.join('')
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

type ModalProps = {
  title: string
  titleId: string
  children: ReactNode
  onClose?: () => void
  closeLabel?: string
}

function Modal({ title, titleId, children, onClose, closeLabel }: ModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-panel__header">
          <h2 id={titleId} className="modal-panel__title">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              className="settings-close"
              aria-label={closeLabel ?? '닫기'}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}

function App() {
  const [hunger, setHunger] = useState(80)
  const [mood, setMood] = useState(72)
  const [cleanliness, setCleanliness] = useState(90)
  const [environment, setEnvironment] = useState<Environment>('garden')
  const [name, setName] = useState(DEFAULT_PIGEON_NAME)
  const [needsNameSetup, setNeedsNameSetup] = useState(false)
  const [setupNameDraft, setSetupNameDraft] = useState('')
  const [setupNameError, setSetupNameError] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsNameDraft, setSettingsNameDraft] = useState(DEFAULT_PIGEON_NAME)
  const [settingsNameError, setSettingsNameError] = useState('')
  const [confirmNameOpen, setConfirmNameOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [gameApi, setGameApi] = useState<GameApi | null>(null)
  const [reconnect] = useState(isReconnectVisit)
  const [loadProgress, setLoadProgress] = useState(0)
  const [gameReady, setGameReady] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const [statsLoaded, setStatsLoaded] = useState(false)
  const [soundSettings, setSoundSettings] = useState(loadSoundSettings)
  const [pushStatus, setPushStatus] = useState<PushStatus>(getInitialPushStatus)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushMessage, setPushMessage] = useState('')
  const nameRef = useRef(name)
  const needsNameSetupRef = useRef(needsNameSetup)
  const hungerRef = useRef(hunger)
  const statsRef = useRef({ hunger, mood, cleanliness, environment, name })
  const soundRef = useRef<SoundPlayer | null>(null)
  const initialSoundSettingsRef = useRef(soundSettings)
  const initialEnvironmentRef = useRef(environment)
  const displayHunger = useAnimatedStat(hunger)
  const displayMood = useAnimatedStat(mood)
  const displayCleanliness = useAnimatedStat(cleanliness)

  useEffect(() => {
    nameRef.current = name
    needsNameSetupRef.current = needsNameSetup
    statsRef.current = { hunger, mood, cleanliness, environment, name }
  }, [hunger, mood, cleanliness, environment, name, needsNameSetup])

  // 저장된 상태값을 먼저 복원한 뒤에만 덮어쓰기를 시작한다.
  useEffect(() => {
    let active = true
    loadGameSave()
      .then((save) => {
        if (!active) return
        if (save) {
          const restored = applyOfflineDecay(save)
          setHunger(restored.hunger)
          setMood(restored.mood)
          setCleanliness(restored.cleanliness)
          setEnvironment(save.environment)
          nameRef.current = save.name
          setName(save.name)
        }
        setNeedsNameSetup(!save || save.lastPlayedAt === 0)
      })
      .catch(() => {
        if (active) setNeedsNameSetup(true)
      })
      .finally(() => {
        if (active) setStatsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!statsLoaded || needsNameSetup) return
    const id = window.setTimeout(() => {
      saveGameSave({ hunger, mood, cleanliness, environment, name })
      void syncPushState({ hunger, mood, cleanliness })
    }, 400)
    return () => window.clearTimeout(id)
  }, [hunger, mood, cleanliness, environment, name, statsLoaded, needsNameSetup])

  // 페이지를 닫거나 백그라운드로 보낼 때 마지막 상태를 즉시 저장한다.
  useEffect(() => {
    const flush = () => {
      if (needsNameSetupRef.current) return
      saveGameSave(statsRef.current)
      void syncPushState(statsRef.current)
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  // 소리는 로드 즉시 음소거로 시작하고, 첫 입력이 들어오면 저장된 설정을 적용한다.
  useEffect(() => {
    const player = new SoundPlayer(
      initialSoundSettingsRef.current,
      initialEnvironmentRef.current,
    )
    soundRef.current = player
    player.start()

    return () => {
      player.dispose()
      if (soundRef.current === player) soundRef.current = null
    }
  }, [])

  useEffect(() => {
    void registerServiceWorker()
  }, [])

  useEffect(() => {
    soundRef.current?.setEnvironment(environment)
  }, [environment])

  const closeSettings = useCallback(() => {
    setConfirmNameOpen(false)
    setSettingsOpen(false)
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (confirmNameOpen) setConfirmNameOpen(false)
      else if (guideOpen) setGuideOpen(false)
      else if (settingsOpen) closeSettings()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [closeSettings, confirmNameOpen, guideOpen, settingsOpen])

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

  // 로더/저장 이벤트가 오지 않아도 첫 진입에서 스플래시에 갇히지 않게 한다.
  useEffect(() => {
    if (!showSplash) return
    const id = window.setTimeout(() => setShowSplash(false), SPLASH_FALLBACK_MS)
    return () => window.clearTimeout(id)
  }, [showSplash])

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
  const handlePigeonPlayed = useCallback(
    () => setMood((value) => Math.min(100, value + MOOD_GAIN)),
    [],
  )
  const handleBusyChange = useCallback((value: boolean) => setBusy(value), [])
  const handleGetName = useCallback(() => nameRef.current, [])
  const handleBgmMutedChange = useCallback((muted: boolean) => {
    setSoundSettings((current) => ({ ...current, bgmMuted: muted }))
    soundRef.current?.setBgmMuted(muted)
  }, [])
  const handleBgmVolumeChange = useCallback((volume: number) => {
    setSoundSettings((current) => ({ ...current, bgmVolume: volume }))
    soundRef.current?.setBgmVolume(volume)
  }, [])
  const handleSfxMutedChange = useCallback((muted: boolean) => {
    setSoundSettings((current) => ({ ...current, sfxMuted: muted }))
    soundRef.current?.setSfxMuted(muted)
  }, [])
  const handleSfxVolumeChange = useCallback((volume: number) => {
    setSoundSettings((current) => ({ ...current, sfxVolume: volume }))
    soundRef.current?.setSfxVolume(volume)
  }, [])
  const handlePlaySfx = useCallback((kind: SfxKind) => {
    soundRef.current?.playSfx(kind)
  }, [])
  const handleEnvironmentChange = useCallback(
    (next: Environment) => {
      closeSettings()
      if (next === environment) return
      // 배경은 곧바로 저장해 전환 직후 새로고침해도 유지되게 한다.
      saveGameSave({ hunger, mood, cleanliness, environment: next, name })
      setEnvironment(next)
      // 새 씬이 준비될 때까지 버튼을 잠시 비활성화한다.
      setGameApi(null)
    },
    [cleanliness, closeSettings, environment, hunger, mood, name],
  )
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

  const handlePushToggle = useCallback(async () => {
    if (pushBusy) return
    setPushBusy(true)
    const result =
      pushStatus === 'enabled'
        ? await disablePushNotifications()
        : await enablePushNotifications(statsRef.current)
    setPushStatus(result.status)
    setPushMessage(result.message)
    setPushBusy(false)
  }, [pushBusy, pushStatus])

  const handleSetupNameSubmit = useCallback(() => {
    const nextName = getValidName(setupNameDraft)
    if (!nextName) {
      setSetupNameError(`이름은 1~${MAX_PIGEON_NAME_LENGTH}자로 입력해 주세요.`)
      return
    }

    setSetupNameError('')
    nameRef.current = nextName
    needsNameSetupRef.current = false
    setName(nextName)
    setNeedsNameSetup(false)
    saveGameSave({ hunger, mood, cleanliness, environment, name: nextName })
    gameApi?.setName(nextName)
    setGuideOpen(true)
  }, [setupNameDraft, hunger, mood, cleanliness, environment, gameApi])

  const openSettings = useCallback(() => {
    setSettingsNameDraft(nameRef.current)
    setSettingsNameError('')
    setSettingsOpen(true)
  }, [])

  const handleNameChangeClick = useCallback(() => {
    const nextName = getValidName(settingsNameDraft)
    if (!nextName) {
      setSettingsNameError(`이름은 1~${MAX_PIGEON_NAME_LENGTH}자로 입력해 주세요.`)
      return
    }
    setSettingsNameError('')
    setConfirmNameOpen(true)
  }, [settingsNameDraft])

  const handleConfirmNameChange = useCallback(() => {
    const nextName = getValidName(settingsNameDraft)
    if (!nextName) {
      setConfirmNameOpen(false)
      setSettingsNameError(`이름은 1~${MAX_PIGEON_NAME_LENGTH}자로 입력해 주세요.`)
      return
    }

    nameRef.current = nextName
    setName(nextName)
    setSettingsNameDraft(nextName)
    setSettingsNameError('')
    saveGameSave({ hunger, mood, cleanliness, environment, name: nextName })
    gameApi?.setName(nextName)
    setConfirmNameOpen(false)
  }, [settingsNameDraft, hunger, mood, cleanliness, environment, gameApi])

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
        <button
          type="button"
          className="settings-button"
          aria-label="설정"
          aria-expanded={settingsOpen}
          onClick={() => (settingsOpen ? closeSettings() : openSettings())}
        >
          ⚙
        </button>
      </header>

      <main className="game-area">
        {statsLoaded && (
          <GameCanvas
            environment={environment}
            onPigeonFed={handlePigeonFed}
            onPigeonPetted={handlePigeonPetted}
            onPigeonBathed={handlePigeonBathed}
            onPigeonPlayed={handlePigeonPlayed}
            playSfx={handlePlaySfx}
            onBusyChange={handleBusyChange}
            onReady={handleReady}
            getHunger={handleGetHunger}
            getName={handleGetName}
            reconnect={reconnect}
            onLoadProgress={handleLoadProgress}
            onLoadComplete={handleLoadComplete}
          />
        )}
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
          onClick={() => gameApi?.play()}
        >
          놀아주기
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

      <footer className="app-footer">
        <p className="storage-warning">{STORAGE_WARNING}</p>
      </footer>

      {needsNameSetup && !showSplash && !guideOpen && !settingsOpen && (
        <Modal title="이름 지어주기" titleId="setup-name-title">
          <label className="modal-description" htmlFor="setup-name">
            비둘기의 이름을 입력해 주세요. (최대 {MAX_PIGEON_NAME_LENGTH}자)
          </label>
          <div className="name-field">
            <input
              id="setup-name"
              className="name-input"
              type="text"
              value={setupNameDraft}
              maxLength={MAX_PIGEON_NAME_LENGTH}
              placeholder="이름을 입력하세요"
              autoFocus
              onChange={(event) => {
                setSetupNameDraft(event.target.value)
                setSetupNameError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleSetupNameSubmit()
              }}
            />
            <button
              type="button"
              className="modal-button modal-button--primary"
              onClick={handleSetupNameSubmit}
            >
              시작하기
            </button>
          </div>
          {setupNameError && (
            <p className="name-error" role="alert">
              {setupNameError}
            </p>
          )}
          <p className="storage-warning">{STORAGE_WARNING}</p>
        </Modal>
      )}

      {guideOpen && (
        <Modal
          title="설명서"
          titleId="guide-title"
          onClose={() => setGuideOpen(false)}
        >
          <ul className="guide-list">
            <li>
              <strong>먹이 주기</strong>: 먹이 그릇을 클릭하거나 버튼을 누르면
              비둘기가 먹고 <strong>포만감</strong>이 올라갑니다.
            </li>
            <li>
              <strong>쓰다듬기</strong>와 <strong>놀아주기</strong>: 비둘기를
              쓰다듬거나 함께 놀면 <strong>기분</strong>이 올라갑니다.
            </li>
            <li>
              <strong>목욕하기</strong>: 물그릇에서 목욕하면{' '}
              <strong>청결도</strong>가 올라갑니다.
            </li>
            <li>
              <strong>소리</strong>: 브라우저 자동 재생 정책(웹 접근성) 때문에
              BGM과 효과음은 사용자가 한 번 클릭·터치하거나 키를 누른 뒤에
              음소거를 해제할 수 있습니다.
            </li>
            <li>
              <strong>홈화면 추가</strong>: 모바일 브라우저 공유 메뉴에서{' '}
              <strong>홈화면에 추가</strong>를 선택하면 앱처럼 사용할 수 있습니다.
            </li>
            <li>
              <strong>알림</strong>: 브라우저 알림을 허용하지 않으면 알림을 받을 수
              없습니다. 설정에서 알림을 켜면 상태가 60 이하로 떨어질 때 알려드립니다.
            </li>
            <li>
              <strong>시간 경과</strong>: 60초마다 상태값이 2씩 줄고, 게임을
              종료한 동안의 감소는 최대 24시간까지만 반영됩니다.
            </li>
            <li>
              <strong>상태값이 0이 되어도</strong> 비둘기는 죽거나 아프지
              않습니다. 표정과 행동만 달라집니다.
            </li>
            <li>
              이 설명서는 언제든 <strong>설정 → 설명서 보기</strong>에서 다시
              열 수 있습니다.
            </li>
          </ul>
          <p className="storage-warning">{STORAGE_WARNING}</p>
        </Modal>
      )}

      {settingsOpen && (
        <div
          className="settings-backdrop"
          onClick={closeSettings}
        >
          <div
            className="settings-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="settings-panel__header">
              <h2 id="settings-title" className="settings-panel__title">
                설정
              </h2>
              <button
                type="button"
                className="settings-close"
                aria-label="닫기"
                onClick={closeSettings}
              >
                ×
              </button>
            </div>
            <div className="settings-section">
              <span className="settings-section__title">이름</span>
              <div className="name-field">
                <input
                  id="settings-name"
                  className="name-input"
                  type="text"
                  value={settingsNameDraft}
                  maxLength={MAX_PIGEON_NAME_LENGTH}
                  aria-label="비둘기 이름"
                  onChange={(event) => {
                    setSettingsNameDraft(event.target.value)
                    setSettingsNameError('')
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') handleNameChangeClick()
                  }}
                />
                <button
                  type="button"
                  className="modal-button modal-button--primary"
                  disabled={getValidName(settingsNameDraft) === name}
                  onClick={handleNameChangeClick}
                >
                  변경
                </button>
              </div>
              {settingsNameError && (
                <p className="name-error" role="alert">
                  {settingsNameError}
                </p>
              )}
            </div>
            <div className="settings-section">
              <span className="settings-section__title">배경</span>
              <div className="environment-options">
                <button
                  type="button"
                  className="environment-option"
                  aria-pressed={environment === 'garden'}
                  onClick={() => handleEnvironmentChange('garden')}
                >
                  정원
                </button>
                <button
                  type="button"
                  className="environment-option"
                  aria-pressed={environment === 'indoor'}
                  onClick={() => handleEnvironmentChange('indoor')}
                >
                  실내
                </button>
              </div>
            </div>
            <div className="settings-section">
              <span className="settings-section__title">알림</span>
              <button
                type="button"
                className="modal-button"
                disabled={
                  pushBusy ||
                  pushStatus === 'unsupported' ||
                  pushStatus === 'denied'
                }
                onClick={handlePushToggle}
              >
                {pushBusy
                  ? '처리 중...'
                  : pushStatus === 'enabled'
                    ? '알림 끄기'
                    : pushStatus === 'denied'
                      ? '알림 차단됨'
                      : pushStatus === 'unsupported'
                        ? '알림 미지원'
                        : '알림 켜기'}
              </button>
              <p className="settings-hint">
                {pushMessage ||
                  '브라우저 알림을 허용하지 않으면 알림을 받을 수 없습니다.'}
              </p>
            </div>
            <div className="settings-section">
              <span className="settings-section__title">소리</span>
              <div className="sound-group">
                <label className="sound-toggle">
                  <input
                    type="checkbox"
                    checked={!soundSettings.bgmMuted}
                    onChange={(event) =>
                      handleBgmMutedChange(!event.target.checked)
                    }
                  />
                  <span>BGM 음소거 해제</span>
                </label>
                <div className="sound-control">
                  <div className="sound-control__label">
                    <label htmlFor="bgm-volume">BGM 볼륨</label>
                    <span>{Math.round(soundSettings.bgmVolume * 100)}%</span>
                  </div>
                  <input
                    id="bgm-volume"
                    className="sound-slider"
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(soundSettings.bgmVolume * 100)}
                    onChange={(event) =>
                      handleBgmVolumeChange(Number(event.target.value) / 100)
                    }
                  />
                </div>
              </div>
              <div className="sound-group">
                <label className="sound-toggle">
                  <input
                    type="checkbox"
                    checked={!soundSettings.sfxMuted}
                    onChange={(event) =>
                      handleSfxMutedChange(!event.target.checked)
                    }
                  />
                  <span>효과음 음소거 해제</span>
                </label>
                <div className="sound-control">
                  <div className="sound-control__label">
                    <label htmlFor="sfx-volume">효과음 볼륨</label>
                    <span>{Math.round(soundSettings.sfxVolume * 100)}%</span>
                  </div>
                  <input
                    id="sfx-volume"
                    className="sound-slider"
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(soundSettings.sfxVolume * 100)}
                    onChange={(event) =>
                      handleSfxVolumeChange(Number(event.target.value) / 100)
                    }
                  />
                </div>
              </div>
            </div>
            <div className="settings-section">
              <span className="settings-section__title">도움말</span>
              <button
                type="button"
                className="modal-button"
                onClick={() => setGuideOpen(true)}
              >
                설명서 보기
              </button>
            </div>
            <p className="storage-warning">{STORAGE_WARNING}</p>
          </div>
        </div>
      )}

      {confirmNameOpen && (
        <Modal
          title="이름 변경"
          titleId="confirm-name-title"
          onClose={() => setConfirmNameOpen(false)}
        >
          <p className="confirm-message">정말 변경하시겠습니까?</p>
          <div className="modal-actions">
            <button
              type="button"
              className="modal-button"
              onClick={() => setConfirmNameOpen(false)}
            >
              취소
            </button>
            <button
              type="button"
              className="modal-button modal-button--primary"
              onClick={handleConfirmNameChange}
            >
              변경
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default App
