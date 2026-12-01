import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/utils/classes'

export function Button({ asChild, variant = 'primary', className, ...props }: ComponentProps<'button'> & {
  asChild?: boolean
  variant?: 'primary' | 'outline' | 'ghost' | 'danger'
}) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn('button', `button-${variant}`, className)} {...props} />
}
