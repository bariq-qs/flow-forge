import { v4 as uuidv4 } from 'uuid'
import { db } from '../../../../config/database'
import { paginate } from '../../../../pkg/knex'
import { HTTP_STATUS } from '../../../../pkg/constant'
import type { CreateWorkflowInput, UpdateWorkflowInput, ListWorkflowQuery } from './workflows.validation'
import type { WorkflowDto, WorkflowVersionDto, WorkflowRow, WorkflowVersionRow } from './workflows.interface'

function toDto(row: WorkflowRow): WorkflowDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    currentVersionId: row.current_version_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toVersionDto(row: WorkflowVersionRow): WorkflowVersionDto {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    version: row.version,
    definition: JSON.parse(row.definition),
    createdAt: row.created_at,
  }
}

function notFound(id: string): Error & { statusCode: number } {
  const err = new Error(`Workflow "${id}" not found`) as Error & { statusCode: number }
  err.statusCode = HTTP_STATUS.NOT_FOUND
  return err
}

export async function listWorkflows(tenantId: string, query: ListWorkflowQuery) {
  let q = db('workflows').where('tenant_id', tenantId)
  if (query.name) q = q.whereILike('name', `%${query.name}%`)
  q = q.orderBy(query.sort, query.order)

  const result = await paginate<WorkflowRow>(q, { page: query.page, limit: query.limit })
  return { ...result, data: result.data.map(toDto) }
}

export async function getWorkflow(tenantId: string, id: string): Promise<WorkflowDto> {
  const row = await db('workflows').where({ tenant_id: tenantId, id }).first<WorkflowRow>()
  if (!row) throw notFound(id)
  return toDto(row)
}

export async function createWorkflow(
  tenantId: string,
  userId: string,
  input: CreateWorkflowInput,
): Promise<WorkflowDto> {
  const workflowId = uuidv4()
  const versionId = uuidv4()

  await db.transaction(async (trx) => {
    await trx('workflows').insert({
      id: workflowId,
      tenant_id: tenantId,
      name: input.name,
      description: input.description ?? null,
      current_version_id: versionId,
      created_by: userId,
    })

    await trx('workflow_versions').insert({
      id: versionId,
      workflow_id: workflowId,
      tenant_id: tenantId,
      version: 1,
      definition: JSON.stringify(input.definition),
      created_by: userId,
    })
  })

  return getWorkflow(tenantId, workflowId)
}

export async function updateWorkflow(
  tenantId: string,
  userId: string,
  id: string,
  input: UpdateWorkflowInput,
): Promise<WorkflowDto> {
  const existing = await db('workflows').where({ tenant_id: tenantId, id }).first<WorkflowRow>()
  if (!existing) throw notFound(id)

  const updates: Partial<WorkflowRow> = {}
  if (input.name) updates.name = input.name
  if (input.description !== undefined) updates.description = input.description ?? null

  if (input.definition) {
    const [latestVersion] = await db('workflow_versions')
      .where('workflow_id', id)
      .orderBy('version', 'desc')
      .limit(1)
      .select<WorkflowVersionRow[]>('version')

    const nextVersion = (latestVersion?.version ?? 0) + 1
    const versionId = uuidv4()

    await db.transaction(async (trx) => {
      await trx('workflow_versions').insert({
        id: versionId,
        workflow_id: id,
        tenant_id: tenantId,
        version: nextVersion,
        definition: JSON.stringify(input.definition),
        created_by: userId,
      })

      await trx('workflows')
        .where({ tenant_id: tenantId, id })
        .update({ ...updates, current_version_id: versionId, updated_at: new Date().toISOString() })
    })
  } else if (Object.keys(updates).length > 0) {
    await db('workflows')
      .where({ tenant_id: tenantId, id })
      .update({ ...updates, updated_at: new Date().toISOString() })
  }

  return getWorkflow(tenantId, id)
}

export async function deleteWorkflow(tenantId: string, id: string): Promise<void> {
  const deleted = await db('workflows').where({ tenant_id: tenantId, id }).delete()
  if (!deleted) throw notFound(id)
}

export async function listVersions(tenantId: string, workflowId: string): Promise<WorkflowVersionDto[]> {
  const rows = await db('workflow_versions')
    .where({ workflow_id: workflowId, tenant_id: tenantId })
    .orderBy('version', 'desc')
    .select<WorkflowVersionRow[]>()

  return rows.map(toVersionDto)
}

export async function rollbackWorkflow(
  tenantId: string,
  workflowId: string,
  versionId: string,
): Promise<WorkflowDto> {
  const version = await db('workflow_versions')
    .where({ id: versionId, workflow_id: workflowId, tenant_id: tenantId })
    .first<WorkflowVersionRow>()

  if (!version) {
    const err = new Error(`Version "${versionId}" not found`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  await db('workflows')
    .where({ id: workflowId, tenant_id: tenantId })
    .update({ current_version_id: versionId, updated_at: new Date().toISOString() })

  return getWorkflow(tenantId, workflowId)
}

export async function getCurrentDefinition(tenantId: string, workflowId: string): Promise<WorkflowVersionRow> {
  const workflow = await db('workflows').where({ id: workflowId, tenant_id: tenantId }).first<WorkflowRow>()
  if (!workflow) throw notFound(workflowId)

  const version = await db('workflow_versions')
    .where({ id: workflow.current_version_id ?? '', tenant_id: tenantId })
    .first<WorkflowVersionRow>()

  if (!version) {
    const err = new Error('No version found for this workflow') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  return version
}
