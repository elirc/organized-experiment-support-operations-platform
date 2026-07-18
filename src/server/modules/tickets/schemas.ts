import { z } from "zod";

import {
  commentVisibilitySchema,
  escalationReasonSchema,
  ticketPrioritySchema,
  ticketStatusSchema,
  ticketTypeSchema,
} from "@/server/domain/support";

function csvEnumArray<T extends readonly [string, ...string[]]>(values: T) {
  const enumSchema = z.enum(values);

  return z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
            .map((item) => enumSchema.parse(item))
        : undefined,
    );
}

export const listTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: csvEnumArray([
    "new",
    "open",
    "pending",
    "waiting_on_customer",
    "resolved",
    "closed",
    "escalated",
  ]),
  priority: csvEnumArray(["low", "medium", "high", "urgent"]),
  queueId: z.string().optional(),
  assigneeId: z.string().optional(),
  sortBy: z.enum(["updatedAt", "createdAt", "priority", "status"]).default("updatedAt"),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
});

export const createTicketSchema = z.object({
  subject: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(5000),
  requesterId: z.string().min(1),
  queueId: z.string().min(1),
  assigneeId: z.string().optional(),
  priority: ticketPrioritySchema.default("medium"),
  type: ticketTypeSchema,
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
});

export const updateTicketSchema = z
  .object({
    subject: z.string().trim().min(5).max(160).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    queueId: z.string().min(1).optional(),
    assigneeId: z.string().nullable().optional(),
    priority: ticketPrioritySchema.optional(),
    status: ticketStatusSchema.optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
    escalationReason: escalationReasonSchema.optional(),
    escalationSummary: z.string().trim().max(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided.",
  });

export const addTicketCommentSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  visibility: commentVisibilitySchema,
});

export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type AddTicketCommentInput = z.infer<typeof addTicketCommentSchema>;
