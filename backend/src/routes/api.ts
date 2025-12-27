/**
 * API Routes
 * Main API endpoints for the Unified Inbox
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { 
  Channel as PrismaChannel, 
  Contact as PrismaContact, 
  Message as PrismaMessage, 
  Conversation as PrismaConversation 
} from '@prisma/client';
import { broadcastNewMessage, broadcastConversationUpdate } from '../lib/websocket';
import { getIntegration, isMockMode } from '../integrations';
import { v4 as uuidv4 } from 'uuid';

// Extended types for relations
type ConversationWithRelations = PrismaConversation & {
  channel: PrismaChannel;
  contact: PrismaContact;
  messages: PrismaMessage[];
};

const router = Router();

// ============================================================
// Conversations
// ============================================================

/**
 * GET /api/conversations
 * List conversations with pagination, filters, and sorting
 */
router.get('/conversations', async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      limit = '20',
      channel,
      status,
      unreadOnly,
      search,
      sortBy = 'date',
      sortOrder = 'desc',
    } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    // Build where clause
    const where: any = {};

    if (channel && channel !== 'all') {
      const channelRecord = await prisma.channel.findUnique({
        where: { name: channel as string },
      });
      if (channelRecord) {
        where.channelId = channelRecord.id;
      }
    }

    if (status) {
      where.status = status;
    }

    if (unreadOnly === 'true') {
      where.isUnread = true;
    }

    if (search) {
      where.OR = [
        { contact: { name: { contains: search as string } } },
        { contact: { email: { contains: search as string } } },
        { contact: { phone: { contains: search as string } } },
        { lastMessageText: { contains: search as string } },
        { subject: { contains: search as string } },
      ];
    }

    // Build orderBy clause based on sortBy
    let orderBy: any = { lastMessageAt: 'desc' };
    const order = sortOrder === 'asc' ? 'asc' : 'desc';

    switch (sortBy) {
      case 'date':
        orderBy = { lastMessageAt: order };
        break;
      case 'sender':
        orderBy = { contact: { name: order } };
        break;
      case 'platform':
        orderBy = { channel: { name: order } };
        break;
      case 'unread':
        orderBy = [{ isUnread: order }, { lastMessageAt: 'desc' }];
        break;
      default:
        orderBy = { lastMessageAt: 'desc' };
    }

    // Get conversations
    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        include: {
          channel: true,
          contact: true,
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy,
        skip,
        take: limitNum,
      }),
      prisma.conversation.count({ where }),
    ]);

    res.json({
      conversations,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

/**
 * GET /api/conversations/:id
 * Get a single conversation with details
 */
router.get('/conversations/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        channel: true,
        contact: true,
      },
    });

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    res.json(conversation);
  } catch (error) {
    console.error('Error fetching conversation:', error);
    res.status(500).json({ error: 'Failed to fetch conversation' });
  }
});

/**
 * PATCH /api/conversations/:id
 * Update conversation (mark as read, change status, etc.)
 */
router.patch('/conversations/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { isUnread, status } = req.body;

    const updateData: any = {};
    if (typeof isUnread === 'boolean') {
      updateData.isUnread = isUnread;
    }
    if (status) {
      updateData.status = status;
    }

    const conversation = await prisma.conversation.update({
      where: { id },
      data: updateData,
      include: {
        channel: true,
        contact: true,
      },
    });

    const io = req.app.get('io');
    broadcastConversationUpdate(io, conversation);

    res.json(conversation);
  } catch (error) {
    console.error('Error updating conversation:', error);
    res.status(500).json({ error: 'Failed to update conversation' });
  }
});

// ============================================================
// Messages
// ============================================================

/**
 * GET /api/conversations/:id/messages
 * Get messages for a conversation
 */
