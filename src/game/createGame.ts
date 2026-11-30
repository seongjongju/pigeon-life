import Phaser from 'phaser'
import type { SfxKind } from './audio'
import { getLayout, type Environment } from './constants'
import { GardenScene } from './scenes/GardenScene'

export type GameApi = {
  feed: () => void
  bathe: () => void
  pet: () => void
  play: () => void
  setName: (name: string) => void
}

export type GameCallbacks = {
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

export function createGame(
  parent: HTMLElement,
  callbacks: GameCallbacks,
  isPortrait: boolean,
  environment: Environment,
) {
  const layout = getLayout(environment, isPortrait)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: layout.width,
    height: layout.height,
    backgroundColor: environment === 'indoor' ? '#d9c3a0' : '#8fd268',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [],
  })

  game.scene.add('garden', GardenScene, true, { ...callbacks, layout })
  return game
}
