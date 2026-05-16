import { useEffect, useRef } from 'react'
import { useRunStore } from '../store/run.store'
import { useAuthStore } from '../store/auth.store'
import type { WsMessage } from '../types/run.types'

const MAX_RETRIES = 5
const BACKOFF_BASE_MS = 1000

export function useRunStream(runId: string | null) {
  const wsRef = useRef<WebSocket | null>(null)
  const retriesRef = useRef(0)
  const { startRun, setRunStatus, upsertStep, reset } = useRunStore()
  const token = useAuthStore((s) => s.token)

  useEffect(() => {
    if (!runId || !token) return

    startRun(runId)

    let shouldReconnect = true

    function connect() {
      const wsBase = import.meta.env.VITE_WS_BASE_URL as string | undefined
      const url = wsBase
        ? `${wsBase}/api/v1/runs/${runId}/stream?token=${token}`
        : (() => {
            const protocol = globalThis.location.protocol === 'https:' ? 'wss:' : 'ws:'
            return `${protocol}//${globalThis.location.host}/api/v1/runs/${runId}/stream?token=${token}`
          })()
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        retriesRef.current = 0
      }

      ws.onmessage = (ev) => {
        let msg: WsMessage
        try {
          msg = JSON.parse(ev.data as string) as WsMessage
        } catch {
          return
        }

        switch (msg.type) {
          case 'run:start':
            setRunStatus('running')
            break
          case 'run:success':
            setRunStatus('success')
            shouldReconnect = false
            break
          case 'run:failed':
          case 'run:timeout':
            setRunStatus('failed')
            shouldReconnect = false
            break
          case 'step:start':
            upsertStep({
              stepId: msg.payload.stepId as string,
              status: 'running',
              attempt: msg.payload.attempt as number,
            })
            break
          case 'step:success':
            upsertStep({
              stepId: msg.payload.stepId as string,
              status: 'success',
              output: msg.payload.output,
              durationMs: msg.payload.durationMs as number,
            })
            break
          case 'step:failed':
            upsertStep({
              stepId: msg.payload.stepId as string,
              status: 'failed',
              error: msg.payload.error as string,
              attempt: msg.payload.attempt as number,
            })
            break
        }
      }

      ws.onclose = () => {
        if (shouldReconnect && retriesRef.current < MAX_RETRIES) {
          const delay = BACKOFF_BASE_MS * Math.pow(2, retriesRef.current)
          retriesRef.current++
          setTimeout(connect, delay)
        }
      }
    }

    connect()

    return () => {
      shouldReconnect = false
      wsRef.current?.close()
      reset()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, token])
}
