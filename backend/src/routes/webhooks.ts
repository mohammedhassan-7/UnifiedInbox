/**
 * Webhook Routes
 * Handles incoming webhooks from all messaging channels
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { broadcastNewMessage, broadcastConversationUpdate } from '../lib/websocket';
import {
  whatsappIntegration,
  instagramIntegration,
  messengerIntegration,
  telegramIntegration,
  emailIntegration,
  ParsedWebhookMessage,
} from '../integrations';

const router = Router();

/**
 * Helper: Find or create contact from webhook message
 */
export async function findOrCreateContact(
  channel: string,
  message: ParsedWebhookMessage
): Promise<string> {
  const existingContact = await prisma.contact.findUnique({
    where: {
      externalId_channel: {
        externalId: message.senderId,
        channel,
      },
    },
  });

  if (existingContact) {
    // Update contact info if we have new data
    if (message.senderName || message.senderPhone || message.senderEmail) {
      await prisma.contact.update({
        where: { id: existingContact.id },
        data: {
          name: message.senderName || existingContact.name,
          phone: message.senderPhone || existingContact.phone,
          email: message.senderEmail || existingContact.email,
        },
      });
    }
    return existingContact.id;
  }

  // Create new contact
  const newContact = await prisma.contact.create({
    data: {
      externalId: message.senderId,
      channel,
      name: message.senderName,
      phone: message.senderPhone,
      email: message.senderEmail,
    },
  });

  return newContact.id;
}

/**
 * Helper: Find or create conversation
 */
export async function findOrCreateConversation(
  channelName: string,
  contactId: string,
  subject?: string
): Promise<string> {
  const channel = await prisma.channel.findUnique({
    where: { name: channelName },
  });

  if (!channel) {
    throw new Error(`Channel not found: ${channelName}`);
  }

  // For email, match by subject if available
  const existingConversation = await prisma.conversation.findFirst({
    where: {
      channelId: channel.id,
      contactId,
      ...(channelName === 'email' && subject ? { subject } : {}),
      status: { not: 'archived' },
    },
    orderBy: { lastMessageAt: 'desc' },
  });

  if (existingConversation) {
    return existingConversation.id;
  }

  // Create new conversation
  const newConversation = await prisma.conversation.create({
    data: {
      channelId: channel.id,
      contactId,
      subject: subject || undefined,
    },
  });

  return newConversation.id;
}

/**
 * Helper: Create message and update conversation
 */
export async function createMessage(
  conversationId: string,
  message: ParsedWebhookMessage,
  io: any
): Promise<void> {
  // Create the message
  const newMessage = await prisma.message.create({
    data: {
      conversationId,
      externalId: message.externalId,
      direction: 'inbound',
      content: message.text,
      contentType: message.contentType,
      status: 'delivered',
      metadata: message.metadata ? JSON.stringify(message.metadata) : null,
      createdAt: message.timestamp,
    },
    include: {
      conversation: {
        include: {
          channel: true,
          contact: true,
        },
      },
    },
  });

  // Create attachments if any
  if (message.attachments) {
    for (const att of message.attachments) {
      await prisma.attachment.create({
        data: {
          messageId: newMessage.id,
          filename: att.filename || 'attachment',
          mimeType: att.mimeType,
          size: 0,
          url: att.url,
        },
      });
    }
  }

  // Update conversation
  const updatedConversation = await prisma.conversation.update({
    where: { id: conversationId },
    data: {
      lastMessageAt: message.timestamp,
      lastMessageText: message.text.substring(0, 200),
      isUnread: true,
    },
    include: {
      channel: true,
      contact: true,
    },
  });

  // Broadcast to WebSocket clients
  broadcastNewMessage(io, {
    ...newMessage,
    conversation: updatedConversation,
  });
  broadcastConversationUpdate(io, updatedConversation);
}

/**
 * Helper: Log webhook for debugging
 */
async function logWebhook(
  channel: string,
  payload: any,
  headers: any,
  processed: boolean,
  error?: string
): Promise<void> {
  await prisma.webhookLog.create({
    data: {
      channel,
      payload: JSON.stringify(payload),
      headers: JSON.stringify(headers),
      processed,
      error,
    },
  });
}

