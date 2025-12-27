# Unified Inbox for Education

A full-stack messaging hub that consolidates **WhatsApp**, **Instagram DM**, **Facebook Messenger**, **Telegram**, and **Email** into a single, unified interface. Built for educational institutions to streamline parent, student, and staff communications.

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=flat&logo=node.js&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=flat&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)

## Features

- **Unified Inbox** - View all messages from 5 channels in one place
- **Real-time Updates** - WebSocket-powered live message delivery
- **Multi-Channel Support** - WhatsApp, Instagram, Messenger, Telegram, Email
- **Smart Filtering** - Filter conversations by channel, status, or search
- **Attachment Support** - Images, documents, and file handling
- **Mock Mode** - Development mode for testing without real API credentials
- **Docker Ready** - One-command deployment with Docker Compose
- **Analytics** - Message statistics and conversation insights
- **Export** - Export conversations to CSV for reporting

## Project Structure

```
unified-inbox/
├── backend/                 # Express.js API server
│   ├── src/
│   │   ├── index.ts        # Server entry point
│   │   ├── integrations/   # Channel integrations (5 channels)
│   │   ├── routes/         # API routes
│   │   └── lib/            # Prisma client, WebSocket
│   ├── prisma/
│   │   ├── schema.prisma   # Database schema
│   │   └── seed.ts         # Database seeder
│   └── Dockerfile
├── frontend/               # React + Vite frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── pages/          # Page components
│   │   ├── lib/            # API client, WebSocket, utilities
│   │   └── types/          # TypeScript types
│   └── Dockerfile
├── scripts/                # Helper scripts
├── docker-compose.yml      # Production Docker setup
└── docker-compose.dev.yml  # Development Docker setup
```

## Quick Start

### Prerequisites

- Node.js 18+ (or Docker)
- npm or yarn

### Option 1: Docker (Recommended)

```bash
docker-compose up --build

# Frontend: http://localhost
# Backend: http://localhost:3001
```

### Option 2: Manual Setup

**Backend:**

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

**Frontend:**

```bash
cd frontend
npm install
npm run dev
```

Access the application:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

## Configuration

Copy `.env.example` to `.env` and configure your environment variables:

```bash
cp .env.example .env
```

Key variables:
- `PORT` - Backend server port (default: 3001)
- `MOCK_MODE` - Set to `true` for development without real API credentials
- Channel-specific tokens for WhatsApp, Instagram, Messenger, Telegram, Email

## Channel Setup

Each messaging channel requires API credentials from their respective platforms:

| Channel | Platform |
|---------|----------|
| WhatsApp | Meta for Developers |
| Instagram | Meta for Developers |
| Messenger | Meta for Developers |
| Telegram | @BotFather on Telegram |
| Email | IMAP/SMTP credentials |

Configure webhook URLs for each channel pointing to `/webhooks/{channel}`.

## API Reference

### Conversations

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/conversations` | List all conversations |
| GET | `/api/conversations/:id` | Get conversation with messages |
| PATCH | `/api/conversations/:id` | Update conversation status |

### Messages

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/messages/:conversationId` | Get messages for a conversation |
| POST | `/api/messages/send` | Send a new message |

### Channels

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/channels` | List all channels |
| POST | `/api/channels` | Create a new channel |
| PATCH | `/api/channels/:id` | Update channel |
| DELETE | `/api/channels/:id` | Delete channel |

### Stats

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats` | Get message statistics |
| GET | `/api/export/conversations` | Export conversations to CSV |

## Testing

### Mock Mode

With `MOCK_MODE=true`, simulate incoming messages:

```bash
# Using the API
curl -X POST http://localhost:3001/mock/simulate-all
```

### Sample Webhooks

```bash
# PowerShell
.\scripts\send_sample_webhook.ps1 -Channel whatsapp

# Bash
./scripts/send_sample_webhook.sh whatsapp
```

## Production Deployment

```bash
# Docker Compose
docker-compose up -d --build

# Manual
cd backend && npm run build && npm start
cd frontend && npm run build
```

## Database Management

```bash
npm run prisma:studio    # View database
npm run prisma:migrate   # Create migration
npx prisma migrate reset # Reset database
npm run prisma:seed      # Seed sample data
```

## Security

- Store API tokens in environment variables
- Webhook validation using signatures
- CORS configured via `FRONTEND_URL`
- Security headers via helmet middleware

## License

MIT License
