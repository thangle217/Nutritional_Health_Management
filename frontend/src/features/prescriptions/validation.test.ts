import { describe, expect, it } from 'vitest'
import { isValidPrescription } from './validation'

describe('prescription validation', () => {
  it('accepts positive kcal and macro total of 100%', () => {
    expect(isValidPrescription(1800, 30, 50, 20)).toBe(true)
  })

  it('rejects invalid kcal or macro total', () => {
    expect(isValidPrescription(0, 30, 50, 20)).toBe(false)
    expect(isValidPrescription(1800, 30, 40, 20)).toBe(false)
  })
})
