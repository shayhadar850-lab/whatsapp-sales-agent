# WhatsApp Sales Agent

AI-powered WhatsApp sales agent for 3D-printed products with Notion CRM integration and Gemma AI.

## Features

- WhatsApp messaging via `whatsapp-web.js` (no Meta API needed)
- Notion CRM for customer management and product catalog
- AI-powered responses via Gemma API
- Multi-language support (Hebrew, English, Arabic)
- Sales pipeline with deal stages
- Payment integration (Bit/Paybox)
- Upsell engine for complementary products
- Conversation guardrails for safe AI responses

## Setup

### Prerequisites

- Node.js 20+
- npm
- WhatsApp account for the bot
- Notion workspace with API access
- Gemma API endpoint

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

3. Run the agent:
   ```bash
   npm start
   ```

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NOTION_API_KEY` | Notion API integration token | Yes |
| `NOTION_PRODUCTS_DB_ID` | Products database ID | Yes |
| `NOTION_CRM_DB_ID` | CRM customers database ID | Yes |
| `GEMMA_API_KEY` | Gemma API key | Yes |
| `GEMMA_API_URL` | Gemma API endpoint URL | Yes |
| `OWNER_PHONE` | Owner's WhatsApp number for escalations | Yes |
| `BIT_PAYMENT_LINK` | Bit payment URL template | No |
| `PAYBOX_PAYMENT_LINK` | Paybox payment URL template | No |
| `LOG_LEVEL` | Log level (debug/info/warn/error) | No, default: info |

## Running

```bash
npm start      # Production
npm run dev    # Development with auto-reload
npm test       # Run all tests
```

## Architecture

```
src/
  index.js              - Main orchestrator
  utils/
    config.js           - Configuration loader with env validation
    logger.js           - Logging service with file output
  notion/
    client.js           - Notion API client with retry logic
    products.js         - Product catalog with 5-min cache
    crm.js              - Customer management and interactions
  whatsapp/
    client.js           - WhatsApp client wrapper
    message-handler.js  - Message parsing and filtering
    session-manager.js  - Session metadata persistence
  conversation/
    session.js          - Customer session state and cart
    manager.js          - Conversation orchestration
    memory.js           - Session memory with TTL cache
  ai/
    engine.js           - Gemma API client with retries
    prompts.js          - System prompts for sales/checkout/upsell
    language-detector.js - Hebrew/English/Arabic detection
  sales/
    upsell.js           - Complementary product suggestions
    payment.js          - Bit/Paybox payment link generation
    guardrails.js       - Message safety and discount validation
```

## Testing

```bash
npm test
```

Tests use `spawnSync` to avoid module caching issues with config validation. All 188 tests cover:
- Notion client, CRM, and products
- WhatsApp client, message handler, and session manager
- Language detection, session management, and memory
- Guardrails and prompts

## Troubleshooting

- **QR code not showing**: Ensure terminal supports Unicode
- **Session expired**: Re-scan QR code after 24h inactivity
- **Notion API errors**: Verify database IDs and integration permissions
- **AI not responding**: Check GEMMA_API_URL and network connectivity
- **Module cache issues**: Tests use fresh processes via `spawnSync`
