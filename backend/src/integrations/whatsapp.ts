/**
 * WhatsApp Business Cloud API Integration
 * 
 * Documentation: https://developers.facebook.com/docs/whatsapp/cloud-api
 * 
 * This integration handles:
 * - Sending messages via WhatsApp Business Cloud API
 * - Receiving and validating webhooks
 * - Message status updates
 */

import crypto from 'crypto';
import {
  ChannelIntegration,
  SendMessagePayload,
  SendMessageResult,
  ParsedWebhookMessage,
  isMockMode,
} from './base';

export class WhatsAppIntegration implements ChannelIntegration {
  name = 'whatsapp';
  
  private phoneNumberId: string;
  private accessToken: string;
  private verifyToken: string;
  private appSecret: string;

  constructor() {
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
    this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN || '';
    this.verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || '';
    this.appSecret = process.env.META_APP_SECRET || '';
  }

  /**
   * Send a message via WhatsApp Business Cloud API
   * 
   * TODO: Implement the actual API call when you have credentials
   * 
   * API Endpoint: https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages
   * Required headers:
   *   - Authorization: Bearer {ACCESS_TOKEN}
   *   - Content-Type: application/json
   */
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[WhatsApp Mock] Sending message:', payload);
      return {
        success: true,
        messageId: `mock_wa_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.accessToken || !this.phoneNumberId) {
      return {
        success: false,
        error: 'WhatsApp credentials not configured. Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN.',
      };
    }

    try {
      const url = `https://graph.facebook.com/v18.0/${this.phoneNumberId}/messages`;
      
      // Build the message body based on content type
      let body: any = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: payload.to,
      };

      // Handle attachments
      if (payload.attachments && payload.attachments.length > 0) {
        const attachment = payload.attachments[0];
        
        switch (attachment.type) {
          case 'image':
            body.type = 'image';
            body.image = {
              link: attachment.url,
              caption: payload.text || undefined,
            };
            break;
          case 'video':
            body.type = 'video';
            body.video = {
              link: attachment.url,
              caption: payload.text || undefined,
            };
            break;
          case 'audio':
            body.type = 'audio';
            body.audio = {
              link: attachment.url,
            };
            break;
          default:
            body.type = 'document';
            body.document = {
              link: attachment.url,
              filename: attachment.filename || 'document',
              caption: payload.text || undefined,
            };
        }
      } else {
        // Text message
        body.type = 'text';
        body.text = { body: payload.text };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        return {
          success: false,
          error: data.error?.message || 'Failed to send WhatsApp message',
        };
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id || `wa_${Date.now()}`,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('[WhatsApp] Send message error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Validate incoming webhook signature
   * 
   * WhatsApp/Meta uses X-Hub-Signature-256 header for verification
   */
  async validateWebhook(headers: Record<string, string>, body: any): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    const signature = headers['x-hub-signature-256'];
    if (!signature || !this.appSecret) {
      console.warn('[WhatsApp] Missing signature or app secret - allowing in development');
      return true; // Allow without signature in development
    }

    try {
      const expectedSignature = 'sha256=' + crypto
        .createHmac('sha256', this.appSecret)
        .update(JSON.stringify(body))
        .digest('hex');

      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    } catch (error) {
      console.error('[WhatsApp] Signature validation error:', error);
      return false;
    }
  }

  /**
   * Parse WhatsApp webhook payload into normalized format
   * 
   * WhatsApp webhook structure:
   * {
   *   "object": "whatsapp_business_account",
   *   "entry": [{
   *     "id": "WHATSAPP_BUSINESS_ACCOUNT_ID",
   *     "changes": [{
   *       "value": {
   *         "messages": [{ ... }],
   *         "contacts": [{ ... }]
   *       },
   *       "field": "messages"
   *     }]
   *   }]
   * }
   */
  async parseWebhook(body: any): Promise<ParsedWebhookMessage[]> {
    const messages: ParsedWebhookMessage[] = [];

    if (body.object !== 'whatsapp_business_account') {
      return messages;
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'messages') continue;

        const value = change.value;
        const contactsMap = new Map<string, any>();

        // Build contacts lookup
        for (const contact of value.contacts || []) {
          contactsMap.set(contact.wa_id, contact);
        }

        // Process messages
        for (const msg of value.messages || []) {
          const contact = contactsMap.get(msg.from);
          
          let text = '';
          let contentType: ParsedWebhookMessage['contentType'] = 'text';
          const attachments: ParsedWebhookMessage['attachments'] = [];

          // Handle different message types
          if (msg.text) {
            text = msg.text.body;
            contentType = 'text';
          } else if (msg.image) {
            contentType = 'image';
            text = msg.image.caption || '[Image]';
            attachments.push({
              url: msg.image.id, // Media ID - needs to be fetched via API
              mimeType: msg.image.mime_type || 'image/jpeg',
            });
          } else if (msg.document) {
            contentType = 'file';
            text = msg.document.caption || `[File: ${msg.document.filename}]`;
            attachments.push({
              url: msg.document.id,
              mimeType: msg.document.mime_type || 'application/octet-stream',
              filename: msg.document.filename,
            });
          } else if (msg.audio) {
            contentType = 'audio';
            text = '[Audio message]';
            attachments.push({
              url: msg.audio.id,
              mimeType: msg.audio.mime_type || 'audio/ogg',
            });
          } else if (msg.video) {
            contentType = 'video';
            text = msg.video.caption || '[Video]';
            attachments.push({
              url: msg.video.id,
              mimeType: msg.video.mime_type || 'video/mp4',
            });
          }

          messages.push({
            externalId: msg.id,
            senderId: msg.from,
            senderName: contact?.profile?.name,
            senderPhone: msg.from,
            text,
            contentType,
            timestamp: new Date(parseInt(msg.timestamp) * 1000),
            attachments: attachments.length > 0 ? attachments : undefined,
            metadata: {
              type: msg.type,
              whatsappMessageId: msg.id,
            },
          });
        }
      }
    }

    return messages;
  }

  /**
   * Validate WhatsApp credentials
   */
  async validateCredentials(credentials: Record<string, string>): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    // TODO: Implement credential validation
    // You could make a test API call to verify credentials
    return !!(credentials.phoneNumberId && credentials.accessToken);
  }

  /**
   * Handle webhook verification (GET request)
   * Used when setting up the webhook in Meta Developer Portal
   */
  verifyWebhookChallenge(query: {
    'hub.mode'?: string;
    'hub.verify_token'?: string;
    'hub.challenge'?: string;
  }): string | null {
    const mode = query['hub.mode'];
    const token = query['hub.verify_token'];
    const challenge = query['hub.challenge'];

    if (mode === 'subscribe' && token === this.verifyToken) {
      console.log('[WhatsApp] Webhook verified successfully');
      return challenge || null;
    }

    console.warn('[WhatsApp] Webhook verification failed');
    return null;
  }
}

export const whatsappIntegration = new WhatsAppIntegration();
