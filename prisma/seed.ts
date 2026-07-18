import { hashSync } from "bcryptjs";
import { PrismaClient, UserRole, TicketPriority, TicketStatus, TicketType, CommentVisibility, QueueVisibility, SlaHealth, EscalationReason } from "@prisma/client";

const prisma = new PrismaClient();

const passwordHash = hashSync("Password123!", 10);

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.escalation.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.ticketComment.deleteMany();
  await prisma.slaSnapshot.deleteMany();
  await prisma.ticketLink.deleteMany();
  await prisma.ticketTag.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.queueMembership.deleteMany();
  await prisma.queue.deleteMany();
  await prisma.slaPolicy.deleteMany();
  await prisma.requester.deleteMany();
  await prisma.savedView.deleteMany();
  await prisma.user.deleteMany();

  const standardPolicy = await prisma.slaPolicy.create({
    data: {
      name: "Standard Business Support",
      description: "Default support SLA for general product support queues.",
      firstResponseTargetMinutesLow: 240,
      firstResponseTargetMinutesMedium: 120,
      firstResponseTargetMinutesHigh: 60,
      firstResponseTargetMinutesUrgent: 15,
      resolutionTargetMinutesLow: 2880,
      resolutionTargetMinutesMedium: 1440,
      resolutionTargetMinutesHigh: 480,
      resolutionTargetMinutesUrgent: 120,
    },
  });

  const [billingQueue, technicalQueue, vipQueue] = await Promise.all([
    prisma.queue.create({
      data: {
        key: "BILLING",
        name: "Billing Support",
        description: "Invoices, refunds, plan changes, and subscription issues.",
        visibility: QueueVisibility.internal,
        defaultSlaPolicyId: standardPolicy.id,
      },
    }),
    prisma.queue.create({
      data: {
        key: "TECH",
        name: "Technical Support",
        description: "Incidents, bugs, access issues, and troubleshooting.",
        visibility: QueueVisibility.shared,
        defaultSlaPolicyId: standardPolicy.id,
      },
    }),
    prisma.queue.create({
      data: {
        key: "VIP",
        name: "VIP Escalations",
        description: "High-touch support queue for executive and VIP customers.",
        visibility: QueueVisibility.restricted,
        defaultSlaPolicyId: standardPolicy.id,
      },
    }),
  ]);

  const users = await Promise.all([
    prisma.user.create({
      data: {
        name: "Avery Agent",
        email: "agent@support.local",
        passwordHash,
        role: UserRole.support_agent,
      },
    }),
    prisma.user.create({
      data: {
        name: "Lena Lead",
        email: "lead@support.local",
        passwordHash,
        role: UserRole.support_lead,
      },
    }),
    prisma.user.create({
      data: {
        name: "Morgan Manager",
        email: "manager@support.local",
        passwordHash,
        role: UserRole.support_manager,
      },
    }),
    prisma.user.create({
      data: {
        name: "Owen Observer",
        email: "observer@support.local",
        passwordHash,
        role: UserRole.observer,
      },
    }),
  ]);

  await prisma.queueMembership.createMany({
    data: [
      { userId: users[0].id, queueId: technicalQueue.id, isPrimary: true },
      { userId: users[1].id, queueId: technicalQueue.id, isPrimary: true },
      { userId: users[1].id, queueId: billingQueue.id, isPrimary: false },
      { userId: users[2].id, queueId: technicalQueue.id, isPrimary: false },
      { userId: users[2].id, queueId: billingQueue.id, isPrimary: true },
      { userId: users[2].id, queueId: vipQueue.id, isPrimary: false },
      { userId: users[3].id, queueId: technicalQueue.id, isPrimary: true },
    ],
  });

  const [requesterOne, requesterTwo, requesterThree] = await Promise.all([
    prisma.requester.create({
      data: {
        name: "Cameron Carter",
        email: "cameron@example.com",
        company: "Northstar Labs",
        tier: "growth",
      },
    }),
    prisma.requester.create({
      data: {
        name: "Riley Rivera",
        email: "riley@example.com",
        company: "Atlas Commerce",
        tier: "enterprise",
        isVip: true,
      },
    }),
    prisma.requester.create({
      data: {
        name: "Jordan Jones",
        email: "jordan@example.com",
        company: "Bluebird Health",
        tier: "startup",
      },
    }),
  ]);

  const urgentTicket = await prisma.ticket.create({
    data: {
      reference: "SUP-1001",
      subject: "Production SSO login is failing for admin users",
      description: "Admins receive a 500 after OAuth callback and cannot access the dashboard.",
      status: TicketStatus.escalated,
      priority: TicketPriority.urgent,
      type: TicketType.incident,
      queueId: technicalQueue.id,
      assigneeId: users[1].id,
      requesterId: requesterTwo.id,
      firstResponseAt: new Date(),
      escalatedAt: new Date(),
      tags: {
        create: [
          { tag: { connectOrCreate: { where: { name: "auth" }, create: { name: "auth", color: "#f97316" } } } },
          { tag: { connectOrCreate: { where: { name: "enterprise" }, create: { name: "enterprise", color: "#0f766e" } } } },
        ],
      },
      slaSnapshot: {
        create: {
          policyId: standardPolicy.id,
          firstResponseDueAt: new Date(Date.now() - 1000 * 60 * 20),
          firstResponseHealth: SlaHealth.breached,
          resolutionDueAt: new Date(Date.now() + 1000 * 60 * 45),
          resolutionHealth: SlaHealth.at_risk,
          lastEvaluatedAt: new Date(),
        },
      },
      escalations: {
        create: {
          reason: EscalationReason.priority_upgrade,
          summary: "Urgent impact to admin login for enterprise customer.",
          triggeredById: users[1].id,
        },
      },
    },
  });

  const billingTicket = await prisma.ticket.create({
    data: {
      reference: "SUP-1002",
      subject: "Refund request for duplicate annual renewal",
      description: "Customer reports being charged twice after a plan downgrade attempt.",
      status: TicketStatus.pending,
      priority: TicketPriority.high,
      type: TicketType.billing,
      queueId: billingQueue.id,
      assigneeId: users[2].id,
      requesterId: requesterOne.id,
      firstResponseAt: new Date(),
      tags: {
        create: [
          { tag: { connectOrCreate: { where: { name: "refund" }, create: { name: "refund", color: "#2563eb" } } } },
        ],
      },
      slaSnapshot: {
        create: {
          policyId: standardPolicy.id,
          firstResponseDueAt: new Date(Date.now() - 1000 * 60 * 60),
          firstResponseHealth: SlaHealth.healthy,
          resolutionDueAt: new Date(Date.now() + 1000 * 60 * 90),
          resolutionHealth: SlaHealth.at_risk,
          lastEvaluatedAt: new Date(),
        },
      },
    },
  });

  const waitingTicket = await prisma.ticket.create({
    data: {
      reference: "SUP-1003",
      subject: "Need help updating IP allowlist",
      description: "Customer needs the new outbound IPs for firewall rules before rollout.",
      status: TicketStatus.waiting_on_customer,
      priority: TicketPriority.medium,
      type: TicketType.access,
      queueId: technicalQueue.id,
      assigneeId: users[0].id,
      requesterId: requesterThree.id,
      firstResponseAt: new Date(),
      tags: {
        create: [
          { tag: { connectOrCreate: { where: { name: "networking" }, create: { name: "networking", color: "#7c3aed" } } } },
        ],
      },
      slaSnapshot: {
        create: {
          policyId: standardPolicy.id,
          firstResponseDueAt: new Date(Date.now() - 1000 * 60 * 90),
          firstResponseHealth: SlaHealth.healthy,
          resolutionDueAt: new Date(Date.now() + 1000 * 60 * 360),
          resolutionHealth: SlaHealth.paused,
          pausedAt: new Date(),
          pauseReason: "waiting_on_customer",
          lastEvaluatedAt: new Date(),
        },
      },
    },
  });

  await prisma.ticketComment.createMany({
    data: [
      {
        ticketId: urgentTicket.id,
        authorId: users[1].id,
        body: "We have reproduced the callback failure and escalated to platform engineering.",
        visibility: CommentVisibility.public_reply,
      },
      {
        ticketId: urgentTicket.id,
        authorId: users[2].id,
        body: "Track incident bridge updates here and keep VIP queue aware of ETA changes.",
        visibility: CommentVisibility.internal_note,
      },
      {
        ticketId: billingTicket.id,
        authorId: users[2].id,
        body: "Finance is validating the duplicate charge and refund window.",
        visibility: CommentVisibility.internal_note,
      },
      {
        ticketId: waitingTicket.id,
        authorId: users[0].id,
        body: "We can share the IP list as soon as the customer confirms region and environment.",
        visibility: CommentVisibility.public_reply,
      },
    ],
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
