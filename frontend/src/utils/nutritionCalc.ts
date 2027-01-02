export interface FoodUnitConversion {
  unitName: string
  toBaseUnit: number
}

export interface CalculableFood {
  id: string
  foodId?: string
  name: string
  baseUnit: string
  baseQuantity: number
  kcal: number | null
  proteinG?: number | null
  carbG?: number | null
  sugarG?: number | null
  fatG?: number | null
  sodiumMg?: number | null
  imageUrl?: string | null
  unitConversions?: string[]
  unitConversionDetails?: FoodUnitConversion[]
}

export interface AllowedUnitOption {
  value: string
  label: string
  toBaseUnit: number
}

export interface CalculatedNutrition {
  kcal: number | null
  proteinG: number | null
  carbG: number | null
  sugarG: number | null
  fatG: number | null
  sodiumMg: number | null
}

export function formatUnitLabel(raw: string): string {
  const cleaned = raw.trim().replace(/_/g, ' ').toLowerCase()
  return cleaned || raw
}

export function getAllowedFoodUnits(food?: Partial<CalculableFood> | null): AllowedUnitOption[] {
  if (!food?.baseUnit) {
    return [
      { value: 'G', label: 'g', toBaseUnit: 1 },
      { value: 'ML', label: 'ml', toBaseUnit: 1 },
      { value: 'phần', label: 'phần', toBaseUnit: 1 },
    ]
  }
  const seen = new Set<string>()
  const options: AllowedUnitOption[] = []

  const add = (unitName: string, toBaseUnit: number) => {
    const trimmed = unitName.trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) return
    seen.add(key)
    options.push({
      value: trimmed,
      label: formatUnitLabel(trimmed),
      toBaseUnit: Number.isFinite(toBaseUnit) && toBaseUnit > 0 ? toBaseUnit : 1,
    })
  }

  add(food.baseUnit, 1)

  if (Array.isArray(food.unitConversionDetails)) {
    for (const conv of food.unitConversionDetails) {
      if (conv?.unitName) {
        add(conv.unitName, Number(conv.toBaseUnit))
      }
    }
  } else if (Array.isArray(food.unitConversions)) {
    for (const u of food.unitConversions) {
      if (typeof u === 'string') {
        add(u, 1)
      }
    }
  }

  return options
}

export function resolveUnitFactor(food: Partial<CalculableFood> | null | undefined, unit: string): number {
  if (!food || !unit) return 1
  const normalized = unit.trim().toLowerCase()
  if (food.baseUnit && normalized === food.baseUnit.trim().toLowerCase()) {
    return 1
  }
  if (Array.isArray(food.unitConversionDetails)) {
    const match = food.unitConversionDetails.find(c => c.unitName.trim().toLowerCase() === normalized)
    if (match && Number.isFinite(Number(match.toBaseUnit)) && Number(match.toBaseUnit) > 0) {
      return Number(match.toBaseUnit)
    }
  }
  return 1
}

function scaleOne(baseAmount: number | null | undefined, quantity: number, toBaseUnit: number, baseQuantity: number): number | null {
  if (baseAmount == null || !Number.isFinite(Number(baseAmount))) return null
  const value = (Number(baseAmount) * quantity * toBaseUnit) / baseQuantity
  return Math.round(value * 10) / 10
}

export function calculateFoodNutrition(
  food: Partial<CalculableFood> | null | undefined,
  quantity: number,
  unit: string,
): CalculatedNutrition {
  const baseQty = Number(food?.baseQuantity)
  if (!food || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(baseQty) || baseQty <= 0) {
    return { kcal: null, proteinG: null, carbG: null, sugarG: null, fatG: null, sodiumMg: null }
  }
  const toBaseUnit = resolveUnitFactor(food, unit)
  return {
    kcal: scaleOne(food.kcal, quantity, toBaseUnit, baseQty),
    proteinG: scaleOne(food.proteinG, quantity, toBaseUnit, baseQty),
    carbG: scaleOne(food.carbG, quantity, toBaseUnit, baseQty),
    sugarG: scaleOne(food.sugarG, quantity, toBaseUnit, baseQty),
    fatG: scaleOne(food.fatG, quantity, toBaseUnit, baseQty),
    sodiumMg: scaleOne(food.sodiumMg, quantity, toBaseUnit, baseQty),
  }
}
