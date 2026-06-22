import { getPrisma } from './db.js';

export async function findUserByEmail(email) {
  return getPrisma().user.findUnique({ where: { email } });
}

export async function findUserById(id) {
  return getPrisma().user.findUnique({ where: { id } });
}

export async function createUser(data) {
  return getPrisma().user.create({ data });
}

export async function createLead(data, activityText, incomingPayload = null) {
  return getPrisma().$transaction(async (prisma) => {
    const lead = await prisma.lead.create({ data });

    await prisma.activity.create({
      data: {
        leadId: lead.id,
        type: 'lead_created',
        text: activityText,
      },
    });

    if (incomingPayload) {
      await prisma.incomingLog.create({
        data: {
          source: lead.source,
          payload: incomingPayload,
        },
      });
    }

    return lead;
  });
}

export async function findLeads({ query, status, sort }) {
  const where = {
    ...(status !== 'all' ? { status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { company: { contains: query, mode: 'insensitive' } },
            { email: { contains: query, mode: 'insensitive' } },
            { phone: { contains: query, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  return getPrisma().lead.findMany({
    where,
    orderBy: sort === 'budget' ? { budget: 'desc' } : { createdAt: 'desc' },
  });
}

export async function findLeadById(id) {
  return getPrisma().lead.findUnique({ where: { id } });
}

export async function updateLead(id, data) {
  return getPrisma().lead.update({ where: { id }, data });
}

export async function addActivity(leadId, type, text) {
  return getPrisma().activity.create({ data: { leadId, type, text } });
}

export async function getLeadDetails(id) {
  const lead = await getPrisma().lead.findUnique({
    where: { id },
    include: {
      comments: { orderBy: { createdAt: 'desc' } },
      activities: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!lead) {
    return null;
  }

  return {
    lead,
    comments: lead.comments,
    activities: lead.activities,
  };
}

export async function createComment(data) {
  return getPrisma().$transaction(async (prisma) => {
    const comment = await prisma.comment.create({ data });

    await prisma.activity.create({
      data: {
        leadId: data.leadId,
        type: 'comment_added',
        text: 'Добавлен комментарий',
      },
    });

    return comment;
  });
}

export async function getDashboard() {
  const prisma = getPrisma();
  const [totalLeads, newLeads, wonLeads, budgetRows, groupedStatuses, latestLeads] = await Promise.all([
    prisma.lead.count(),
    prisma.lead.count({ where: { status: 'new' } }),
    prisma.lead.count({ where: { status: 'won' } }),
    prisma.lead.aggregate({ _sum: { budget: true } }),
    prisma.lead.groupBy({ by: ['status'], _count: { status: true } }),
    prisma.lead.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);

  return {
    totalLeads,
    newLeads,
    wonLeads,
    totalBudget: budgetRows._sum.budget || 0,
    groupedStatuses,
    latestLeads,
  };
}

export async function getLogs() {
  const prisma = getPrisma();
  const [incomingLogs, webhookLogs] = await Promise.all([
    prisma.incomingLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.webhookLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);

  return { incomingLogs, webhookLogs };
}

export async function listWebhooks() {
  return getPrisma().webhookEndpoint.findMany({ orderBy: { createdAt: 'desc' } });
}

export async function createWebhook(data) {
  return getPrisma().webhookEndpoint.create({ data });
}

export async function updateWebhook(id, data) {
  return getPrisma().webhookEndpoint.update({ where: { id }, data });
}

export async function deleteWebhook(id) {
  return getPrisma().webhookEndpoint.delete({ where: { id } });
}

export async function findWebhookById(id) {
  return getPrisma().webhookEndpoint.findUnique({ where: { id } });
}

export async function listActiveWebhooks() {
  return getPrisma().webhookEndpoint.findMany({ where: { isActive: true } });
}

export async function createWebhookLog(data) {
  return getPrisma().webhookLog.create({ data });
}
