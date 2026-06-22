import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth.js';

const prisma = new PrismaClient();

async function main() {
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@lowerflow.dev' },
    update: {},
    create: {
      id: 'user_demo',
      name: 'Demo Manager',
      email: 'demo@lowerflow.dev',
      passwordHash: hashPassword('demo1234'),
    },
  });

  const firstLead = await prisma.lead.upsert({
    where: { id: 'lead_demo_1' },
    update: {},
    create: {
      id: 'lead_demo_1',
      name: 'Анна Смирнова',
      company: 'Studio Forma',
      email: 'anna@forma.test',
      phone: '+7 900 111-22-33',
      source: 'landing',
      status: 'new',
      budget: 85000,
      message: 'Нужна CRM для обработки заявок с сайта.',
    },
  });

  const secondLead = await prisma.lead.upsert({
    where: { id: 'lead_demo_2' },
    update: {},
    create: {
      id: 'lead_demo_2',
      name: 'Илья Морозов',
      company: 'Moro Coffee',
      email: 'ilya@moro.test',
      phone: '+7 900 222-33-44',
      source: 'webhook',
      status: 'in_progress',
      budget: 140000,
      message: 'Хотим подключить форму франшизы и уведомления менеджеру.',
    },
  });

  await prisma.comment.upsert({
    where: { id: 'comment_demo_1' },
    update: {},
    create: {
      id: 'comment_demo_1',
      leadId: secondLead.id,
      userId: demoUser.id,
      text: 'Созвон назначен на завтра, нужно уточнить интеграцию с телефонией.',
    },
  });

  await prisma.activity.upsert({
    where: { id: 'activity_demo_1' },
    update: {},
    create: {
      id: 'activity_demo_1',
      leadId: firstLead.id,
      type: 'lead_created',
      text: 'Лид создан из публичной формы',
    },
  });

  await prisma.activity.upsert({
    where: { id: 'activity_demo_2' },
    update: {},
    create: {
      id: 'activity_demo_2',
      leadId: secondLead.id,
      type: 'status_changed',
      text: 'Статус изменен на "В работе"',
    },
  });

  await prisma.webhookEndpoint.upsert({
    where: { id: 'webhook_demo_1' },
    update: {},
    create: {
      id: 'webhook_demo_1',
      name: 'Demo endpoint',
      url: 'https://example.com/webhooks/lowerflow',
      isActive: false,
    },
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
