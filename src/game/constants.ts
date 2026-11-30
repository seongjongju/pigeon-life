export type GameLayout = {
  width: number
  height: number
  feedBowl: { x: number; y: number }
  feedStand: { x: number; y: number }
  feedPeckStand: { x: number; y: number }
  waterBowl: { x: number; y: number }
  bathStand: { x: number; y: number }
  spawn: { x: number; y: number }
  walkArea: { minX: number; maxX: number; minY: number; maxY: number }
  skyHeight: number
  treeX: number
  flowers: { x: number; y: number }[]
}

const landscape: GameLayout = {
  width: 960,
  height: 540,
  feedBowl: { x: 150, y: 450 },
  // 그릇 앞쪽에 서도록 y를 아래로 옮겨 부리와 몸이 그릇에 가려지지 않는다.
  feedStand: { x: 194, y: 466 },
  feedPeckStand: { x: 176, y: 466 },
  waterBowl: { x: 810, y: 450 },
  bathStand: { x: 788, y: 468 },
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

const portrait: GameLayout = {
  width: 540,
  height: 720,
  feedBowl: { x: 92, y: 610 },
  feedStand: { x: 136, y: 626 },
  feedPeckStand: { x: 118, y: 626 },
  waterBowl: { x: 432, y: 610 },
  bathStand: { x: 410, y: 628 },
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

export function getLayout(
  isPortrait = typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 640px)').matches,
): GameLayout {
  return isPortrait ? portrait : landscape
}

// 수면 생활 패턴 (ms)
export const SLEEP_CHECK_MIN = 30000
export const SLEEP_CHECK_MAX = 60000
// 12프레임 3fps 애니메이션에서 가장 깊이 숙인 프레임에 맞춘다.
export const SLEEPY_DURATION = 3500
export const SLEEP_DURATION = 12000
export const WAKEUP_DURATION = 600

// 대사 타이밍 (ms)
export const IDLE_CHATTER_MIN = 15000
export const IDLE_CHATTER_MAX = 30000
export const HUNGRY_DIALOGUE_THRESHOLD = 60
export const HUNGRY_DIALOGUE_CHECK_MS = 10000
export const HUNGRY_DIALOGUE_COOLDOWN = 20000
export const DIALOGUE_HOLD_MS = 2400
