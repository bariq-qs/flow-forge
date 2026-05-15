import type { FastifyRequest, FastifyReply } from 'fastify'
import { triggerByToken } from './webhooks.repository'
import { successResponse } from '../../../../pkg/response'
import { HTTP_STATUS } from '../../../../pkg/constant'

export async function webhookTriggerHandler(
  req: FastifyRequest<{ Params: { token: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const run = await triggerByToken(req.params.token)
  reply.status(HTTP_STATUS.CREATED).send(successResponse(run, 'Webhook triggered'))
}
