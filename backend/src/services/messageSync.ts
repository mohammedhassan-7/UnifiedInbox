/**
 * Message Sync Service
 * 
 * Fetches missed messages from platforms when the app starts
 * and periodically syncs to catch up on any messages missed while offline.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class MessageSyncService {
  private syncInterval: NodeJS.Timeout | null = null;
  private isSyncing = false;

  /**
   * Start the sync service
   * Runs an initial sync and then periodically
   */
  async startSync(intervalMs: number = 60000) {
    console.log('🔄 Starting message sync service...');
    console.log(`   Sync interval: ${intervalMs / 1000}s`);
    
    // Initial sync
    await this.syncAllChannels();
    
    // Periodic sync
    this.syncInterval = setInterval(async () => {
      await this.syncAllChannels();
    }, intervalMs);
  }

  async stopSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.log('⏹️  Message sync service stopped');
    }
  }

  async syncAllChannels() {
    if (this.isSyncing) {
      console.log('⏭️  Sync already in progress, skipping...');
      return;
    }

    this.isSyncing = true;
    console.log('🔄 Syncing messages from all channels...');

    try {
      await Promise.allSettled([
        this.syncEmail(),
        this.syncInstagram(),
        this.syncMessenger(),
      ]);
      console.log('✅ Message sync completed');
    } catch (error) {
      console.error('❌ Error during message sync:', error);
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Sync Email via IMAP
   * Fetches unread emails
   */
  private async syncEmail() {
    try {
      const emailUser = process.env.EMAIL_USER;
      const emailPass = process.env.EMAIL_PASS;
      
      if (!emailUser || !emailPass) {
        return;
      }

      console.log('   📧 Syncing Email...');

      // Import email integration and helpers
      const { emailIntegration } = await import('../integrations/email');
      const { findOrCreateContact, findOrCreateConversation, createMessage } = await import('../routes/webhooks');
      const { app } = await import('../index');
      const io = app.get('io');

      // Fetch new emails from last 7 days
      const sinceDate = new Date();
      sinceDate.setDate(sinceDate.getDate() - 7);
      
      const messages = await emailIntegration.fetchNewEmails(sinceDate);

      if (messages.length > 0) {
        console.log(`   📧 Found ${messages.length} new email(s)`);
        
        for (const msg of messages) {
          // Check if message already exists
          const existing = await prisma.message.findFirst({
            where: { externalId: msg.externalId },
          });

          if (!existing) {
            // Create contact
            const contactId = await findOrCreateContact('email', msg);
            
            // Create conversation
            const conversationId = await findOrCreateConversation(
              'email',
              contactId,
              msg.metadata?.subject as string
            );
            
            // Create message
            await createMessage(conversationId, msg, io);
            console.log(`   ✅ Email saved: ${msg.metadata?.subject}`);
          }
        }
      }
    } catch (error) {
      console.error('   ❌ Email sync error:', error);
    }
  }

  /**
   * Sync Instagram DM conversations
   * Fetches recent conversations and checks for new messages from all folders
   */
  private async syncInstagram() {
    try {
      const pageId = process.env.INSTAGRAM_PAGE_ID;
      const token = process.env.INSTAGRAM_ACCESS_TOKEN;
      
      if (!pageId || !token) {
        return;
      }

      console.log('   📷 Syncing Instagram...');

      // Import helpers
      const { findOrCreateContact, findOrCreateConversation, createMessage } = await import('../routes/webhooks');
      const { app } = await import('../index');
      const io = app.get('io');

      let totalNewCount = 0;

      // Instagram has different message folders - check all of them
      const folders = ['', 'folder=message_requests&', 'folder=general&'];
      
      for (const folder of folders) {
        try {
          const folderName = folder ? folder.replace('folder=', '').replace('&', '') : 'primary';
          // Fetch conversations with recent messages
          const response = await fetch(
            `https://graph.facebook.com/v18.0/${pageId}/conversations?${folder}platform=instagram&fields=id,updated_time,messages.limit(10){id,created_time,from,message}&limit=20`,
            {
              headers: {
                'Authorization': `Bearer ${token}`,
              },
            }
          );

          if (response.ok) {
            const data = await response.json() as any;
            console.log(`   🔍 Instagram ${folderName} folder response:`, JSON.stringify(data).substring(0, 200));
            
            if (data.data && Array.isArray(data.data)) {
              console.log(`   📊 Found ${data.data.length} conversations in ${folderName}`);
              
              for (const conversation of data.data) {
                if (conversation.messages?.data) {
                  console.log(`   💬 Conversation ${conversation.id} has ${conversation.messages.data.length} messages`);
                  for (const msg of conversation.messages.data) {
                    console.log(`   🔎 Message:`, JSON.stringify(msg).substring(0, 150));
                    // Check if message already exists
                    const existing = await prisma.message.findFirst({
                      where: { externalId: msg.id },
                    });

                    if (!existing && msg.from && msg.message) {
                      totalNewCount++;
                      
                      // Create normalized message
                      const normalizedMsg = {
                        externalId: msg.id,
                        senderId: msg.from.id || msg.from,
                        senderName: msg.from.username || msg.from.name,
                        text: msg.message || '[No content]',
                        contentType: 'text' as const,
                        timestamp: new Date(msg.created_time || Date.now()),
                        metadata: {
                          platform: 'instagram',
                          conversationId: conversation.id,
                          folder: folder ? folder.replace('folder=', '').replace('&', '') : 'primary',
                        },
                      };

                      // Create contact
                      const contactId = await findOrCreateContact('instagram', normalizedMsg);
                      
                      // Create conversation
                      const conversationId = await findOrCreateConversation('instagram', contactId);
                      
                      // Create message
                      await createMessage(conversationId, normalizedMsg, io);
                      console.log(`   ✅ Instagram message saved from ${normalizedMsg.metadata.folder}`);
                    }
                  }
                }
              }
            } else {
              console.log(`   ⚠️ No data array in ${folderName} response`);
            }
          } else {
            console.log(`   ❌ Instagram ${folderName} API error: ${response.status} ${response.statusText}`);
            const errorText = await response.text();
            console.log(`   ❌ Error details:`, errorText.substring(0, 200));
          }
        } catch (folderError) {
          console.error(`   ⚠️ Error checking Instagram folder ${folder}:`, folderError);
        }
      }
      
      if (totalNewCount > 0) {
        console.log(`   📷 Instagram: ${totalNewCount} new message(s) synced from all folders`);
      }
    } catch (error) {
      console.error('   ❌ Instagram sync error:', error);
    }
  }

  /**
   * Sync Facebook Messenger conversations
   * Fetches recent conversations and checks for new messages
   */
  private async syncMessenger() {
    try {
      const pageId = process.env.MESSENGER_PAGE_ID;
      const token = process.env.MESSENGER_PAGE_ACCESS_TOKEN;
      
      if (!pageId || !token) {
        return;
      }

      console.log('   💬 Syncing Messenger...');

      // Import helpers
      const { findOrCreateContact, findOrCreateConversation, createMessage } = await import('../routes/webhooks');
      const { app } = await import('../index');
      const io = app.get('io');

      // Fetch conversations with recent messages
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${pageId}/conversations?fields=id,updated_time,messages.limit(10){id,created_time,from,message}&limit=20`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json() as any;
        
        if (data.data && Array.isArray(data.data)) {
          let newCount = 0;
          
          for (const conversation of data.data) {
            if (conversation.messages?.data) {
              for (const msg of conversation.messages.data) {
                const existing = await prisma.message.findFirst({
                  where: { externalId: msg.id },
                });

                if (!existing && msg.from && msg.message) {
                  newCount++;
                  
                  // Create normalized message
                  const normalizedMsg = {
                    externalId: msg.id,
                    senderId: msg.from.id || msg.from,
                    senderName: msg.from.name || msg.from.username,
                    text: msg.message || '[No content]',
                    contentType: 'text' as const,
                    timestamp: new Date(msg.created_time || Date.now()),
                    metadata: {
                      platform: 'messenger',
                      conversationId: conversation.id,
                    },
                  };

                  // Create contact
                  const contactId = await findOrCreateContact('messenger', normalizedMsg);
                  
                  // Create conversation
                  const conversationId = await findOrCreateConversation('messenger', contactId);
                  
                  // Create message
                  await createMessage(conversationId, normalizedMsg, io);
                  console.log(`   ✅ Messenger message saved`);
                }
              }
            }
          }
          
          if (newCount > 0) {
            console.log(`   💬 Messenger: ${newCount} new message(s) synced`);
          }
        }
      }
    } catch (error) {
      console.error('   ❌ Messenger sync error:', error);
    }
  }
}

export const messageSyncService = new MessageSyncService();
