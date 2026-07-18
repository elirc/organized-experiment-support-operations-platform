import { ticketService } from "@/server/app-services";
import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";
import { createTicketSchema, listTicketsQuerySchema } from "@/server/modules/tickets/schemas";

export async function GET(request: Request) {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const { searchParams } = new URL(request.url);
    const input = listTicketsQuerySchema.parse(Object.fromEntries(searchParams.entries()));

    return ticketService.listTickets(actor, input);
  });
}

export async function POST(request: Request) {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const json = await request.json();
    const input = createTicketSchema.parse(json);

    return ticketService.createTicket(actor, input);
  });
}
