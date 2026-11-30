import { useEffect, useRef, useState } from 'react'
import type { SfxKind } from '../game/audio'
import type { Environment } from '../game/constants'
import { createGame, type GameApi } from '../game/createGame'

const PORTRAIT_QUERY = '(max-width: 640px)'

type GameCanvasProps = {
  environment: Environment
  onPigeonFed: () => void
  onPigeonPetted: () => void
  onPigeonBathed: () => void
  onPigeonPlayed: () => void
  playSfx: (kind: SfxKind) => void
  onBusyChange: (busy: boolean) => void
  onReady: (api: GameApi) => void
  getHunger: () => number
  getName: () => string
  reconnect: boolean
  onLoadProgress: (progress: number) => void
  onLoadComplete: () => void
}

function GameCanvas({
  environment,
  onPigeonFed,
  onPigeonPetted,
  onPigeonBathed,
  onPigeonPlayed,
  playSfx,
  onBusyChange,
  onReady,
  getHunger,
  getName,
  reconnect,
  onLoadProgress,
  onLoadComplete,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isPortrait, setIsPortrait] = useState(
    () => window.matchMedia(PORTRAIT_QUERY).matches,
  )

  useEffect(() => {
    const query = window.matchMedia(PORTRAIT_QUERY)
    const onChange = () => setIsPortrait(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const game = createGame(container, {
      onPigeonFed,
      onPigeonPetted,
      onPigeonBathed,
      onPigeonPlayed,
      playSfx,
      onBusyChange,
      onReady,
      getHunger,
      getName,
      reconnect,
      onLoadProgress,
      onLoadComplete,
    }, isPortrait, environment)
    return () => {
      game.destroy(true)
    }
  }, [
    onPigeonFed,
    onPigeonPetted,
    onPigeonBathed,
    onPigeonPlayed,
    playSfx,
    onBusyChange,
    onReady,
    getHunger,
    getName,
    reconnect,
    onLoadProgress,
    onLoadComplete,
    isPortrait,
    environment,
  ])

  return (
    <div
      ref={containerRef}
      className="game-canvas"
      role="application"
      aria-label="비둘기 게임 화면"
    />
  )
}

export default GameCanvas
