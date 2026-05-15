import { z } from 'zod'

export const signInSchema = z.object({
  email: z.string().email('Must be a valid email'),
  password: z.string().min(1, 'Password is required'),
  tenantSlug: z.string().optional(),
})

export type SignInInput = z.infer<typeof signInSchema>
