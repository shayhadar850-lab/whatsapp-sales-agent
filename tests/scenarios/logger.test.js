import { describe, it } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync, rmSync, existsSync } from 'fs';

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

describe('Logger Module', () => {
  it('should output messages to console', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.info('test message');
    `, { LOG_LEVEL: 'debug' });
    assert.ok(result.stdout.includes('[INFO]'), `Expected [INFO] in output: ${result.stdout}`);
    assert.ok(result.stdout.includes('test message'), `Expected message in output: ${result.stdout}`);
  });

  it('should respect log level - info level should not show debug', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.debug('debug message');
      logger.info('info message');
    `, { LOG_LEVEL: 'info' });
    assert.ok(!result.stdout.includes('debug message'), 'Debug should not appear at info level');
    assert.ok(result.stdout.includes('info message'), 'Info should appear');
  });

  it('should respect log level - warn level should not show info or debug', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');
    `, { LOG_LEVEL: 'warn' });
    const output = result.stdout + result.stderr;
    assert.ok(!output.includes('debug message'), 'Debug should not appear at warn level');
    assert.ok(!output.includes('info message'), 'Info should not appear at warn level');
    assert.ok(output.includes('warn message'), 'Warn should appear');
    assert.ok(output.includes('error message'), 'Error should appear');
  });

  it('should respect log level - error level should only show errors', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');
    `, { LOG_LEVEL: 'error' });
    const output = result.stdout + result.stderr;
    assert.ok(!output.includes('debug message'));
    assert.ok(!output.includes('info message'));
    assert.ok(!output.includes('warn message'));
    assert.ok(output.includes('error message'));
  });

  it('should include timestamp in output', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.info('timestamp test');
    `, { LOG_LEVEL: 'debug' });
    assert.ok(
      /\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z\]/.test(result.stdout),
      `Expected timestamp in output: ${result.stdout}`
    );
  });

  it('should write to log file when configured', () => {
    const logFile = join(projectRoot, 'data', 'logs', 'agent.log');
    if (existsSync(logFile)) rmSync(logFile);

    runTest(`
      import { logger } from './src/utils/logger.js';
      logger.info('file test message');
    `, { LOG_LEVEL: 'debug' });

    assert.ok(existsSync(logFile), 'Log file should exist');
    const content = readFileSync(logFile, 'utf-8');
    assert.ok(content.includes('file test message'), `Log file should contain message: ${content}`);

    rmSync(logFile);
  });

  it('should handle object arguments by stringifying them', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.info({ key: 'value', num: 42 });
    `, { LOG_LEVEL: 'debug' });
    assert.ok(result.stdout.includes('key'), `Object keys should be in output: ${result.stdout}`);
    assert.ok(result.stdout.includes('value'), `Object values should be in output: ${result.stdout}`);
  });

  it('should support setLevel method', () => {
    const result = runTest(`
      import { logger } from './src/utils/logger.js';
      logger.setLevel('debug');
      logger.debug('after setLevel');
    `, { LOG_LEVEL: 'info' });
    assert.ok(result.stdout.includes('after setLevel'), 'Should log after setLevel');
  });
});
