"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { fetchJson } from "@/lib/fetcher";
import { formatDateTime, humanizeEnum } from "@/lib/format";
import type { TicketDetail } from "@/server/domain/support";

interface LookupPayload {
  queues: Array<{ id: string; key: string; name: string }>;
  requesters: Array<{ id: string; name: string; email: string; company: string | null; isVip: boolean }>;
  users: Array<{ id: string; name: string; role: string }>;
}

export function TicketDetailScreen({ ticketId }: { ticketId: string }) {
  const queryClient = useQueryClient();
  const [commentBody, setCommentBody] = useState("");
  const [commentVisibility, setCommentVisibility] = useState("public_reply");

  const ticketQuery = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => fetchJson<TicketDetail>(`/api/tickets/${ticketId}`),
  });

  const lookupsQuery = useQuery({
    queryKey: ["lookups"],
    queryFn: () => fetchJson<LookupPayload>("/api/lookups"),
  });

  const updateTicketMutation = useMutation({
    mutationFn: (payload: Record<string, string | null>) =>
      fetchJson<TicketDetail>(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: () =>
      fetchJson<TicketDetail>(`/api/tickets/${ticketId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          body: commentBody,
          visibility: commentVisibility,
        }),
      }),
    onSuccess: () => {
      setCommentBody("");
      queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
    },
  });

  const ticket = ticketQuery.data;
  const users = lookupsQuery.data?.users ?? [];
  const queues = lookupsQuery.data?.queues ?? [];

  if (!ticket) {
    return <Card>Loading ticket...</Card>;
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">{ticket.reference}</Badge>
            <Badge tone={ticket.priority === "urgent" ? "danger" : "warning"}>{ticket.priority}</Badge>
            <Badge tone={ticket.status === "escalated" ? "danger" : "neutral"}>
              {humanizeEnum(ticket.status)}
            </Badge>
            <Badge tone={ticket.sla.resolutionHealth === "breached" ? "danger" : "success"}>
              {ticket.sla.resolutionHealth ?? "no SLA"}
            </Badge>
          </div>

          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">{ticket.queue.name}</p>
            <h1 className="text-2xl font-semibold tracking-tight">{ticket.subject}</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted">{ticket.description}</p>
          </div>

          <div className="grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Requester</p>
              <p className="mt-1 font-medium">{ticket.requester.name}</p>
              <p className="text-xs text-muted">{ticket.requester.email}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Assignee</p>
              <p className="mt-1 font-medium">{ticket.assignee?.name ?? "Unassigned"}</p>
              <p className="text-xs text-muted">Updated {formatDateTime(ticket.updatedAt)}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">First response due</p>
              <p className="mt-1 font-medium">{formatDateTime(ticket.sla.firstResponseDueAt)}</p>
            </div>
            <div className="rounded-2xl bg-black/4 p-3">
              <p className="text-muted">Resolution due</p>
              <p className="mt-1 font-medium">{formatDateTime(ticket.sla.resolutionDueAt)}</p>
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Conversation</p>
            <h2 className="text-xl font-semibold">Replies and internal notes</h2>
          </div>

          <div className="space-y-3">
            {ticket.comments.map((comment) => (
              <article key={comment.id} className="rounded-2xl border border-border bg-white/80 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone={comment.visibility === "internal_note" ? "warning" : "info"}>
                    {humanizeEnum(comment.visibility)}
                  </Badge>
                  <span className="text-sm font-medium">{comment.author.name}</span>
                  <span className="text-xs text-muted">{formatDateTime(comment.createdAt)}</span>
                </div>
                <p className="text-sm leading-6">{comment.body}</p>
              </article>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl bg-black/4 p-4">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Comment visibility</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={commentVisibility}
                onChange={(event) => setCommentVisibility(event.target.value)}
              >
                <option value="public_reply">Public reply</option>
                <option value="internal_note">Internal note</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-muted">Message</span>
              <Textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} />
            </label>

            <Button disabled={addCommentMutation.isPending} onClick={() => addCommentMutation.mutate()}>
              {addCommentMutation.isPending ? "Posting..." : "Add comment"}
            </Button>
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="space-y-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Ticket actions</p>
            <h2 className="text-xl font-semibold">Status, ownership, and routing</h2>
          </div>

          <div className="space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Status</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={ticket.status}
                onChange={(event) => updateTicketMutation.mutate({ status: event.target.value })}
              >
                <option value="new">New</option>
                <option value="open">Open</option>
                <option value="pending">Pending</option>
                <option value="waiting_on_customer">Waiting on customer</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="escalated">Escalated</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-muted">Priority</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={ticket.priority}
                onChange={(event) => updateTicketMutation.mutate({ priority: event.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-muted">Queue</span>
              <select
                className="w-full rounded-2xl border border-border bg-white px-3 py-2.5 text-sm"
                value={ticket.queue.id}
                onChange={(event) => updateTicketMutation.mutate({ queueId: event.target.value })}
              >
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
                value={ticket.assignee?.id ?? ""}
                onChange={(event) =>
                  updateTicketMutation.mutate({
                    assigneeId: event.target.value || null,
                  })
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

          {updateTicketMutation.error ? (
            <p className="text-sm text-danger">{(updateTicketMutation.error as Error).message}</p>
          ) : null}
        </Card>

        <Card>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted">Audit trail</p>
          <h2 className="mb-4 text-xl font-semibold">Operational history</h2>

          <div className="space-y-3">
            {ticket.auditLogs.map((entry) => (
              <div key={entry.id} className="rounded-2xl bg-black/4 p-3 text-sm">
                <p className="font-medium">{humanizeEnum(entry.action)}</p>
                <p className="text-muted">
                  {entry.actorName ?? "System"} • {formatDateTime(entry.createdAt)}
                </p>
                {entry.fieldName ? (
                  <p className="mt-1 text-xs text-muted">
                    {entry.fieldName}: {entry.previousValue ?? "empty"} → {entry.nextValue ?? "empty"}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
