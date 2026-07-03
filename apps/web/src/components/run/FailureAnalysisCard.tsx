import axios from 'axios'
import { RiSparklingLine, RiLoader4Line, RiErrorWarningLine } from 'react-icons/ri'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAnalyzeRun } from '../../hooks/useRuns'
import type { FailureAnalysisDto } from '../../types/run.types'

interface Props {
  runId: string
}

const confidenceVariant: Record<FailureAnalysisDto['confidence'], 'default' | 'secondary' | 'outline'> = {
  high: 'default',
  medium: 'secondary',
  low: 'outline',
}

function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string } | undefined)?.message ?? error.message
  }
  return error instanceof Error ? error.message : 'Something went wrong'
}

export function FailureAnalysisCard({ runId }: Props) {
  const { mutate, data, isPending, isError, error } = useAnalyzeRun()

  if (!data && !isPending && !isError) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <p className="text-sm text-muted-foreground">
            Not sure why this failed? Ask AI to diagnose it.
          </p>
          <Button size="sm" variant="outline" onClick={() => mutate(runId)}>
            <RiSparklingLine className="mr-1.5" /> Diagnose with AI
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (isPending) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
          <RiLoader4Line className="animate-spin" /> Analyzing failure…
        </CardContent>
      </Card>
    )
  }

  if (isError) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <p className="flex items-center gap-2 text-sm text-red-700">
            <RiErrorWarningLine className="shrink-0" /> {extractErrorMessage(error)}
          </p>
          <Button size="sm" variant="outline" onClick={() => mutate(runId)}>
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!data) return null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <RiSparklingLine className="text-primary" /> AI Diagnosis
          <Badge variant={confidenceVariant[data.confidence]} className="ml-1">
            {data.confidence} confidence
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0 text-sm">
        <p className="text-muted-foreground">
          Step <span className="font-medium text-foreground">{data.stepName}</span>
        </p>
        <p>{data.diagnosis}</p>
        <p className="rounded-md bg-muted p-2.5 font-mono text-xs">{data.suggestedFix}</p>
      </CardContent>
    </Card>
  )
}
