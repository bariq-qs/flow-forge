import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { RiArrowLeftLine, RiLoader4Line, RiPlayLine } from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { DagCanvas } from '../components/dag/DagCanvas'
import { RunStatusBadge } from '../components/run/RunStatusBadge'
import { useWorkflow, useWorkflowVersions, useTriggerWorkflow, useRollbackWorkflow } from '../hooks/useWorkflows'
import { useRuns } from '../hooks/useRuns'
import { formatDistanceToNow } from 'date-fns'
import type { RunStatus } from '../types/run.types'

export function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [triggerOpen, setTriggerOpen] = useState(false)

  const { data: workflow, isLoading } = useWorkflow(id!)
  const { data: versions } = useWorkflowVersions(id!)
  const { data: runs } = useRuns(id!, { limit: 10 })
  const { mutate: trigger, isPending: triggering } = useTriggerWorkflow()
  const { mutate: rollback } = useRollbackWorkflow(id!)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[480px] w-full" />
      </div>
    )
  }

  if (!workflow) return <p className="text-muted-foreground">Workflow not found.</p>

  function handleTrigger() {
    trigger(id!, {
      onSuccess: (run) => {
        setTriggerOpen(false)
        navigate(`/runs/${run.id}`)
      },
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/workflows"><RiArrowLeftLine /></Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{workflow.name}</h1>
          {workflow.description && (
            <p className="text-sm text-muted-foreground mt-0.5">{workflow.description}</p>
          )}
        </div>
        <Button onClick={() => setTriggerOpen(true)} disabled={triggering}>
          <RiPlayLine className="mr-2" /> Trigger Run
        </Button>
      </div>

      <Tabs defaultValue="dag">
        <TabsList>
          <TabsTrigger value="dag">DAG</TabsTrigger>
          <TabsTrigger value="runs">Runs</TabsTrigger>
          <TabsTrigger value="versions">Versions</TabsTrigger>
        </TabsList>

        <TabsContent value="dag" className="mt-4">
          {workflow.currentVersionId && versions?.length ? (
            <DagCanvas
              dag={versions.find((v) => v.id === workflow.currentVersionId)?.definition ?? versions[0].definition}
            />
          ) : (
            <p className="text-sm text-muted-foreground">No definition available.</p>
          )}
        </TabsContent>

        <TabsContent value="runs" className="mt-4">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Run ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(runs?.data ?? []).map((run) => (
                  <TableRow key={run.id} className="cursor-pointer" onClick={() => navigate(`/runs/${run.id}`)}>
                    <TableCell className="font-mono text-xs">{run.id.slice(0, 8)}…</TableCell>
                    <TableCell><RunStatusBadge status={run.status as RunStatus} /></TableCell>
                    <TableCell className="text-sm capitalize">{run.trigger}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {run.startedAt ? formatDistanceToNow(new Date(run.startedAt), { addSuffix: true }) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                {!runs?.data?.length && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No runs yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="versions" className="mt-4">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Current</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(versions ?? []).map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-mono">v{v.version}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      {v.id === workflow.currentVersionId ? (
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">current</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {v.id !== workflow.currentVersionId && (
                        <Button variant="ghost" size="sm" onClick={() => rollback(v.id)}>
                          Rollback
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={triggerOpen} onOpenChange={setTriggerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trigger "{workflow.name}"</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will manually trigger a new run using the current workflow definition.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTriggerOpen(false)}>Cancel</Button>
            <Button onClick={handleTrigger} disabled={triggering}>
              {triggering ? <RiLoader4Line className="animate-spin mr-2" /> : null}
              {triggering ? 'Triggering…' : 'Trigger'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
