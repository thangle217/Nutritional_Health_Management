const catalogPath = `${import.meta.env.BASE_URL}catalog/`

const foodPhotos: Readonly<Record<string, string>> = {
  '51000000-0000-4000-8000-000000000001': 'brown-rice.webp',
  '51000000-0000-4000-8000-000000000002': 'chicken-breast.webp',
  '51000000-0000-4000-8000-000000000003': 'broccoli.webp',
  '51000000-0000-4000-8000-000000000004': 'almond-milk.webp',
  '51000000-0000-4000-8000-000000000005': 'fish-sauce.webp',
  '51000000-0000-4000-8000-000000000006': 'milk-tea.webp',
}

const doctorPhotos: Readonly<Record<string, string>> = {
  '10000000-0000-4000-8000-000000000002': 'doctor-khoi.webp',
  '10000000-0000-4000-8000-000000000003': 'doctor-lan-anh.webp',
  '10000000-0000-4000-8000-000000000004': 'doctor-huy.webp',
}

export function foodPhoto(foodId: string) {
  return foodPhotos[foodId] ? catalogPath + foodPhotos[foodId] : undefined
}

export function doctorPhoto(doctorId: string | null) {
  return doctorId && doctorPhotos[doctorId] ? catalogPath + doctorPhotos[doctorId] : undefined
}
