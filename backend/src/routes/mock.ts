/**
 * Mock Routes
 * Endpoints for testing and development
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { broadcastNewMessage, broadcastConversationUpdate } from '../lib/websocket';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * POST /api/mock/send
 * Simulate receiving a message (for testing)
 */
router.post('/send', async (req: Request, res: Response) => {
  try {
    const { channel, senderName, senderPhone, senderEmail, text, subject } = req.body;

    if (!channel || !text) {
      res.status(400).json({ error: 'channel and text are required' });
      return;
    }

    const io = req.app.get('io');

    // Find or create channel
    const channelRecord = await prisma.channel.findUnique({
      where: { name: channel },
    });

    if (!channelRecord) {
      res.status(400).json({ error: `Invalid channel: ${channel}` });
      return;
    }

    // Generate sender ID
    const senderId = senderPhone || senderEmail || `mock_${Date.now()}`;

    // Find or create contact
    let contact = await prisma.contact.findUnique({
      where: {
        externalId_channel: {
          externalId: senderId,
          channel,
        },
      },
    });

    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          externalId: senderId,
          channel,
          name: senderName || `Mock User (${channel})`,
          phone: senderPhone,
          email: senderEmail,
        },
      });
    }

    // Find or create conversation
    let conversation = await prisma.conversation.findFirst({
      where: {
        channelId: channelRecord.id,
        contactId: contact.id,
        status: { not: 'archived' },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          channelId: channelRecord.id,
          contactId: contact.id,
          subject: subject || undefined,
        },
      });
    }

    // Create message
    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        externalId: `mock_${uuidv4()}`,
        direction: 'inbound',
        content: text,
        contentType: 'text',
        status: 'delivered',
      },
    });

    // Update conversation
    const updatedConversation = await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: text.substring(0, 200),
        isUnread: true,
      },
      include: {
        channel: true,
        contact: true,
      },
    });

    // Broadcast to WebSocket
    broadcastNewMessage(io, {
      ...message,
      conversation: updatedConversation,
    });
    broadcastConversationUpdate(io, updatedConversation);

    res.json({
      success: true,
      message,
      conversation: updatedConversation,
    });
  } catch (error) {
    console.error('Error in mock send:', error);
    res.status(500).json({ error: 'Failed to create mock message' });
  }
});

/**
 * POST /api/test/webhooks
 * Allow frontend to push test webhook payloads
 */
router.post('/webhooks', async (req: Request, res: Response) => {
  try {
    const { channel, payload } = req.body;

    if (!channel || !payload) {
      res.status(400).json({ error: 'channel and payload are required' });
      return;
    }

    // Forward to the appropriate webhook endpoint
    const webhookUrl = `/webhooks/${channel}`;
    
    // Make internal request using global fetch (Node 18+)
    const port = process.env.PORT || 3001;
    
    const response = await fetch(`http://localhost:${port}${webhookUrl}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    res.json({
      success: response.ok,
      result,
      webhookUrl,
    });
  } catch (error) {
    console.error('Error in test webhook:', error);
    res.status(500).json({ error: 'Failed to process test webhook' });
  }
});

/**
 * POST /api/mock/simulate-all
 * Simulate messages from all channels
 */
router.post('/simulate-all', async (req: Request, res: Response) => {
  try {
    const io = req.app.get('io');
    const results: any[] = [];

    const sampleMessages = [
      {
        channel: 'whatsapp',
        senderName: 'WhatsApp Student',
        senderPhone: '+1234567890',
        text: 'Hi! I have a question about the assignment deadline.',
      },
      {
        channel: 'telegram',
        senderName: 'Telegram Student',
        text: 'When is the next lecture scheduled?',
      },
      {
        channel: 'instagram',
        senderName: 'Instagram Student',
        text: 'Can you share the study materials?',
      },
      {
        channel: 'messenger',
        senderName: 'Messenger Student',
        text: 'Thanks for the help yesterday!',
      },
      {
        channel: 'email',
        senderName: 'Email Student',
        senderEmail: 'student@university.edu',
        text: 'Dear Professor, I would like to discuss my project proposal.',
        subject: 'Project Proposal Discussion',
      },
    ];

    for (const msg of sampleMessages) {
      try {
        const channelRecord = await prisma.channel.findUnique({
          where: { name: msg.channel },
        });

        if (!channelRecord) continue;

        const senderId = msg.senderPhone || msg.senderEmail || `mock_${msg.channel}_${Date.now()}`;

        let contact = await prisma.contact.findUnique({
          where: {
            externalId_channel: {
              externalId: senderId,
              channel: msg.channel,
            },
          },
        });

        if (!contact) {
          contact = await prisma.contact.create({
            data: {
              externalId: senderId,
              channel: msg.channel,
              name: msg.senderName,
              phone: msg.senderPhone,
              email: msg.senderEmail,
            },
          });
        }

        const conversation = await prisma.conversation.create({
          data: {
            channelId: channelRecord.id,
            contactId: contact.id,
            subject: msg.subject,
            lastMessageText: msg.text.substring(0, 200),
            lastMessageAt: new Date(),
          },
        });

        const message = await prisma.message.create({
          data: {
            conversationId: conversation.id,
            externalId: `mock_${uuidv4()}`,
            direction: 'inbound',
            content: msg.text,
            contentType: 'text',
            status: 'delivered',
          },
        });

        const fullConversation = await prisma.conversation.findUnique({
          where: { id: conversation.id },
          include: {
            channel: true,
            contact: true,
          },
        });

        broadcastNewMessage(io, {
          ...message,
          conversation: fullConversation,
        });
        broadcastConversationUpdate(io, fullConversation);

        results.push({
          channel: msg.channel,
          success: true,
          conversationId: conversation.id,
        });
      } catch (err) {
        results.push({
          channel: msg.channel,
          success: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    res.json({
      success: true,
      results,
    });
  } catch (error) {
    console.error('Error in simulate-all:', error);
    res.status(500).json({ error: 'Failed to simulate messages' });
  }
});

/**
 * DELETE /api/mock/clear
 * Clear all mock data (for testing)
 */
router.delete('/clear', async (req: Request, res: Response) => {
  try {
    // Delete in order to respect foreign keys
    await prisma.attachment.deleteMany();
    await prisma.message.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.webhookLog.deleteMany();

    // Optionally clear contacts
    if (req.query.clearContacts === 'true') {
      await prisma.contact.deleteMany();
    }

    res.json({
      success: true,
      message: 'Mock data cleared',
    });
  } catch (error) {
    console.error('Error clearing mock data:', error);
    res.status(500).json({ error: 'Failed to clear mock data' });
  }
});

export default router;
