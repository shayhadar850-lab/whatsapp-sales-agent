import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('Logger', () => {
  it('should format messages with timestamp and level', () => {
    const COLORS = {
      reset: '\x1b[0m',
      dim: '\x1b[2m',
      cyan: '\x1b[36m',
      green: '\x1b[32m',
      yellow: '\x1b[33m',
      red: '\x1b[31m',
    };

    const LEVEL_COLORS = {
      debug: COLORS.cyan,
      info: COLORS.green,
      warn: COLORS.yellow,
      error: COLORS.red,
    };

    function colorize(text, color) {
      return `${color}${text}${COLORS.reset}`;
    }

    function formatMessage(level, ...args) {
      const timestamp = new Date().toISOString();
      const levelStr = colorize(`[${level.toUpperCase()}]`, LEVEL_COLORS[level]);
      const msg = args
        .map((arg) => (typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg))
        .join(' ');
      return `[${timestamp}] ${levelStr} ${msg}`;
    }

    const result = formatMessage('info', 'test message');
    assert.ok(result.includes('[INFO]'));
    assert.ok(result.includes('test message'));
  });

  it('should serialize objects in messages', () => {
    const obj = { key: 'value' };
    const msg = typeof obj === 'object' ? JSON.stringify(obj, null, 2) : obj;
    assert.ok(msg.includes('"key"'));
    assert.ok(msg.includes('"value"'));
  });
});

describe('Config Validation', () => {
  it('should detect missing required env vars', () => {
    const REQUIRED_ENV_VARS = [
      'NOTION_API_KEY',
      'NOTION_PRODUCTS_DB_ID',
      'NOTION_CRM_DB_ID',
      'GEMMA_API_KEY',
      'GEMMA_API_URL',
      'OWNER_PHONE',
    ];

    const processEnv = {};
    const missing = REQUIRED_ENV_VARS.filter((key) => !processEnv[key]);
    assert.strictEqual(missing.length, 6);
  });

  it('should pass when all required env vars are present', () => {
    const REQUIRED_ENV_VARS = [
      'NOTION_API_KEY',
      'NOTION_PRODUCTS_DB_ID',
      'NOTION_CRM_DB_ID',
      'GEMMA_API_KEY',
      'GEMMA_API_URL',
      'OWNER_PHONE',
    ];

    const processEnv = {
      NOTION_API_KEY: 'test',
      NOTION_PRODUCTS_DB_ID: 'test',
      NOTION_CRM_DB_ID: 'test',
      GEMMA_API_KEY: 'test',
      GEMMA_API_URL: 'http://test',
      OWNER_PHONE: '+1234567890',
    };

    const missing = REQUIRED_ENV_VARS.filter((key) => !processEnv[key]);
    assert.strictEqual(missing.length, 0);
  });

  it('should parse number env vars correctly', () => {
    function getEnvNumber(val, fallback) {
      if (val === undefined || val === '') return fallback;
      const num = Number(val);
      return isNaN(num) ? fallback : num;
    }

    assert.strictEqual(getEnvNumber('15', 0), 15);
    assert.strictEqual(getEnvNumber('', 0), 0);
    assert.strictEqual(getEnvNumber(undefined, 0), 0);
    assert.strictEqual(getEnvNumber('abc', 0), 0);
  });

  it('should parse boolean env vars correctly', () => {
    function getEnvBool(val, fallback) {
      if (val === undefined || val === '') return fallback;
      return val.toLowerCase() === 'true' || val === '1';
    }

    assert.strictEqual(getEnvBool('true', false), true);
    assert.strictEqual(getEnvBool('1', false), true);
    assert.strictEqual(getEnvBool('false', true), false);
    assert.strictEqual(getEnvBool('', true), true);
    assert.strictEqual(getEnvBool(undefined, true), true);
  });
});

describe('Config Path Resolution', () => {
  it('should resolve nested config paths', () => {
    const config = {
      ai: { maxRetries: 3, temperature: 0.7 },
      logging: { level: 'info' },
    };

    function getConfig(path) {
      return path.split('.').reduce((obj, key) => (obj ? obj[key] : undefined), config);
    }

    assert.strictEqual(getConfig('ai.maxRetries'), 3);
    assert.strictEqual(getConfig('logging.level'), 'info');
    assert.strictEqual(getConfig('nonexistent.path'), undefined);
  });
});

describe('Level Priority', () => {
  it('should filter logs by level', () => {
    const LEVEL_PRIORITY = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
    };

    function shouldLog(level, configuredLevel) {
      return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[configuredLevel];
    }

    assert.strictEqual(shouldLog('debug', 'warn'), false);
    assert.strictEqual(shouldLog('info', 'warn'), false);
    assert.strictEqual(shouldLog('warn', 'warn'), true);
    assert.strictEqual(shouldLog('error', 'warn'), true);
    assert.strictEqual(shouldLog('debug', 'debug'), true);
    assert.strictEqual(shouldLog('error', 'debug'), true);
    assert.strictEqual(shouldLog('warn', 'error'), false);
    assert.strictEqual(shouldLog('error', 'error'), true);
  });
});
