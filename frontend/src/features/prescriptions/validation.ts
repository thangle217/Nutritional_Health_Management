export function isValidPrescription(targetKcal: number, protein: number, carb: number, fat: number) {
  return targetKcal > 0 && protein >= 0 && carb >= 0 && fat >= 0 && protein + carb + fat === 100
}
