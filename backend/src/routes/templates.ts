/**
 * Templates Routes
 * API endpoints for message templates with attachments support
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { Template, TemplateAttachment } from '@prisma/client';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Type for template with attachments
type TemplateWithAttachments = Template & { attachments: TemplateAttachment[] };

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), 'uploads', 'templates');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (_req, file, cb) => {
    // Allow common file types
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  },
});

// ============================================================
// Templates CRUD
// ============================================================

/**
 * GET /api/templates
 * List all templates
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const templates = await prisma.template.findMany({
      include: {
        attachments: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    // Parse variables JSON for each template
    const templatesWithVariables = templates.map((t: TemplateWithAttachments) => ({
      ...t,
      variables: JSON.parse(t.variables || '[]'),
    }));

    res.json(templatesWithVariables);
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

/**
 * GET /api/templates/:id
 * Get a single template
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const template = await prisma.template.findUnique({
      where: { id },
      include: {
        attachments: true,
      },
    });

    if (!template) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }

    res.json({
      ...template,
      variables: JSON.parse(template.variables || '[]'),
    });
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

/**
 * POST /api/templates
 * Create a new template
 */
router.post('/', upload.array('attachments', 5), async (req: Request, res: Response) => {
  try {
    const { name, body, category, variables, isActive } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!name || !body) {
      res.status(400).json({ error: 'Name and body are required' });
      return;
    }

    // Handle variables - can be array or JSON string
    let variablesJson = '[]';
    if (variables) {
      variablesJson = Array.isArray(variables) ? JSON.stringify(variables) : variables;
    }

    const template = await prisma.template.create({
      data: {
        name,
        body,
        category: category || null,
        variables: variablesJson,
        isActive: isActive !== undefined ? isActive === true || isActive === 'true' : true,
        attachments: files && files.length > 0 ? {
          create: files.map((file) => ({
            filename: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            url: `/uploads/templates/${file.filename}`,
          })),
        } : undefined,
      },
      include: {
        attachments: true,
      },
    });

    res.status(201).json({
      ...template,
      variables: JSON.parse(template.variables || '[]'),
    });
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

/**
 * PUT /api/templates/:id
 * Update a template
 */
router.put('/:id', upload.array('newAttachments', 5), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, body, category, variables, isActive, removeAttachmentIds } = req.body;
    const files = req.files as Express.Multer.File[];

    // Remove specified attachments
    if (removeAttachmentIds) {
      const idsToRemove = JSON.parse(removeAttachmentIds);
      
      // Get attachments to remove their files
      const attachmentsToRemove = await prisma.templateAttachment.findMany({
        where: { id: { in: idsToRemove } },
      });

      // Delete files from disk
      for (const attachment of attachmentsToRemove) {
        const filePath = path.join(process.cwd(), attachment.url);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      // Delete from database
      await prisma.templateAttachment.deleteMany({
        where: { id: { in: idsToRemove } },
      });
    }

    // Handle variables - can be array or JSON string
    let variablesJson: string | undefined;
    if (variables !== undefined) {
      variablesJson = Array.isArray(variables) ? JSON.stringify(variables) : variables;
    }

    // Update template
    const template = await prisma.template.update({
      where: { id },
      data: {
        name,
        body,
        category: category || null,
        ...(variablesJson !== undefined && { variables: variablesJson }),
        ...(isActive !== undefined && { isActive: isActive === true || isActive === 'true' }),
        // Add new attachments if any
        attachments: files && files.length > 0 ? {
          create: files.map((file) => ({
            filename: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            url: `/uploads/templates/${file.filename}`,
          })),
        } : undefined,
      },
      include: {
        attachments: true,
      },
    });

    res.json({
      ...template,
      variables: JSON.parse(template.variables || '[]'),
    });
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

/**
 * DELETE /api/templates/:id
 * Delete a template
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get attachments to remove their files
    const template = await prisma.template.findUnique({
      where: { id },
      include: { attachments: true },
    });

    if (!template) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }

    // Delete files from disk
    for (const attachment of template.attachments) {
      const filePath = path.join(process.cwd(), attachment.url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Delete template (cascade will delete attachments)
    await prisma.template.delete({
      where: { id },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

/**
 * POST /api/templates/:id/duplicate
 * Duplicate an existing template
 */
router.post('/:id/duplicate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const original = await prisma.template.findUnique({
      where: { id },
      include: { attachments: true },
    });

    if (!original) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }

    // Create duplicate with new name
    const duplicate = await prisma.template.create({
      data: {
        name: `${original.name} (Copy)`,
        body: original.body,
        variables: original.variables,
        category: original.category,
        isActive: original.isActive,
        // Note: Attachments are not duplicated to save storage
      },
      include: {
        attachments: true,
      },
    });

    res.status(201).json({
      ...duplicate,
      variables: JSON.parse(duplicate.variables || '[]'),
    });
  } catch (error) {
    console.error('Error duplicating template:', error);
    res.status(500).json({ error: 'Failed to duplicate template' });
  }
});

/**
 * POST /api/templates/:id/preview
 * Preview a template with personalization data
 */
router.post('/:id/preview', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { variables, userData } = req.body;
    const vars = variables || userData || {};

    const template = await prisma.template.findUnique({
      where: { id },
      include: { attachments: true },
    });

    if (!template) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }

    // Replace placeholders with user data
    let preview = template.body;
    if (vars) {
      Object.keys(vars).forEach((key) => {
        const placeholder = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        preview = preview.replace(placeholder, vars[key] || '');
      });
    }

    res.json({
      preview,
      template: {
        ...template,
        variables: JSON.parse(template.variables || '[]'),
      },
    });
  } catch (error) {
    console.error('Error previewing template:', error);
    res.status(500).json({ error: 'Failed to preview template' });
  }
});

/**
 * POST /api/templates/:id/send
 * Send a template to a conversation
 */
router.post('/:id/send', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { conversationId, variables, personalizedBody, includeAttachments = true } = req.body;

    const template = await prisma.template.findUnique({
      where: { id },
      include: { attachments: true },
    });

    if (!template) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true, contact: true },
    });

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    // Apply variables to template body if provided
    let messageContent = personalizedBody || template.body;
    if (variables && !personalizedBody) {
      Object.keys(variables).forEach((key) => {
        const placeholder = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        messageContent = messageContent.replace(placeholder, variables[key] || '');
      });
    }

    // Create attachments array if needed
    const attachments = includeAttachments && template.attachments.length > 0
      ? template.attachments.map((att: TemplateAttachment) => ({
          type: att.mimeType.startsWith('image/') ? 'image' : 'file',
          url: att.url,
          filename: att.filename,
        }))
      : undefined;

    // Create message in database
    const message = await prisma.message.create({
      data: {
        conversationId,
        direction: 'outbound',
        content: messageContent,
        contentType: attachments && attachments.length > 0 ? 'file' : 'text',
        status: 'sent',
        attachments: includeAttachments && template.attachments.length > 0 ? {
          create: template.attachments.map((att: TemplateAttachment) => ({
            filename: att.filename,
            mimeType: att.mimeType,
            size: att.size,
            url: att.url,
          })),
        } : undefined,
      },
      include: {
        attachments: true,
      },
    });

    // Update conversation
    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: messageContent.substring(0, 100),
      },
    });

    res.json({
      success: true,
      message,
    });
  } catch (error) {
    console.error('Error sending template:', error);
    res.status(500).json({ error: 'Failed to send template' });
  }
});

export default router;
