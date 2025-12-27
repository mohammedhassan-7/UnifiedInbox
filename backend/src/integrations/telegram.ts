/**
 * Telegram Bot API Integration
 * 
 * Documentation: https://core.telegram.org/bots/api
 * 
 * This integration is FULLY FUNCTIONAL when TELEGRAM_BOT_TOKEN is provided.
 * 
 * This integration handles:
 * - Sending messages via Telegram Bot API
 * - Receiving updates via webhook
 * - Setting up webhooks
 */

import {
  ChannelIntegration,
  SendMessagePayload,
  SendMessageResult,
  ParsedWebhookMessage,
  isMockMode,
} from './base';

const TELEGRAM_API_BASE = 'https://api.telegram.org';

// Telegram API response type
interface TelegramApiResponse {
  ok: boolean;
  result?: any;
  description?: string;
}

export class TelegramIntegration implements ChannelIntegration {
  name = 'telegram';

  private botToken: string;
  private pollingOffset = 0;
  private pollingInterval: NodeJS.Timeout | null = null;
  private isPolling = false;

  constructor() {
    this.botToken = process.env.TELEGRAM_BOT_TOKEN || '';
  }

  /**
   * Get the API URL for a method
   */
  private getApiUrl(method: string): string {
    return `${TELEGRAM_API_BASE}/bot${this.botToken}/${method}`;
  }

