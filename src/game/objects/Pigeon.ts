import Phaser from 'phaser'
import { WAKEUP_DURATION } from '../constants'

// 4프레임 6fps × 6회 재생 = 약 4초
const PECK_REPEATS = 5
// 4프레임 6fps × 5회 재생 = 약 3.3초
const BATH_REPEATS = 4

// Sleepy 스프라이트와 같은 고개 자세(프레임별 아래·앞 이동량)
const SLEEPY_POSES = [
  { dip: 0, forward: 0 },
  { dip: 2, forward: 1 },
  { dip: 4, forward: 2 },
  { dip: 4, forward: 2 },
  { dip: 2, forward: 1 },
  { dip: 0, forward: 0 },
  { dip: 0, forward: 0 },
  { dip: 3, forward: 1 },
  { dip: 6, forward: 3 },
  { dip: 8, forward: 4 },
  { dip: 8, forward: 4 },
  { dip: 3, forward: 2 },
] as const

export class Pigeon extends Phaser.GameObjects.Container {
  private readonly sprite: Phaser.GameObjects.Sprite
  private walkTween?: Phaser.Tweens.Tween
  private busy = false

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y)

    const shadow = scene.add.ellipse(0, 24, 54, 11, 0x2f4a25, 0.2)
    const sprite = scene.add.sprite(0, 0, 'pigeon-idle', 0)
    this.add([shadow, sprite])
    this.sprite = sprite

    // 스프라이트의 실제 그려지는 영역만 클릭/드래그 대상으로 사용한다.
    this.setSize(64, 64)
    this.setInteractive(
      new Phaser.Geom.Rectangle(4, 12, 52, 42),
      Phaser.Geom.Rectangle.Contains,
    )
    scene.add.existing(this)

    sprite.play('pigeon-idle', true)
  }

  isBusy() {
    return this.busy
  }

  isFacingLeft() {
    return this.sprite.flipX
  }

  beginAction() {
    this.walkTween?.stop()
    this.walkTween = undefined
    this.busy = true
  }

  endAction() {
    this.busy = false
    this.playIdle()
  }

  walkTo(x: number, y: number, onArrive?: () => void) {
    if (this.busy) return
    this.startWalk(x, y, onArrive)
  }

  walkForAction(x: number, y: number, faceX: number, onArrive: () => void) {
    this.startWalk(x, y, () => {
      this.sprite.setFlipX(faceX < this.x)
      onArrive()
    })
  }

  playPeck(onDone: () => void) {
    this.sprite.once('animationcomplete', () => {
      this.playIdle()
      onDone()
    })
    this.sprite.play({ key: 'pigeon-peck', repeat: PECK_REPEATS }, true)
  }

  playBath(onDone: () => void) {
    this.sprite.once('animationcomplete', () => {
      this.playIdle()
      onDone()
    })
    this.sprite.play({ key: 'pigeon-bath', repeat: BATH_REPEATS }, true)
  }

  stopMoving() {
    if (this.busy) return
    this.walkTween?.stop()
    this.walkTween = undefined
    this.playIdle()
  }

  playSleepy() {
    this.walkTween?.stop()
    this.walkTween = undefined
    this.sprite.play('pigeon-sleepy', true)
  }

  playSleep() {
    this.sprite.play('pigeon-sleep', true)
  }

  playWakeUp(onDone: () => void) {
    this.sprite.play('pigeon-idle', true)
    this.scene.tweens.add({
      targets: this,
      scaleY: this.scaleY * 1.12,
      duration: WAKEUP_DURATION / 4,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeOut',
      onComplete: onDone,
    })
  }

  // 현재 프레임의 콧구멍 좌표(월드 기준). 방울이 고개 움직임을 따라가도록 매 프레임 갱신한다.
  getNostrilPosition() {
    const key = this.sprite.anims.currentAnim?.key
    // Phaser 텍스처 프레임 인덱스는 __BASE(0) 다음부터 시작하므로 0-based로 되돌린다.
    const frame = Phaser.Math.Clamp(
      (this.sprite.anims.currentFrame?.index ?? 1) - 1,
      0,
      key === 'pigeon-sleepy' ? SLEEPY_POSES.length - 1 : 3,
    )

    let nostril = { x: 50, y: 21 }
    if (key === 'pigeon-sleepy') {
      const pose = SLEEPY_POSES[frame]
      nostril = { x: 43 + pose.forward + 7, y: 22 + pose.dip - 1 }
    } else if (key === 'pigeon-sleep') {
      const hy = 44 + [0, 1, 0, -1][frame]
      nostril = { x: 50, y: hy + 1 }
    }

    const flip = this.sprite.flipX ? -1 : 1
    return new Phaser.Math.Vector2(
      this.x + (nostril.x - 32) * this.scaleX * flip,
      this.y + (nostril.y - 32) * this.scaleY,
    )
  }

  private startWalk(x: number, y: number, onArrive?: () => void) {
    this.walkTween?.stop()
    this.sprite.setFlipX(x < this.x)
    this.sprite.play('pigeon-walk', true)

    const distance = Phaser.Math.Distance.Between(this.x, this.y, x, y)
    this.walkTween = this.scene.tweens.add({
      targets: this,
      x,
      y,
      duration: Math.max(300, distance * 3.2),
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.walkTween = undefined
        if (onArrive) onArrive()
        else this.playIdle()
      },
    })
  }

  private playIdle() {
    this.sprite.play('pigeon-idle', true)
  }
}
