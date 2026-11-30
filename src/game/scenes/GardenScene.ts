import Phaser from 'phaser'
import {
  DIALOGUE_HOLD_MS,
  getLayout,
  HUNGRY_DIALOGUE_CHECK_MS,
  HUNGRY_DIALOGUE_COOLDOWN,
  HUNGRY_DIALOGUE_THRESHOLD,
  IDLE_CHATTER_MAX,
  IDLE_CHATTER_MIN,
  SLEEP_CHECK_MAX,
  SLEEP_CHECK_MIN,
  SLEEP_DURATION,
  SLEEPY_DURATION,
  SWING_DURATION,
  SWING_PIVOT_HEIGHT,
  SWING_ROPE_LENGTH,
  WAKEUP_DURATION,
  type GameLayout,
  type GardenLayout,
  type IndoorLayout,
} from '../constants'
import type { SfxKind } from '../audio'
import type { GameApi, GameCallbacks } from '../createGame'
import { DEFAULT_PIGEON_NAME, normalizePigeonName } from '../gameSave'
import { Pigeon } from '../objects/Pigeon'

type SleepState = 'awake' | 'sleepy' | 'sleep' | 'wakeup'
type DialogueKind = 'reconnect' | 'sleepy' | 'hungry' | 'idle'

const DIALOGUE_PRIORITY: Record<DialogueKind, number> = {
  reconnect: 3,
  sleepy: 2,
  hungry: 1,
  idle: 0,
}

const DIALOGUE_TEXT: Record<DialogueKind, string> = {
  reconnect: '반가워요 주인님!',
  sleepy: '하암 졸려~',
  hungry: '배고파요~',
  idle: '구구구구구...',
}

const SWING_PIGEON_LIFT = 33
const SWING_MAX_ANGLE = 10

// 배경 전환으로 씬이 다시 만들어져도 재접속 대사는 페이지당 한 번만 보여준다.
let reconnectDialogueShown = false

export class GardenScene extends Phaser.Scene {
  private layout!: GameLayout
  private pigeon!: Pigeon
  private dragging = false
  private readonly dragOffset = new Phaser.Math.Vector2()
  private autoTimer?: Phaser.Time.TimerEvent
  private seeds: Phaser.GameObjects.Rectangle[] = []
  private splashes: Phaser.GameObjects.Arc[] = []
  private hearts: Phaser.GameObjects.Graphics[] = []
  private swingFaces: Phaser.GameObjects.Graphics[] = []
  private swingSeat?: Phaser.GameObjects.Container
  private swingTween?: Phaser.Tweens.Tween
  private ridingSwing = false
  private hand?: Phaser.GameObjects.Graphics
  private sleepState: SleepState = 'awake'
  private sleepTimer?: Phaser.Time.TimerEvent
  private sleepPhaseTimer?: Phaser.Time.TimerEvent
  private sleepReadyTimer?: Phaser.Time.TimerEvent
  private bubble?: Phaser.GameObjects.Arc
  private bubbleTween?: Phaser.Tweens.Tween
  private bubblePops: Phaser.GameObjects.Arc[] = []
  private pendingMove?: { x: number; y: number }
  private manualMove = false
  private dialogue?: Phaser.GameObjects.Container
  private dialogueWidth = 0
  private dialogueRise = 0
  private dialogueTimer?: Phaser.Time.TimerEvent
  private dialogueTweens: Phaser.Tweens.Tween[] = []
  private activeKind?: DialogueKind
  private activePriority = -1
  private lastDialogueAt: Record<DialogueKind, number> = {
    reconnect: -Infinity,
    sleepy: -Infinity,
    hungry: -Infinity,
    idle: -Infinity,
  }
  private idleChatterTimer?: Phaser.Time.TimerEvent
  private hungerCheckTimer?: Phaser.Time.TimerEvent
  private onPigeonFed: () => void = () => {}
  private onPigeonPetted: () => void = () => {}
  private onPigeonBathed: () => void = () => {}
  private onPigeonPlayed: () => void = () => {}
  private playSfx: (kind: SfxKind) => void = () => {}
  private onBusyChange: (busy: boolean) => void = () => {}
  private onReady: (api: GameApi) => void = () => {}
  private getHunger: () => number = () => 100
  private getName: () => string = () => DEFAULT_PIGEON_NAME
  private nameText?: Phaser.GameObjects.Text
  private nameBackground?: Phaser.GameObjects.Graphics
  private reconnect = false
  private onLoadProgress: (progress: number) => void = () => {}
  private onLoadComplete: () => void = () => {}

  constructor() {
    super('garden')
  }

  init(data: Partial<GameCallbacks> & { layout?: GameLayout }) {
    this.layout = data.layout ?? getLayout()
    this.onPigeonFed = data.onPigeonFed ?? (() => {})
    this.onPigeonPetted = data.onPigeonPetted ?? (() => {})
    this.onPigeonBathed = data.onPigeonBathed ?? (() => {})
    this.onPigeonPlayed = data.onPigeonPlayed ?? (() => {})
    this.playSfx = data.playSfx ?? (() => {})
    this.onBusyChange = data.onBusyChange ?? (() => {})
    this.onReady = data.onReady ?? (() => {})
    this.getHunger = data.getHunger ?? (() => 100)
    this.getName = data.getName ?? (() => DEFAULT_PIGEON_NAME)
    this.reconnect = data.reconnect ?? false
    this.onLoadProgress = data.onLoadProgress ?? (() => {})
    this.onLoadComplete = data.onLoadComplete ?? (() => {})
  }

  preload() {
    const sheets = [
      { key: 'pigeon-idle', width: 256 },
      { key: 'pigeon-walk', width: 384 },
      { key: 'pigeon-peck', width: 256 },
      { key: 'pigeon-bath', width: 256 },
      { key: 'pigeon-sleepy', width: 768 },
      { key: 'pigeon-sleep', width: 256 },
    ]
    this.load.on('progress', (value: number) => this.onLoadProgress(value))
    this.load.on('complete', () => this.onLoadComplete())
    for (const sheet of sheets) {
      this.load.svg(sheet.key, `/assets/pigeons/${sheet.key}.svg`, {
        width: sheet.width,
        height: 64,
      })
    }
  }

