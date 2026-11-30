export type Environment = 'garden' | 'indoor'

type BaseLayout = {
  environment: Environment
  width: number
  height: number
  feedBowl: { x: number; y: number }
  feedStand: { x: number; y: number }
  feedPeckStand: { x: number; y: number }
  waterBowl: { x: number; y: number }
  bathStand: { x: number; y: number }
  swing: { x: number; y: number }
  spawn: { x: number; y: number }
  walkArea: { minX: number; maxX: number; minY: number; maxY: number }
}

export type GardenLayout = BaseLayout & {
  environment: 'garden'
  skyHeight: number
  treeX: number
  flowers: { x: number; y: number }[]
}

export type IndoorLayout = BaseLayout & {
  environment: 'indoor'
  wallHeight: number
  window: { x: number; y: number; width: number; height: number }
  plant: { x: number; y: number }
}

export type GameLayout = GardenLayout | IndoorLayout

const gardenLandscape: GardenLayout = {
  environment: 'garden',
  width: 960,
  height: 540,
  feedBowl: { x: 150, y: 450 },
  // 그릇 앞쪽에 서도록 y를 아래로 옮겨 부리와 몸이 그릇에 가려지지 않는다.
  feedStand: { x: 194, y: 466 },
  feedPeckStand: { x: 176, y: 466 },
  waterBowl: { x: 810, y: 450 },
  bathStand: { x: 788, y: 468 },
  swing: { x: 340, y: 470 },
  spawn: { x: 480, y: 340 },
  // 비둘기 중심 좌표가 움직일 수 있는 범위 (발이 게임 영역 밖으로 나가지 않도록)
  walkArea: { minX: 70, maxX: 890, minY: 230, maxY: 470 },
  skyHeight: 110,
  treeX: 858,
  flowers: [
    { x: 300, y: 300 },
    { x: 660, y: 380 },
    { x: 120, y: 230 },
  ],
}

const gardenPortrait: GardenLayout = {
  environment: 'garden',
  width: 540,
  height: 720,
  feedBowl: { x: 92, y: 610 },
  feedStand: { x: 136, y: 626 },
  feedPeckStand: { x: 118, y: 626 },
  waterBowl: { x: 432, y: 610 },
  bathStand: { x: 410, y: 628 },
  swing: { x: 270, y: 665 },
  spawn: { x: 270, y: 360 },
  walkArea: { minX: 55, maxX: 485, minY: 300, maxY: 650 },
  skyHeight: 150,
  treeX: 470,
  flowers: [
    { x: 140, y: 430 },
    { x: 390, y: 520 },
    { x: 90, y: 310 },
  ],
}

const indoorLandscape: IndoorLayout = {
  environment: 'indoor',
  width: 960,
  height: 540,
  feedBowl: { x: 170, y: 452 },
  feedStand: { x: 214, y: 468 },
  feedPeckStand: { x: 196, y: 468 },
  waterBowl: { x: 790, y: 452 },
  bathStand: { x: 768, y: 470 },
  swing: { x: 330, y: 470 },
  spawn: { x: 480, y: 380 },
  // 벽(320px) 아래 바닥에서만 걷도록 시작 높이를 올린다.
  walkArea: { minX: 70, maxX: 890, minY: 300, maxY: 470 },
  wallHeight: 320,
  window: { x: 600, y: 60, width: 180, height: 140 },
  plant: { x: 70, y: 320 },
}

const indoorPortrait: IndoorLayout = {
  environment: 'indoor',
  width: 540,
  height: 720,
  feedBowl: { x: 100, y: 612 },
  feedStand: { x: 144, y: 628 },
  feedPeckStand: { x: 126, y: 628 },
  waterBowl: { x: 430, y: 612 },
  bathStand: { x: 408, y: 630 },
  swing: { x: 200, y: 665 },
  spawn: { x: 270, y: 470 },
  walkArea: { minX: 55, maxX: 485, minY: 400, maxY: 650 },
  wallHeight: 430,
  window: { x: 300, y: 90, width: 150, height: 140 },
  plant: { x: 60, y: 430 },
}

export function getLayout(
  environment: Environment = 'garden',
  isPortrait = typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 640px)').matches,
): GameLayout {
  if (environment === 'indoor') {
    return isPortrait ? indoorPortrait : indoorLandscape
  }
  return isPortrait ? gardenPortrait : gardenLandscape
}

// 수면 생활 패턴 (ms)
export const SLEEP_CHECK_MIN = 30000
export const SLEEP_CHECK_MAX = 60000
// 12프레임 3fps 애니메이션에서 가장 깊이 숙인 프레임에 맞춘다.
export const SLEEPY_DURATION = 3500
export const SLEEP_DURATION = 12000
export const WAKEUP_DURATION = 600

// 그네 (바닥 스탠드형)
export const SWING_PIVOT_HEIGHT = 170
export const SWING_ROPE_LENGTH = 60
export const SWING_DURATION = 4000

// 대사 타이밍 (ms)
export const IDLE_CHATTER_MIN = 15000
export const IDLE_CHATTER_MAX = 30000
export const HUNGRY_DIALOGUE_THRESHOLD = 60
export const HUNGRY_DIALOGUE_CHECK_MS = 10000
export const HUNGRY_DIALOGUE_COOLDOWN = 20000
export const DIALOGUE_HOLD_MS = 2400
