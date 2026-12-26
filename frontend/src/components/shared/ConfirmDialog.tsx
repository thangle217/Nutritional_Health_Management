import * as Dialog from '@radix-ui/react-alert-dialog'
import type { ReactElement } from 'react'
import { Button } from '@/components/ui/button'

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  confirmVariant = 'danger',
  onConfirm,
}: {
  trigger: ReactElement
  title: string
  description: string
  confirmLabel: string
  confirmVariant?: 'primary' | 'danger'
  onConfirm: () => void
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title className="text-lg font-bold text-ink">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-quiet">
            {description}
          </Dialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2.5">
            <Dialog.Cancel asChild>
              <Button type="button" variant="outline">
                Quay lại
              </Button>
            </Dialog.Cancel>
            <Dialog.Action asChild>
              <Button type="button" variant={confirmVariant} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </Dialog.Action>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
