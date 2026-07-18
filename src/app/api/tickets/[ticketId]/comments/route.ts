import { ticketService } from "@/server/app-services";
import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";
import { addTicketCommentSchema } from "@/server/modules/tickets/schemas";

export async function POST(
  request: Request,
  context: {
    params: Promise<{ ticketId: string }>;
  },
) {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const { ticketId } = await context.params;
    const json = await request.json();
    const input = addTicketCommentSchema.parse(json);

    return ticketService.addComment(actor, ticketId, input);
  });
}
