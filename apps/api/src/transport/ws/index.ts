import type { FastifyInstance } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import { verifyToken } from '../../pkg/jwt'
import {
  globalEmitter,
  type WorkflowEventMap,
} from '../../engine/events/emitter'

type WsEvent =
  | { type: 'run:start';    payload: WorkflowEventMap['run:start'][0] }
  | { type: 'run:success';  payload: WorkflowEventMap['run:success'][0] }
  | { type: 'run:failed';   payload: WorkflowEventMap['run:failed'][0] }
  | { type: 'run:timeout';  payload: WorkflowEventMap['run:timeout'][0] }
  | { type: 'step:start';   payload: WorkflowEventMap['step:start'][0] }
  | { type: 'step:success'; payload: WorkflowEventMap['step:success'][0] }
  | { type: 'step:failed';  payload: WorkflowEventMap['step:failed'][0] }

function send(ws: WebSocket, event: WsEvent): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(event))
}

export async function registerWsRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: { runId: string }; Querystring: { token?: string } }>(
    '/api/v1/runs/:runId/stream',
    { websocket: true },
    (socket, req) => {
      const { token } = req.query
      if (!token) { socket.close(4001, 'Missing token'); return }
      try { verifyToken(token) } catch { socket.close(4001, 'Invalid token'); return }

      const { runId } = req.params

      const onRunStart    = (p: WorkflowEventMap['run:start'][0])    => { if (p.runId === runId) send(socket, { type: 'run:start',    payload: p }) }
      const onRunSuccess  = (p: WorkflowEventMap['run:success'][0])  => { if (p.runId === runId) send(socket, { type: 'run:success',  payload: p }) }
      const onRunFailed   = (p: WorkflowEventMap['run:failed'][0])   => { if (p.runId === runId) send(socket, { type: 'run:failed',   payload: p }) }
      const onRunTimeout  = (p: WorkflowEventMap['run:timeout'][0])  => { if (p.runId === runId) send(socket, { type: 'run:timeout',  payload: p }) }
      const onStepStart   = (p: WorkflowEventMap['step:start'][0])   => { if (p.runId === runId) send(socket, { type: 'step:start',   payload: p }) }
      const onStepSuccess = (p: WorkflowEventMap['step:success'][0]) => { if (p.runId === runId) send(socket, { type: 'step:success', payload: p }) }
      const onStepFailed  = (p: WorkflowEventMap['step:failed'][0])  => { if (p.runId === runId) send(socket, { type: 'step:failed',  payload: p }) }

      globalEmitter.on('run:start',    onRunStart)
      globalEmitter.on('run:success',  onRunSuccess)
      globalEmitter.on('run:failed',   onRunFailed)
      globalEmitter.on('run:timeout',  onRunTimeout)
      globalEmitter.on('step:start',   onStepStart)
      globalEmitter.on('step:success', onStepSuccess)
      globalEmitter.on('step:failed',  onStepFailed)

      const hb = setInterval(() => {
        if (socket.readyState === socket.OPEN) socket.ping()
      }, 30_000)

      socket.on('close', () => {
        clearInterval(hb)
        globalEmitter.off('run:start',    onRunStart)
        globalEmitter.off('run:success',  onRunSuccess)
        globalEmitter.off('run:failed',   onRunFailed)
        globalEmitter.off('run:timeout',  onRunTimeout)
        globalEmitter.off('step:start',   onStepStart)
        globalEmitter.off('step:success', onStepSuccess)
        globalEmitter.off('step:failed',  onStepFailed)
      })
    },
  )
}
