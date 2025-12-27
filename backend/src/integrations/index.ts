/**
 * Integration Registry
 * Central place to access all channel integrations
 */

export { whatsappIntegration, WhatsAppIntegration } from './whatsapp';
export { instagramIntegration, InstagramIntegration } from './instagram';
export { messengerIntegration, MessengerIntegration } from './messenger';
export { telegramIntegration, TelegramIntegration } from './telegram';
export { emailIntegration, EmailIntegration } from './email';

export type {
  ChannelIntegration,
  SendMessagePayload,
  SendMessageResult,
  ParsedWebhookMessage,
} from './base';

export { isMockMode } from './base';

import { whatsappIntegration } from './whatsapp';
import { instagramIntegration } from './instagram';
import { messengerIntegration } from './messenger';
import { telegramIntegration } from './telegram';
import { emailIntegration } from './email';
import { ChannelIntegration } from './base';

/**
 * Get integration by channel name
 */
export function getIntegration(channel: string): ChannelIntegration | null {
  switch (channel.toLowerCase()) {
    case 'whatsapp':
      return whatsappIntegration;
    case 'instagram':
      return instagramIntegration;
    case 'messenger':
      return messengerIntegration;
    case 'telegram':
      return telegramIntegration;
    case 'email':
      return emailIntegration;
    default:
      return null;
  }
}

/**
 * All available integrations
 */
export const integrations: Record<string, ChannelIntegration> = {
  whatsapp: whatsappIntegration,
  instagram: instagramIntegration,
  messenger: messengerIntegration,
  telegram: telegramIntegration,
  email: emailIntegration,
};
