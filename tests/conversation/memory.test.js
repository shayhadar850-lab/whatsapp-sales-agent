import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, rmSync } from 'fs';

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
    timeout: 30000,
  });
  return {
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
    status: result.status,
  };
}

describe('Memory', () => {
  const testPhone = '9999999999';

  afterEach(() => {
    const memoryDir = join(projectRoot, 'data', 'memory');
    if (existsSync(memoryDir)) {
      const testFile = join(memoryDir, `${testPhone}.json`);
      if (existsSync(testFile)) rmSync(testFile, { force: true });
    }
  });

  describe('Memory class', () => {
    it('should create Memory instance with default TTL', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory();
        console.log(m.ttlMs);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1800000');
    });

    it('should create Memory instance with custom TTL', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        console.log(m.ttlMs);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '60000');
    });
  });

  describe('set and get', () => {
    it('should set and get memory data', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        await m.set('${testPhone}', { name: 'Test', state: 'idle' });
        const data = await m.get('${testPhone}');
        console.log(data.name + '|' + data.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'Test|idle');
    });

    it('should return null for non-existent phone', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        const data = await m.get('nonexistent');
        console.log(data === null ? 'null' : 'not-null');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'null');
    });

    it('should cache data in memory', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        await m.set('${testPhone}', { name: 'Test' });
        const cached = m.cache.has('${testPhone}');
        console.log(cached ? 'cached' : 'not-cached');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'cached');
    });
  });

  describe('update', () => {
    it('should update existing memory', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        await m.set('${testPhone}', { name: 'Test', state: 'idle' });
        await m.update('${testPhone}', { state: 'browsing' });
        const data = await m.get('${testPhone}');
        console.log(data.name + '|' + data.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'Test|browsing');
    });

    it('should create new memory when updating non-existent', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        await m.update('${testPhone}', { name: 'New' });
        const data = await m.get('${testPhone}');
        console.log(data.name);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'New');
    });
  });

  describe('clear', () => {
    it('should clear memory from cache and file', () => {
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(60000);
        await m.set('${testPhone}', { name: 'Test' });
        await m.clear('${testPhone}');
        const data = await m.get('${testPhone}');
        console.log(data === null ? 'cleared' : 'not-cleared');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'cleared');
    });
  });

  describe('TTL expiry', () => {
    it('should return null for expired data', () => {
      const ttlPhone = 'ttl-test-' + Date.now();
      const result = runTest(`
        import { Memory } from './src/conversation/memory.js';
        const m = new Memory(50);
        await m.set('${ttlPhone}', { name: 'Expired' });
        await new Promise(r => setTimeout(r, 300));
        const data = await m.get('${ttlPhone}');
        console.log(data === null ? 'expired' : 'not-expired');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'expired');
    });
  });

  describe('Module exports', () => {
    it('should export memory singleton', () => {
      const result = runTest(`
        import { memory } from './src/conversation/memory.js';
        console.log(typeof memory.get === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export getMemory function', () => {
      const result = runTest(`
        import { getMemory } from './src/conversation/memory.js';
        console.log(typeof getMemory === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export setMemory function', () => {
      const result = runTest(`
        import { setMemory } from './src/conversation/memory.js';
        console.log(typeof setMemory === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export updateMemory function', () => {
      const result = runTest(`
        import { updateMemory } from './src/conversation/memory.js';
        console.log(typeof updateMemory === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export clearMemory function', () => {
      const result = runTest(`
        import { clearMemory } from './src/conversation/memory.js';
        console.log(typeof clearMemory === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });
  });
});
