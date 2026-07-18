import type { AuthenticatedUser } from "@/server/domain/support";
import { assertPermission } from "@/server/policies/permissions";
import type { QueueRepository } from "@/server/modules/tickets/repository";

export class QueueService {
  constructor(private readonly queueRepository: QueueRepository) {}

  async listQueues(actor: AuthenticatedUser) {
    assertPermission(actor, "queues:view");
    const accessibleQueueIds = actor.role === "support_manager" ? [] : actor.queueIds;

    return this.queueRepository.listSummaries(accessibleQueueIds);
  }
}
