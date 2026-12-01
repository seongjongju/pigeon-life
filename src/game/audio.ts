import type { Environment } from './constants'

const SETTINGS_KEY = 'pigeon-life-audio'
const SETTINGS_VERSION = 2
const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD = 0.12
const MASTER_GAIN = 0.32
const SFX_GAIN = 0.5

export type SfxKind = 'dialogue' | 'eat' | 'bathe' | 'pet' | 'swing' | 'bubblePop'

export type SoundSettings = {
  bgmMuted: boolean
  bgmVolume: number
  sfxMuted: boolean
  sfxVolume: number
}

type StoredSettings = SoundSettings & { version: number }

// iOS Safari는 Web Audio를 벨소리 채널로 보내 무음 스위치와 자동재생 정책에 묶인다.
function primeIosAudioSession() {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'playback'
  } catch {
    // 지원하지 않는 브라우저에서는 아무 것도 하지 않는다.
  }
}

type Song = {
  bpm: number
  lead: readonly (number | null)[]
  bass: readonly (number | null)[]
  leadWave: OscillatorType
  leadGain: number
  bassGain: number
}

// 정원: 느린 C장조 Pentatonic. 실내: 조금 더 또렷한 A단조 계열.
const SONGS: Record<Environment, Song> = {
  garden: {
    bpm: 96,
    lead: [
      72, null, 76, null, 79, null, 76, null,
      74, null, 77, null, 81, null, 77, null,
      76, null, 79, null, 84, null, 79, null,
      72, null, 76, null, 74, null, 72, null,
    ],
    bass: [
      48, null, null, null, 55, null, null, null,
      50, null, null, null, 57, null, null, null,
      53, null, null, null, 60, null, null, null,
      48, null, 55, null, 43, null, null, null,
    ],
    leadWave: 'triangle',
    leadGain: 0.5,
    bassGain: 0.32,
  },
  indoor: {
    bpm: 108,
    lead: [
      69, null, 72, null, 76, null, 72, null,
      74, null, 77, null, 81, null, 77, null,
      76, null, 72, null, 69, null, 72, null,
      74, null, 71, null, 69, null, null, null,
    ],
    bass: [
      45, null, null, null, 52, null, null, null,
      50, null, null, null, 57, null, null, null,
      48, null, null, null, 55, null, null, null,
      45, null, 52, null, 40, null, null, null,
    ],
    leadWave: 'square',
    leadGain: 0.29,
    bassGain: 0.26,
  },
}

const DEFAULT_SETTINGS: SoundSettings = {
  bgmMuted: true,
  bgmVolume: 0.6,
  sfxMuted: true,
  sfxVolume: 0.7,
}

function clampVolume(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback
}

export function loadSoundSettings(): SoundSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }

    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (parsed.version === SETTINGS_VERSION) {
      return {
        bgmMuted: typeof parsed.bgmMuted === 'boolean' ? parsed.bgmMuted : DEFAULT_SETTINGS.bgmMuted,
        bgmVolume: clampVolume(parsed.bgmVolume, DEFAULT_SETTINGS.bgmVolume),
        sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : DEFAULT_SETTINGS.sfxMuted,
        sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      }
    }

    // v1의 단일 음소거/볼륨은 BGM 설정으로 옮기고, 효과음은 기본 음소거로 둔다.
    if (parsed.version === 1) {
      return {
        bgmMuted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.bgmMuted,
        bgmVolume: clampVolume(parsed.volume, DEFAULT_SETTINGS.bgmVolume),
        sfxMuted: DEFAULT_SETTINGS.sfxMuted,
        sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      }
    }

    return { ...DEFAULT_SETTINGS }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSoundSettings(settings: SoundSettings) {
  try {
    const stored: StoredSettings = { ...settings, version: SETTINGS_VERSION }
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored))
  } catch {
    // 저장 실패는 소리 재생을 막지 않는다.
  }
}

function midiToFrequency(note: number) {
  return 440 * 2 ** ((note - 69) / 12)
}

export class SoundPlayer {
  private ctx?: AudioContext
  private master?: GainNode
  private bgmGain?: GainNode
  private musicGain?: GainNode
  private sfxGain?: GainNode
  private noiseBuffer?: AudioBuffer
  private timer?: number
  private switchTimer?: number
  private settings: SoundSettings
  private environment: Environment
  private unlocked = false
  private disposed = false
  private nextNoteTime = 0
  private step = 0

  constructor(settings: SoundSettings, environment: Environment) {
    this.settings = { ...settings }
    this.environment = environment
  }

  start() {
    if (this.ctx || this.disposed) return

    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioContextClass) return

    const ctx = new AudioContextClass()
    this.ctx = ctx

