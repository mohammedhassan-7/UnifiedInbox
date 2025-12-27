/**
 * Base Integration Interface
 * All channel integrations must implement this interface
 */
export interface ChannelIntegration {
  name: string;
  
  /**
   * Send a message through this channel
   */
  sendMessage(payload: SendMessagePayload): Promise<SendMessageResult>;
  
  /**
   * Validate an incoming webhook request
   */
  validateWebhook(headers: Record<string, string>, body: any): Promise<boolean>;
  
  /**
   * Parse webhook payload into normalized message format
   */
  parseWebhook(body: any): Promise<ParsedWebhookMessage[]>;
  
  /**
   * Check if credentials are valid
   */
  validateCredentials(credentials: Record<string, string>): Promise<boolean>;
}

export interface SendMessagePayload {
  to: string;           // Recipient identifier (phone, user ID, email)
  text: string;         // Message content
  attachments?: Array<{
    type: 'image' | 'file' | 'audio' | 'video';
    url: string;
    filename?: string;
  }>;
  metadata?: Record<string, any>;
}

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  error?: string;
  timestamp?: Date;
}

export interface ParsedWebhookMessage {
  externalId: string;
  senderId: string;
  senderName?: string;
  senderPhone?: string;
  senderEmail?: string;
  text: string;
  contentType: 'text' | 'image' | 'file' | 'audio' | 'video';
  timestamp: Date;
  attachments?: Array<{
    url: string;
    mimeType: string;
    filename?: string;
  }>;
  metadata?: Record<string, any>;
}

/**
 * Check if running in mock mode
 */
export function isMockMode(): boolean {
  return process.env.MOCK_MODE === 'true';
}
