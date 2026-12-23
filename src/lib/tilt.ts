/** Tilt is how the device is held, worked out from gravity. */
export type Tilt = Readonly<{
  /** Clockwise degrees the device is turned from its natural upright, 0 to 360. */
  roll: number
  /** True when the screen faces the sky or floor, where roll means little. */
  flat: boolean
}>

const RAD = Math.PI / 180

/** normalizeDegrees wraps any angle into 0 to 360. */
export function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/**
 * tiltFrom converts the beta and gamma of a deviceorientation event into a roll.
 * It uses the world's "up" direction as seen by the device, so it stays steady
 * where gamma alone jumps between -90 and 90.
 */
export function tiltFrom(beta: number, gamma: number): Tilt {
  const upX = -Math.cos(beta * RAD) * Math.sin(gamma * RAD)
  const upY = Math.sin(beta * RAD)
  return {
    roll: normalizeDegrees(Math.atan2(-upX, upY) / RAD),
    flat: Math.hypot(upX, upY) < 0.35,
  }
}

/**
 * expectedScreenAngle is the screen.orientation.angle a rotating screen should
 * settle on. The browser's angle grows as the device turns counterclockwise.
 */
export function expectedScreenAngle(roll: number): number {
  return normalizeDegrees(-Math.round(roll / 90) * 90)
}

/** heldAngle is the device roll implied by a screen angle, for use without sensors. */
export function heldAngle(screenAngle: number): number {
  return normalizeDegrees(-screenAngle)
}

/** isNaturallyPortrait tells a phone from a laptop or a landscape tablet. */
export function isNaturallyPortrait(type: string, angle: number): boolean {
  return type.startsWith('portrait') === (angle % 180 === 0)
}
