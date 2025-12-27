/**
 * Facebook Messenger Integration via Send API
 * 
 * Documentation: https://developers.facebook.com/docs/messenger-platform/send-messages
 * 
 * This integration handles:
 * - Sending messages via Facebook Messenger Send API
 * - Receiving and validating webhooks
 */

import crypto from 'crypto';
import {
  ChannelIntegration,
  SendMessagePayload,
  SendMessageResult,
  ParsedWebhookMessage,
  isMockMode,
} from './base';

export class MessengerIntegration implements ChannelIntegration {
  name = 'messenger';

  private pageAccessToken: string;
  private appSecret: string;
  private verifyToken: string;

  constructor() {
    this.pageAccessToken = process.env.MESSENGER_PAGE_ACCESS_TOKEN || '';
    this.appSecret = process.env.META_APP_SECRET || '';
    this.verifyToken = process.env.META_VERIFY_TOKEN || '';
  }

  /**
   * Send a message via Facebook Messenger Send API
   * 
   * TODO: Implement the actual API call when you have credentials
   * 
   * API Endpoint: https://graph.facebook.com/v18.0/me/messages
   * Required headers:
   *   - Content-Type: application/json
   * Query params:
   *   - access_token: PAGE_ACCESS_TOKEN
   */
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Messenger Mock] Sending message:', payload);
      return {
        success: true,
        messageId: `mock_fb_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.pageAccessToken) {
      return {
        success: false,
        error: 'Messenger credentials not configured. Set MESSENGER_PAGE_ACCESS_TOKEN.',
      };
    }

    try {
      const url = `https://graph.facebook.com/v18.0/me/messages?access_token=${this.pageAccessToken}`;
      
      let body: any = {
        recipient: { id: payload.to },
        messaging_type: 'RESPONSE',
      };

      // Handle attachments
      if (payload.attachments && payload.attachments.length > 0) {
        const attachment = payload.attachments[0];
        
        // Map our type to Facebook's attachment type
        const attachmentType = attachment.type === 'file' ? 'file' : attachment.type;

        body.message = {
          attachment: {
            type: attachmentType,
            payload: {
              url: attachment.url,
              is_reusable: true,
            },
          },
        };
      } else {
        // Text message
        body.message = { text: payload.text };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        return {
          success: false,
          error: data.error?.message || 'Failed to send Messenger message',
        };
      }

      return {
        success: true,
        messageId: data.message_id || `fb_${Date.now()}`,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('[Messenger] Send message error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Validate incoming webhook signature
   */
  async validateWebhook(headers: Record<string, string>, body: any): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    const signature = headers['x-hub-signature-256'];
    if (!signature || !this.appSecret) {
      console.warn('[Messenger] Missing signature or app secret - allowing in development');
      return true;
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
      console.error('[Messenger] Signature validation error:', error);
      return false;
    }
  }

  /**
   * Parse Messenger webhook payload into normalized format
   * 
   * Messenger webhook structure:
   * {
   *   "object": "page",
   *   "entry": [{
   *     "id": "PAGE_ID",
   *     "time": 1234567890,
   *     "messaging": [{
   *       "sender": { "id": "PSID" },
   *       "recipient": { "id": "PAGE_ID" },
   *       "timestamp": 1234567890,
   *       "message": {
   *         "mid": "MESSAGE_ID",
   *         "text": "Hello"
   *       }
   *     }]
   *   }]
   * }
   */
  async parseWebhook(body: any): Promise<ParsedWebhookMessage[]> {
    const messages: ParsedWebhookMessage[] = [];

    if (body.object !== 'page') {
      return messages;
    }

    for (const entry of body.entry || []) {
      for (const messaging of entry.messaging || []) {
        const msg = messaging.message;
        if (!msg) continue;

        // Skip echo messages (messages sent by the page)
        if (msg.is_echo) continue;

        let text = msg.text || '';
        let contentType: ParsedWebhookMessage['contentType'] = 'text';
        const attachments: ParsedWebhookMessage['attachments'] = [];

        // Handle attachments
        if (msg.attachments) {
          for (const attachment of msg.attachments) {
            switch (attachment.type) {
              case 'image':
                contentType = 'image';
                text = text || '[Image]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'image/jpeg',
                });
                break;
              case 'video':
                contentType = 'video';
                text = text || '[Video]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'video/mp4',
                });
                break;
              case 'audio':
                contentType = 'audio';
                text = text || '[Audio]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'audio/mpeg',
                });
                break;
              case 'file':
                contentType = 'file';
                text = text || '[File]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'application/octet-stream',
                });
                break;
            }
          }
        }

        // Handle sticker
        if (msg.sticker_id) {
          text = '[Sticker]';
          contentType = 'image';
        }

        messages.push({
          externalId: msg.mid || `fb_${Date.now()}`,
          senderId: messaging.sender?.id,
          text,
          contentType,
          timestamp: new Date(messaging.timestamp || Date.now()),
          attachments: attachments.length > 0 ? attachments : undefined,
          metadata: {
            platform: 'messenger',
            pageId: entry.id,
            recipientId: messaging.recipient?.id,
          },
        });
      }
    }

    return messages;
  }

  /**
   * Validate Messenger credentials
   */
  async validateCredentials(credentials: Record<string, string>): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    return !!credentials.pageAccessToken;
  }

  /**
   * Handle webhook verification (GET request)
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
      console.log('[Messenger] Webhook verified successfully');
      return challenge || null;
    }

    console.warn('[Messenger] Webhook verification failed');
    return null;
  }
}

export const messengerIntegration = new MessengerIntegration();
