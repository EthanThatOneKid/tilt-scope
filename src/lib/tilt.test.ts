import { describe, expect, test } from 'vitest'
import { isNaturallyPortrait, normalizeDegrees, poseOf, tiltFromAngles, tiltFromGravity } from './tilt'

const G = 9.81

function apart(a: number, b: number) {
  return Math.abs(((a - b + 540) % 360) - 180)
}

describe('tiltFromAngles', () => {
  test.each([
    ['upright', 90, 0, 0],
    ['turned clockwise', 0, 90, 90],
    ['turned counterclockwise', 0, -90, 270],
    ['upside down', -90, 0, 180],
  ])('%s', (_name, beta, gamma, roll) => {
    const tilt = tiltFromAngles(beta, gamma)
    expect(apart(tilt.roll, roll)).toBeLessThan(0.001)
    expect(tilt.flat).toBe(false)
  })

  test('the two ways a browser can report one pose agree', () => {
    expect(tiltFromAngles(30, 80).roll).toBeCloseTo(tiltFromAngles(150, -100).roll)
  })
})

describe('tiltFromGravity', () => {
  test.each([
    ['upright', 0, G, 0],
    ['left edge up is clockwise', -G, 0, 90],
    ['right edge up is counterclockwise', G, 0, 270],
    ['upside down', 0, -G, 180],
  ])('%s', (_name, x, y, roll) => {
    expect(apart(tiltFromGravity(x, y, 0)!.roll, roll)).toBeLessThan(0.001)
  })

  test('agrees with the angles for the same pose', () => {
    for (let beta = -175; beta < 180; beta += 25) {
      for (let gamma = -85; gamma < 90; gamma += 17) {
        const [b, g] = [beta * Math.PI / 180, gamma * Math.PI / 180]
        const tilt = tiltFromGravity(
          -G * Math.cos(b) * Math.sin(g), G * Math.sin(b), G * Math.cos(b) * Math.cos(g))!
        expect(apart(tilt.roll, tiltFromAngles(beta, gamma).roll)).toBeLessThan(0.001)
        expect(tilt.beta).toBeCloseTo(beta)
        expect(tilt.gamma).toBeCloseTo(gamma)
      }
    }
  })

  test('has no answer in free fall', () => {
    expect(tiltFromGravity(0, 0, 0.1)).toBeUndefined()
  })
})

test('poseOf names the hold for phones and laptops', () => {
  const upright = tiltFromGravity(0, G, 0)!
  const onSide = tiltFromGravity(-G, 0, 0)!
  expect(poseOf(upright, true)).toEqual({ shape: 'portrait', turn: 'upright' })
  expect(poseOf(upright, false)).toEqual({ shape: 'landscape', turn: 'upright' })
  expect(poseOf(onSide, false)).toEqual({ shape: 'portrait', turn: 'turned clockwise' })
  expect(poseOf(tiltFromGravity(0, 0, G)!, true)).toEqual({ shape: 'flat', turn: 'screen up' })
  expect(poseOf(tiltFromGravity(0, 0, -G)!, true)).toEqual({ shape: 'flat', turn: 'screen down' })
  expect(poseOf({ ...upright, roll: 350 }, true).turn).toBe('upright')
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
