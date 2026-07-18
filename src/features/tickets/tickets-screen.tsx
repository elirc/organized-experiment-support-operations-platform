"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fetchJson } from "@/lib/fetcher";
import { formatDateTime, humanizeEnum } from "@/lib/format";
import type { TicketDetail, TicketListResult } from "@/server/domain/support";

interface LookupPayload {
  queues: Array<{ id: string; key: string; name: string }>;
  requesters: Array<{ id: string; name: string; email: string; company: string | null; isVip: boolean }>;
  users: Array<{ id: string; name: string; role: string }>;
}

const defaultCreateState = {
  subject: "",
  description: "",
  requesterId: "",
  queueId: "",
  assigneeId: "",
  priority: "medium",
  type: "question",
  tags: "",
};

function toneForPriority(priority: string) {
  if (priority === "urgent") return "danger";
  if (priority === "high") return "warning";
  return "neutral";
}

function toneForHealth(health: string | null) {
  if (health === "breached") return "danger";
  if (health === "at_risk") return "warning";
  if (health === "healthy") return "success";
  return "neutral";
}

export function TicketsScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createState, setCreateState] = useState(defaultCreateState);

  const ticketsQuery = useQuery({
    queryKey: ["tickets", search, status],
    queryFn: () =>
      fetchJson<TicketListResult>(
        `/api/tickets?page=1&pageSize=20&search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`,
      ),
  });

  const lookupsQuery = useQuery({
    queryKey: ["lookups"],
    queryFn: () => fetchJson<LookupPayload>("/api/lookups"),
  });

  const createTicketMutation = useMutation({
    mutationFn: (payload: typeof createState) =>
      fetchJson<TicketDetail>("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          assigneeId: payload.assigneeId || undefined,
          tags: payload.tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
        }),
      }),
    onSuccess: () => {
      setCreateState(defaultCreateState);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });

  const queues = lookupsQuery.data?.queues ?? [];
  const requesters = lookupsQuery.data?.requesters ?? [];
  const users = lookupsQuery.data?.users ?? [];

  return (
    <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
      <Card className="space-y-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Create ticket</p>
          <h2 className="text-xl font-semibold">New support request</h2>
        </div>

        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Subject</span>
            <Input
              value={createState.subject}
              onChange={(event) =>
                setCreateState((current) => ({ ...current, subject: event.target.value }))
              }
              placeholder="Brief issue summary"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-muted">Description</span>
            <Textarea
              value={createState.description}
              onChange={(event) =>
                setCreateState((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="What happened, who is impacted, and what should support know?"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-muted">Requester</span>
            <select
              className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
              value={createState.requesterId}
              onChange={(event) =>
                setCreateState((current) => ({ ...current, requesterId: event.target.value }))
              }
            >
              <option value="">Select requester</option>
              {requesters.map((requester) => (
                <option key={requester.id} value={requester.id}>
                  {requester.name} {requester.company ? `- ${requester.company}` : ""}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Queue</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={createState.queueId}
                onChange={(event) =>
                  setCreateState((current) => ({ ...current, queueId: event.target.value }))
                }
              >
                <option value="">Select queue</option>
                {queues.map((queue) => (
                  <option key={queue.id} value={queue.id}>
                    {queue.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-muted">Assignee</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={createState.assigneeId}
                onChange={(event) =>
                  setCreateState((current) => ({ ...current, assigneeId: event.target.value }))
                }
              >
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Priority</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={createState.priority}
                onChange={(event) =>
                  setCreateState((current) => ({ ...current, priority: event.target.value }))
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-muted">Type</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={createState.type}
                onChange={(event) =>
                  setCreateState((current) => ({ ...current, type: event.target.value }))
                }
              >
                <option value="question">Question</option>
                <option value="incident">Incident</option>
                <option value="billing">Billing</option>
                <option value="access">Access</option>
                <option value="bug">Bug</option>
              </select>
            </label>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block text-muted">Tags</span>
            <Input
              value={createState.tags}
              onChange={(event) =>
                setCreateState((current) => ({ ...current, tags: event.target.value }))
              }
              placeholder="Comma-separated tags"
            />
          </label>
        </div>

        <Button
          disabled={createTicketMutation.isPending}
          onClick={() => createTicketMutation.mutate(createState)}
        >
          {createTicketMutation.isPending ? "Creating..." : "Create ticket"}
        </Button>

        {createTicketMutation.error ? (
          <p className="text-sm text-danger">
            {(createTicketMutation.error as Error).message}
          </p>
        ) : null}
      </Card>

      <Card>
        <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Ticket queue</p>
            <h2 className="text-xl font-semibold">Operational worklist</h2>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Search</span>
              <Input value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Status</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">All statuses</option>
                <option value="new">New</option>
                <option value="open">Open</option>
                <option value="pending">Pending</option>
                <option value="waiting_on_customer">Waiting on customer</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="escalated">Escalated</option>
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          {ticketsQuery.data?.items.map((ticket) => (
            <Link
              key={ticket.id}
              href={`/tickets/${ticket.id}`}
              className="block rounded-3xl border border-border bg-white/80 p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="info">{ticket.reference}</Badge>
                    <Badge tone={toneForPriority(ticket.priority)}>{ticket.priority}</Badge>
                    <Badge tone={ticket.status === "escalated" ? "danger" : "neutral"}>
                      {humanizeEnum(ticket.status)}
                    </Badge>
                    <Badge tone={toneForHealth(ticket.sla.resolutionHealth)}>
                      {ticket.sla.resolutionHealth ?? "no SLA"}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{ticket.subject}</h3>
                    <p className="text-sm text-muted">
                      {ticket.requester.name} • {ticket.queue.name} • {ticket.assignee?.name ?? "Unassigned"}
                    </p>
                  </div>
                </div>

                <div className="text-sm text-muted">
                  Updated {formatDateTime(ticket.updatedAt)}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
