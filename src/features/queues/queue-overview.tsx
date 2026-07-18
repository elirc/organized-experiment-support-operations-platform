import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { QueueSummary } from "@/server/domain/support";

export function QueueOverview({ queues }: { queues: QueueSummary[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {queues.map((queue) => (
        <Card key={queue.id} className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">{queue.key}</p>
              <h2 className="text-xl font-semibold">{queue.name}</h2>
            </div>
            <Badge tone={queue.breachedCount > 0 ? "danger" : "info"}>{queue.visibility}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Backlog</p>
              <p className="mt-1 text-2xl font-semibold">{queue.backlogCount}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Unassigned</p>
              <p className="mt-1 text-2xl font-semibold">{queue.unassignedCount}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Urgent</p>
              <p className="mt-1 text-2xl font-semibold">{queue.urgentCount}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Breached SLA</p>
              <p className="mt-1 text-2xl font-semibold">{queue.breachedCount}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
