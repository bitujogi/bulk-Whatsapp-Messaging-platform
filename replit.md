# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: express-session + connect-pg-simple + bcryptjs
- **Frontend**: React + Vite + Tailwind + Recharts + Framer Motion + Lucide

## Application: Bulk WhatsApp Messaging SaaS Platform (WaSaaS)

Multi-user SaaS platform for bulk WhatsApp messaging via WhatsApp Web automation.

### Features
- User authentication (register/login/logout) with session-based auth
- WhatsApp QR code connection per user (simulated; replace with whatsapp-web.js Node service)
- Contact management with CSV import
- Message templates with variable substitution ({name}, {phone}, {company}) and call-to-action buttons
- Campaign management with bulk messaging (simulated sending with 90% success rate)
- Chat interface (WhatsApp-like conversation view)
- Message logs with status tracking (sent/failed/pending)
- Dashboard with analytics charts

### User Roles
- **admin**: Full system access
- **user**: Standard user access

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (all backend routes)
│   └── whatsapp-platform/  # React + Vite frontend (WaSaaS app)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

Tables:
- `users` - User accounts (name, email, password_hash, company_name, phone, role)
- `contacts` - Contact management (user_id, name, phone, tags)
- `templates` - Message templates (user_id, name, message)
- `template_buttons` - CTA buttons for templates (template_id, button_text, button_url, button_type)
- `campaigns` - Messaging campaigns (user_id, campaign_name, template_id, status, counts)
- `campaign_contacts` - Campaign-contact associations
- `message_logs` - Per-message send logs (status: sent/failed/pending)
- `whatsapp_accounts` - WhatsApp session accounts per user
- `chat_messages` - Chat message history (inbound/outbound)
- `session` - Express session storage (auto-created by connect-pg-simple)

## API Routes

All routes under `/api/`:
- `GET /healthz` - Health check
- `POST /auth/register` - User registration
- `POST /auth/login` - Login
- `POST /auth/logout` - Logout
- `GET /auth/me` - Current user
- `GET /dashboard/stats` - Dashboard statistics
- `GET/POST /contacts` - List/create contacts
- `POST /contacts/import` - CSV import
- `GET/PUT/DELETE /contacts/:id` - Contact CRUD
- `GET/POST /templates` - List/create templates
- `GET/PUT/DELETE /templates/:id` - Template CRUD
- `GET/POST /campaigns` - List/create campaigns
- `DELETE /campaigns/:id` - Delete campaign
- `POST /campaigns/:id/start` - Start campaign (simulated bulk send)
- `GET /campaigns/:id/logs` - Campaign logs
- `GET /messages/logs` - All message logs
- `GET/POST /whatsapp/accounts` - List/create WhatsApp accounts
- `GET /whatsapp/accounts/:id/qr` - Get QR code (demo SVG)
- `GET /whatsapp/accounts/:id/status` - Connection status
- `POST /whatsapp/accounts/:id/disconnect` - Disconnect
- `GET /chat/conversations` - List conversations
- `GET /chat/conversations/:phone` - Get messages for a conversation
- `POST /chat/send` - Send a chat message

## Notes

- WhatsApp QR/connection is currently a **simulation** with a demo SVG QR. For real WhatsApp automation, integrate with a separate Node.js service using `whatsapp-web.js` and `puppeteer` as described in the original requirements.
- Campaign sending is simulated with a 90% success rate for demo purposes.
- Session secret should be set via `SESSION_SECRET` environment variable in production.
