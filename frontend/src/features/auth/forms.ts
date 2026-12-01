import { z } from 'zod'

export const email = z.email('Nhập địa chỉ email hợp lệ.').max(254)
export const password = z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự.')
  .refine(value => new TextEncoder().encode(value).length <= 72, 'Mật khẩu tối đa 72 byte.')
export const otp = z.string().regex(/^\d{6}$/, 'Nhập đủ 6 chữ số.')
