import Phaser from 'phaser'
import { getLayout } from './constants'
import { GardenScene } from './scenes/GardenScene'

export type GameApi = {
  feed: () => void
  bathe: () => void
  pet: () => void
}

export type GameCallbacks = {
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

export function createGame(
  parent: HTMLElement,
  callbacks: GameCallbacks,
  isPortrait: boolean,
) {
  const layout = getLayout(isPortrait)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: layout.width,
    height: layout.height,
    backgroundColor: '#8fd268',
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
