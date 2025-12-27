/**
 * Email Integration via IMAP/SMTP
 * 
 * This integration handles:
 * - Sending emails via SMTP (nodemailer)
 * - Receiving emails via IMAP polling or webhook
 * - Parsing email content
 * 
 * Documentation:
 * - Nodemailer: https://nodemailer.com/
 * - IMAP: https://www.npmjs.com/package/imap
 */

import nodemailer from 'nodemailer';
import Imap from 'imap';
import { simpleParser, ParsedMail } from 'mailparser';
import {
  ChannelIntegration,
  SendMessagePayload,
  SendMessageResult,
  ParsedWebhookMessage,
  isMockMode,
} from './base';

export class EmailIntegration implements ChannelIntegration {
  name = 'email';

  private smtpHost: string;
  private smtpPort: number;
  private imapHost: string;
  private imapPort: number;
  private emailUser: string;
  private emailPass: string;
  private fromName: string;

  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    this.smtpHost = process.env.EMAIL_SMTP_HOST || 'smtp.gmail.com';
    this.smtpPort = parseInt(process.env.EMAIL_SMTP_PORT || '587', 10);
    this.imapHost = process.env.EMAIL_IMAP_HOST || 'imap.gmail.com';
    this.imapPort = parseInt(process.env.EMAIL_IMAP_PORT || '993', 10);
    this.emailUser = process.env.EMAIL_USER || '';
    this.emailPass = process.env.EMAIL_PASS || '';
    this.fromName = process.env.EMAIL_FROM_NAME || 'Unified Inbox';
  }

  /**
   * Initialize SMTP transporter
   */
  private getTransporter(): nodemailer.Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: this.smtpHost,
        port: this.smtpPort,
        secure: this.smtpPort === 465,
        auth: {
          user: this.emailUser,
          pass: this.emailPass,
        },
      });
    }
    return this.transporter;
  }

  /**
   * Send an email via SMTP
   */
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
    if (isMockMode()) {
      console.log('[Email Mock] Sending email:', payload);
      return {
        success: true,
        messageId: `mock_email_${Date.now()}`,
        timestamp: new Date(),
      };
    }

    if (!this.emailUser || !this.emailPass) {
      return {
        success: false,
        error: 'Email credentials not configured. Set EMAIL_USER and EMAIL_PASS.',
      };
    }

    try {
      const transporter = this.getTransporter();

      const mailOptions: nodemailer.SendMailOptions = {
        from: `"${this.fromName}" <${this.emailUser}>`,
        to: payload.to,
        subject: payload.metadata?.subject || 'Message from Unified Inbox',
        text: payload.text,
        html: payload.metadata?.html || undefined,
      };

      // Handle attachments
      if (payload.attachments && payload.attachments.length > 0) {
        mailOptions.attachments = payload.attachments.map((att) => ({
          filename: att.filename || 'attachment',
          path: att.url,
        }));
      }

      // Add reply headers if this is a reply
      if (payload.metadata?.inReplyTo) {
        mailOptions.inReplyTo = payload.metadata.inReplyTo;
        mailOptions.references = payload.metadata.references;
      }

      const info = await transporter.sendMail(mailOptions);

      return {
        success: true,
        messageId: info.messageId,
        timestamp: new Date(),
      };
    } catch (error) {
      console.error('[Email] Send error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }

  /**
   * Validate incoming webhook (for email webhook services)
   * Note: Email typically uses IMAP polling, but some services provide webhooks
   */
  async validateWebhook(headers: Record<string, string>, body: any): Promise<boolean> {
    // For custom email webhook, you might want to add signature verification
    // This depends on your email webhook provider (SendGrid, Mailgun, etc.)
    return true;
  }

  /**
   * Parse email webhook payload
   * This handles both custom webhook format and parsed email objects
   */
  async parseWebhook(body: any): Promise<ParsedWebhookMessage[]> {
    const messages: ParsedWebhookMessage[] = [];

    // Handle simple email webhook format
    if (body.from && body.to) {
      let senderEmail = body.from;
      let senderName = body.from;

      // Parse "Name <email>" format
      const emailMatch = body.from.match(/^(.+?)\s*<(.+?)>$/);
      if (emailMatch) {
        senderName = emailMatch[1].trim();
        senderEmail = emailMatch[2].trim();
      }

      const attachments: ParsedWebhookMessage['attachments'] = [];
      if (body.attachments && Array.isArray(body.attachments)) {
        for (const att of body.attachments) {
          attachments.push({
            url: att.url || att.content,
            mimeType: att.contentType || att.mimeType || 'application/octet-stream',
            filename: att.filename,
          });
        }
      }

      messages.push({
        externalId: body.messageId || `email_${Date.now()}`,
        senderId: senderEmail,
        senderName,
        senderEmail,
        text: body.text || body.html || '',
        contentType: attachments.length > 0 ? 'file' : 'text',
        timestamp: body.date ? new Date(body.date) : new Date(),
        attachments: attachments.length > 0 ? attachments : undefined,
        metadata: {
          subject: body.subject,
          to: body.to,
          cc: body.cc,
          bcc: body.bcc,
          inReplyTo: body.inReplyTo,
          references: body.references,
          html: body.html,
        },
      });
    }

    return messages;
  }

  /**
   * Validate email credentials
   */
  async validateCredentials(credentials: Record<string, string>): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }

    if (!credentials.emailUser || !credentials.emailPass) {
      return false;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: credentials.smtpHost || this.smtpHost,
        port: parseInt(credentials.smtpPort || String(this.smtpPort), 10),
        secure: (parseInt(credentials.smtpPort || String(this.smtpPort), 10)) === 465,
        auth: {
          user: credentials.emailUser,
          pass: credentials.emailPass,
        },
      });

      await transporter.verify();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Fetch new emails via IMAP
   * This is useful for polling-based email retrieval
   */
  async fetchNewEmails(sinceDate?: Date): Promise<ParsedWebhookMessage[]> {
    if (isMockMode()) {
      return [];
    }

    if (!this.emailUser || !this.emailPass) {
      console.warn('[Email] IMAP credentials not configured');
      return [];
    }

    return new Promise((resolve, reject) => {
      const messages: ParsedWebhookMessage[] = [];

      const imap = new Imap({
        user: this.emailUser,
        password: this.emailPass,
        host: this.imapHost,
        port: this.imapPort,
        tls: true,
        tlsOptions: { rejectUnauthorized: false },
      });

      imap.once('ready', () => {
        imap.openBox('INBOX', false, (err, box) => {
          if (err) {
            reject(err);
            return;
          }

          // Search for unseen messages
          const searchCriteria: any[] = ['UNSEEN'];
          if (sinceDate) {
            searchCriteria.push(['SINCE', sinceDate]);
          }

          imap.search(searchCriteria, (searchErr, results) => {
            if (searchErr) {
              imap.end();
              reject(searchErr);
              return;
            }

            if (!results || results.length === 0) {
              imap.end();
              resolve([]);
              return;
            }

            const fetch = imap.fetch(results, { bodies: '' });
            let pending = results.length;

            fetch.on('message', (msg) => {
              msg.on('body', (stream) => {
                simpleParser(stream as any, (parseErr, parsed) => {
                  if (parseErr) {
                    console.error('[Email] Parse error:', parseErr);
                  } else {
                    const message = this.parsedMailToMessage(parsed);
                    if (message) {
                      messages.push(message);
                    }
                  }

                  pending--;
                  if (pending === 0) {
                    imap.end();
                    resolve(messages);
                  }
                });
              });
            });

            fetch.once('error', (fetchErr) => {
              console.error('[Email] Fetch error:', fetchErr);
              imap.end();
              reject(fetchErr);
            });
          });
        });
      });

      imap.once('error', (err: Error) => {
        console.error('[Email] IMAP error:', err);
        reject(err);
      });

      imap.connect();
    });
  }

  /**
   * Convert parsed mail to our message format
   */
  private parsedMailToMessage(parsed: ParsedMail): ParsedWebhookMessage | null {
    if (!parsed.from?.value?.[0]) {
      return null;
    }

    const from = parsed.from.value[0];
    const attachments: ParsedWebhookMessage['attachments'] = [];

    if (parsed.attachments) {
      for (const att of parsed.attachments) {
        attachments.push({
          url: att.content ? `data:${att.contentType};base64,${att.content.toString('base64')}` : '',
          mimeType: att.contentType || 'application/octet-stream',
          filename: att.filename,
        });
      }
    }

    return {
      externalId: parsed.messageId || `email_${Date.now()}`,
      senderId: from.address || '',
      senderName: from.name || from.address || '',
      senderEmail: from.address,
      text: parsed.text || '',
      contentType: attachments.length > 0 ? 'file' : 'text',
      timestamp: parsed.date || new Date(),
      attachments: attachments.length > 0 ? attachments : undefined,
      metadata: {
        subject: parsed.subject,
        to: Array.isArray(parsed.to) ? parsed.to.map(t => t.text).join(', ') : parsed.to?.text,
        cc: Array.isArray(parsed.cc) ? parsed.cc.map(c => c.text).join(', ') : parsed.cc?.text,
        inReplyTo: parsed.inReplyTo,
        references: parsed.references,
        html: parsed.html || undefined,
      },
    };
  }
}

export const emailIntegration = new EmailIntegration();
