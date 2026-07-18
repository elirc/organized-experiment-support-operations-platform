import { prisma } from "@/server/database/prisma";
import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";

export async function GET() {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    const queueScope = actor.role === "support_manager" ? {} : { id: { in: actor.queueIds } };

    const [queues, requesters, users] = await Promise.all([
      prisma.queue.findMany({
        where: queueScope,
        orderBy: { name: "asc" },
        select: {
          id: true,
          key: true,
          name: true,
        },
      }),
      prisma.requester.findMany({
        orderBy: { name: "asc" },
        take: 25,
        select: {
          id: true,
          name: true,
          email: true,
          company: true,
          isVip: true,
        },
      }),
      prisma.user.findMany({
        where: {
          isActive: true,
          ...(actor.role === "support_manager"
            ? {}
            : {
                queueMemberships: {
                  some: {
                    queueId: {
                      in: actor.queueIds,
                    },
                  },
                },
              }),
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          role: true,
        },
      }),
    ]);

    return {
      queues,
      requesters,
      users,
    };
  });
}