router.get('/conversations/:id/messages', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { page = '1', limit = '50' } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where: { conversationId: id },
        include: {
          attachments: true,
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: limitNum,
      }),
      prisma.message.count({ where: { conversationId: id } }),
    ]);

    res.json({
      messages,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// ============================================================
// Send Message
// ============================================================

/**
 * POST /api/send
 * Send a message to a channel
 */
router.post('/send', async (req: Request, res: Response) => {
  try {
    const { conversationId, text, attachments } = req.body;

    if (!conversationId || !text) {
      res.status(400).json({ error: 'conversationId and text are required' });
      return;
    }

    // Get conversation with contact and channel info
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        channel: true,
        contact: true,
      },
    });

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const io = req.app.get('io');
    const channelName = conversation.channel.name;
    const integration = getIntegration(channelName);

    if (!integration) {
      res.status(400).json({ error: `Unsupported channel: ${channelName}` });
      return;
    }

    // Determine recipient
    let recipient = conversation.contact.externalId || '';
    if (channelName === 'email') {
      recipient = conversation.contact.email || '';
    } else if (channelName === 'whatsapp') {
      recipient = conversation.contact.phone || conversation.contact.externalId || '';
    }

    // Send via integration (or mock)
    const result = await integration.sendMessage({
      to: recipient,
      text,
      attachments,
      metadata: {
        subject: conversation.subject,
        conversationId,
      },
    });

    // Create message in database
    const message = await prisma.message.create({
      data: {
        conversationId,
        externalId: result.messageId,
        direction: 'outbound',
        content: text,
        contentType: 'text',
        status: result.success ? 'sent' : 'failed',
        metadata: JSON.stringify({ sendResult: result }),
      },
      include: {
        attachments: true,
      },
    });

    // Update conversation
    const updatedConversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: text.substring(0, 200),
      },
      include: {
        channel: true,
        contact: true,
      },
    });

    // Broadcast updates
    broadcastNewMessage(io, { ...message, conversation: updatedConversation });
    broadcastConversationUpdate(io, updatedConversation);

    if (!result.success) {
      res.status(400).json({
        error: result.error || 'Failed to send message',
        message,
      });
      return;
    }

    res.json({
      success: true,
      message,
      sendResult: result,
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// ============================================================
// Channels
// ============================================================

/**
 * GET /api/channels
 * List all channels
 */
router.get('/channels', async (req: Request, res: Response) => {
  try {
    const channels = await prisma.channel.findMany({
      orderBy: { name: 'asc' },
    });

    res.json(channels);
  } catch (error) {
    console.error('Error fetching channels:', error);
    res.status(500).json({ error: 'Failed to fetch channels' });
  }
});

// ============================================================
// Stats
// ============================================================

/**
 * GET /api/stats
 * Get inbox statistics
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const [
      totalConversations,
      unreadConversations,
      openConversations,
      resolvedConversations,
      channelStats,
    ] = await Promise.all([
      prisma.conversation.count(),
      prisma.conversation.count({ where: { isUnread: true } }),
      prisma.conversation.count({ where: { status: 'open' } }),
      prisma.conversation.count({ where: { status: 'resolved' } }),
      prisma.conversation.groupBy({
        by: ['channelId'],
        _count: { id: true },
      }),
    ]);

    // Get channel names for stats
    const channels = await prisma.channel.findMany();
    const channelMap = new Map(channels.map((c: PrismaChannel) => [c.id, c]));

    const byChannel = channelStats.map((stat: { channelId: string; _count: { id: number } }) => ({
      channel: channelMap.get(stat.channelId),
      count: stat._count.id,
    }));

    res.json({
      total: totalConversations,
      unread: unreadConversations,
      open: openConversations,
      resolved: resolvedConversations,
      byChannel,
      mockMode: isMockMode(),
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// ============================================================
// Export
// ============================================================

/**
 * GET /api/export/conversations
 * Export conversations as CSV
 */
router.get('/export/conversations', async (req: Request, res: Response) => {
  try {
    const { channel, status, startDate, endDate } = req.query;

    const where: any = {};

    if (channel && channel !== 'all') {
      const channelRecord = await prisma.channel.findUnique({
        where: { name: channel as string },
      });
      if (channelRecord) {
        where.channelId = channelRecord.id;
      }
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate as string);
      }
    }

    const conversations = await prisma.conversation.findMany({
      where,
      include: {
        channel: true,
        contact: true,
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Generate CSV
    const headers = [
      'Conversation ID',
      'Channel',
      'Contact Name',
      'Contact Email',
      'Contact Phone',
      'Subject',
      'Status',
      'Messages Count',
      'Created At',
      'Last Message At',
    ];

    const rows = conversations.map((conv: ConversationWithRelations) => [
      conv.id,
      conv.channel.displayName,
      conv.contact.name || '',
      conv.contact.email || '',
      conv.contact.phone || '',
      conv.subject || '',
      conv.status,
      conv.messages.length,
      conv.createdAt.toISOString(),
      conv.lastMessageAt.toISOString(),
    ]);

    const csv = [
      headers.join(','),
      ...rows.map((row: (string | number)[]) =>
        row.map((cell: string | number) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=conversations-${new Date().toISOString().split('T')[0]}.csv`
    );
    res.send(csv);
  } catch (error) {
    console.error('Error exporting conversations:', error);
    res.status(500).json({ error: 'Failed to export conversations' });
  }
});

export default router;