/**
 * Generic webhook processor
 */
async function processWebhook(
  req: Request,
  res: Response,
  channelName: string,
  integration: any
): Promise<void> {
  const io = req.app.get('io');

  try {
    // Validate webhook
    const isValid = await integration.validateWebhook(req.headers, req.body);
    if (!isValid) {
      console.warn(`[${channelName}] Invalid webhook signature`);
      await logWebhook(channelName, req.body, req.headers, false, 'Invalid signature');
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    // Parse webhook
    const messages = await integration.parseWebhook(req.body);
    console.log(`[${channelName}] Received ${messages.length} message(s)`);

    // Process each message
    for (const message of messages) {
      const contactId = await findOrCreateContact(channelName, message);
      const conversationId = await findOrCreateConversation(
        channelName,
        contactId,
        message.metadata?.subject
      );
      await createMessage(conversationId, message, io);
    }

    // Log successful webhook
    await logWebhook(channelName, req.body, req.headers, true);

    res.status(200).json({ success: true, processed: messages.length });
  } catch (error) {
    console.error(`[${channelName}] Webhook error:`, error);
    await logWebhook(
      channelName,
      req.body,
      req.headers,
      false,
      error instanceof Error ? error.message : 'Unknown error'
    );
    res.status(500).json({ error: 'Failed to process webhook' });
  }
}

// ============================================================
// WhatsApp Webhook
// ============================================================

/**
 * GET /webhooks/whatsapp
 * Webhook verification for Meta
 */
router.get('/whatsapp', (req: Request, res: Response) => {
  const challenge = whatsappIntegration.verifyWebhookChallenge(req.query as any);
  if (challenge) {
    res.status(200).send(challenge);
  } else {
    res.status(403).json({ error: 'Verification failed' });
  }
});

/**
 * POST /webhooks/whatsapp
 * Receive WhatsApp messages
 */
router.post('/whatsapp', async (req: Request, res: Response) => {
  await processWebhook(req, res, 'whatsapp', whatsappIntegration);
});

// ============================================================
// Instagram Webhook
// ============================================================

/**
 * GET /webhooks/instagram
 * Webhook verification for Meta
 */
router.get('/instagram', (req: Request, res: Response) => {
  const challenge = instagramIntegration.verifyWebhookChallenge(req.query as any);
  if (challenge) {
    res.status(200).send(challenge);
  } else {
    res.status(403).json({ error: 'Verification failed' });
  }
});

/**
 * POST /webhooks/instagram
 * Receive Instagram DM messages
 */
router.post('/instagram', async (req: Request, res: Response) => {
  await processWebhook(req, res, 'instagram', instagramIntegration);
});

// ============================================================
// Messenger Webhook
// ============================================================

/**
 * GET /webhooks/messenger
 * Webhook verification for Meta
 */
router.get('/messenger', (req: Request, res: Response) => {
  const challenge = messengerIntegration.verifyWebhookChallenge(req.query as any);
  if (challenge) {
    res.status(200).send(challenge);
  } else {
    res.status(403).json({ error: 'Verification failed' });
  }
});

/**
 * POST /webhooks/messenger
 * Receive Facebook Messenger messages
 */
router.post('/messenger', async (req: Request, res: Response) => {
  await processWebhook(req, res, 'messenger', messengerIntegration);
});

// ============================================================
// Telegram Webhook
// ============================================================

/**
 * POST /webhooks/telegram
 * Receive Telegram bot updates
 */
router.post('/telegram', async (req: Request, res: Response) => {
  await processWebhook(req, res, 'telegram', telegramIntegration);
});

// ============================================================
// Email Webhook
// ============================================================

/**
 * POST /webhooks/email
 * Receive parsed email objects
 * This can be used with email webhook services like SendGrid Inbound Parse
 */
router.post('/email', async (req: Request, res: Response) => {
  await processWebhook(req, res, 'email', emailIntegration);
});

export default router;
