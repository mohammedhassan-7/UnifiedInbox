import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default channels
  const channels = [
    {
      name: 'whatsapp',
      displayName: 'WhatsApp',
      icon: 'whatsapp',
      color: '#25D366',
      isEnabled: true,
    },
    {
      name: 'instagram',
      displayName: 'Instagram DM',
      icon: 'instagram',
      color: '#E4405F',
      isEnabled: true,
    },
    {
      name: 'messenger',
      displayName: 'Messenger',
      icon: 'messenger',
      color: '#0084FF',
      isEnabled: true,
    },
    {
      name: 'telegram',
      displayName: 'Telegram',
      icon: 'telegram',
      color: '#0088CC',
      isEnabled: true,
    },
    {
      name: 'email',
      displayName: 'Email',
      icon: 'email',
      color: '#EA4335',
      isEnabled: true,
    },
  ];

  for (const channel of channels) {
    await prisma.channel.upsert({
      where: { name: channel.name },
      update: channel,
      create: channel,
    });
  }

  console.log('✅ Channels created');

  // Create default settings
  const settings = [
    { key: 'mock_mode', value: 'true' },
    { key: 'app_name', value: 'Unified Inbox' },
    { key: 'timezone', value: 'UTC' },
  ];

  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }

  console.log('✅ Settings created');

  // Create sample contacts and conversations for demo
  const whatsappChannel = await prisma.channel.findUnique({ where: { name: 'whatsapp' } });
  const telegramChannel = await prisma.channel.findUnique({ where: { name: 'telegram' } });
  const emailChannel = await prisma.channel.findUnique({ where: { name: 'email' } });

  if (whatsappChannel && telegramChannel && emailChannel) {
    // Sample WhatsApp contact
    const contact1 = await prisma.contact.upsert({
      where: { externalId_channel: { externalId: '201234567890', channel: 'whatsapp' } },
      update: {},
      create: {
        externalId: '201234567890',
        channel: 'whatsapp',
        name: 'Student Alice',
        phone: '+201234567890',
      },
    });

    // Sample Telegram contact
    const contact2 = await prisma.contact.upsert({
      where: { externalId_channel: { externalId: '987654321', channel: 'telegram' } },
      update: {},
      create: {
        externalId: '987654321',
        channel: 'telegram',
        name: 'Student Bob',
      },
    });

    // Sample Email contact
    const contact3 = await prisma.contact.upsert({
      where: { externalId_channel: { externalId: 'student@example.com', channel: 'email' } },
      update: {},
      create: {
        externalId: 'student@example.com',
        channel: 'email',
        name: 'Student Carol',
        email: 'student@example.com',
      },
    });

    // Sample conversations
    const conv1 = await prisma.conversation.create({
      data: {
        channelId: whatsappChannel.id,
        contactId: contact1.id,
        lastMessageText: 'Hello, I have a question about the homework.',
        lastMessageAt: new Date(),
      },
    });

    const conv2 = await prisma.conversation.create({
      data: {
        channelId: telegramChannel.id,
        contactId: contact2.id,
        lastMessageText: 'When is the next class?',
        lastMessageAt: new Date(Date.now() - 3600000),
      },
    });

    const conv3 = await prisma.conversation.create({
      data: {
        channelId: emailChannel.id,
        contactId: contact3.id,
        subject: 'Question about Assignment 3',
        lastMessageText: 'Hi Teacher, I need help with problem 5...',
        lastMessageAt: new Date(Date.now() - 7200000),
      },
    });

    // Sample messages
    await prisma.message.createMany({
      data: [
        {
          conversationId: conv1.id,
          direction: 'inbound',
          content: 'Hello, I have a question about the homework.',
          status: 'delivered',
          createdAt: new Date(Date.now() - 60000),
        },
        {
          conversationId: conv1.id,
          direction: 'outbound',
          content: 'Hi Alice! Sure, what would you like to know?',
          status: 'read',
          createdAt: new Date(),
        },
        {
          conversationId: conv2.id,
          direction: 'inbound',
          content: 'When is the next class?',
          status: 'delivered',
          createdAt: new Date(Date.now() - 3600000),
        },
        {
          conversationId: conv3.id,
          direction: 'inbound',
          content: 'Hi Teacher, I need help with problem 5 on Assignment 3. Can you explain the formula?',
          status: 'delivered',
          createdAt: new Date(Date.now() - 7200000),
        },
      ],
    });

    console.log('✅ Sample data created');
  }

  // Create sample templates
  const templates = [
    {
      name: 'Welcome Message',
      body: 'Hello {{name}}! 👋\n\nWelcome to our class. I\'m excited to have you join us!\n\nPlease feel free to reach out if you have any questions.\n\nBest regards,\n{{teacher_name}}',
      variables: JSON.stringify(['name', 'teacher_name']),
      isActive: true,
    },
    {
      name: 'Assignment Reminder',
      body: 'Hi {{name}},\n\nThis is a friendly reminder that {{assignment_name}} is due on {{due_date}}.\n\nPlease make sure to submit it on time. Let me know if you need any help!\n\nBest,\n{{teacher_name}}',
      variables: JSON.stringify(['name', 'assignment_name', 'due_date', 'teacher_name']),
      isActive: true,
    },
    {
      name: 'Class Cancelled',
      body: 'Dear {{name}},\n\nI hope this message finds you well. I wanted to inform you that the class scheduled for {{date}} has been cancelled due to {{reason}}.\n\nThe next class will be on {{next_date}}.\n\nApologies for any inconvenience.\n\nBest regards,\n{{teacher_name}}',
      variables: JSON.stringify(['name', 'date', 'reason', 'next_date', 'teacher_name']),
      isActive: true,
    },
    {
      name: 'Grade Notification',
      body: 'Hi {{name}}! 📚\n\nYour grade for {{assignment_name}} is now available.\n\nScore: {{score}}/{{total}}\n\nIf you have any questions about your grade, please don\'t hesitate to reach out.\n\nKeep up the great work!',
      variables: JSON.stringify(['name', 'assignment_name', 'score', 'total']),
      isActive: true,
    },
    {
      name: 'Office Hours',
      body: 'Hello {{name}},\n\nJust a reminder that my office hours are:\n\n📅 {{days}}\n⏰ {{time}}\n📍 {{location}}\n\nFeel free to drop by if you need any help!\n\nBest,\n{{teacher_name}}',
      variables: JSON.stringify(['name', 'days', 'time', 'location', 'teacher_name']),
      isActive: true,
    },
  ];

  for (const template of templates) {
    await prisma.template.upsert({
      where: { id: template.name.toLowerCase().replace(/\s+/g, '-') },
      update: template,
      create: template,
    });
  }

  console.log('✅ Sample templates created');

  console.log('🎉 Database seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
