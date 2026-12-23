import { tiltFromAngles, tiltFromGravity, type Tilt } from '@/lib/tilt'

/** SensorState is how far the motion sensor has got. "waiting" is connected, with no reading yet. */
export type SensorState = 'idle' | 'starting' | 'waiting' | 'live' | 'denied' | 'unavailable'

/** Source is which sensor the readings come from. */
export type Source = 'orientation' | 'accelerometer'

type Permissioned = { requestPermission?: () => Promise<'granted' | 'denied'> }
type AccelerometerLike = EventTarget & { x: number | null; y: number | null; z: number | null; start(): void; stop(): void }
type HostWindow = Window & {
  Accelerometer?: new (options: { frequency: number }) => AccelerometerLike
  claude?: { use(name: 'permissions'): Promise<{ request(names: string[]): Promise<unknown> } | null> }
}

const host = window as HostWindow
const FPS = 15
const HISTORY = 82
const SILENCE_MS = 3000

function askPermission() {
  if (typeof DeviceOrientationEvent === 'undefined') return undefined
  const event = DeviceOrientationEvent as unknown as Permissioned
  return event.requestPermission?.bind(event)
}

function readScreen() {
  // Safari before 16.4 has no screen.orientation.
  const orientation = screen.orientation as ScreenOrientation | undefined
  return {
    type: orientation?.type ?? (innerWidth > innerHeight ? 'landscape-primary' : 'portrait-primary'),
    angle: orientation?.angle ?? 0,
  }
}

/** Sensors holds the live device tilt, and the screen's own orientation. */
export class Sensors {
  screen = $state.raw(readScreen())
  sensor = $state<SensorState>('idle')
  source = $state<Source>()
  tilt = $state.raw<Tilt>()
  rolls = $state.raw<readonly number[]>([])
  leans = $state.raw<readonly number[]>([])

  #latest: Tilt | undefined
  #accelerometer: AccelerometerLike | undefined
  #silence = 0

  /** watch starts listening and returns a function that stops. */
  watch(): () => void {
    const update = () => this.screen = readScreen()
    const orientation = screen.orientation as ScreenOrientation | undefined
    orientation?.addEventListener('change', update)
    addEventListener('resize', update)
    const clock = setInterval(() => this.#sample(), 1000 / FPS)
    // claude.ai must be asked from a tap. iOS refuses without one, which shows the button.
    if (!host.claude) void this.start('idle')
    return () => {
      orientation?.removeEventListener('change', update)
      removeEventListener('resize', update)
      removeEventListener('deviceorientation', this.#onOrientation)
      this.#stopFallback()
      clearInterval(clock)
      clearTimeout(this.#silence)
    }
  }

  /** start connects to the sensor, and goes to the state "refused" if the browser says no. */
  async start(refused: SensorState = 'denied'): Promise<void> {
    if (this.sensor !== 'idle' && this.sensor !== 'denied' && this.sensor !== 'unavailable') return
    this.sensor = 'starting'
    const ask = askPermission()
    try {
      // iOS needs this call made before anything else uses up the tap.
      if (await ask?.() === 'denied') throw new Error('denied')
    } catch {
      this.sensor = refused
      return
    }
    try {
      await (await host.claude?.use('permissions'))?.request(['motion'])
    } catch {
      // The silence timer reports a refusal.
    }
    addEventListener('deviceorientation', this.#onOrientation)
    // deviceorientation needs a gyroscope on most systems. Many laptops only have an accelerometer.
    // Skip Safari: it always has both, and reports gravity with the opposite sign.
    if (host.Accelerometer || !ask) this.#startAccelerometer()
    clearTimeout(this.#silence)
    this.#silence = window.setTimeout(() => {
      if (this.sensor === 'starting') this.sensor = 'unavailable'
    }, SILENCE_MS)
  }

  #startAccelerometer() {
    this.#stopFallback()
    const useMotionEvent = () => addEventListener('devicemotion', this.#onMotion)
    if (!host.Accelerometer) return useMotionEvent()
    try {
      const accelerometer = new host.Accelerometer({ frequency: FPS })
      accelerometer.addEventListener('activate', () => {
        if (this.sensor !== 'live') this.sensor = 'waiting'
      })
      accelerometer.addEventListener('reading', () => {
        this.#onGravity(accelerometer.x, accelerometer.y, accelerometer.z)
      })
      accelerometer.addEventListener('error', useMotionEvent)
      accelerometer.start()
      this.#accelerometer = accelerometer
    } catch {
      // Thrown when the page is framed without access to the sensor.
      useMotionEvent()
    }
  }

  #stopFallback() {
    this.#accelerometer?.stop()
    this.#accelerometer = undefined
    removeEventListener('devicemotion', this.#onMotion)
  }

  #onOrientation = ({ beta, gamma }: DeviceOrientationEvent) => {
    // Computers without a gyroscope send one event full of nulls.
    if (beta === null || gamma === null) return
    if (this.source !== 'orientation') this.#stopFallback()
    this.#receive('orientation', tiltFromAngles(beta, gamma))
  }

  #onMotion = ({ accelerationIncludingGravity: gravity }: DeviceMotionEvent) => {
    if (gravity) this.#onGravity(gravity.x, gravity.y, gravity.z)
  }

  #onGravity(x: number | null, y: number | null, z: number | null) {
    if (x === null || y === null || z === null) return
    const tilt = tiltFromGravity(x, y, z)
    if (tilt) this.#receive('accelerometer', tilt)
  }

  #receive(source: Source, tilt: Tilt) {
    this.source = source
    this.sensor = 'live'
    this.#latest = tilt
  }

  /** Sensors can fire faster than TOTEMui steps, and go quiet when the device is still. */
  #sample() {
    if (!this.#latest) return
    this.tilt = this.#latest
    // Centre upright on zero so the trace doesn't jump between 0 and 360.
    const signed = this.tilt.roll > 180 ? this.tilt.roll - 360 : this.tilt.roll
    this.rolls = [...this.rolls, Math.round(signed)].slice(-HISTORY)
    this.leans = [...this.leans, Math.round(this.tilt.lean)].slice(-HISTORY)
  }
}