  /**
   * Send a message via Telegram Bot API
   * 
   * This method is FULLY IMPLEMENTED and will work with a valid bot token.
   */
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Telegram Mock] Sending message:', payload);
      return {
        success: true,
        messageId: `mock_tg_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.botToken) {
      return {
        success: false,
        error: 'Telegram credentials not configured. Set TELEGRAM_BOT_TOKEN.',
      };
    }

    try {
      const url = this.getApiUrl('sendMessage');
      
      const body: any = {
        chat_id: payload.to,
        text: payload.text,
        parse_mode: 'HTML', // Support basic formatting
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as TelegramApiResponse;

      if (!data.ok) {
        return {
          success: false,
          error: data.description || 'Failed to send message',
        };
      }

      return {
        success: true,
        messageId: String(data.result.message_id),
        timestamp: new Date(data.result.date * 1000),
      };
    } catch (error) {
      console.error('[Telegram] Send message error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Send a photo via Telegram
   */
  async sendPhoto(chatId: string, photoUrl: string, caption?: string): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Telegram Mock] Sending photo:', { chatId, photoUrl, caption });
      return {
        success: true,
        messageId: `mock_tg_photo_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.botToken) {
      return {
        success: false,
        error: 'Telegram credentials not configured.',
      };
    }

    try {
      const url = this.getApiUrl('sendPhoto');
      
      const body: any = {
        chat_id: chatId,
        photo: photoUrl,
      };

      if (caption) {
        body.caption = caption;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as TelegramApiResponse;

      if (!data.ok) {
        return {
          success: false,
          error: data.description || 'Failed to send photo',
        };
      }

      return {
        success: true,
        messageId: String(data.result.message_id),
        timestamp: new Date(data.result.date * 1000),
      };
    } catch (error) {
      console.error('[Telegram] Send photo error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Send a document via Telegram
   */
  async sendDocument(chatId: string, documentUrl: string, caption?: string): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Telegram Mock] Sending document:', { chatId, documentUrl, caption });
      return {
        success: true,
        messageId: `mock_tg_doc_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.botToken) {
      return {
        success: false,
        error: 'Telegram credentials not configured.',
      };
    }

    try {
      const url = this.getApiUrl('sendDocument');
      
      const body: any = {
        chat_id: chatId,
        document: documentUrl,
      };

      if (caption) {
        body.caption = caption;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as TelegramApiResponse;

      if (!data.ok) {
        return {
          success: false,
          error: data.description || 'Failed to send document',
        };
      }

      return {
        success: true,
        messageId: String(data.result.message_id),
        timestamp: new Date(data.result.date * 1000),
      };
    } catch (error) {
      console.error('[Telegram] Send document error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Validate incoming webhook
   * Telegram doesn't use signature verification by default,
   * but you can set a secret_token when setting up the webhook
   */
  async validateWebhook(headers: Record<string, string>, body: any): Promise<boolean> {
    // In production, you might want to verify the secret_token header
    // if you set one when configuring the webhook
    return true;
  }

  /**
   * Parse Telegram webhook payload (Update object)
   * 
   * Telegram Update structure:
   * {
   *   "update_id": 123456,
   *   "message": {
   *     "message_id": 1,
   *     "from": { "id": 987654, "first_name": "John", "last_name": "Doe" },
   *     "chat": { "id": 987654, "type": "private" },
   *     "date": 1620000000,
   *     "text": "Hello"
   *   }
   * }
   */
  async parseWebhook(body: any): Promise<ParsedWebhookMessage[]> {
    const messages: ParsedWebhookMessage[] = [];

    // Handle regular message
    const msg = body.message || body.edited_message;
    if (!msg) {
      return messages;
    }

    const from = msg.from;
    const chat = msg.chat;

    let text = msg.text || msg.caption || '';
    let contentType: ParsedWebhookMessage['contentType'] = 'text';
    const attachments: ParsedWebhookMessage['attachments'] = [];

    // Handle different content types
    if (msg.photo) {
      contentType = 'image';
      text = text || '[Photo]';
      // Get the largest photo (last in array)
      const photo = msg.photo[msg.photo.length - 1];
      attachments.push({
        url: photo.file_id, // File ID - needs to be fetched via getFile API
        mimeType: 'image/jpeg',
      });
    } else if (msg.document) {
      contentType = 'file';
      text = text || `[Document: ${msg.document.file_name}]`;
      attachments.push({
        url: msg.document.file_id,
        mimeType: msg.document.mime_type || 'application/octet-stream',
        filename: msg.document.file_name,
      });
    } else if (msg.audio) {
      contentType = 'audio';
      text = text || `[Audio: ${msg.audio.title || 'Audio'}]`;
      attachments.push({
        url: msg.audio.file_id,
        mimeType: msg.audio.mime_type || 'audio/mpeg',
        filename: msg.audio.file_name,
      });
    } else if (msg.voice) {
      contentType = 'audio';
      text = text || '[Voice message]';
      attachments.push({
        url: msg.voice.file_id,
        mimeType: msg.voice.mime_type || 'audio/ogg',
      });
    } else if (msg.video) {
      contentType = 'video';
      text = text || '[Video]';
      attachments.push({
        url: msg.video.file_id,
        mimeType: msg.video.mime_type || 'video/mp4',
        filename: msg.video.file_name,
      });
    } else if (msg.video_note) {
      contentType = 'video';
      text = text || '[Video note]';
      attachments.push({
        url: msg.video_note.file_id,
        mimeType: 'video/mp4',
      });
    } else if (msg.sticker) {
      contentType = 'image';
      text = `[Sticker: ${msg.sticker.emoji || ''}]`;
      attachments.push({
        url: msg.sticker.file_id,
        mimeType: 'image/webp',
      });
    }

    // Build sender name
    const senderName = [from.first_name, from.last_name]
      .filter(Boolean)
      .join(' ') || from.username || `User ${from.id}`;

    messages.push({
      externalId: String(msg.message_id),
      senderId: String(chat.id),
      senderName,
      text,
      contentType,
      timestamp: new Date(msg.date * 1000),
      attachments: attachments.length > 0 ? attachments : undefined,
      metadata: {
        updateId: body.update_id,
        fromId: from.id,
        username: from.username,
        chatType: chat.type,
        isEdited: !!body.edited_message,
      },
    });

    return messages;
  }

  /**
   * Validate Telegram credentials by calling getMe API
   */
  async validateCredentials(credentials: Record<string, string>): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    const token = credentials.botToken || this.botToken;
    if (!token) {
      return false;
    }

    try {
      const url = `${TELEGRAM_API_BASE}/bot${token}/getMe`;
      const response = await fetch(url);
      const data = await response.json() as TelegramApiResponse;
      return data.ok === true;
    } catch {
      return false;
    }
  }

  /**
   * Set up webhook URL for receiving updates
   */
  async setWebhook(webhookUrl: string, secretToken?: string): Promise<boolean> {
    if (!this.botToken) {
      console.error('[Telegram] Bot token not configured');
      return false;
    }

    try {
      const url = this.getApiUrl('setWebhook');
      
      const body: any = {
        url: webhookUrl,
        allowed_updates: ['message', 'edited_message'],
      };

      if (secretToken) {
        body.secret_token = secretToken;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json() as TelegramApiResponse;
      
      if (data.ok) {
        console.log('[Telegram] Webhook set successfully:', webhookUrl);
        return true;
      } else {
        console.error('[Telegram] Failed to set webhook:', data.description);
        return false;
      }
    } catch (error) {
      console.error('[Telegram] Set webhook error:', error);
      return false;
    }
  }

  /**
   * Delete webhook (use polling mode instead)
   */
  async deleteWebhook(): Promise<boolean> {
    if (!this.botToken) {
      return false;
    }

    try {
      const url = this.getApiUrl('deleteWebhook');
      const response = await fetch(url, { method: 'POST' });
      const data = await response.json() as TelegramApiResponse;
      return data.ok === true;
    } catch {
      return false;
    }
  }

  /**
   * Get bot info
   */
  async getMe(): Promise<any> {
    if (!this.botToken) {
      return null;
    }

    try {
      const url = this.getApiUrl('getMe');
      const response = await fetch(url);
      const data = await response.json() as TelegramApiResponse;
      return data.ok ? data.result : null;
    } catch {
      return null;
    }
  }

  /**
   * Start long polling for updates
   * This fetches missed messages when the app starts
   */
  async startLongPolling(): Promise<void> {
    if (!this.botToken) {
      console.log('⚠️  Telegram bot token not configured, skipping polling');
      return;
    }

    if (this.isPolling) {
      console.log('⚠️  Telegram polling already running');
      return;
    }

    console.log('🤖 Starting Telegram long polling...');
    this.isPolling = true;
    
    // Delete webhook first (can't use both webhook and polling)
    await this.deleteWebhook();
    
    // Start polling loop
    this.poll();
  }

  /**
   * Stop long polling
   */
  async stopLongPolling(): Promise<void> {
    if (this.pollingInterval) {
      clearTimeout(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.isPolling = false;
    console.log('⏹️  Telegram polling stopped');
  }

  /**
   * Poll for updates
   */
  private async poll(): Promise<void> {
    if (!this.isPolling) {
      return;
    }

    try {
      const url = this.getApiUrl('getUpdates');
      const params = new URLSearchParams({
        offset: String(this.pollingOffset),
        timeout: '30', // Long polling timeout
      });

      const response = await fetch(`${url}?${params}`);
      const data = await response.json() as TelegramApiResponse;

      if (data.ok && data.result && Array.isArray(data.result)) {
        for (const update of data.result) {
          // Process the update
          await this.processUpdate(update);
          
          // Update offset to acknowledge this update
          this.pollingOffset = update.update_id + 1;
        }
      }
    } catch (error) {
      console.error('Telegram polling error:', error);
    }

    // Schedule next poll
    if (this.isPolling) {
      this.pollingInterval = setTimeout(() => this.poll(), 100);
    }
  }

  /**
   * Process a single update
   */
  private async processUpdate(update: any): Promise<void> {
    try {
      // Parse the update into our normalized format
      const messages = await this.parseWebhook(update);
      
      if (messages.length > 0) {
        console.log(`📱 Received ${messages.length} Telegram message(s)`);
        
        // Process each message - save to database
        for (const msg of messages) {
          console.log(`   From: ${msg.senderName || msg.senderId}`);
          console.log(`   Text: ${msg.text}`);
          
          // Import helpers from webhooks route
          const { findOrCreateContact, findOrCreateConversation, createMessage } = await import('../routes/webhooks');
          const { app } = await import('../index');
          const io = app.get('io');
          
          // Create contact
          const contactId = await findOrCreateContact('telegram', msg);
          
          // Create conversation
          const conversationId = await findOrCreateConversation('telegram', contactId);
          
          // Create message
          await createMessage(conversationId, msg, io);
          
          console.log(`   ✅ Message saved to database`);
        }
      }
    } catch (error) {
      console.error('Error processing Telegram update:', error);
    }
  }
}

export const telegramIntegration = new TelegramIntegration();
