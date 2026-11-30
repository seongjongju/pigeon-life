import { useEffect, useRef, useState } from 'react'
import { createGame, type GameApi } from '../game/createGame'

const PORTRAIT_QUERY = '(max-width: 640px)'

type GameCanvasProps = {
  onPigeonFed: () => void
  onPigeonPetted: () => void
  onPigeonBathed: () => void
  onBusyChange: (busy: boolean) => void
  onReady: (api: GameApi) => void
  getHunger: () => number
  reconnect: boolean
  onLoadProgress: (progress: number) => void
  onLoadComplete: () => void
}

function GameCanvas({
  onPigeonFed,
  onPigeonPetted,
  onPigeonBathed,
  onBusyChange,
  onReady,
  getHunger,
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
      onBusyChange,
      onReady,
      getHunger,
      reconnect,
      onLoadProgress,
      onLoadComplete,
    }, isPortrait)
    return () => {
      game.destroy(true)
    }
  }, [
    onPigeonFed,
    onPigeonPetted,
    onPigeonBathed,
    onBusyChange,
    onReady,
    getHunger,
    reconnect,
    onLoadProgress,
    onLoadComplete,
    isPortrait,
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
