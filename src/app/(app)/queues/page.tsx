import { QueueOverview } from "@/features/queues/queue-overview";
import { queueService } from "@/server/app-services";
import { requireCurrentUser } from "@/server/auth/current-user";

export default async function QueuesPage() {
  const user = await requireCurrentUser();
  const queues = await queueService.listQueues(user);

  return <QueueOverview queues={queues} />;
}
