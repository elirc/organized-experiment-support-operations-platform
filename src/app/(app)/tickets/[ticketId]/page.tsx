import { TicketDetailScreen } from "@/features/tickets/ticket-detail-screen";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;

  return <TicketDetailScreen ticketId={ticketId} />;
}
