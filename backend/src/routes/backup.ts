/**
 * Backup Routes
 * API endpoints for backup and restore functionality
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { BackupLog } from '@prisma/client';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const router = Router();

// Backup directory
const backupDir = path.join(process.cwd(), 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

// Simple encryption/decryption for backup files
const ENCRYPTION_KEY = process.env.BACKUP_ENCRYPTION_KEY || 'unified-inbox-backup-key-32ch';
const IV_LENGTH = 16;

function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY.padEnd(32).slice(0, 32)), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string): string {
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift()!, 'hex');
  const encryptedText = Buffer.from(parts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY.padEnd(32).slice(0, 32)), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}

// ============================================================
// Backup Endpoints
// ============================================================

/**
 * GET /api/backup/list
 * List all available backups
 */
router.get('/list', async (_req: Request, res: Response) => {
  try {
    const backups = await prisma.backupLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    // Add file existence check
    const backupsWithStatus = backups.map((backup: BackupLog) => ({
      ...backup,
      exists: fs.existsSync(path.join(backupDir, backup.filename)),
    }));

    res.json({ backups: backupsWithStatus });
  } catch (error) {
    console.error('Error listing backups:', error);
    res.status(500).json({ error: 'Failed to list backups' });
  }
});

/**
 * POST /api/backup/create
 * Create a full backup of all data
 */
