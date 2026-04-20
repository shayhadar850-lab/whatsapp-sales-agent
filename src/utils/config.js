import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../../.env') });

function loadDefaultConfig() {
  const configPath = join(__dirname, '../../config/default.json');
  return JSON.parse(readFileSync(configPath, 'utf-8'));
}

const REQUIRED_ENV_VARS = [
  'NOTION_API_KEY',
  'NOTION_PRODUCTS_DB_ID',
  'NOTION_CRM_DB_ID',
  'GEMMA_API_KEY',
  'GEMMA_API_URL',
  'OWNER_PHONE',
];

function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`
    );
  }
}

function getEnv(key, fallback) {
  return process.env[key] || fallback;
}

function getEnvNumber(key, fallback) {
  const val = process.env[key];
  if (val === undefined || val === '') return fallback;
  const num = Number(val);
  return isNaN(num) ? fallback : num;
}

function getEnvBool(key, fallback) {
  const val = process.env[key];
  if (val === undefined || val === '') return fallback;
  return val.toLowerCase() === 'true' || val === '1';
}

const defaultConfig = loadDefaultConfig();
validateEnv();

export const config = {
  notion: {
    apiKey: process.env.NOTION_API_KEY,
    productsDbId: process.env.NOTION_PRODUCTS_DB_ID,
    crmDbId: process.env.NOTION_CRM_DB_ID,
    cacheTTL: defaultConfig.notion.cacheTTL,
  },
  ai: {
    apiKey: process.env.GEMMA_API_KEY,
    apiUrl: process.env.GEMMA_API_URL,
    model: getEnv('AI_MODEL', 'llama-3.3-70b-versatile'),
    maxRetries: defaultConfig.ai.maxRetries,
    retryDelayMs: defaultConfig.ai.retryDelayMs,
    temperature: defaultConfig.ai.temperature,
    maxTokens: defaultConfig.ai.maxTokens,
  },
  whatsapp: {
    sessionPath: defaultConfig.whatsapp.sessionPath,
    puppeteer: defaultConfig.whatsapp.puppeteer,
  },
  owner: {
    phone: process.env.OWNER_PHONE,
  },
  business: {
    minDiscountPercent: getEnvNumber('MIN_DISCOUNT_PERCENT', 0),
    bitPaymentLink: getEnv('BIT_PAYMENT_LINK', ''),
    payboxPaymentLink: getEnv('PAYBOX_PAYMENT_LINK', ''),
  },
  conversation: defaultConfig.conversation,
  sales: defaultConfig.sales,
  logging: {
    level: getEnv('LOG_LEVEL', defaultConfig.logging.level),
    file: defaultConfig.logging.file,
  },
};

export function getConfig(path) {
  return path.split('.').reduce((obj, key) => (obj ? obj[key] : undefined), config);
}

export { getEnv, getEnvNumber, getEnvBool };
