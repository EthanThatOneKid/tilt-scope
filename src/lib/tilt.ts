/** Tilt is how the device is held, worked out from which way is up. */
export type Tilt = Readonly<{
  /** Clockwise degrees the device is turned from its natural upright, 0 to 360. */
  roll: number
  /** True when the screen faces the sky or floor, where roll means little. */
  flat: boolean
  /** Front-to-back tilt, -180 to 180. */
  beta: number
  /** Left-to-right tilt, -90 to 90. */
  gamma: number
}>

/** Pose names the way a device is held. */
export type Pose = Readonly<{ shape: 'portrait' | 'landscape' | 'flat'; turn: string }>

const RAD = Math.PI / 180
const TURNS = ['upright', 'turned clockwise', 'upside down', 'turned counterclockwise']

/** normalizeDegrees wraps any angle into 0 to 360. */
export function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

function isFlat(upX: number, upY: number): boolean {
  return Math.hypot(upX, upY) < 0.35
}

/**
 * tiltFromAngles reads the beta and gamma of a deviceorientation event. It goes
 * through the "up" direction, so roll stays steady where gamma alone jumps
 * between -90 and 90.
 */
export function tiltFromAngles(beta: number, gamma: number): Tilt {
  const upX = -Math.cos(beta * RAD) * Math.sin(gamma * RAD)
  const upY = Math.sin(beta * RAD)
  return { roll: normalizeDegrees(Math.atan2(-upX, upY) / RAD), flat: isFlat(upX, upY), beta, gamma }
}

/**
 * tiltFromGravity reads an accelerometer: x to the right of the screen, y to its
 * top, z out of it, with the axis that points up positive. It returns undefined
 * in free fall, when nothing points up.
 */
export function tiltFromGravity(x: number, y: number, z: number): Tilt | undefined {
  const size = Math.hypot(x, y, z)
  if (size < 1) return undefined
  const [upX, upY, upZ] = [x / size, y / size, z / size]
  const pitch = Math.asin(upY) / RAD
  // Beta passes 90 once the screen faces down, which keeps gamma within 90.
  const faceDown = upZ < 0
  return {
    roll: normalizeDegrees(Math.atan2(-upX, upY) / RAD),
    flat: isFlat(upX, upY),
    beta: faceDown ? (pitch < 0 ? -180 : 180) - pitch : pitch,
    gamma: Math.atan2(faceDown ? upX : -upX, Math.abs(upZ)) / RAD,
  }
}

/** poseOf names a tilt, given whether the device's natural shape is portrait. */
export function poseOf(tilt: Tilt, naturallyPortrait: boolean): Pose {
  if (tilt.flat) return { shape: 'flat', turn: Math.abs(tilt.beta) > 90 ? 'screen down' : 'screen up' }
  const quarter = Math.round(tilt.roll / 90) % 4
  return { shape: naturallyPortrait === (quarter % 2 === 0) ? 'portrait' : 'landscape', turn: TURNS[quarter] }
}

/** isNaturallyPortrait tells a phone from a laptop or a landscape tablet. */
export function isNaturallyPortrait(type: string, angle: number): boolean {
  return type.startsWith('portrait') === (angle % 180 === 0)
}
