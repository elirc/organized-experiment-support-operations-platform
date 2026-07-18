import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";
import { AttachmentUploadService } from "@/server/uploads/service";
import { requestAttachmentUploadSchema } from "@/server/uploads/schemas";

const attachmentUploadService = new AttachmentUploadService();

export async function POST(request: Request) {
  return withRouteHandler(async () => {
    await requireApiUser();

    const json = await request.json();
    const input = requestAttachmentUploadSchema.parse(json);

    return attachmentUploadService.createUploadIntent(input);
  });
}
