import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, rmSync, readFileSync, mkdirSync } from 'fs';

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

describe('Message Handler', () => {
  describe('handleMessage function', () => {
    it('should parse text messages and return structured object', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: 'Hello, I want to buy something',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.from, '972501234567');
      assert.strictEqual(parsed.body, 'Hello, I want to buy something');
      assert.strictEqual(parsed.type, 'text');
      assert.strictEqual(parsed.timestamp, 1234567890);
      assert.strictEqual(parsed.isGroupMsg, false);
    });

    it('should extract phone number from sender ID', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: 'test',
          type: 'chat',
          timestamp: 1,
          isGroupMsg: false,
        };
        const parsed = handleMessage(mockMsg);
        console.log(parsed.from);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });

    it('should map chat type to text', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: 'test',
          type: 'chat',
          timestamp: 1,
          isGroupMsg: false,
        };
        const parsed = handleMessage(mockMsg);
        console.log(parsed.type);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'text');
    });

    it('should handle image messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: 'Check this out',
          type: 'image',
          timestamp: 1234567890,
          isGroupMsg: false,
          hasMedia: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'image');
      assert.strictEqual(parsed.hasMedia, true);
    });

    it('should handle video messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'video',
          timestamp: 1234567890,
          isGroupMsg: false,
          hasMedia: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'video');
    });

    it('should handle audio messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'audio',
          timestamp: 1234567890,
          isGroupMsg: false,
          hasMedia: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'audio');
    });

    it('should handle document messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'document',
          timestamp: 1234567890,
          isGroupMsg: false,
          hasMedia: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'document');
    });

    it('should handle sticker messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'sticker',
          timestamp: 1234567890,
          isGroupMsg: false,
          isSticker: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'sticker');
    });

    it('should handle location messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'location',
          timestamp: 1234567890,
          isGroupMsg: false,
          latitude: 32.0853,
          longitude: 34.7818,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'location');
      assert.strictEqual(parsed.latitude, 32.0853);
      assert.strictEqual(parsed.longitude, 34.7818);
    });

    it('should handle contact messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '1234567890@c.us',
          body: '',
          type: 'vcard',
          timestamp: 1234567890,
          isGroupMsg: false,
          vcards: [{ name: 'John' }],
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.type, 'vcard');
    });

    it('should handle group messages', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@g.us',
          body: 'Hello group',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: true,
          fromMe: false,
          author: '972501234567@c.us',
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.isGroupMsg, true);
      assert.strictEqual(parsed.from, '972501234567');
    });

    it('should handle messages fromMe flag', () => {
      const result = runTest(`
        import { handleMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: 'My message',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
          fromMe: true,
        };
        const parsed = handleMessage(mockMsg);
        console.log(JSON.stringify(parsed));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const parsed = JSON.parse(result.stdout.trim());
      assert.strictEqual(parsed.fromMe, true);
    });
  });

  describe('shouldIgnoreMessage function', () => {
    it('should return true for system messages (type: control)', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: '',
          type: 'control',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return true for status messages', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: 'status@broadcast',
          body: '',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return true for broadcast messages', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: 'g.us',
          body: '',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return true for messages from self (fromMe)', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: 'My own message',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
          fromMe: true,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return true for revoked messages', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: '',
          type: 'revoked',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return false for normal text messages', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: 'Hello',
          type: 'chat',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'false');
    });

    it('should return false for image messages with caption', () => {
      const result = runTest(`
        import { shouldIgnoreMessage } from './src/whatsapp/message-handler.js';
        const mockMsg = {
          from: '972501234567@c.us',
          body: 'Look at this',
          type: 'image',
          timestamp: 1234567890,
          isGroupMsg: false,
        };
        console.log(shouldIgnoreMessage(mockMsg));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'false');
    });
  });
});
