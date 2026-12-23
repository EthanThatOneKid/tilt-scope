/** Tilt is how the device is held, worked out from which way is up. */
export type Tilt = Readonly<{
  /** Clockwise degrees the device is turned from its natural upright, 0 to 360. */
  roll: number
  /** True when the screen faces the sky or floor, where roll means little. */
  flat: boolean
  /** Degrees the screen faces up (90 is face up) or down (-90 is face down). 0 is vertical. */
  lean: number
}>

/** Pose names the way a device is held. */
export type Pose = Readonly<{ shape: 'portrait' | 'landscape' | 'flat'; turn: string }>

const RAD = Math.PI / 180
const TURNS = ['upright', 'turned clockwise', 'upside down', 'turned counterclockwise']

/** normalizeDegrees wraps any angle into 0 to 360. */
export function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/**
 * tiltFromUp splits the "up" direction, as the device sees it, into two angles
 * that can change at the same time without disturbing each other.
 */
function tiltFromUp(x: number, y: number, z: number): Tilt {
  return {
    roll: normalizeDegrees(Math.atan2(-x, y) / RAD),
    lean: Math.atan2(z, Math.hypot(x, y)) / RAD,
    flat: Math.hypot(x, y) < 0.35,
  }
}

/** tiltFromAngles reads the beta and gamma of a deviceorientation event. */
export function tiltFromAngles(beta: number, gamma: number): Tilt {
  const [b, g] = [beta * RAD, gamma * RAD]
  return tiltFromUp(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g))
}

/**
 * tiltFromGravity reads an accelerometer: x to the right of the screen, y to its
 * top, z out of it, with the axis that points up positive. It returns undefined
 * in free fall, when nothing points up.
 */
export function tiltFromGravity(x: number, y: number, z: number): Tilt | undefined {
  const size = Math.hypot(x, y, z)
  return size < 1 ? undefined : tiltFromUp(x / size, y / size, z / size)
}

/** poseOf names a tilt, given whether the device's natural shape is portrait. */
export function poseOf(tilt: Tilt, naturallyPortrait: boolean): Pose {
  if (tilt.flat) return { shape: 'flat', turn: tilt.lean < 0 ? 'screen down' : 'screen up' }
  const quarter = Math.round(tilt.roll / 90) % 4
  return { shape: naturallyPortrait === (quarter % 2 === 0) ? 'portrait' : 'landscape', turn: TURNS[quarter] }
}

/** leanWord says which way a lean goes. */
export function leanWord(lean: number): string {
  const degrees = Math.round(lean)
  if (degrees === 0) return 'vertical'
  return degrees > 0 ? 'leaning back' : 'leaning forward'
}

/** isNaturallyPortrait tells a phone from a laptop or a landscape tablet. */
export function isNaturallyPortrait(type: string, angle: number): boolean {
  return type.startsWith('portrait') === (angle % 180 === 0)
}
