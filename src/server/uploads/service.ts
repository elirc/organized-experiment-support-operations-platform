import { randomUUID } from "node:crypto";

import type { RequestAttachmentUploadInput } from "@/server/uploads/schemas";

export class AttachmentUploadService {
  createUploadIntent(input: RequestAttachmentUploadInput) {
    const storageKey = `${input.targetType}/${randomUUID()}-${input.fileName.replace(/\s+/g, "-").toLowerCase()}`;

    return {
      storageKey,
      method: "PUT" as const,
      uploadUrl: `/api/uploads/local/${storageKey}`,
      expiresInSeconds: 900,
      maxFileSize: 25 * 1024 * 1024,
      contentType: input.contentType,
    };
  }
}
