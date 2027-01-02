import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Pill, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ViewState'
import { apiClient, ApiError } from '@/services/apiClient'

export interface MedicationCatalogItem {
  id: string
  name: string
  drugClass: string
}

export interface PatientMedicationView {
  id: string
  patientId: string
  medicationId: string | null
  medicationName: string
  drugClass: string | null
  dosage: string | null
  scheduleNote: string | null
  active: boolean
  createdAt: string | null
}

export interface DrugFoodInteractionView {
  medicationName: string
  foodName: string
  severity: 'HIGH' | 'MODERATE'
  guidance: string
}

const fieldInput =
  'min-h-11 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

export function MedicationsSection({ patientId, readOnly = false }: { patientId?: string | null; readOnly?: boolean }) {
  const isSelf = !patientId
  const toast = useToast()
  const qc = useQueryClient()

  const [selectedMedId, setSelectedMedId] = useState('')
  const [customName, setCustomName] = useState('')
  const [dosage, setDosage] = useState('')
  const [scheduleNote, setScheduleNote] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const medsPath = isSelf ? '/patients/me/medications' : `/patients/${patientId}/medications`
  const interactionsPath = isSelf ? '/patients/me/drug-food-interactions' : `/patients/${patientId}/drug-food-interactions`

  const catalogQuery = useQuery({
    queryKey: ['medication-catalog'],
    queryFn: () => apiClient<MedicationCatalogItem[]>('/medications/catalog'),
    enabled: !readOnly,
  })

  const medsQuery = useQuery({
    queryKey: ['patient-medications', patientId ?? 'me'],
    queryFn: () => apiClient<PatientMedicationView[]>(medsPath),
  })

  const interactionsQuery = useQuery({
    queryKey: ['drug-food-interactions', patientId ?? 'me'],
    queryFn: () => apiClient<DrugFoodInteractionView[]>(interactionsPath),
  })

  const addMutation = useMutation({
    onMutate: () => setErrorMsg(null),
    mutationFn: () =>
      apiClient<PatientMedicationView>(medsPath, {
        method: 'POST',
        body: {
          medicationId: selectedMedId || null,
          medicationName: customName.trim(),
          dosage: dosage.trim() || null,
          scheduleNote: scheduleNote.trim() || null,
        },
      }),
    onSuccess: () => {
      setSelectedMedId('')
      setCustomName('')
      setDosage('')
      setScheduleNote('')
      setErrorMsg(null)
      toast('Đã ghi nhận thuốc đang sử dụng.')
      void qc.invalidateQueries({ queryKey: ['patient-medications', patientId ?? 'me'] })
      void qc.invalidateQueries({ queryKey: ['drug-food-interactions', patientId ?? 'me'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể lưu thuốc đang dùng.'),
  })

  const removeMutation = useMutation({
    onMutate: () => setErrorMsg(null),
    mutationFn: (id: string) => apiClient(`/medications/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Đã ngưng theo dõi thuốc.')
      void qc.invalidateQueries({ queryKey: ['patient-medications', patientId ?? 'me'] })
      void qc.invalidateQueries({ queryKey: ['drug-food-interactions', patientId ?? 'me'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể ngưng thuốc.'),
  })

  const meds = medsQuery.data ?? []
  const interactions = interactionsQuery.data ?? []

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            <Pill size={19} className="text-pine" aria-hidden="true" />
            Thuốc đang sử dụng &amp; tương tác thực phẩm
          </h2>
          <p className="text-sm text-quiet">
            Ghi nhận thuốc điều trị dài ngày để hệ thống cảnh báo tương tác Thuốc – Thực phẩm khi kê thực đơn.
          </p>
        </div>
      </div>

      {!readOnly && (
        <form
          noValidate
          className="grid gap-3 rounded-xl border border-line bg-cream-soft p-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!customName.trim()) {
              setErrorMsg('Vui lòng chọn thuốc trong danh mục hoặc nhập tên thuốc.')
              return
            }
            setErrorMsg(null)
            addMutation.mutate()
          }}
        >
          <div className="form-field">
            <label htmlFor="med-catalog">Chọn từ danh mục</label>
            <select
              id="med-catalog"
              className={fieldInput}
              value={selectedMedId}
              onChange={(e) => {
                const nextId = e.target.value
                setSelectedMedId(nextId)
                const found = (catalogQuery.data ?? []).find((m) => m.id === nextId)
                if (found) setCustomName(found.name)
              }}
            >
              <option value="">-- Thuốc khác (nhập tay) --</option>
              {(catalogQuery.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="med-name">Tên thuốc *</label>
            <input
              id="med-name"
              placeholder="Ví dụ: Metformin 500mg"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="med-dosage">Liều lượng</label>
            <input
              id="med-dosage"
              placeholder="Ví dụ: 1 viên x 2 lần/ngày"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="med-schedule">Ghi chú giờ uống</label>
            <input
              id="med-schedule"
              placeholder="Ví dụ: Sau ăn sáng & tối"
              value={scheduleNote}
              onChange={(e) => setScheduleNote(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={addMutation.isPending}>
              Thêm thuốc đang dùng
            </Button>
          </div>
        </form>
      )}

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      {meds.length === 0 ? (
        <EmptyState message="Chưa ghi nhận thuốc đang sử dụng." />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {meds.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-2 rounded-xl border border-line bg-cream-soft p-3 text-sm">
              <div>
                <p className="font-bold text-ink">{m.medicationName}</p>
                {m.drugClass && <p className="text-xs text-quiet">{m.drugClass}</p>}
                {(m.dosage || m.scheduleNote) && (
                  <p className="mt-0.5 text-xs text-ink">
                    {[m.dosage, m.scheduleNote].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              {!readOnly && (
                <ConfirmDialog
                  trigger={
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-8 px-2 py-1 text-xs text-destructive"
                      aria-label={`Ngưng thuốc ${m.medicationName}`}
                      disabled={removeMutation.isPending}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  }
                  title={`Ngưng theo dõi thuốc ${m.medicationName}?`}
                  description="Thuốc sẽ được đánh dấu ngừng dùng trong hồ sơ kê khai và không còn kích hoạt cảnh báo tương tác thực phẩm mới."
                  confirmLabel="Xác nhận ngưng"
                  confirmVariant="danger"
                  onConfirm={() => removeMutation.mutate(m.id)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {interactions.length > 0 && (
        <div className="grid gap-2 rounded-xl border border-[#fcd34d] bg-[#fef3c7]/60 p-4 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-[#92400e]">
            <AlertTriangle size={16} aria-hidden="true" />
            Lưu ý tương tác Thuốc – Thực phẩm ({interactions.length})
          </p>
          <ul className="grid gap-1.5">
            {interactions.map((item, idx) => (
              <li key={`${item.medicationName}-${item.foodName}-${idx}`} className="flex flex-wrap items-start gap-2">
                <StatusBadge
                  label={item.severity === 'HIGH' ? 'Cao' : 'Trung bình'}
                  tone={item.severity === 'HIGH' ? 'danger' : 'warning'}
                />
                <span>
                  <strong>{item.medicationName}</strong> ↔ <strong>{item.foodName}</strong>: {item.guidance}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