  create() {
    this.registerPigeonAnimations()
    this.drawBackground()
    this.createFeedBowl(this.layout.feedBowl.x, this.layout.feedBowl.y)
    this.createWaterBowl(this.layout.waterBowl.x, this.layout.waterBowl.y)
    this.createSwing()

    this.pigeon = new Pigeon(this, this.layout.spawn.x, this.layout.spawn.y)
    this.pigeon.setScale(1.5)
    this.pigeon.setDepth(this.pigeon.y)

    this.createNameLabel(this.getName())

    this.onReady({
      feed: () => this.feed(),
      bathe: () => this.bathe(),
      pet: () => this.pet(),
      play: () => this.play(),
      setName: (name: string) => this.setName(name),
    })

    if (this.reconnect && !reconnectDialogueShown) {
      reconnectDialogueShown = true
      this.requestDialogue('reconnect')
    }
    this.scheduleIdleChatter()
    this.scheduleHungerCheck()

    // 비둘기 위에서 누르면 드래그 시작 (수면 중이면 먼저 깨운다)
    this.pigeon.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isSleeping()) this.wake()
      if (this.pigeon.isBusy()) return
      this.cancelAutoWalk()
      this.dragging = true
      this.dragOffset.set(
        pointer.worldX - this.pigeon.x,
        pointer.worldY - this.pigeon.y,
      )
      this.pigeon.stopMoving()
      this.pigeon.setDepth(1000)
    })

    // 빈 바닥을 누르면 그 지점으로 걷는다. 수면 중이라면 깬 뒤 이동을 실행한다.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dragging || this.pigeon.isBusy()) return
      const nearPigeon =
        Math.abs(pointer.worldX - this.pigeon.x) <= 42 &&
        Math.abs(pointer.worldY - this.pigeon.y) <= 36
      const x = Phaser.Math.Clamp(pointer.worldX, this.layout.walkArea.minX, this.layout.walkArea.maxX)
      const y = Phaser.Math.Clamp(pointer.worldY, this.layout.walkArea.minY, this.layout.walkArea.maxY)

      if (this.isSleeping()) {
        this.wake()
        if (!nearPigeon) this.pendingMove = { x, y }
        return
      }
      if (this.sleepState === 'wakeup') return

      this.cancelAutoWalk()
      if (nearPigeon) {
        this.scheduleAutoWalk(2500)
        return
      }
      this.manualMove = true
      this.pigeon.walkTo(x, y, () => {
        this.manualMove = false
        this.scheduleAutoWalk()
      })
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragging) return
      this.pigeon.setPosition(
        Phaser.Math.Clamp(
          pointer.worldX - this.dragOffset.x,
          this.layout.walkArea.minX,
          this.layout.walkArea.maxX,
        ),
        Phaser.Math.Clamp(
          pointer.worldY - this.dragOffset.y,
          this.layout.walkArea.minY,
          this.layout.walkArea.maxY,
        ),
      )
    })

    this.input.on('pointerup', () => this.endDrag())
    this.input.on('pointerupoutside', () => this.endDrag())

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cancelAutoWalk()
      this.cancelSleepTimers()
      this.cancelDialogueTimers()
      this.clearDialogue()
      this.onBusyChange(false)
      this.clearBubble()
      this.clearBubblePops()
      this.clearSeeds()
      this.clearSplashes()
      this.clearHearts()
      this.clearSwingFaces()
      this.swingTween?.remove()
      this.swingTween = undefined
      this.hand?.destroy()
      this.hand = undefined
      this.nameText = undefined
      this.nameBackground = undefined
    })

    this.scheduleAutoWalk()
    this.scheduleSleepCheck()
  }

  private createNameLabel(name: string) {
    const compact = this.layout.width < 700
    const height = compact ? 26 : 28
    const text = this.add
      .text(10, height / 2, `이름 : ${normalizePigeonName(name)}`, {
        fontFamily: "'Jua', sans-serif",
        fontSize: compact ? '15px' : '16px',
        color: '#24301c',
      })
      .setOrigin(0, 0.5)
    const background = this.add.graphics()
    const container = this.add.container(14, 14, [background, text])
    container.setDepth(1300)

    this.nameText = text
    this.nameBackground = background
    this.drawNameBackground()
  }

  private drawNameBackground() {
    const text = this.nameText
    const background = this.nameBackground
    if (!text || !background) return

    const height = this.layout.width < 700 ? 26 : 28
    const width = Math.ceil(text.width) + 20
    background.clear()
    background
      .fillStyle(0x2b2b33)
      .fillRoundedRect(-2, -2, width + 4, height + 4, 8)
    background.fillStyle(0xfff8e8).fillRoundedRect(0, 0, width, height, 6)
  }

  setName(name: string) {
    if (!this.nameText) return
    this.nameText.setText(`이름 : ${normalizePigeonName(name)}`)
    this.drawNameBackground()
  }

  update() {
    // 화면 아래쪽에 있을수록 앞에 그려지되, 그릇 앞에 선 경우에는 비둘기를 앞에 둔다.
    if (this.dragging) return
    if (this.ridingSwing) {
      this.pigeon.setDepth(1005)
    } else {
      const inFrontOfFeed =
        Math.abs(this.pigeon.x - this.layout.feedBowl.x) < 70 &&
        this.pigeon.y > this.layout.feedBowl.y + 8
      const inFrontOfTub =
        Math.abs(this.pigeon.x - this.layout.waterBowl.x) < 90 &&
        this.pigeon.y > this.layout.waterBowl.y + 8
      this.pigeon.setDepth(this.pigeon.y + (inFrontOfFeed || inFrontOfTub ? 40 : 0))
    }

    if (this.bubble) {
      const nostril = this.pigeon.getNostrilPosition()
      this.bubble.setPosition(nostril.x, nostril.y)
      this.bubble.setDepth(this.pigeon.depth + 1)
    }
    if (this.dialogue) this.positionDialogue()
  }

  private endDrag() {
    if (!this.dragging) return
    this.dragging = false
    this.pigeon.setDepth(this.pigeon.y)
    this.scheduleAutoWalk(2500)
    this.scheduleSleepCheck()
  }

  private cancelAutoWalk() {
    this.autoTimer?.remove()
    this.autoTimer = undefined
  }

  private scheduleAutoWalk(delay = Phaser.Math.Between(3500, 7000)) {
    this.cancelAutoWalk()
    this.autoTimer = this.time.delayedCall(delay, () => {
      this.autoTimer = undefined
      if (this.pigeon.isBusy() || this.dragging || this.sleepState !== 'awake') return
      this.pigeon.walkTo(
        Phaser.Math.Between(this.layout.walkArea.minX + 40, this.layout.walkArea.maxX - 40),
        Phaser.Math.Between(this.layout.walkArea.minY + 20, this.layout.walkArea.maxY - 20),
        () => this.scheduleAutoWalk(),
      )
    })
  }

  private isSleeping() {
    return this.sleepState === 'sleepy' || this.sleepState === 'sleep'
  }

  private cancelSleepTimers() {
    this.sleepTimer?.remove()
    this.sleepTimer = undefined
    this.sleepPhaseTimer?.remove()
    this.sleepPhaseTimer = undefined
    this.sleepReadyTimer?.remove()
    this.sleepReadyTimer = undefined
  }

  private scheduleSleepCheck(
    delay = Phaser.Math.Between(SLEEP_CHECK_MIN, SLEEP_CHECK_MAX),
  ) {
    this.sleepTimer?.remove()
    this.sleepTimer = this.time.delayedCall(delay, () => {
      this.sleepTimer = undefined
      if (
        this.sleepState === 'awake' &&
        !this.pigeon.isBusy() &&
        !this.dragging &&
        !this.manualMove
      ) {
        this.startSleepy()
      } else {
        this.scheduleSleepCheck()
      }
    })
  }

  private startSleepy() {
    this.sleepState = 'sleepy'
    this.cancelAutoWalk()
    this.pigeon.playSleepy()
    this.onBusyChange(true)
    this.requestDialogue('sleepy')
    this.createBubble()
    this.bubbleTween = this.tweens.add({
      targets: this.bubble,
      scale: 1.6,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    this.sleepPhaseTimer = this.time.delayedCall(SLEEPY_DURATION, () =>
      this.startSleep(),
    )
  }

  private startSleep() {
    this.sleepState = 'sleep'
    this.pigeon.playSleep()
    this.bubbleTween?.remove()
    this.bubbleTween = this.tweens.add({
      targets: this.bubble,
      scale: 2.2,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    // 충분히 잔 뒤에는 호흡 리듬을 조금 늦춘다. 입력은 언제든 깨울 수 있다.
    this.sleepReadyTimer = this.time.delayedCall(SLEEP_DURATION, () => {
      this.bubbleTween?.remove()
      this.bubbleTween = this.tweens.add({
        targets: this.bubble,
        scale: 2.4,
        duration: 1900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    })
  }

  private wake() {
    if (!this.isSleeping()) return
    this.sleepState = 'wakeup'
    this.cancelSleepTimers()
    this.bubbleTween?.remove()
    this.bubbleTween = undefined

    const bubble = this.bubble
    this.bubble = undefined
    if (!bubble) {
      this.pigeon.playWakeUp(() => this.finishWake())
      return
    }
    this.tweens.add({
      targets: bubble,
      scale: 3.4,
      duration: WAKEUP_DURATION / 3,
      ease: 'Back.easeOut',
      onComplete: () => {
        const { x, y } = bubble
        bubble.destroy()
        this.popBubble(x, y)
        this.playSfx('bubblePop')
        this.pigeon.playWakeUp(() => this.finishWake())
      },
    })
  }

  private finishWake() {
    this.sleepState = 'awake'
    this.onBusyChange(false)
    this.scheduleSleepCheck()

    const move = this.pendingMove
    this.pendingMove = undefined
    if (move) {
      this.manualMove = true
      this.pigeon.walkTo(move.x, move.y, () => {
        this.manualMove = false
        this.scheduleAutoWalk()
      })
    } else if (!this.dragging) {
      this.scheduleAutoWalk(2500)
    }
  }

  private createBubble() {
    const nostril = this.pigeon.getNostrilPosition()
    const bubble = this.add.circle(nostril.x, nostril.y, 4, 0x9fd6f5, 0.55)
    bubble.setStrokeStyle(1, 0xffffff, 0.6)
    bubble.setDepth(this.pigeon.depth + 1)
    this.bubble = bubble
  }

  private clearBubble() {
    this.bubbleTween?.remove()
    this.bubbleTween = undefined
    this.bubble?.destroy()
    this.bubble = undefined
  }

  private popBubble(x: number, y: number) {
    this.clearBubblePops()
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8
      const drop = this.add.circle(x, y, Phaser.Math.Between(2, 3), 0x9fd6f5, 0.8)
      drop.setStrokeStyle(1, 0xffffff, 0.6)
      drop.setDepth(1003)
      this.bubblePops.push(drop)
      this.tweens.add({
        targets: drop,
        x: x + Math.cos(angle) * Phaser.Math.Between(18, 34),
        y: y + Math.sin(angle) * Phaser.Math.Between(18, 34),
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => {
          const index = this.bubblePops.indexOf(drop)
          if (index !== -1) this.bubblePops.splice(index, 1)
          drop.destroy()
        },
      })
    }
  }

  private clearBubblePops() {
    for (const drop of this.bubblePops) drop.destroy()
    this.bubblePops = []
  }

  private cancelDialogueTimers() {
    this.idleChatterTimer?.remove()
    this.idleChatterTimer = undefined
    this.hungerCheckTimer?.remove()
    this.hungerCheckTimer = undefined
    this.dialogueTimer?.remove()
    this.dialogueTimer = undefined
  }

  private scheduleIdleChatter() {
    this.idleChatterTimer?.remove()
    this.idleChatterTimer = this.time.delayedCall(
      Phaser.Math.Between(IDLE_CHATTER_MIN, IDLE_CHATTER_MAX),
      () => {
        this.idleChatterTimer = undefined
        if (
          this.sleepState === 'awake' &&
          !this.pigeon.isBusy() &&
          !this.dragging &&
          !this.manualMove &&
          this.getHunger() > HUNGRY_DIALOGUE_THRESHOLD
        ) {
          this.requestDialogue('idle')
        }
        this.scheduleIdleChatter()
      },
    )
  }

  private scheduleHungerCheck() {
    this.hungerCheckTimer?.remove()
    this.hungerCheckTimer = this.time.delayedCall(HUNGRY_DIALOGUE_CHECK_MS, () => {
      this.hungerCheckTimer = undefined
      if (
        this.getHunger() <= HUNGRY_DIALOGUE_THRESHOLD &&
        this.time.now - this.lastDialogueAt.hungry >= HUNGRY_DIALOGUE_COOLDOWN &&
        this.sleepState === 'awake' &&
        !this.pigeon.isBusy()
      ) {
        this.requestDialogue('hungry')
      }
      this.scheduleHungerCheck()
    })
  }

  private requestDialogue(kind: DialogueKind) {
    if (this.activeKind === kind) return
    if (this.activePriority >= DIALOGUE_PRIORITY[kind]) return
    if (
      kind !== 'reconnect' &&
      kind !== 'sleepy' &&
      (this.sleepState === 'sleep' || this.sleepState === 'wakeup')
    ) {
      return
    }

    this.clearDialogue()
    const compact = this.layout.width < 700
    const height = compact ? 42 : 36
    const text = this.add
      .text(0, -height / 2, DIALOGUE_TEXT[kind], {
        fontFamily: "'Jua', sans-serif",
        fontSize: compact ? '22px' : '18px',
        color: '#24301c',
      })
      .setOrigin(0.5)
    const width = Math.max(compact ? 110 : 96, Math.ceil(text.width) + 24)
    const background = this.add.graphics()
    background
      .fillStyle(0x2b2b33)
      .fillRoundedRect(-width / 2 - 2, -height - 2, width + 4, height + 4, 10)
    background
      .fillStyle(0xfff8e8)
      .fillRoundedRect(-width / 2, -height, width, height, 8)
    background.fillStyle(0x2b2b33).fillTriangle(-8, -4, 8, -4, 0, 10)
    background.fillStyle(0xfff8e8).fillTriangle(-6, -4, 6, -4, 0, 7)

    const container = this.add.container(0, 0, [background, text])
    container.setDepth(1200).setAlpha(0)
    this.dialogue = container
    this.dialogueWidth = width
    this.dialogueRise = 12
    this.activeKind = kind
    this.activePriority = DIALOGUE_PRIORITY[kind]
    this.lastDialogueAt[kind] = this.time.now
    this.positionDialogue()
    this.playSfx('dialogue')

    this.dialogueTweens.push(
      this.tweens.add({
        targets: container,
        alpha: 1,
        duration: 220,
        ease: 'Quad.easeOut',
      }),
      this.tweens.add({
        targets: this,
        dialogueRise: 0,
        duration: 220,
        ease: 'Quad.easeOut',
      }),
    )
    this.dialogueTimer = this.time.delayedCall(DIALOGUE_HOLD_MS, () =>
      this.hideDialogue(),
    )
  }

  private positionDialogue() {
    if (!this.dialogue) return
    const half = this.dialogueWidth / 2
    const offset = this.pigeon.isFacingLeft() ? -10 : 10
    const x = Phaser.Math.Clamp(this.pigeon.x + offset, half + 8, this.layout.width - half - 8)
    const y = Math.max(70, this.pigeon.y - 58 + this.dialogueRise)
    this.dialogue.setPosition(x, y)
  }

  private hideDialogue() {
    this.dialogueTimer?.remove()
    this.dialogueTimer = undefined
    const container = this.dialogue
    if (!container) return
    for (const tween of this.dialogueTweens) tween.remove()
    this.dialogueTweens = []
    this.dialogueTweens.push(
      this.tweens.add({
        targets: container,
        alpha: 0,
        duration: 350,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.dialogue === container) {
            this.dialogue = undefined
            this.activeKind = undefined
            this.activePriority = -1
          }
          container.destroy()
        },
      }),
    )
  }

  private clearDialogue() {
    this.dialogueTimer?.remove()
    this.dialogueTimer = undefined
    for (const tween of this.dialogueTweens) tween.remove()
    this.dialogueTweens = []
    this.dialogue?.destroy()
    this.dialogue = undefined
    this.activeKind = undefined
    this.activePriority = -1
    this.dialogueRise = 0
  }

  private startAction() {
    this.cancelAutoWalk()
    this.clearSeeds()
    this.clearSplashes()
    this.clearHearts()
    this.clearSwingFaces()
    this.swingTween?.remove()
    this.swingTween = undefined
    this.ridingSwing = false
    this.pigeon.setAngle(0)
    this.hand?.destroy()
    this.hand = undefined
    this.pigeon.beginAction()
    this.onBusyChange(true)
  }

  private finishAction() {
    if (!this.pigeon.isBusy()) return
    this.pigeon.endAction()
    this.onBusyChange(false)
    this.scheduleAutoWalk(3000)
    this.scheduleSleepCheck()
  }

  private feed() {
    if (this.pigeon.isBusy() || this.sleepState !== 'awake') return
    this.startAction()
    this.pigeon.walkForAction(this.layout.feedStand.x, this.layout.feedStand.y, this.layout.feedBowl.x, () => {
      this.pourSeeds(() => {
        this.pigeon.walkForAction(
          this.layout.feedPeckStand.x,
          this.layout.feedPeckStand.y,
          this.layout.feedBowl.x,
          () => {
            this.playSfx('eat')
            this.pigeon.playPeck(() => {
              this.clearSeeds()
              this.onPigeonFed()
              this.finishAction()
            })
          },
        )
      })
    })
  }

  private pourSeeds(onDone: () => void) {
    const total = 14
    let landed = 0
    for (let i = 0; i < total; i++) {
      const seed = this.add.rectangle(
        this.layout.feedBowl.x + Phaser.Math.Between(-15, 15),
        this.layout.feedBowl.y - Phaser.Math.Between(80, 120),
        Phaser.Math.Between(3, 5),
        Phaser.Math.Between(3, 5),
        0xd9b36a,
      )
      seed.setDepth(this.layout.feedBowl.y + 12)
      this.seeds.push(seed)
      this.tweens.add({
        targets: seed,
        y: this.layout.feedBowl.y - 8 + Phaser.Math.Between(-5, 3),
        duration: 520,
        delay: i * 45,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          landed++
          if (landed === total) onDone()
        },
      })
    }
  }

  private clearSeeds() {
    for (const seed of this.seeds) seed.destroy()
    this.seeds = []
  }

  private bathe() {
    if (this.pigeon.isBusy() || this.sleepState !== 'awake') return
    this.startAction()
    this.pigeon.walkForAction(this.layout.bathStand.x, this.layout.bathStand.y, this.layout.waterBowl.x, () => {
      this.playSfx('bathe')
      this.splashWater()
      this.pigeon.playBath(() => {
        this.clearSplashes()
        this.onPigeonBathed()
        this.finishAction()
      })
    })
  }

  private splashWater() {
    for (let i = 0; i < 16; i++) {
      const drop = this.add.circle(
        this.layout.waterBowl.x + Phaser.Math.Between(-18, 18),
        this.layout.waterBowl.y - 8,
        Phaser.Math.Between(2, 4),
        0x9fd6f5,
      )
      drop.setDepth(this.layout.waterBowl.y + 14)
      this.splashes.push(drop)
      this.tweens.add({
        targets: drop,
        x: drop.x + Phaser.Math.Between(-20, 20),
        y: drop.y - Phaser.Math.Between(18, 36),
        alpha: 0,
        duration: 520,
        delay: i * 150,
        ease: 'Quad.easeOut',
      })
    }
  }

  private clearSplashes() {
    for (const drop of this.splashes) drop.destroy()
    this.splashes = []
  }

  private pet() {
    if (this.pigeon.isBusy() || this.sleepState !== 'awake') return
    this.cancelAutoWalk()
    this.pigeon.stopMoving()
    this.startAction()

    this.hand = this.createHand(this.pigeon.x + 20, this.pigeon.y - 52)
    this.tweens.add({
      targets: this.hand,
      x: this.pigeon.x - 30,
      y: this.pigeon.y - 20,
      angle: -12,
      duration: 1200,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        const hand = this.hand
        this.hand = undefined
        if (!hand) return
        this.tweens.add({
          targets: hand,
          alpha: 0,
          duration: 250,
          onComplete: () => hand.destroy(),
        })
      },
    })

    this.playSfx('pet')
    this.spawnHearts(() => {
      this.onPigeonPetted()
      this.finishAction()
    })
  }

  private spawnHearts(onDone: () => void) {
    const total = 5
    let finished = 0
    for (let i = 0; i < total; i++) {
      const heart = this.createHeart(
        this.pigeon.x + Phaser.Math.Between(-16, 16),
        this.pigeon.y - Phaser.Math.Between(6, 22),
      )
      this.hearts.push(heart)
      this.tweens.add({
        targets: heart,
        x: heart.x + Phaser.Math.Between(-14, 14),
        y: heart.y - Phaser.Math.Between(38, 68),
        alpha: 0,
        duration: Phaser.Math.Between(900, 1200),
        delay: 240 + i * 150,
        ease: 'Sine.easeOut',
        onComplete: () => {
          const index = this.hearts.indexOf(heart)
          if (index === -1) return
          this.hearts.splice(index, 1)
          heart.destroy()
          finished++
          if (finished === total) onDone()
        },
      })
    }
  }

  private createHeart(x: number, y: number) {
    const heart = this.add.graphics({ x, y })
    const outline = ['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...']
    const fill = ['........', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '...XX...', '........']

    heart.fillStyle(0x2b2b33)
    for (let row = 0; row < outline.length; row++) {
      for (let col = 0; col < outline[row].length; col++) {
        if (outline[row][col] === 'X') heart.fillRect(col * 2, row * 2, 2, 2)
      }
    }
    heart.fillStyle(0xdc8b96)
    for (let row = 0; row < fill.length; row++) {
      for (let col = 0; col < fill[row].length; col++) {
        if (fill[row][col] === 'X') heart.fillRect(col * 2, row * 2, 2, 2)
      }
    }
    heart.fillStyle(0xffffff).fillRect(4, 4, 2, 2)
    heart.setDepth(1002)
    return heart
  }

  private clearHearts() {
    for (const heart of this.hearts) heart.destroy()
    this.hearts = []
  }

  private createHand(x: number, y: number) {
    const hand = this.add.graphics({ x, y })
    hand.fillStyle(0x3a2b22).fillRoundedRect(2, 10, 20, 20, 5)
    hand.fillStyle(0xf2c8a0).fillRoundedRect(3, 11, 18, 18, 4)
    hand.fillStyle(0x3a2b22)
    for (let i = 0; i < 3; i++) {
      hand.fillRoundedRect(4 + i * 6, 4, 5, 12, 2)
    }
    hand.fillStyle(0xf2c8a0)
    for (let i = 0; i < 3; i++) {
      hand.fillRoundedRect(5 + i * 6, 5, 3, 10, 1)
    }
    hand.fillStyle(0x3a2b22).fillRoundedRect(-4, 17, 9, 6, 3)
    hand.fillStyle(0xf2c8a0).fillRoundedRect(-3, 18, 7, 4, 2)
    hand.setDepth(1001)
    return hand
  }

  private registerPigeonAnimations() {
    const sheets = [
      { key: 'pigeon-idle', frames: 4 },
      { key: 'pigeon-walk', frames: 6 },
      { key: 'pigeon-peck', frames: 4 },
      { key: 'pigeon-bath', frames: 4 },
      { key: 'pigeon-sleepy', frames: 12 },
      { key: 'pigeon-sleep', frames: 4 },
    ]

    for (const sheet of sheets) {
      const texture = this.textures.get(sheet.key)
      for (let i = 0; i < sheet.frames; i++) {
        texture.add(i, 0, i * 64, 0, 64, 64)
      }
    }

    const animations = [
      { key: 'pigeon-idle', end: 3, frameRate: 6, repeat: -1 },
      { key: 'pigeon-walk', end: 5, frameRate: 12, repeat: -1 },
      { key: 'pigeon-peck', end: 3, frameRate: 6, repeat: 0 },
      { key: 'pigeon-bath', end: 3, frameRate: 6, repeat: 0 },
      { key: 'pigeon-sleepy', end: 11, frameRate: 3, repeat: -1 },
      { key: 'pigeon-sleep', end: 3, frameRate: 3, repeat: -1 },
    ]
    for (const animation of animations) {
      this.anims.create({
        key: animation.key,
        frames: this.anims.generateFrameNumbers(animation.key, {
          start: 0,
          end: animation.end,
        }),
        frameRate: animation.frameRate,
        repeat: animation.repeat,
      })
    }
  }

  private drawBackground() {
    if (this.layout.environment === 'indoor') {
      this.drawIndoor(this.layout)
    } else {
      this.drawGarden(this.layout)
    }
  }

  private drawGarden(layout: GardenLayout) {
    const bg = this.add.graphics()
    const { width, height, skyHeight, treeX, flowers } = layout

    bg.fillStyle(0xa9dcf2).fillRect(0, 0, width, skyHeight)
    bg.fillStyle(0x7fc95c).fillRect(0, skyHeight, width, height - skyHeight)
    bg.fillStyle(0x76bf54)
    for (let y = skyHeight + 30; y < height; y += 80) {
      bg.fillRect(0, y, width, 40)
    }

    // 멀리 보이는 수풀
    bg.fillStyle(0x5fa84a)
    for (let x = -20; x < width + 40; x += 96) {
      bg.fillCircle(x, skyHeight + 6, 44)
    }

    // 나무
    bg.fillStyle(0x8a5a32).fillRect(treeX - 12, 34, 24, 96)
    bg.fillStyle(0x4f9640).fillCircle(treeX, 34, 58)
    bg.fillStyle(0x63ad4c)
    bg.fillCircle(treeX - 24, 46, 38)
    bg.fillCircle(treeX + 26, 44, 34)

    // 울타리
    bg.fillStyle(0xb9854c)
    for (let x = 12; x < width; x += 64) {
      bg.fillRect(x, 54, 14, 84)
    }
    bg.fillRect(0, 72, width, 8)
    bg.fillRect(0, 108, width, 8)
    bg.fillStyle(0xd8a96a)
    for (let x = 12; x < width; x += 64) {
      bg.fillRect(x, 54, 5, 84)
    }

    // 꽃
    for (const flower of flowers) {
      this.drawFlower(bg, flower.x, flower.y)
    }
  }

  private drawIndoor(layout: IndoorLayout) {
    const bg = this.add.graphics()
    const { width, height, wallHeight, window: win, plant } = layout

    // 벽과 벽지 줄무늬
    bg.fillStyle(0xe7d4b4).fillRect(0, 0, width, wallHeight)
    bg.fillStyle(0xdfc9a5)
    for (let x = 24; x < width; x += 72) {
      bg.fillRect(x, 0, 22, wallHeight)
    }

    // 걸레받이
    bg.fillStyle(0x8a5a32).fillRect(0, wallHeight - 16, width, 16)
    bg.fillStyle(0xb9854c).fillRect(0, wallHeight - 16, width, 4)

    // 나무 바닥
    bg.fillStyle(0xc49a6c).fillRect(0, wallHeight, width, height - wallHeight)
    bg.fillStyle(0xb5885b)
    for (let y = wallHeight + 26; y < height; y += 46) {
      bg.fillRect(0, y, width, 3)
    }
    bg.fillStyle(0xb98d5f)
    for (let x = 0; x < width; x += 140) {
      bg.fillRect(x, wallHeight, 3, height - wallHeight)
    }

    // 창문
    const wx = win.x
    const wy = win.y
    const ww = win.width
    const wh = win.height
    bg.fillStyle(0x6b4a2f).fillRect(wx - 10, wy - 10, ww + 20, wh + 20)
    bg.fillStyle(0xa9dcf2).fillRect(wx, wy, ww, wh)
    bg.fillStyle(0xd9f2ff).fillRect(wx + 8, wy + 8, ww - 16, 22)
    bg.fillStyle(0xffffff, 0.75)
    bg.fillCircle(wx + 34, wy + 38, 12)
    bg.fillCircle(wx + 48, wy + 34, 9)
    bg.fillStyle(0xf3e6cf)
    bg.fillRect(wx + ww / 2 - 4, wy, 8, wh)
    bg.fillRect(wx, wy + wh / 2 - 4, ww, 8)
    bg.fillRect(wx - 14, wy + wh, ww + 28, 10)

    // 창문에서 들어오는 햇빛
    const beamEndX = Math.min(width, wx + ww + 150)
    bg.fillStyle(0xffe9a8, 0.18)
    bg.fillPoints(
      [
        new Phaser.Geom.Point(wx + 6, wy + wh),
        new Phaser.Geom.Point(wx + ww - 6, wy + wh),
        new Phaser.Geom.Point(beamEndX, height),
        new Phaser.Geom.Point(wx + 30, height),
      ],
      true,
    )

    // 러그
    bg.fillStyle(0x8f6f5a, 0.22).fillEllipse(width / 2, wallHeight + 120, width * 0.4, 84)
    bg.fillStyle(0xb08b70, 0.18).fillEllipse(width / 2, wallHeight + 120, width * 0.3, 56)

    // 벽 액자
    bg.fillStyle(0x6b4a2f).fillRect(40, 60, 72, 56)
    bg.fillStyle(0xfff8e8).fillRect(46, 66, 60, 44)
    bg.fillStyle(0x7fc95c).fillRect(52, 96, 48, 8)
    bg.fillStyle(0xe07a9a).fillCircle(66, 84, 6)
    bg.fillStyle(0xf2e6a8).fillCircle(88, 82, 5)

    // 화분
    this.drawPlant(bg, plant.x, plant.y)
  }

  private drawPlant(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
  ) {
    g.fillStyle(0x6b4a2f).fillRect(x - 25, y - 4, 50, 10)
    g.fillStyle(0xa05c3b)
    g.fillRect(x - 20, y, 40, 30)
    g.fillStyle(0xc97a50).fillRect(x - 16, y + 2, 8, 24)

    g.fillStyle(0x3f7a36).fillRect(x - 3, y - 58, 6, 56)
    g.fillStyle(0x4f9640)
    g.fillCircle(x - 18, y - 58, 18)
    g.fillCircle(x + 18, y - 52, 16)
    g.fillCircle(x, y - 78, 20)
    g.fillStyle(0x63ad4c)
    g.fillCircle(x - 14, y - 66, 10)
    g.fillCircle(x + 10, y - 72, 9)
  }

  private drawFlower(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
  ) {
    g.fillStyle(0x4f9640).fillRect(x - 1, y, 3, 12)
    g.fillStyle(0xf2e6a8).fillCircle(x, y - 2, 5)
    g.fillStyle(0xe07a9a).fillCircle(x, y - 2, 3)
  }

  private createFeedBowl(x: number, y: number) {
    const bowl = this.add.graphics({ x, y })
    bowl.fillStyle(0x2f4a25, 0.18).fillEllipse(0, 14, 62, 14)
    bowl.fillStyle(0x5d3b1f).fillEllipse(0, 4, 58, 36)
    bowl.fillStyle(0x8a5a32).fillRect(-28, -4, 56, 14)
    bowl.fillStyle(0x8a5a32).fillEllipse(0, 8, 56, 26)
    bowl.fillStyle(0xb07a45).fillEllipse(0, -8, 54, 24)
    bowl.fillStyle(0x5d3b1f).fillEllipse(0, -8, 44, 17)
    bowl.fillStyle(0xd9b36a)
    bowl.fillRect(-13, -11, 4, 4)
    bowl.fillRect(-2, -13, 4, 4)
    bowl.fillRect(9, -10, 4, 4)
    bowl.fillStyle(0xd8a96a, 0.7).fillEllipse(-10, -14, 14, 3)
    bowl.setDepth(y + 8)
  }

  private createWaterBowl(x: number, y: number) {
    const tub = this.add.graphics({ x, y })
    tub.fillStyle(0x2f4a25, 0.18).fillEllipse(0, 26, 112, 18)
    tub.fillStyle(0x3d5a6b).fillEllipse(0, 8, 106, 52)
    tub.fillStyle(0x4f95c9).fillRect(-48, -6, 96, 22)
    tub.fillStyle(0x4f95c9).fillEllipse(0, 14, 96, 38)
    tub.fillStyle(0x9fd6f5).fillEllipse(0, -10, 104, 34)
    tub.fillStyle(0x3f7fb3).fillEllipse(0, -10, 86, 26)
    tub.fillStyle(0x4f95c9).fillEllipse(0, -8, 82, 22)
    tub.fillStyle(0x9fd6f5)
    tub.fillRect(-30, -12, 16, 2)
    tub.fillRect(-6, -15, 20, 2)
    tub.fillRect(16, -10, 12, 2)
    tub.fillCircle(-32, -20, 4)
    tub.fillCircle(-23, -26, 3)
    tub.fillCircle(24, -21, 4)
    tub.setDepth(y + 8)

    // 욕조 주변 소품은 욕조보다 뒤에 두어 가리지 않도록 한다.
    const props = this.add.graphics()
    props.fillStyle(0x2b2b33).fillRoundedRect(x - 100, y - 34, 16, 26, 3)
    props.fillStyle(0x7fc9a5).fillRoundedRect(x - 99, y - 33, 14, 24, 2)
    props.fillStyle(0x2b2b33).fillRect(x - 96, y - 40, 8, 6)
    props.fillStyle(0xdde0e6).fillRect(x - 95, y - 26, 10, 3)
    props.fillStyle(0x2b2b33).fillEllipse(x + 72, y - 6, 24, 14)
    props.fillStyle(0xf2e6a8).fillEllipse(x + 72, y - 7, 20, 10)
    props.fillStyle(0x2b2b33).fillRoundedRect(x + 70, y - 44, 30, 14, 3)
    props.fillStyle(0xdde0e6).fillRoundedRect(x + 71, y - 43, 28, 12, 2)
    props.fillStyle(0x7a63a8).fillRect(x + 74, y - 37, 22, 2)
    props.setDepth(y + 4)
  }

  private swingPivot() {
    return {
      x: this.layout.swing.x,
      y: this.layout.swing.y - SWING_PIVOT_HEIGHT,
    }
  }

  private swingApproach() {
    return {
      x: this.layout.swing.x - 46,
      y: this.layout.swing.y - 8,
    }
  }

  private createSwing() {
    const { x, y } = this.layout.swing
    const pivot = this.swingPivot()

    const frame = this.add.graphics()
    frame.fillStyle(0x2f4a25, 0.18)
    frame.fillEllipse(x - 52, y + 4, 30, 10)
    frame.fillEllipse(x + 52, y + 4, 30, 10)
    frame.fillStyle(0x6b4a2f)
    frame.fillRect(x - 58, pivot.y, 12, SWING_PIVOT_HEIGHT)
    frame.fillRect(x + 46, pivot.y, 12, SWING_PIVOT_HEIGHT)
    frame.fillStyle(0x8a5a32).fillRect(x - 66, pivot.y - 10, 132, 12)
    frame.fillStyle(0x5d3b1f).fillRect(x - 66, pivot.y + 2, 132, 4)
    frame.setDepth(y - 2)

    const seat = this.add.graphics()
    seat.lineStyle(3, 0xb9854c)
    seat.lineBetween(-20, 0, -20, SWING_ROPE_LENGTH)
    seat.lineBetween(20, 0, 20, SWING_ROPE_LENGTH)
    seat.fillStyle(0x6b4a2f).fillRoundedRect(-26, SWING_ROPE_LENGTH - 4, 52, 10, 2)
    seat.fillStyle(0xb9854c).fillRect(-24, SWING_ROPE_LENGTH - 3, 48, 4)

    this.swingSeat = this.add.container(pivot.x, pivot.y, [seat])
    this.swingSeat.setDepth(y - 1)
  }

  private play() {
    if (this.pigeon.isBusy() || this.sleepState !== 'awake') return
    this.startAction()
    const approach = this.swingApproach()
    this.pigeon.walkForAction(approach.x, approach.y, this.layout.swing.x, () =>
      this.startSwingRide(),
    )
  }

  private startSwingRide() {
    const pivot = this.swingPivot()
    this.ridingSwing = true
    this.pigeon.playIdle()
    this.pigeon.setDepth(1005)

    // 그릇 앞에서 그네 판 위로 살짝 뛰어오른다.
    this.tweens.add({
      targets: this.pigeon,
      x: pivot.x,
      y: pivot.y + SWING_ROPE_LENGTH - SWING_PIGEON_LIFT,
      duration: 480,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.syncSwingPigeon(0)
        const motion = { phase: 0 }
        this.swingTween = this.tweens.add({
          targets: motion,
          phase: Math.PI * 4,
          duration: SWING_DURATION,
          ease: 'Linear',
          onUpdate: () => this.syncSwingPigeon(Math.sin(motion.phase) * SWING_MAX_ANGLE),
          onComplete: () => {
            this.swingTween = undefined
            this.syncSwingPigeon(0)
            this.endSwingRide()
          },
        })
        this.playSfx('swing')
        this.spawnSwingFaces()
      },
    })
  }

  private syncSwingPigeon(angle: number) {
    const pivot = this.swingPivot()
    const radius = SWING_ROPE_LENGTH - SWING_PIGEON_LIFT
    const rad = Phaser.Math.DegToRad(angle)

    this.swingSeat?.setAngle(angle)
    this.pigeon.setPosition(
      pivot.x + Math.sin(rad) * radius,
      pivot.y + Math.cos(rad) * radius,
    )
    this.pigeon.setAngle(angle)
    this.pigeon.setDepth(1005)
  }

  private endSwingRide() {
    const approach = this.swingApproach()
    this.tweens.add({
      targets: this.pigeon,
      x: approach.x,
      y: approach.y,
      angle: 0,
      duration: 520,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.ridingSwing = false
        this.clearSwingFaces()
        this.pigeon.setDepth(approach.y)
        this.onPigeonPlayed()
        this.finishAction()
      },
    })
  }

  private spawnSwingFaces() {
    const total = 5
    for (let i = 0; i < total; i++) {
      const face = this.createSwingFace(
        this.pigeon.x + Phaser.Math.Between(-16, 16),
        this.pigeon.y - Phaser.Math.Between(6, 22),
      )
      this.swingFaces.push(face)
      this.tweens.add({
        targets: face,
        x: face.x + Phaser.Math.Between(-14, 14),
        y: face.y - Phaser.Math.Between(38, 68),
        alpha: 0,
        duration: Phaser.Math.Between(900, 1200),
        delay: 240 + i * 150,
        ease: 'Sine.easeOut',
        onComplete: () => {
          const index = this.swingFaces.indexOf(face)
          if (index === -1) return
          this.swingFaces.splice(index, 1)
          face.destroy()
        },
      })
    }
  }

  private createSwingFace(x: number, y: number) {
    const face = this.add.graphics({ x, y })
    const pixels = [
      '....KKKK....',
      '..KKYYYYKK..',
      '.KYYYYYYYYK.',
      'KYYYYYYYYYYK',
      'KYYKKYYKKYYK',
      'KYYKKYYKKYYK',
      'KYYYYYYYYYYK',
      'KYYKYYYYKYYK',
      'KYYYKKKKYYYK',
      '.KYYYYYYYYK.',
      '..KKYYYYKK..',
      '....KKKK....',
    ]

    face.fillStyle(0x2b2b33)
    for (let row = 0; row < pixels.length; row++) {
      for (let col = 0; col < pixels[row].length; col++) {
        if (pixels[row][col] === 'K') face.fillRect(col * 2, row * 2, 2, 2)
      }
    }
    face.fillStyle(0xffd94a)
    for (let row = 0; row < pixels.length; row++) {
      for (let col = 0; col < pixels[row].length; col++) {
        if (pixels[row][col] === 'Y') face.fillRect(col * 2, row * 2, 2, 2)
      }
    }
    face.setDepth(1002)
    return face
  }

  private clearSwingFaces() {
    for (const face of this.swingFaces) face.destroy()
    this.swingFaces = []
  }
}
