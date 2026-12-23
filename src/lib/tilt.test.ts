import { describe, expect, test } from 'vitest'
import { expectedScreenAngle, heldAngle, isNaturallyPortrait, normalizeDegrees, tiltFrom } from './tilt'

describe('tiltFrom', () => {
  test.each([
    ['upright', 90, 0, 0],
    ['turned clockwise', 0, 90, 90],
    ['turned counterclockwise', 0, -90, 270],
    ['upside down', -90, 0, 180],
  ])('%s', (_name, beta, gamma, roll) => {
    const tilt = tiltFrom(beta, gamma)
    expect(Math.abs(((tilt.roll - roll + 540) % 360) - 180)).toBeLessThan(0.001)
    expect(tilt.flat).toBe(false)
  })

  test('lying face up or face down is flat', () => {
    expect(tiltFrom(0, 0).flat).toBe(true)
    expect(tiltFrom(180, 0).flat).toBe(true)
  })

  test('the two ways a browser can report one pose agree', () => {
    // Beta b with gamma g is the same up direction as 180-b with g-180.
    expect(tiltFrom(30, 80).roll).toBeCloseTo(tiltFrom(150, -100).roll)
  })
})

test('the screen angle runs opposite to the device roll', () => {
  expect([0, 90, 180, 270].map(expectedScreenAngle)).toEqual([0, 270, 180, 90])
  expect(expectedScreenAngle(50)).toBe(270)
  expect(expectedScreenAngle(350)).toBe(0)
  expect(heldAngle(90)).toBe(270)
})

test('normalizeDegrees wraps both ways', () => {
  expect(normalizeDegrees(-90)).toBe(270)
  expect(normalizeDegrees(720)).toBe(0)
})

test('isNaturallyPortrait', () => {
  expect(isNaturallyPortrait('portrait-primary', 0)).toBe(true)
  expect(isNaturallyPortrait('landscape-primary', 90)).toBe(true)
  expect(isNaturallyPortrait('landscape-primary', 0)).toBe(false)
})
