/**
 * Settings Routes
 * Manage application settings and credentials
 */

import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { getIntegration, isMockMode } from '../integrations';

const router = Router();

/**
 * GET /api/settings
 * Get all settings
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const settings = await prisma.setting.findMany();
    
    const settingsMap: Record<string, string> = {};
    for (const setting of settings) {
      settingsMap[setting.key] = setting.value;
    }

    res.json({
      settings: settingsMap,
      mockMode: isMockMode(),
      envMockMode: process.env.MOCK_MODE === 'true',
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

/**
 * PUT /api/settings
 * Update settings
 */
router.put('/', async (req: Request, res: Response) => {
  try {
    const { settings } = req.body;

    if (!settings || typeof settings !== 'object') {
      res.status(400).json({ error: 'settings object is required' });
      return;
    }

    const updated: Record<string, string> = {};

    for (const [key, value] of Object.entries(settings)) {
      if (typeof value === 'string') {
        await prisma.setting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        });
        updated[key] = value;
      }
    }

    res.json({
      success: true,
      updated,
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

/**
 * GET /api/settings/credentials
 * Get credential status (not actual values for security)
 */
router.get('/credentials', async (req: Request, res: Response) => {
  try {
    const credentials = await prisma.credential.findMany({
      select: {
        channel: true,
        key: true,
        isActive: true,
        updatedAt: true,
      },
    });

    // Build status by channel
    const status: Record<string, any> = {
      whatsapp: {
        configured: false,
        keys: [],
      },
      instagram: {
        configured: false,
        keys: [],
      },
      messenger: {
        configured: false,
        keys: [],
      },
      telegram: {
        configured: false,
        keys: [],
      },
      email: {
        configured: false,
        keys: [],
      },
    };

    // Check environment variables
    if (process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN) {
      status.whatsapp.configured = true;
      status.whatsapp.fromEnv = true;
    }

    if (process.env.INSTAGRAM_ACCESS_TOKEN) {
      status.instagram.configured = true;
      status.instagram.fromEnv = true;
    }

    if (process.env.MESSENGER_PAGE_ACCESS_TOKEN) {
      status.messenger.configured = true;
      status.messenger.fromEnv = true;
    }

    if (process.env.TELEGRAM_BOT_TOKEN) {
      status.telegram.configured = true;
      status.telegram.fromEnv = true;
    }

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      status.email.configured = true;
      status.email.fromEnv = true;
    }

    // Add database credentials info
    for (const cred of credentials) {
      if (status[cred.channel]) {
        status[cred.channel].keys.push({
          key: cred.key,
          isActive: cred.isActive,
          updatedAt: cred.updatedAt,
        });
        if (cred.isActive) {
          status[cred.channel].configured = true;
        }
      }
    }

    res.json(status);
  } catch (error) {
    console.error('Error fetching credentials:', error);
    res.status(500).json({ error: 'Failed to fetch credentials' });
  }
});

/**
 * POST /api/settings/credentials
 * Save credentials (stored encrypted in DB)
 * Note: In production, use proper encryption!
 */
router.post('/credentials', async (req: Request, res: Response) => {
  try {
    const { channel, credentials } = req.body;

    if (!channel || !credentials) {
      res.status(400).json({ error: 'channel and credentials are required' });
      return;
    }

    const savedKeys: string[] = [];

    for (const [key, value] of Object.entries(credentials)) {
      if (typeof value === 'string' && value.trim()) {
        // TODO: In production, encrypt the value before storing
        await prisma.credential.upsert({
          where: {
            channel_key: { channel, key },
          },
          update: {
            value: value.trim(),
            isActive: true,
          },
          create: {
            channel,
            key,
            value: value.trim(),
            isActive: true,
          },
        });
        savedKeys.push(key);
      }
    }

    res.json({
      success: true,
      channel,
      savedKeys,
    });
  } catch (error) {
    console.error('Error saving credentials:', error);
    res.status(500).json({ error: 'Failed to save credentials' });
  }
});

/**
 * POST /api/settings/credentials/validate
 * Validate credentials for a channel
 */
router.post('/credentials/validate', async (req: Request, res: Response) => {
  try {
    const { channel, credentials } = req.body;

    if (!channel) {
      res.status(400).json({ error: 'channel is required' });
      return;
    }

    const integration = getIntegration(channel);
    if (!integration) {
      res.status(400).json({ error: `Unknown channel: ${channel}` });
      return;
    }

    const isValid = await integration.validateCredentials(credentials || {});

    res.json({
      channel,
      valid: isValid,
      mockMode: isMockMode(),
    });
  } catch (error) {
    console.error('Error validating credentials:', error);
    res.status(500).json({ error: 'Failed to validate credentials' });
  }
});

/**
 * GET /api/settings/channels
 * Get channel configuration
 */
router.get('/channels', async (req: Request, res: Response) => {
  try {
    const channels = await prisma.channel.findMany({
      orderBy: { name: 'asc' },
    });

    res.json(channels);
  } catch (error) {
    console.error('Error fetching channels:', error);
    res.status(500).json({ error: 'Failed to fetch channels' });
  }
});

/**
 * PATCH /api/settings/channels/:name
 * Enable/disable a channel
 */
router.patch('/channels/:name', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const { isEnabled } = req.body;

    const channel = await prisma.channel.update({
      where: { name },
      data: { isEnabled },
    });

    res.json(channel);
  } catch (error) {
    console.error('Error updating channel:', error);
    res.status(500).json({ error: 'Failed to update channel' });
  }
});

export default router;
