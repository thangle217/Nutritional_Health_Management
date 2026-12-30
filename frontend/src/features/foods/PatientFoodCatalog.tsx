import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { ArrowLeft, Bean, ChevronRight, Droplet, Flame, Search, Utensils, Wheat, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { foodPhoto } from '@/components/shared/catalogPhotos'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'
import './food-catalog.css'

type Food = {
  id: string
  foodId: string
  foodGroupId: string
  name: string
  preparation?: string | null
  baseUnit: string
  baseQuantity: number
  kcal: number | null
  proteinG: number | null
  carbG: number | null
  sugarG: number | null
  fatG: number | null
  sodiumMg: number | null
  imageUrl?: string | null
  status: keyof typeof versionStates
  foodStatus: keyof typeof availabilityStates
}
type Group = { id: string; name: string; active: boolean }
const count = new Intl.NumberFormat('vi-VN')
const versionStates = { PUBLISHED: 'Đã công bố', IN_REVIEW: 'Chờ duyệt', REJECTED: 'Từ chối' } as const
const availabilityStates = {
  AVAILABLE: { label: 'Có thể sử dụng', tone: 'success' },
  RESTRICTED: { label: 'Hạn chế sử dụng', tone: 'warning' },
  SUSPENDED: { label: 'Tạm ngừng', tone: 'danger' },
  DRAFT: { label: 'Chưa áp dụng', tone: 'muted' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'muted' },
} as const
const macros = [
  { key: 'proteinG', name: 'Đạm', icon: Bean },
  { key: 'carbG', name: 'Tinh bột', icon: Wheat },
  { key: 'fatG', name: 'Chất béo', icon: Droplet },
] as const

function serving(food: Food) {
  return `${count.format(food.baseQuantity)} ${food.baseUnit.toLowerCase()}`
}

function resolveFoodImage(food: Food) {
  return food.imageUrl || foodPhoto(food.foodId)
}

function FoodPhoto({ food, eager = false }: { food: Food; eager?: boolean }) {
  return (
    <CatalogPhoto src={resolveFoodImage(food)} eager={eager} fallback={
      <span className="food-photo-empty"><Utensils size={25} aria-hidden="true" /> Chưa có ảnh</span>
    } />
  )
}

function FoodStatus({ food }: { food: Food }) {
  if (food.status !== 'PUBLISHED') return <StatusBadge label={versionStates[food.status]} tone="muted" />
  return food.foodStatus !== 'AVAILABLE' && availabilityStates[food.foodStatus]
    ? <StatusBadge {...availabilityStates[food.foodStatus]} />
    : null
}

function NutritionValue({ value, unit }: { value: number | null; unit: string }) {
  return value == null ? <><span aria-hidden="true">—</span><span className="sr-only">Chưa có dữ liệu</span></>
    : <>{count.format(value)} <span className="food-nutrition-unit">{unit}</span></>
}

function FoodDetail({ food, groupName, headingRef }: { food: Food; groupName?: string; headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <article className="food-detail" aria-labelledby="food-detail-title">
      <div className="food-detail__photo">
        <FoodPhoto food={food} eager />
        {resolveFoodImage(food) && <small>Ảnh minh họa</small>}
      </div>
      <div className="food-detail__body">
        <header className="food-detail__heading">
          {groupName && <p>{groupName}</p>}
          <h1 id="food-detail-title" ref={headingRef} tabIndex={-1}>{food.name}</h1>
          <FoodStatus food={food} />
        </header>
        <section className="food-detail__nutrition" aria-labelledby="food-nutrition-title">
          <h2 id="food-nutrition-title">Dinh dưỡng trong <strong>{serving(food)}</strong></h2>
          <dl className="food-macros">
            {macros.map(({ key, name, icon: Icon }) => (
              <div key={key} className="food-macro" data-nutrient={key}>
                <Icon size={20} aria-hidden="true" />
                <dt>{name}</dt>
                <dd><NutritionValue value={food[key]} unit="g" /></dd>
              </div>
            ))}
          </dl>
          <dl className="food-nutrition-extra">
            <div>
              <dt><Flame size={16} aria-hidden="true" /> Năng lượng</dt>
              <dd><NutritionValue value={food.kcal} unit="kcal" /></dd>
            </div>
            <div>
              <dt>Đường</dt>
              <dd><NutritionValue value={food.sugarG} unit="g" /></dd>
            </div>
            <div>
              <dt>Natri</dt>
              <dd><NutritionValue value={food.sodiumMg} unit="mg" /></dd>
            </div>
          </dl>
        </section>
        {food.preparation?.trim() && (
          <section className="food-detail__preparation">
            <h2>Cách chế biến</h2>
            <p>{food.preparation}</p>
          </section>
        )}
      </div>
    </article>
  )
}

export function PatientFoodCatalog() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const catalogHeading = useRef<HTMLHeadingElement>(null)
  const lastOpenedFood = useRef<string>(null)
  const urlSearch = params.get('q') ?? ''
  const [searchInput, setSearchInput] = useState(urlSearch)
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch)
  const searchTimerRef = useRef<number | null>(null)
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch)
    setSearchInput(urlSearch)
  }
  const term = urlSearch.trim()
  const groupId = params.get('groupId') ?? ''
  const foodId = params.get('food')

  useEffect(() => () => {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
  }, [])

  function scheduleSearch(value: string) {
    setSearchInput(value)
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
    searchTimerRef.current = window.setTimeout(() => {
      changeFilter('q', value.trim())
    }, 300)
  }

  function clearSearch() {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
    setSearchInput('')
    changeFilter('q', '')
  }
  const groups = useQuery({ queryKey: ['food-groups', 'PATIENT'], queryFn: () => apiClient<Group[]>('/food-groups') })
  const foods = useQuery({
    queryKey: ['foods', term, 'PUBLISHED', groupId],
    queryFn: () => {
      const params = new URLSearchParams({ status: 'PUBLISHED' })
      if (term) params.set('q', term)
      if (groupId) params.set('groupId', groupId)
      return apiClient<Food[]>('/foods?' + params)
    },
    placeholderData: keepPreviousData,
  })
  const groupNames = new Map(groups.data?.map((group) => [group.id, group.name]))
  const activeGroups = groups.data?.filter((group) => group.active) ?? []
  const rows = foods.error ? [] : (foods.data ?? [])
  const selectedFood = !foods.isPlaceholderData && rows.find(({ id }) => id === foodId)
  const detailLoading = foods.isPending || foods.isPlaceholderData

  useLayoutEffect(() => {
    if (foodId) {
      if (detailLoading || lastOpenedFood.current === foodId) return
      lastOpenedFood.current = foodId
      detailHeading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (!lastOpenedFood.current) return
    const returnTarget = document.getElementById(`food-card-${lastOpenedFood.current}`) ?? catalogHeading.current
    lastOpenedFood.current = null
    returnTarget?.focus({ preventScroll: true })
    returnTarget?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [detailLoading, foodId])

  function changeFilter(key: 'q' | 'groupId', value: string) {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true, preventScrollReset: true })
  }

  function returnToCatalog() {
    if (state?.fromFoodCatalog) {
      void navigate(-1)
      return
    }
    const next = new URLSearchParams(params)
    next.delete('food')
    setParams(next, { replace: true })
  }

  const forbidden = foods.error instanceof ApiError && foods.error.response.status === 403
  const errorView = forbidden ? <ForbiddenState />
    : foods.error && <ErrorState message={foods.error.message} onRetry={() => void foods.refetch()} />

  if (foodId) {
    return (
      <section className="food-detail-view">
        <Button type="button" variant="ghost" className="food-detail-back" onClick={returnToCatalog}>
          <ArrowLeft size={18} aria-hidden="true" /> Về danh mục
        </Button>
        {detailLoading && <LoadingState />}
        {!detailLoading && errorView}
        {!detailLoading && !foods.error && !selectedFood && (
          <EmptyState message="Món này không còn trong danh mục đang xem." />
        )}
        {selectedFood && (
          <FoodDetail food={selectedFood} groupName={groupNames.get(selectedFood.foodGroupId)} headingRef={detailHeading} />
        )}
      </section>
    )
  }

  return (
    <section className="food-catalog">
      <div className="food-catalog__filters">
        <h1 ref={catalogHeading} tabIndex={-1}>Danh mục món ăn</h1>
        <div className="food-catalog__search-row">
          <label className="food-catalog__search relative">
            <Search size={19} aria-hidden="true" />
            <span className="sr-only">Tìm món ăn</span>
            <input
              type="search"
              placeholder="VD: com gao, pho ga, ca hoi..."
              value={searchInput}
              onChange={(event) => scheduleSearch(event.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={clearSearch}
                className="mr-1 rounded-full p-1 text-quiet transition-colors hover:bg-cream-soft hover:text-ink"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </label>
        </div>
        {activeGroups.length > 0 && (
          <div className="food-catalog__groups" role="group" aria-label="Nhóm thực phẩm">
            <button type="button" aria-pressed={!groupId} onClick={() => changeFilter('groupId', '')}>Tất cả</button>
            {activeGroups.map((group) => (
              <button key={group.id} type="button" aria-pressed={groupId === group.id}
                onClick={() => changeFilter('groupId', group.id)}>{group.name}</button>
            ))}
          </div>
        )}
      </div>
      {groups.error && <ErrorState message="Chưa tải được nhóm thực phẩm." onRetry={() => void groups.refetch()} />}
      {foods.isPending && <LoadingState />}
      {errorView}
      {!foods.error && !foods.isPlaceholderData && foods.data?.length === 0 && (
        <EmptyState message={term || groupId ? 'Không tìm thấy món phù hợp với bộ lọc.' : 'Chưa có món nào ở trạng thái này.'} />
      )}
      {rows.length > 0 && (
        <section className="food-results" aria-labelledby="food-results-title" aria-busy={foods.isFetching}>
          <header className="food-results__heading">
            <h2 id="food-results-title">{groupNames.get(groupId) ?? 'Món ăn'}</h2>
            <p role="status">{count.format(rows.length)} món</p>
          </header>
          <ul className="food-catalog-grid">
            {rows.map((food) => {
              const detail = new URLSearchParams(params)
              detail.set('food', food.id)
              return (
                <li key={food.id}>
                  <Link id={`food-card-${food.id}`} className="food-catalog-card" to={{ search: detail.toString() }}
                    state={{ fromFoodCatalog: true }} preventScrollReset>
                    <span className="food-catalog-card__photo">
                      <FoodPhoto food={food} />
                      {food.kcal != null && <span className="food-energy"><Flame size={14} aria-hidden="true" /> {count.format(food.kcal)} kcal</span>}
                    </span>
                    <span className="food-catalog-card__copy">
                      <strong>{food.name}</strong>
                      <span className="food-catalog-card__serving">Khẩu phần {serving(food)}</span>
                      <FoodStatus food={food} />
                    </span>
                    <ChevronRight className="food-catalog-card__arrow" size={18} aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </section>
  )
}
