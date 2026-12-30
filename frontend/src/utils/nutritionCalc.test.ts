import { describe, expect, it } from 'vitest'
import { calculateFoodNutrition, formatUnitLabel, getAllowedFoodUnits } from './nutritionCalc'

const brownRice = {
  id: 'fv-1',
  name: 'Cơm gạo lứt hấp',
  baseUnit: 'G',
  baseQuantity: 100,
  kcal: 111,
  proteinG: 2.6,
  carbG: 23,
  sugarG: 0.4,
  fatG: 0.9,
  sodiumMg: 5,
  unitConversionDetails: [{ unitName: 'CHÉN', toBaseUnit: 150 }],
}

describe('nutritionCalc', () => {
  it('calculates kcal and macros live using base unit quantity', () => {
    expect(calculateFoodNutrition(brownRice, 200, 'G')).toEqual({
      kcal: 222,
      proteinG: 5.2,
      carbG: 46,
      sugarG: 0.8,
      fatG: 1.8,
      sodiumMg: 10,
    })
  })

  it('scales kcal and macros when switching to converted household unit', () => {
    expect(calculateFoodNutrition(brownRice, 2, 'CHÉN')).toEqual({
      kcal: 333,
      proteinG: 7.8,
      carbG: 69,
      sugarG: 1.2,
      fatG: 2.7,
      sodiumMg: 15,
    })
  })

  it('returns deduplicated allowed unit options with clean Vietnamese labels', () => {
    expect(getAllowedFoodUnits(brownRice)).toEqual([
      { value: 'G', label: 'g', toBaseUnit: 1 },
      { value: 'CHÉN', label: 'chén', toBaseUnit: 150 },
    ])
    expect(formatUnitLabel('MUỖNG_CANH')).toBe('muỗng canh')
  })

  it('returns nulls for invalid quantity', () => {
    expect(calculateFoodNutrition(brownRice, 0, 'G').kcal).toBeNull()
    expect(calculateFoodNutrition(brownRice, -10, 'G').kcal).toBeNull()
  })
})
