import { ticketService } from "@/server/app-services";
import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";
import { updateTicketSchema } from "@/server/modules/tickets/schemas";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ ticketId: string }>;
  },
) {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const { ticketId } = await context.params;

    return ticketService.getTicket(actor, ticketId);
  });
}

export async function PATCH(
  request: Request,
  context: {
    params: Promise<{ ticketId: string }>;
  },
) {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const { ticketId } = await context.params;
    const json = await request.json();
    const input = updateTicketSchema.parse(json);

    return ticketService.updateTicket(actor, ticketId, input);
  });
}