router.post('/create', async (_req: Request, res: Response) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup_${timestamp}.json`;
    const filepath = path.join(backupDir, filename);

    // Collect all data
    const [
      conversations,
      contacts,
      messages,
      channels,
      templates,
      templateAttachments,
      settings,
      credentials,
    ] = await Promise.all([
      prisma.conversation.findMany({
        include: { messages: { include: { attachments: true } } },
      }),
      prisma.contact.findMany(),
      prisma.message.findMany({ include: { attachments: true } }),
      prisma.channel.findMany(),
      prisma.template.findMany({ include: { attachments: true } }),
      prisma.templateAttachment.findMany(),
      prisma.setting.findMany(),
      prisma.credential.findMany(),
    ]);

    const backupData = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      data: {
        conversations,
        contacts,
        messages,
        channels,
        templates,
        templateAttachments,
        settings,
        credentials,
      },
    };

    // Encrypt and save
    const jsonStr = JSON.stringify(backupData, null, 2);
    const encrypted = encrypt(jsonStr);
    fs.writeFileSync(filepath, encrypted);

    const stats = fs.statSync(filepath);

    // Log the backup
    await prisma.backupLog.create({
      data: {
        filename,
        size: stats.size,
        type: 'backup',
        status: 'completed',
      },
    });

    res.json({
      success: true,
      filename,
      size: stats.size,
      timestamp: backupData.timestamp,
      counts: {
        conversations: conversations.length,
        contacts: contacts.length,
        messages: messages.length,
        templates: templates.length,
        settings: settings.length,
      },
    });
  } catch (error) {
    console.error('Error creating backup:', error);

    // Log failed backup
    await prisma.backupLog.create({
      data: {
        filename: `failed_backup_${new Date().toISOString().replace(/[:.]/g, '-')}`,
        size: 0,
        type: 'backup',
        status: 'failed',
        error: String(error),
      },
    });

    res.status(500).json({ error: 'Failed to create backup' });
  }
});

/**
 * GET /api/backup/download/:filename
 * Download a backup file
 */
router.get('/download/:filename', (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(backupDir, filename);

    if (!fs.existsSync(filepath)) {
      res.status(404).json({ error: 'Backup file not found' });
      return;
    }

    res.download(filepath, filename);
  } catch (error) {
    console.error('Error downloading backup:', error);
    res.status(500).json({ error: 'Failed to download backup' });
  }
});

/**
 * POST /api/backup/restore
 * Restore from a backup file (by filename from server)
 */
router.post('/restore', async (req: Request, res: Response) => {
  try {
    const { filename } = req.body;

    if (!filename) {
      res.status(400).json({ error: 'Filename is required' });
      return;
    }

    const filepath = path.join(backupDir, filename);

    if (!fs.existsSync(filepath)) {
      res.status(404).json({ error: 'Backup file not found' });
      return;
    }

    // Read and decrypt
    const encrypted = fs.readFileSync(filepath, 'utf-8');
    let jsonStr: string;
    
    try {
      jsonStr = decrypt(encrypted);
    } catch {
      // Try reading as plain JSON (for older backups)
      jsonStr = encrypted;
    }

    const backupData = JSON.parse(jsonStr);

    // Validate backup structure
    if (!backupData.data) {
      res.status(400).json({ error: 'Invalid backup file format' });
      return;
    }

    // Clear existing data (in order due to foreign keys)
    await prisma.attachment.deleteMany();
    await prisma.message.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.templateAttachment.deleteMany();
    await prisma.template.deleteMany();
    await prisma.setting.deleteMany();

    // Restore data
    const { data } = backupData;

    // Restore contacts
    if (data.contacts && data.contacts.length > 0) {
      for (const contact of data.contacts) {
        await prisma.contact.create({
          data: {
            id: contact.id,
            externalId: contact.externalId,
            channel: contact.channel,
            name: contact.name,
            phone: contact.phone,
            email: contact.email,
            avatarUrl: contact.avatarUrl,
            metadata: contact.metadata,
            createdAt: new Date(contact.createdAt),
            updatedAt: new Date(contact.updatedAt),
          },
        });
      }
    }

    // Restore conversations
    if (data.conversations && data.conversations.length > 0) {
      for (const conv of data.conversations) {
        await prisma.conversation.create({
          data: {
            id: conv.id,
            channelId: conv.channelId,
            contactId: conv.contactId,
            subject: conv.subject,
            status: conv.status,
            isUnread: conv.isUnread,
            lastMessageAt: new Date(conv.lastMessageAt),
            lastMessageText: conv.lastMessageText,
            metadata: conv.metadata,
            createdAt: new Date(conv.createdAt),
            updatedAt: new Date(conv.updatedAt),
          },
        });
      }
    }

    // Restore messages with attachments
    if (data.messages && data.messages.length > 0) {
      for (const msg of data.messages) {
        await prisma.message.create({
          data: {
            id: msg.id,
            conversationId: msg.conversationId,
            externalId: msg.externalId,
            direction: msg.direction,
            content: msg.content,
            contentType: msg.contentType,
            status: msg.status,
            metadata: msg.metadata,
            createdAt: new Date(msg.createdAt),
            updatedAt: new Date(msg.updatedAt),
          },
        });

        // Restore message attachments
        if (msg.attachments && msg.attachments.length > 0) {
          for (const att of msg.attachments) {
            await prisma.attachment.create({
              data: {
                id: att.id,
                messageId: msg.id,
                filename: att.filename,
                mimeType: att.mimeType,
                size: att.size,
                url: att.url,
                createdAt: new Date(att.createdAt),
              },
            });
          }
        }
      }
    }

    // Restore templates with attachments
    if (data.templates && data.templates.length > 0) {
      for (const tmpl of data.templates) {
        await prisma.template.create({
          data: {
            id: tmpl.id,
            name: tmpl.name,
            body: tmpl.body,
            category: tmpl.category,
            isActive: tmpl.isActive,
            createdAt: new Date(tmpl.createdAt),
            updatedAt: new Date(tmpl.updatedAt),
          },
        });

        // Restore template attachments
        if (tmpl.attachments && tmpl.attachments.length > 0) {
          for (const att of tmpl.attachments) {
            await prisma.templateAttachment.create({
              data: {
                id: att.id,
                templateId: tmpl.id,
                filename: att.filename,
                mimeType: att.mimeType,
                size: att.size,
                url: att.url,
                createdAt: new Date(att.createdAt),
              },
            });
          }
        }
      }
    }

    // Restore settings
    if (data.settings && data.settings.length > 0) {
      for (const setting of data.settings) {
        await prisma.setting.upsert({
          where: { key: setting.key },
          update: { value: setting.value },
          create: {
            id: setting.id,
            key: setting.key,
            value: setting.value,
            createdAt: new Date(setting.createdAt),
            updatedAt: new Date(setting.updatedAt),
          },
        });
      }
    }

    // Log the restore
    await prisma.backupLog.create({
      data: {
        filename,
        size: fs.statSync(filepath).size,
        type: 'restore',
        status: 'completed',
      },
    });

    res.json({
      success: true,
      restored: {
        conversations: data.conversations?.length || 0,
        contacts: data.contacts?.length || 0,
        messages: data.messages?.length || 0,
        templates: data.templates?.length || 0,
        settings: data.settings?.length || 0,
      },
    });
  } catch (error) {
    console.error('Error restoring backup:', error);

    // Log failed restore
    await prisma.backupLog.create({
      data: {
        filename: req.body.filename || 'unknown',
        size: 0,
        type: 'restore',
        status: 'failed',
        error: String(error),
      },
    });

    res.status(500).json({ error: 'Failed to restore backup' });
  }
});

/**
 * POST /api/backup/upload
 * Upload and restore from a backup file
 */
import multer from 'multer';

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, backupDir);
  },
  filename: (_req, file, cb) => {
    cb(null, file.originalname);
  },
});

const uploadBackup = multer({
  storage: uploadStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/json' || file.originalname.endsWith('.json')) {
      cb(null, true);
    } else {
      cb(new Error('Only JSON backup files are allowed'));
    }
  },
});

router.post('/upload', uploadBackup.single('backup'), async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No backup file provided' });
      return;
    }

    res.json({
      success: true,
      filename: file.filename,
      size: file.size,
      message: 'Backup file uploaded. Use /restore endpoint to restore.',
    });
  } catch (error) {
    console.error('Error uploading backup:', error);
    res.status(500).json({ error: 'Failed to upload backup' });
  }
});

/**
 * DELETE /api/backup/:filename
 * Delete a backup file
 */
router.delete('/:filename', async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(backupDir, filename);

    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }

    // Update backup log
    await prisma.backupLog.updateMany({
      where: { filename },
      data: { status: 'deleted' },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting backup:', error);
    res.status(500).json({ error: 'Failed to delete backup' });
  }
});

export default router;
