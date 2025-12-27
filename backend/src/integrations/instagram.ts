/**
 * Instagram DM Integration via Meta Graph API
 * 
 * Documentation: https://developers.facebook.com/docs/instagram-api/guides/messaging
 * 
 * This integration handles:
 * - Sending messages via Instagram Graph API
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

export class InstagramIntegration implements ChannelIntegration {
  name = 'instagram';

  private accessToken: string;
  private appSecret: string;
  private verifyToken: string;

  constructor() {
    this.accessToken = process.env.INSTAGRAM_ACCESS_TOKEN || '';
    this.appSecret = process.env.META_APP_SECRET || '';
    this.verifyToken = process.env.META_VERIFY_TOKEN || '';
  }

  /**
   * Send a message via Instagram Graph API
   * 
   * TODO: Implement the actual API call when you have credentials
   * 
   * API Endpoint: https://graph.facebook.com/v18.0/{page-id}/messages
   * Required headers:
   *   - Authorization: Bearer {ACCESS_TOKEN}
   *   - Content-Type: application/json
   */
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Instagram Mock] Sending message:', payload);
      return {
        success: true,
        messageId: `mock_ig_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.accessToken) {
      return {
        success: false,
        error: 'Instagram credentials not configured. Set INSTAGRAM_ACCESS_TOKEN.',
      };
    }

    try {
      const url = `https://graph.facebook.com/v18.0/me/messages`;
      
      let messagePayload: any = {
        recipient: { id: payload.to },
      };

      // Handle attachments
      if (payload.attachments && payload.attachments.length > 0) {
        const attachment = payload.attachments[0];
        
        // Map our type to Facebook's attachment type
        const attachmentType = attachment.type === 'file' ? 'file' : attachment.type;

        messagePayload.message = {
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
        messagePayload.message = { text: payload.text };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messagePayload),
      });

      const data = await response.json() as any;

      if (!response.ok) {
        return {
          success: false,
          error: data.error?.message || 'Failed to send Instagram message',
        };
      }

      return {
        success: true,
        messageId: data.message_id || `ig_${Date.now()}`,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('[Instagram] Send message error:', error);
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
      console.warn('[Instagram] Missing signature or app secret - allowing in development');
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
      console.error('[Instagram] Signature validation error:', error);
      return false;
    }
  }

  /**
   * Parse Instagram webhook payload into normalized format
   * 
   * Instagram webhook structure:
   * {
   *   "object": "instagram",
   *   "entry": [{
   *     "id": "INSTAGRAM_USER_ID",
   *     "changes": [{
   *       "field": "messages",
   *       "value": {
   *         "messaging": [{
   *           "sender": { "id": "SENDER_ID" },
   *           "recipient": { "id": "RECIPIENT_ID" },
   *           "message": { "text": "Hello", "mid": "MESSAGE_ID" }
   *         }]
   *       }
   *     }]
   *   }]
   * }
   */
  async parseWebhook(body: any): Promise<ParsedWebhookMessage[]> {
    const messages: ParsedWebhookMessage[] = [];

    if (body.object !== 'instagram') {
      return messages;
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'messages') continue;

        for (const messaging of change.value?.messaging || []) {
          const msg = messaging.message;
          if (!msg) continue;

          let text = msg.text || '';
          let contentType: ParsedWebhookMessage['contentType'] = 'text';
          const attachments: ParsedWebhookMessage['attachments'] = [];

          // Handle attachments
          if (msg.attachments) {
            for (const attachment of msg.attachments) {
              if (attachment.type === 'image') {
                contentType = 'image';
                text = text || '[Image]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'image/jpeg',
                });
              } else if (attachment.type === 'video') {
                contentType = 'video';
                text = text || '[Video]';
                attachments.push({
                  url: attachment.payload?.url,
                  mimeType: 'video/mp4',
                });
              }
            }
          }

          messages.push({
            externalId: msg.mid || `ig_${Date.now()}`,
            senderId: messaging.sender?.id,
            text,
            contentType,
            timestamp: new Date(messaging.timestamp || Date.now()),
            attachments: attachments.length > 0 ? attachments : undefined,
            metadata: {
              platform: 'instagram',
              recipientId: messaging.recipient?.id,
            },
          });
        }
      }
    }

    return messages;
  }

  /**
   * Validate Instagram credentials
   */
  async validateCredentials(credentials: Record<string, string>): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    return !!credentials.accessToken;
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
      console.log('[Instagram] Webhook verified successfully');
      return challenge || null;
    }

    console.warn('[Instagram] Webhook verification failed');
    return null;
  }
}

export const instagramIntegration = new InstagramIntegration();
