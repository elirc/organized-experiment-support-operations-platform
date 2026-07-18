import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { compactCount, humanizeEnum } from "@/lib/format";
import type { DashboardSnapshot } from "@/server/domain/support";

function toneForBucket(key: string) {
  if (key.includes("breached") || key.includes("urgent") || key.includes("escalated")) {
    return "danger";
  }

  if (key.includes("at_risk") || key.includes("pending")) {
    return "warning";
  }

  if (key.includes("healthy") || key.includes("resolved")) {
    return "success";
  }

  return "neutral";
}

export function DashboardOverview({ snapshot }: { snapshot: DashboardSnapshot }) {
  const topCards = [
    { label: "Unassigned tickets", value: snapshot.unassignedCount.toString() },
    { label: "Breached SLA items", value: snapshot.breachedSlaCount.toString() },
    { label: "Escalated tickets", value: snapshot.escalatedCount.toString() },
    { label: "Tracked queues", value: snapshot.queueSnapshots.length.toString() },
  ];

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {topCards.map((card) => (
          <Card key={card.label} className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">{card.label}</p>
            <p className="text-3xl font-semibold tracking-tight">{compactCount(Number(card.value))}</p>
          </Card>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Operational mix</p>
              <h2 className="text-xl font-semibold">Live ticket distribution</h2>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3">
              <p className="text-sm font-medium">By status</p>
              {snapshot.ticketsByStatus.map((bucket) => (
                <div key={bucket.key} className="flex items-center justify-between rounded-2xl bg-black/4 px-3 py-2">
                  <span className="text-sm capitalize">{humanizeEnum(bucket.key)}</span>
                  <Badge tone={toneForBucket(bucket.key)}>{bucket.count}</Badge>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium">By priority</p>
              {snapshot.ticketsByPriority.map((bucket) => (
                <div key={bucket.key} className="flex items-center justify-between rounded-2xl bg-black/4 px-3 py-2">
                  <span className="text-sm capitalize">{humanizeEnum(bucket.key)}</span>
                  <Badge tone={toneForBucket(bucket.key)}>{bucket.count}</Badge>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium">By queue</p>
              {snapshot.ticketsByQueue.map((bucket) => (
                <div key={bucket.key} className="flex items-center justify-between rounded-2xl bg-black/4 px-3 py-2">
                  <span className="text-sm">{bucket.key}</span>
                  <Badge tone="info">{bucket.count}</Badge>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Agent workload</p>
          <h2 className="mb-4 text-xl font-semibold">Current assignment pressure</h2>

          <div className="space-y-3">
            {snapshot.agentWorkloads.map((agent) => (
              <div key={agent.userId} className="rounded-2xl bg-black/4 px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{agent.name}</p>
                  <Badge tone={agent.urgentTicketCount > 0 ? "danger" : "neutral"}>
                    {agent.urgentTicketCount} urgent
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted">{agent.activeTicketCount} active tickets</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card>
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Queue snapshots</p>
        <h2 className="mb-4 text-xl font-semibold">Backlog and SLA risk by queue</h2>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="pb-3 pr-4 font-medium">Queue</th>
                <th className="pb-3 pr-4 font-medium">Backlog</th>
                <th className="pb-3 pr-4 font-medium">Unassigned</th>
                <th className="pb-3 pr-4 font-medium">Urgent</th>
                <th className="pb-3 font-medium">Breached SLA</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.queueSnapshots.map((queue) => (
                <tr key={queue.id} className="border-t border-border">
                  <td className="py-3 pr-4">
                    <div>
                      <p className="font-medium">{queue.name}</p>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted">{queue.key}</p>
                    </div>
                  </td>
                  <td className="py-3 pr-4">{queue.backlogCount}</td>
                  <td className="py-3 pr-4">{queue.unassignedCount}</td>
                  <td className="py-3 pr-4">{queue.urgentCount}</td>
                  <td className="py-3">
                    <Badge tone={queue.breachedCount > 0 ? "danger" : "success"}>
                      {queue.breachedCount}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
