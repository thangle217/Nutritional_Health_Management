import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'

export type CatalogNutrition = {
  id: string
  foodId: string
  baseQuantity: number
  baseUnit: string
  kcal: number | null
  proteinG: number | null
  carbG: number | null
  fatG: number | null
  sodiumMg: number | null
}

export function usePublishedFoodDetails(enabled: boolean) {
  return useQuery({
    queryKey: ['foods', '', 'PUBLISHED', ''],
    queryFn: () => apiClient<CatalogNutrition[]>('/foods?status=PUBLISHED'),
    enabled,
  })
}
