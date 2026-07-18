import { z } from "zod";

export const requestAttachmentUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  fileSize: z.number().int().positive().max(25 * 1024 * 1024),
  targetType: z.enum(["ticket", "comment"]),
  ticketId: z.string().optional(),
  commentId: z.string().optional(),
});

export type RequestAttachmentUploadInput = z.infer<typeof requestAttachmentUploadSchema>;