    this.master = ctx.createGain()
    // 브라우저 자동재생 정책 때문에 로드 시에는 항상 음소거로 시작한다.
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    this.bgmGain = ctx.createGain()
    this.bgmGain.gain.value = 0
    this.bgmGain.connect(this.master)

    this.musicGain = ctx.createGain()
    this.musicGain.gain.value = 1
    this.musicGain.connect(this.bgmGain)

    this.sfxGain = ctx.createGain()
    this.sfxGain.gain.value = 0
    this.sfxGain.connect(this.master)

    const noiseLength = Math.floor(ctx.sampleRate * 0.5)
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate)
    const samples = noiseBuffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    this.noiseBuffer = noiseBuffer

    this.nextNoteTime = ctx.currentTime + 0.05
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS)
    void ctx.resume().catch(() => {})

    window.addEventListener('pointerdown', this.unlock, { passive: true })
    window.addEventListener('touchstart', this.unlock, { passive: true })
    window.addEventListener('touchend', this.unlock, { passive: true })
    window.addEventListener('mousedown', this.unlock, { passive: true })
    window.addEventListener('mouseup', this.unlock, { passive: true })
    window.addEventListener('keydown', this.unlock)
    document.addEventListener('visibilitychange', this.handleVisibility)
  }

  setEnvironment(environment: Environment) {
    if (this.disposed || this.environment === environment) return
    this.environment = environment

    if (!this.ctx || !this.musicGain) return
    const ctx = this.ctx
    const now = ctx.currentTime
    this.musicGain.gain.cancelScheduledValues(now)
    this.musicGain.gain.setTargetAtTime(0, now, 0.06)

    window.clearTimeout(this.switchTimer)
    this.switchTimer = window.setTimeout(() => {
      if (this.disposed) return
      this.step = 0
      this.nextNoteTime = ctx.currentTime + 0.05
      this.musicGain?.gain.setTargetAtTime(1, ctx.currentTime, 0.12)
    }, 260)
  }

  setBgmMuted(muted: boolean) {
    this.settings.bgmMuted = muted
    saveSoundSettings(this.settings)
    this.applyGain()
  }

  setBgmVolume(volume: number) {
    this.settings.bgmVolume = Math.min(1, Math.max(0, volume))
    saveSoundSettings(this.settings)
    this.applyGain()
  }

  setSfxMuted(muted: boolean) {
    this.settings.sfxMuted = muted
    saveSoundSettings(this.settings)
    this.applyGain()
  }

  setSfxVolume(volume: number) {
    this.settings.sfxVolume = Math.min(1, Math.max(0, volume))
    saveSoundSettings(this.settings)
    this.applyGain()
  }

  playSfx(kind: SfxKind) {
    const ctx = this.ctx
    const output = this.sfxGain
    if (
      this.settings.sfxMuted ||
      !ctx ||
      !output ||
      this.disposed ||
      ctx.state !== 'running'
    ) {
      return
    }

    const now = ctx.currentTime + 0.01
    switch (kind) {
      case 'dialogue':
        this.tone(520, now, 0.11, 'triangle', 0.2, output, 640)
        this.tone(620, now + 0.14, 0.13, 'triangle', 0.18, output, 480)
        break
      case 'eat':
        for (let i = 0; i < 3; i++) {
          const time = now + i * 0.11
          this.tone(880, time, 0.045, 'square', 0.1, output, 620)
          this.noise(time, 0.035, 0.08, output, 'highpass', 1400)
        }
        break
      case 'bathe':
        for (let i = 0; i < 3; i++) {
          this.noise(now + i * 0.13, 0.18, 0.14, output, 'bandpass', 1800, 700)
        }
        this.tone(360, now, 0.3, 'sine', 0.06, output, 240)
        break
      case 'pet':
        this.tone(660, now, 0.16, 'sine', 0.13, output, 720)
        this.tone(880, now + 0.1, 0.2, 'triangle', 0.11, output, 990)
        break
      case 'swing':
        this.tone(560, now, 0.12, 'triangle', 0.16, output, 700)
        this.tone(700, now + 0.13, 0.12, 'triangle', 0.16, output, 880)
        this.tone(880, now + 0.26, 0.18, 'triangle', 0.15, output, 660)
        break
      case 'bubblePop':
        this.noise(now, 0.06, 0.22, output, 'highpass', 2200, 1400)
        this.tone(900, now, 0.08, 'sine', 0.18, output, 260)
        break
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true

    window.clearInterval(this.timer)
    window.clearTimeout(this.switchTimer)
    this.removeUnlockListeners()
    document.removeEventListener('visibilitychange', this.handleVisibility)
    void this.ctx?.close().catch(() => {})
  }

  private removeUnlockListeners() {
    window.removeEventListener('pointerdown', this.unlock)
    window.removeEventListener('touchstart', this.unlock)
    window.removeEventListener('touchend', this.unlock)
    window.removeEventListener('mousedown', this.unlock)
    window.removeEventListener('mouseup', this.unlock)
    window.removeEventListener('keydown', this.unlock)
  }

  // 앱이 백그라운드로 가면 소리를 멈추고, 돌아오면 이전 설정을 복원한다.
  private handleVisibility = () => {
    const ctx = this.ctx
    if (!ctx || this.disposed) return

    if (document.visibilityState === 'hidden') {
      void ctx.suspend().catch(() => {})
      return
    }

    if (!this.unlocked) return
    void ctx
      .resume()
      .then(() => {
        if (this.disposed || ctx.state !== 'running') return
        this.nextNoteTime = ctx.currentTime + 0.05
        this.applyGain()
      })
      .catch(() => {})
  }

  // 첫 제스처에서 아주 짧은 무음 소스를 재생해 iOS의 Web Audio 잠금을 푼다.
  private playUnlockTone() {
    const ctx = this.ctx
    if (!ctx) return
    try {
      const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * 0.05)), ctx.sampleRate)
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      gain.gain.value = 0
      source.buffer = buffer
      source.connect(gain)
      gain.connect(ctx.destination)
      source.start(0)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
      }
    } catch {
      // 잠금 해제 실패는 게임 진행을 막지 않는다.
    }
  }

  private unlock = () => {
    const ctx = this.ctx
    if (!ctx || this.disposed) return
    primeIosAudioSession()
    if (this.unlocked && ctx.state === 'running') return

    this.playUnlockTone()
    void ctx
      .resume()
      .then(() => {
        if (this.disposed || ctx.state !== 'running') return
        this.unlocked = true
        this.nextNoteTime = ctx.currentTime + 0.05
        this.applyGain()
      })
      .catch(() => {
        // 다음 제스처에서 다시 시도한다.
      })
  }

  private applyGain() {
    const ctx = this.ctx
    const master = this.master
    const bgmGain = this.bgmGain
    const sfxGain = this.sfxGain
    if (!ctx || !master || !bgmGain || !sfxGain) return

    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(this.unlocked ? 1 : 0, now, 0.06)

    bgmGain.gain.cancelScheduledValues(now)
    bgmGain.gain.setTargetAtTime(
      this.settings.bgmMuted ? 0 : this.settings.bgmVolume * MASTER_GAIN,
      now,
      0.06,
    )

    sfxGain.gain.cancelScheduledValues(now)
    sfxGain.gain.setTargetAtTime(
      this.settings.sfxMuted ? 0 : this.settings.sfxVolume * SFX_GAIN,
      now,
      0.06,
    )
  }

  private schedule() {
    const ctx = this.ctx
    if (!ctx || this.disposed || ctx.state === 'closed') return

    if (ctx.state === 'suspended') {
      this.nextNoteTime = Math.max(this.nextNoteTime, ctx.currentTime + 0.05)
      return
    }

    const song = SONGS[this.environment]
    const stepDuration = 60 / song.bpm / 2
    while (this.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD) {
      this.playStep(song, this.step, this.nextNoteTime, stepDuration)
      this.nextNoteTime += stepDuration
      this.step = (this.step + 1) % song.lead.length
    }
  }

  private playStep(song: Song, step: number, time: number, stepDuration: number) {
    const output = this.musicGain
    if (!output) return

    const lead = song.lead[step]
    if (lead !== null && lead !== undefined) {
      this.tone(midiToFrequency(lead), time, stepDuration * 1.7, song.leadWave, song.leadGain, output)
    }

    const bass = song.bass[step]
    if (bass !== null && bass !== undefined) {
      this.tone(midiToFrequency(bass), time, stepDuration * 3.2, 'sine', song.bassGain, output)
    }
  }

  private tone(
    frequency: number,
    time: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    output: GainNode,
    endFrequency = frequency,
  ) {
    const ctx = this.ctx
    if (!ctx) return

    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, time)
    if (endFrequency !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFrequency),
        time + duration,
      )
    }
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.015)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    osc.connect(envelope)
    envelope.connect(output)
    osc.start(time)
    osc.stop(time + duration + 0.02)
    osc.onended = () => {
      osc.disconnect()
      envelope.disconnect()
    }
  }

  private noise(
    time: number,
    duration: number,
    gain: number,
    output: GainNode,
    filterType: BiquadFilterType,
    frequency: number,
    endFrequency = frequency,
  ) {
    const ctx = this.ctx
    if (!ctx || !this.noiseBuffer) return

    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const envelope = ctx.createGain()
    source.buffer = this.noiseBuffer
    filter.type = filterType
    filter.frequency.setValueAtTime(frequency, time)
    if (endFrequency !== frequency) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFrequency),
        time + duration,
      )
    }
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(output)
    source.start(time)
    source.stop(time + duration + 0.02)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      envelope.disconnect()
    }
  }
}
