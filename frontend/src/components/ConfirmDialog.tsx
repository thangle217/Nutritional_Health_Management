import * as Dialog from '@radix-ui/react-alert-dialog'
import type { ReactElement } from 'react'
import { Button } from './ui/button'

export function ConfirmDialog({ trigger, title, description, confirmLabel, onConfirm }: {
  trigger: ReactElement
  title: string
  description: string
  confirmLabel: string
  onConfirm: () => void
}) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content">
        <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
        <Dialog.Description className="mt-2 text-quiet">{description}</Dialog.Description>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Dialog.Cancel asChild><Button variant="outline">Quay lại</Button></Dialog.Cancel>
          <Dialog.Action asChild><Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button></Dialog.Action>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
