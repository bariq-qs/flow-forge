import { z } from 'zod'

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  definition: z.object({
    steps: z.array(z.unknown()).min(1),
    edges: z.array(z.unknown()),
    timeout: z.number().optional(),
  }),
})

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  definition: z.object({
    steps: z.array(z.unknown()).min(1),
    edges: z.array(z.unknown()),
    timeout: z.number().optional(),
  }).optional(),
})

export const rollbackSchema = z.object({
  versionId: z.string().uuid('versionId must be a valid UUID'),
})

export const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  name: z.string().optional(),
  sort: z.enum(['created_at', 'updated_at', 'name']).default('created_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
})

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>
export type ListWorkflowQuery = z.infer<typeof listQuerySchema>
