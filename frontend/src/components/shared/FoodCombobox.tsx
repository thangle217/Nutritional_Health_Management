import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { normalizeVietnamese } from '@/utils/vietnamese'

export interface FoodComboboxOption {
  id: string
  name: string
  statusLabel?: string
  statusCode?: string
  meta?: string
  alertLevel?: 'BLOCKED' | 'WARNING'
  alertSummary?: string
}

interface FoodComboboxProps {
  id: string
  ariaLabel?: string
  options: FoodComboboxOption[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
  disabled?: boolean
}

export function FoodCombobox({
  id,
  ariaLabel,
  options,
  value,
  onChange,
  placeholder = 'Gõ tên món ăn để tìm và chọn...',
  disabled = false,
}: FoodComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [isFiltering, setIsFiltering] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const selectedOption = useMemo(
    () => options.find(opt => opt.id === value) ?? null,
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    if (!isFiltering) return options
    const q = normalizeVietnamese(query)
    if (!q) return options
    return options.filter(opt =>
      normalizeVietnamese(`${opt.name} ${opt.statusLabel ?? ''}`).includes(q),
    )
  }, [options, isFiltering, query])

  const displayValue = isFiltering ? query : (selectedOption?.name ?? '')
  const safeHighlightedIndex =
    filteredOptions.length === 0
      ? -1
      : Math.min(Math.max(highlightedIndex, 0), filteredOptions.length - 1)

  useEffect(() => {
    function handleOutsideMouseDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setIsFiltering(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleOutsideMouseDown)
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown)
  }, [])

  function selectOption(nextId: string) {
    onChange(nextId)
    setOpen(false)
    setIsFiltering(false)
    setQuery('')
    setHighlightedIndex(0)
  }

  function clearSelection() {
    onChange('')
    setQuery('')
    setIsFiltering(true)
    setHighlightedIndex(0)
    setOpen(true)
    inputRef.current?.focus()
  }

  function statusToneClass(code?: string): string {
    if (code === 'RESTRICTED') return 'bg-[#fef3c7] text-[#92400e]'
    if (code === 'SUSPENDED') return 'bg-red-100 text-red-800'
    return 'bg-cream-soft text-quiet'
  }

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <div className="relative">
        <Search
          size={15}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          aria-activedescendant={
            open && safeHighlightedIndex >= 0
              ? `${id}-option-${safeHighlightedIndex}`
              : undefined
          }
          disabled={disabled}
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true)
            setIsFiltering(false)
            setQuery('')
            setHighlightedIndex(0)
          }}
          onChange={e => {
            setQuery(e.target.value)
            setIsFiltering(true)
            setOpen(true)
            setHighlightedIndex(0)
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              if (!open) {
                setOpen(true)
                setHighlightedIndex(0)
              } else if (filteredOptions.length > 0) {
                setHighlightedIndex(prev => (prev + 1) % filteredOptions.length)
              }
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              if (!open) {
                setOpen(true)
                setHighlightedIndex(Math.max(0, filteredOptions.length - 1))
              } else if (filteredOptions.length > 0) {
                setHighlightedIndex(prev => (prev - 1 + filteredOptions.length) % filteredOptions.length)
              }
            } else if (e.key === 'Enter' && open) {
              e.preventDefault()
              const target = filteredOptions[safeHighlightedIndex]
              if (target) selectOption(target.id)
            } else if (e.key === 'Escape') {
              setOpen(false)
              setIsFiltering(false)
              setQuery('')
            }
          }}
          className={`h-11 min-h-11 w-full min-w-0 rounded-xl border pr-16 pl-9 text-sm font-medium transition-colors focus:bg-paper disabled:cursor-not-allowed disabled:opacity-60 ${
            selectedOption?.alertLevel === 'BLOCKED'
              ? 'border-red-400 bg-red-50/70 text-red-900 focus:border-red-500'
              : selectedOption?.alertLevel === 'WARNING'
                ? 'border-amber-400 bg-amber-50/70 text-[#92400e] focus:border-amber-500'
                : 'border-input bg-cream text-ink focus:border-pine'
          }`}
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5">
          {(value || query) && !disabled && (
            <button
              type="button"
              aria-label="Xóa món đang chọn"
              onMouseDown={e => e.preventDefault()}
              onClick={clearSelection}
              className="rounded-full p-1 text-quiet transition-colors hover:bg-cream-soft hover:text-ink"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? 'Đóng danh sách món ăn' : 'Mở danh sách món ăn'}
            disabled={disabled}
            onMouseDown={e => e.preventDefault()}
            onClick={() => {
              if (open) {
                setOpen(false)
                setIsFiltering(false)
                setQuery('')
              } else {
                setOpen(true)
                setIsFiltering(false)
                setQuery('')
                setHighlightedIndex(0)
                inputRef.current?.focus()
              }
            }}
            className="rounded-full p-1 text-quiet transition-colors hover:bg-cream-soft hover:text-ink"
          >
            <ChevronDown
              size={15}
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-paper p-1 shadow-lg"
        >
          {filteredOptions.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-quiet">
              Không tìm thấy món ăn phù hợp.
            </li>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.id === value
              const isHighlighted = idx === safeHighlightedIndex
              return (
                <li
                  key={opt.id}
                  id={`${id}-option-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={e => {
                    e.preventDefault()
                    selectOption(opt.id)
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    opt.alertLevel === 'BLOCKED'
                      ? isHighlighted ? 'bg-red-100/80 text-red-900' : 'bg-red-50/60 text-red-900 hover:bg-red-100/70'
                      : opt.alertLevel === 'WARNING'
                        ? isHighlighted ? 'bg-amber-100/80 text-[#92400e]' : 'bg-amber-50/60 text-[#92400e] hover:bg-amber-100/70'
                        : isHighlighted
                          ? 'bg-mint-soft/70 text-ink'
                          : isSelected
                            ? 'bg-cream-soft text-ink'
                            : 'text-ink hover:bg-cream-soft'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate font-semibold ${
                        opt.alertLevel === 'BLOCKED'
                          ? 'text-red-800'
                          : opt.alertLevel === 'WARNING'
                            ? 'text-[#92400e]'
                            : ''
                      }`}
                    >
                      {opt.name}
                    </p>
                    {opt.meta && (
                      <p className="truncate text-xs text-quiet tabular-nums">{opt.meta}</p>
                    )}
                    {opt.alertSummary && (
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          opt.alertLevel === 'BLOCKED' ? 'text-red-700' : 'text-[#92400e]'
                        }`}
                      >
                        {opt.alertSummary}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {opt.alertLevel === 'BLOCKED' && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                        Chặn an toàn
                      </span>
                    )}
                    {opt.alertLevel === 'WARNING' && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-[#92400e]">
                        Cần xác nhận
                      </span>
                    )}
                    {!opt.alertLevel && opt.statusLabel && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusToneClass(opt.statusCode)}`}
                      >
                        {opt.statusLabel}
                      </span>
                    )}
                    {isSelected && <Check size={14} className="text-pine" aria-hidden="true" />}
                  </div>
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
