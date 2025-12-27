import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { prisma } from './lib/prisma';
import { setupWebSocket } from './lib/websocket';

// Import routes
import webhookRoutes from './routes/webhooks';
import apiRoutes from './routes/api';
import mockRoutes from './routes/mock';
import settingsRoutes from './routes/settings';
import templatesRoutes from './routes/templates';
import backupRoutes from './routes/backup';

// Import services
import { messageSyncService } from './services/messageSync';
import { telegramIntegration } from './integrations/telegram';

const app = express();
const httpServer = createServer(app);

// Socket.IO setup
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Make io accessible to routes
app.set('io', io);

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    mockMode: process.env.MOCK_MODE === 'true',
  });
});

// API Routes
app.use('/webhooks', webhookRoutes);
app.use('/api', apiRoutes);
app.use('/api/mock', mockRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/templates', templatesRoutes);
app.use('/api/backup', backupRoutes);

// Serve uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Setup WebSocket handlers
setupWebSocket(io);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

const PORT = parseInt(process.env.PORT || '3001', 10);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Closing HTTP server...');
  await telegramIntegration.stopLongPolling();
  await messageSyncService.stopSync();
  await prisma.$disconnect();
  httpServer.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

httpServer.listen(PORT, async () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                    UNIFIED INBOX                           ║
╠════════════════════════════════════════════════════════════╣
║  🚀 Server running on http://localhost:${PORT}               ║
║  📡 WebSocket ready                                        ║
║  🔧 Mock Mode: ${process.env.MOCK_MODE === 'true' ? 'ENABLED ' : 'DISABLED'}                               ║
║  📊 Database: SQLite                                       ║
╚════════════════════════════════════════════════════════════╝
  `);

  // Start services in real mode
  if (process.env.MOCK_MODE !== 'true') {
    console.log('🔄 Starting sync services...');
    
    // Start Telegram long polling (fetches missed messages)
    await telegramIntegration.startLongPolling();
    
    // Start message sync service for Instagram/Messenger
    const syncInterval = parseInt(process.env.SYNC_INTERVAL_MS || '60000', 10);
    await messageSyncService.startSync(syncInterval);
    
    console.log('✅ All sync services started\n');
  }
});

export { app, io };
