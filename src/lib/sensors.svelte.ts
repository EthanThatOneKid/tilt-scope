import { tiltFrom, type Tilt } from '@/lib/tilt'

/** SensorState is where the motion sensor is in its start-up. */
export type SensorState = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable'

/** Flip is one change of the screen's orientation. */
export type Flip = Readonly<{ id: number; at: Date; type: string; angle: number }>

type Permissioned = { requestPermission?: () => Promise<'granted' | 'denied'> }
type ArtifactHost = {
  use(name: 'permissions'): Promise<{ request(names: string[]): Promise<unknown> } | null>
}

const HISTORY = 82
const SILENCE_MS = 2000

function readScreen() {
  // Safari before 16.4 has no screen.orientation.
  const orientation = screen.orientation as ScreenOrientation | undefined
  return {
    type: orientation?.type ?? (innerWidth > innerHeight ? 'landscape-primary' : 'portrait-primary'),
    angle: orientation?.angle ?? 0,
    width: innerWidth,
    height: innerHeight,
  }
}

/** Sensors holds the live screen orientation and device tilt. */
export class Sensors {
  screen = $state.raw(readScreen())
  flips = $state.raw<readonly Flip[]>([])
  flipCount = $state(0)
  sensor = $state<SensorState>('idle')
  tilt = $state.raw<Tilt>()
  axes = $state.raw({ alpha: 0, beta: 0, gamma: 0 })
  rolls = $state.raw<readonly number[]>([])

  #latest: DeviceOrientationEvent | undefined
  #silence = 0

  /** watch starts listening and returns a function that stops. */
  watch(): () => void {
    const update = () => this.#updateScreen()
    const orientation = screen.orientation as ScreenOrientation | undefined
    orientation?.addEventListener('change', update)
    addEventListener('resize', update)
    // Sensors fire at up to 60 Hz; TOTEMui steps at 15 fps.
    const clock = setInterval(() => this.#sample(), 1000 / 15)
    return () => {
      orientation?.removeEventListener('change', update)
      removeEventListener('resize', update)
      removeEventListener('deviceorientation', this.#receive)
      clearInterval(clock)
      clearTimeout(this.#silence)
    }
  }

  /** start asks for the motion sensor. Call it from a tap: iOS requires one. */
  async start(): Promise<void> {
    if (this.sensor === 'starting' || this.sensor === 'live') return
    if (typeof DeviceOrientationEvent === 'undefined') {
      this.sensor = 'unavailable'
      return
    }
    this.sensor = 'starting'
    try {
      // iOS needs this call made before anything else uses up the tap.
      const answer = await (DeviceOrientationEvent as unknown as Permissioned).requestPermission?.()
      if (answer === 'denied') {
        this.sensor = 'denied'
        return
      }
    } catch {
      this.sensor = 'denied'
      return
    }
    addEventListener('deviceorientation', this.#receive)
    clearTimeout(this.#silence)
    this.#silence = window.setTimeout(() => {
      if (this.sensor === 'starting') this.sensor = 'unavailable'
    }, SILENCE_MS)
    // Only present when the page is hosted as a claude.ai artifact.
    const host = (window as { claude?: ArtifactHost }).claude
    try {
      await (await host?.use('permissions'))?.request(['motion'])
    } catch {
      // The silence timer reports a refusal.
    }
  }

  #receive = (event: DeviceOrientationEvent) => {
    // Computers without a sensor send one event full of nulls.
    if (event.beta === null || event.gamma === null) return
    this.#latest = event
    this.sensor = 'live'
  }

  #sample() {
    const event = this.#latest
    if (!event) return
    this.#latest = undefined
    const { alpha, beta, gamma } = event
    this.axes = { alpha: alpha ?? 0, beta: beta ?? 0, gamma: gamma ?? 0 }
    this.tilt = tiltFrom(this.axes.beta, this.axes.gamma)
    // Centre upright on zero so the trace doesn't jump between 0 and 360.
    const signed = this.tilt.roll > 180 ? this.tilt.roll - 360 : this.tilt.roll
    this.rolls = [...this.rolls, Math.round(signed)].slice(-HISTORY)
  }

  #updateScreen() {
    const next = readScreen()
    if (next.type !== this.screen.type || next.angle !== this.screen.angle) {
      const flip = { id: ++this.flipCount, at: new Date(), type: next.type, angle: next.angle }
      this.flips = [flip, ...this.flips].slice(0, 6)
    }
    this.screen = next
  }
}
