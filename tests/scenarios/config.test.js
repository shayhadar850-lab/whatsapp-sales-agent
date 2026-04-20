import { describe, it } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '../..');

const baseEnv = {
  NOTION_API_KEY: 'test-key',
  NOTION_PRODUCTS_DB_ID: 'test-db-1',
  NOTION_CRM_DB_ID: 'test-db-2',
  GEMMA_API_KEY: 'gemma-key',
  GEMMA_API_URL: 'http://localhost:8080',
  OWNER_PHONE: '+972501234567',
};

function runTest(script, extraEnv = {}) {
  const env = { ...process.env, ...baseEnv, ...extraEnv };
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: projectRoot,
    env,
    shell: false,
  });
  return {
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
    status: result.status,
  };
}

describe('Config Module', () => {
  it('should throw error when required env vars are missing', () => {
    const result = runTest(
      `import('./src/utils/config.js').then(() => console.log('OK')).catch(e => { console.log('ERROR:', e.message); });`,
      { NOTION_API_KEY: '', NOTION_PRODUCTS_DB_ID: '' }
    );
    assert.ok(
      result.stdout.includes('Missing required environment variables'),
      `Expected validation error, got stdout: ${result.stdout}, stderr: ${result.stderr}`
    );
  });

  it('should load config when all required env vars are present', () => {
    const result = runTest(`
      import { config, getConfig } from './src/utils/config.js';
      console.log(JSON.stringify({
        notionKey: config.notion.apiKey,
        aiUrl: config.ai.apiUrl,
        ownerPhone: config.owner.phone,
        maxRetries: getConfig('ai.maxRetries'),
        logLevel: getConfig('logging.level')
      }));
    `);
    assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
    const parsed = JSON.parse(result.stdout.trim());
    assert.strictEqual(parsed.notionKey, 'test-key');
    assert.strictEqual(parsed.aiUrl, 'http://localhost:8080');
    assert.strictEqual(parsed.ownerPhone, '+972501234567');
    assert.strictEqual(parsed.maxRetries, 3);
    assert.strictEqual(parsed.logLevel, 'info');
  });

  it('should use env overrides for optional variables', () => {
    const result = runTest(`
      import { config } from './src/utils/config.js';
      console.log(JSON.stringify({
        minDiscount: config.business.minDiscountPercent,
        bitLink: config.business.bitPaymentLink,
        logLevel: config.logging.level
      }));
    `, {
      MIN_DISCOUNT_PERCENT: '10',
      BIT_PAYMENT_LINK: 'https://bit.ly/test',
      LOG_LEVEL: 'debug',
    });
    assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
    const parsed = JSON.parse(result.stdout.trim());
    assert.strictEqual(parsed.minDiscount, 10);
    assert.strictEqual(parsed.bitLink, 'https://bit.ly/test');
    assert.strictEqual(parsed.logLevel, 'debug');
  });

  it('should load default.json values correctly', () => {
    const result = runTest(`
      import { getConfig } from './src/utils/config.js';
      console.log(JSON.stringify({
        sessionPath: getConfig('whatsapp.sessionPath'),
        cacheTTL: getConfig('notion.cacheTTL'),
        temperature: getConfig('ai.temperature'),
        maxTokens: getConfig('ai.maxTokens'),
        maxHistory: getConfig('conversation.maxHistoryLength'),
        sessionTimeout: getConfig('conversation.sessionTimeoutHours'),
        maxDiscount: getConfig('sales.maxDiscountPercent'),
        upsellEnabled: getConfig('sales.upsellEnabled')
      }));
    `);
    assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
    const parsed = JSON.parse(result.stdout.trim());
    assert.strictEqual(parsed.sessionPath, './data/session.json');
    assert.strictEqual(parsed.cacheTTL, 300000);
    assert.strictEqual(parsed.temperature, 0.7);
    assert.strictEqual(parsed.maxTokens, 500);
    assert.strictEqual(parsed.maxHistory, 20);
    assert.strictEqual(parsed.sessionTimeout, 24);
    assert.strictEqual(parsed.maxDiscount, 15);
    assert.strictEqual(parsed.upsellEnabled, true);
  });

  it('should fallback to default when numeric env var is invalid', () => {
    const result = runTest(`
      import { getEnvNumber } from './src/utils/config.js';
      console.log(getEnvNumber('MIN_DISCOUNT_PERCENT', 15));
    `, { MIN_DISCOUNT_PERCENT: 'abc' });
    assert.strictEqual(result.stdout.trim(), '15');
  });

  it('should parse boolean env vars correctly', () => {
    const result = runTest(`
      import { getEnvBool } from './src/utils/config.js';
      console.log(JSON.stringify({
        a: getEnvBool('TEST_BOOL_A', false),
        b: getEnvBool('TEST_BOOL_B', false),
        c: getEnvBool('TEST_BOOL_C', true),
        d: getEnvBool('TEST_BOOL_D', false),
      }));
    `, {
      TEST_BOOL_A: 'true',
      TEST_BOOL_B: '1',
      TEST_BOOL_C: 'false',
      TEST_BOOL_D: '0',
    });
    const parsed = JSON.parse(result.stdout.trim());
    assert.strictEqual(parsed.a, true);
    assert.strictEqual(parsed.b, true);
    assert.strictEqual(parsed.c, false);
    assert.strictEqual(parsed.d, false);
  });
});
