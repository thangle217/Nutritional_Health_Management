import { ArrowUpRight, ChevronDown, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { foodPhoto } from '@/components/shared/catalogPhotos'
import { usePublishedFoodDetails, type CatalogNutrition } from '@/components/shared/publishedFoodDetails'
import { MEAL_SLOTS } from '@/features/journals/api'
import './prescription-meals.css'

type PlannedDish = { id: string; slot: string; foodVersionId: string; foodName: string; quantity: number; unit: string; patientInstruction?: string | null }

const amount = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const nutrition = [
  { key: 'kcal', title: 'Năng lượng', unit: 'kcal' },
  { key: 'proteinG', title: 'Đạm', unit: 'g' },
  { key: 'carbG', title: 'Tinh bột', unit: 'g' },
  { key: 'fatG', title: 'Chất béo', unit: 'g' },
  { key: 'sodiumMg', title: 'Natri', unit: 'mg' },
] as const

function dishRatio(dish: PlannedDish, food?: CatalogNutrition) {
  if (!food || food.baseQuantity <= 0 || dish.unit.trim().toLowerCase() !== food.baseUnit.trim().toLowerCase()) return null
  return dish.quantity / food.baseQuantity
}

export function PrescriptionMeals({ date, items }: { date: string; items: PlannedDish[] }) {
  const catalog = usePublishedFoodDetails(items.length > 0)
  const foods = new Map(catalog.data?.map(food => [food.id, food]))
  const knownSlots = new Set<string>(MEAL_SLOTS.map(meal => meal.slot))
  const groups = [
    ...MEAL_SLOTS.map(({ label, slot }) => ({ label, slot, dishes: items.filter(item => item.slot === slot) })),
    { label: 'Bữa khác', slot: '', dishes: items.filter(item => !knownSlots.has(item.slot)) },
  ].filter(({ dishes }) => dishes.length > 0)

  if (!groups.length) return <p className="text-sm text-quiet">Ngày này chưa có món trong phiếu.</p>

  return (
    <section className="prescribed-meals" aria-labelledby="prescribed-meals-title">
      <h2 id="prescribed-meals-title" className="text-lg font-bold">Món theo bữa</h2>
      {catalog.isError && (
        <p className="text-sm text-quiet">Chưa tải được dữ liệu dinh dưỡng.{' '}
          <button type="button" className="text-link min-h-11" onClick={() => void catalog.refetch()}>Thử lại</button>
        </p>
      )}
      <div className="prescribed-meals__grid">
        {groups.map(({ label, slot, dishes }) => {
          const cover = dishes.map(dish => {
            const food = foods.get(dish.foodVersionId)
            return food && foodPhoto(food.foodId)
          }).find(Boolean)
          let total: number | null = 0
          for (const dish of dishes) {
            const food = foods.get(dish.foodVersionId)
            const ratio = dishRatio(dish, food)
            if (ratio == null || food?.kcal == null) { total = null; break }
            total += food.kcal * ratio
          }
          return (
            <section className="prescribed-meal" key={slot}>
              {cover && <div className="prescribed-meal__cover" aria-hidden="true">
                <CatalogPhoto src={cover} fallback={null} />
              </div>}
              <header>
                <span className="prescribed-meal__icon"><Utensils size={18} aria-hidden="true" /></span>
                <div>
                  <h3>{label}</h3>
                  <p>{dishes.length} món{total == null ? '' : ` · ${amount.format(total)} kcal`}</p>
                </div>
                {slot && <Link className="text-link prescribed-meal__journal" to={{ pathname: '/patient/journal', search: new URLSearchParams({ date, slot }).toString() }}>
                  Xem nhật ký <ArrowUpRight size={14} aria-hidden="true" />
                </Link>}
              </header>
              {dishes.map(dish => {
                const food = foods.get(dish.foodVersionId)
                const image = food && foodPhoto(food.foodId)
                const ratio = dishRatio(dish, food)
                return (
                  <details className="prescribed-dish" key={dish.id}>
                    <summary>
                      <span className="prescribed-dish__thumb">
                        <CatalogPhoto src={image} fallback={<Utensils size={18} aria-hidden="true" />} />
                      </span>
                      <span>
                        <strong>{dish.foodName}</strong>
                        <small>{amount.format(dish.quantity)} {dish.unit.toLowerCase()}</small>
                        {dish.patientInstruction && <small className="text-[#92400e]">Lưu ý bác sĩ: {dish.patientInstruction}</small>}
                      </span>
                      <ChevronDown className="prescribed-dish__chevron" size={18} aria-hidden="true" />
                    </summary>
                    <div className="prescribed-dish__detail">
                      {image && <figure><CatalogPhoto src={image} fallback={<Utensils size={28} aria-hidden="true" />} /><figcaption>Ảnh minh họa</figcaption></figure>}
                      {ratio == null ? (
                        <p>{catalog.isPending ? 'Đang tải thành phần dinh dưỡng…' : 'Chưa có số liệu dinh dưỡng cho khẩu phần này.'}</p>
                      ) : (
                        <>
                          <p>Dinh dưỡng trong <strong>{amount.format(dish.quantity)} {dish.unit.toLowerCase()}</strong></p>
                          <dl>
                            {nutrition.map(({ key, title, unit }) => {
                              const value = food?.[key]
                              return <div key={key}><dt>{title}</dt><dd>{value == null ? 'Chưa có' : `${amount.format(value * ratio)} ${unit}`}</dd></div>
                            })}
                          </dl>
                        </>
                      )}
                    </div>
                  </details>
                )
              })}
            </section>
          )
        })}
      </div>
    </section>
  )
}
