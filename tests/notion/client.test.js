import { describe, it, mock, beforeEach } from 'node:test';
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

describe('Notion Client', () => {
  it('should create a singleton client', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client1 = getNotionClient();
      const client2 = getNotionClient();
      console.log(client1 === client2 ? 'same' : 'different');
    `);
    assert.strictEqual(result.stdout.trim(), 'same');
  });

  it('should have queryDatabase method with pagination support', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client = getNotionClient();
      console.log(typeof client.queryDatabase === 'function' ? 'has queryDatabase' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has queryDatabase');
  });

  it('should have createPage method', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client = getNotionClient();
      console.log(typeof client.createPage === 'function' ? 'has createPage' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has createPage');
  });

  it('should have updatePage method', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client = getNotionClient();
      console.log(typeof client.updatePage === 'function' ? 'has updatePage' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has updatePage');
  });

  it('should have retrievePage method', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client = getNotionClient();
      console.log(typeof client.retrievePage === 'function' ? 'has retrievePage' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has retrievePage');
  });

  it('should have search method', () => {
    const result = runTest(`
      import { getNotionClient } from './src/notion/client.js';
      const client = getNotionClient();
      console.log(typeof client.search === 'function' ? 'has search' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has search');
  });

  it('should export withRetry for retry logic', () => {
    const result = runTest(`
      import { withRetry } from './src/notion/client.js';
      console.log(typeof withRetry === 'function' ? 'has withRetry' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has withRetry');
  });

  it('should retry failed operations with exponential backoff', () => {
    const result = runTest(`
      import { withRetry } from './src/notion/client.js';
      let attempts = 0;
      const fn = async () => {
        attempts++;
        if (attempts < 3) throw new Error('fail');
        return 'success';
      };
      const result = await withRetry(fn, 3, 10);
      console.log(result + ':' + attempts);
    `);
    assert.strictEqual(result.stdout.trim(), 'success:3');
  });

  it('should throw after max retries exceeded', () => {
    const result = runTest(`
      import { withRetry } from './src/notion/client.js';
      const fn = async () => { throw new Error('always fail'); };
      try {
        await withRetry(fn, 2, 10);
        console.log('no error');
      } catch (e) {
        console.log('error:' + e.message);
      }
    `);
    assert.ok(result.stdout.includes('error:always fail'));
  });

  it('should handle rate limit errors (429) with proper backoff', () => {
    const result = runTest(`
      import { withRetry } from './src/notion/client.js';
      let calls = 0;
      const fn = async () => {
        calls++;
        if (calls < 2) {
          const err = new Error('rate limited');
          err.code = 429;
          err.headers = {};
          throw err;
        }
        return 'ok';
      };
      const result = await withRetry(fn, 3, 10);
      console.log(result + ':' + calls);
    `);
    assert.strictEqual(result.stdout.trim(), 'ok:2');
  });
});
