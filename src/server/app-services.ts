import { prisma } from "@/server/database/prisma";
import { AuthService } from "@/server/modules/auth/service";
import { DashboardService } from "@/server/modules/dashboard/service";
import { QueueService } from "@/server/modules/queues/service";
import { TicketService } from "@/server/modules/tickets/service";
import { PrismaDashboardRepository } from "@/server/repositories/prisma/prisma-dashboard-repository";
import { PrismaQueueRepository } from "@/server/repositories/prisma/prisma-queue-repository";
import { PrismaTicketRepository } from "@/server/repositories/prisma/prisma-ticket-repository";
import { PrismaUserRepository } from "@/server/repositories/prisma/prisma-user-repository";

const userRepository = new PrismaUserRepository(prisma);
const queueRepository = new PrismaQueueRepository(prisma);
const ticketRepository = new PrismaTicketRepository(prisma);
const dashboardRepository = new PrismaDashboardRepository(prisma);

export const authService = new AuthService(userRepository);
export const ticketService = new TicketService(ticketRepository, queueRepository);
export const queueService = new QueueService(queueRepository);
export const dashboardService = new DashboardService(dashboardRepository);
