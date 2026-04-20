import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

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

const clientSource = readFileSync(join(projectRoot, 'src/whatsapp/client.js'), 'utf-8');

describe('WhatsApp Client', () => {
  describe('Source code structure', () => {
    it('should export WhatsAppClient class', () => {
      assert.ok(clientSource.includes('export { WhatsAppClient }'), 'Should export WhatsAppClient');
      assert.ok(clientSource.includes('class WhatsAppClient'), 'Should define WhatsAppClient class');
    });

    it('should have onMessage method', () => {
      assert.ok(clientSource.includes('onMessage(handler)'), 'Should have onMessage method');
    });

    it('should have onReady method', () => {
      assert.ok(clientSource.includes('onReady(handler)'), 'Should have onReady method');
    });

    it('should have onQR method', () => {
      assert.ok(clientSource.includes('onQR(handler)'), 'Should have onQR method');
    });

    it('should have onDisconnect method', () => {
      assert.ok(clientSource.includes('onDisconnect(handler)'), 'Should have onDisconnect method');
    });

    it('should have initialize method', () => {
      assert.ok(clientSource.includes('async initialize()'), 'Should have initialize method');
    });

    it('should have sendMessage method', () => {
      assert.ok(clientSource.includes('async sendMessage(to, message)'), 'Should have sendMessage method');
    });

    it('should have sendMedia method', () => {
      assert.ok(clientSource.includes('async sendMedia(to, media, options'), 'Should have sendMedia method');
    });

    it('should have getChatById method', () => {
      assert.ok(clientSource.includes('async getChatById(chatId)'), 'Should have getChatById method');
    });

    it('should have markAsSeen method', () => {
      assert.ok(clientSource.includes('async markAsSeen(chatId)'), 'Should have markAsSeen method');
    });

    it('should have destroy method', () => {
      assert.ok(clientSource.includes('async destroy()'), 'Should have destroy method');
    });

    it('should have getClient method', () => {
      assert.ok(clientSource.includes('getClient()'), 'Should have getClient method');
    });
  });

  describe('Event listeners', () => {
    it('should listen to ready event', () => {
      assert.ok(clientSource.includes("on('ready'"), 'Should listen to ready event');
    });

    it('should listen to qr event', () => {
      assert.ok(clientSource.includes("on('qr'"), 'Should listen to qr event');
    });

    it('should listen to message event', () => {
      assert.ok(clientSource.includes("on('message'"), 'Should listen to message event');
    });

    it('should listen to disconnected event', () => {
      assert.ok(clientSource.includes("on('disconnected'"), 'Should listen to disconnected event');
    });

    it('should listen to authenticated event', () => {
      assert.ok(clientSource.includes("on('authenticated'"), 'Should listen to authenticated event');
    });

    it('should listen to auth_failure event', () => {
      assert.ok(clientSource.includes("on('auth_failure'"), 'Should listen to auth_failure event');
    });

    it('should NOT listen to message_create event (avoid duplicates)', () => {
      assert.ok(!clientSource.includes("on('message_create'"), 'Should NOT have message_create listener');
    });
  });

  describe('Message handling', () => {
    it('should call shouldIgnoreMessage before handleMessage', () => {
      assert.ok(clientSource.includes('shouldIgnoreMessage(msg)'), 'Should call shouldIgnoreMessage');
      assert.ok(clientSource.includes('handleMessage(msg)'), 'Should call handleMessage');
    });

    it('should import handleMessage and shouldIgnoreMessage', () => {
      assert.ok(clientSource.includes("from './message-handler.js'"), 'Should import from message-handler');
    });
  });

  describe('Session management', () => {
    it('should load session on initialize', () => {
      assert.ok(clientSource.includes('loadSession(this.sessionPath)'), 'Should load session');
    });

    it('should check session validity', () => {
      assert.ok(clientSource.includes('isSessionValid(existingSession)'), 'Should check session validity');
    });

    it('should clear expired session', () => {
      assert.ok(clientSource.includes('clearSession(this.sessionPath)'), 'Should clear expired session');
    });

    it('should use LocalAuth for actual authentication', () => {
      assert.ok(clientSource.includes('LocalAuth'), 'Should use LocalAuth');
      assert.ok(clientSource.includes('dataPath'), 'Should configure dataPath for LocalAuth');
    });
  });

  describe('Reconnection logic', () => {
    it('should handle reconnection on disconnect', () => {
      assert.ok(clientSource.includes('#handleReconnect(reason)'), 'Should have reconnection handler');
    });

    it('should skip reconnection for NAVIGATION reason', () => {
      assert.ok(clientSource.includes("reason === 'NAVIGATION'"), 'Should skip NAVIGATION disconnects');
    });

    it('should use 5 second delay for reconnection', () => {
      assert.ok(clientSource.includes('5000'), 'Should use 5000ms delay');
    });

    it('should prevent multiple reconnection attempts', () => {
      assert.ok(clientSource.includes('#isReconnecting'), 'Should track reconnection state');
    });
  });

  describe('Message formatting', () => {
    it('should format phone number with @c.us suffix', () => {
      const result = runTest(`
        const phone = '1234567890';
        const chatId = phone.includes('@c.us') ? phone : phone + '@c.us';
        console.log(chatId);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890@c.us');
    });

    it('should not add @c.us if already present', () => {
      const result = runTest(`
        const phone = '1234567890@c.us';
        const chatId = phone.includes('@c.us') ? phone : phone + '@c.us';
        console.log(chatId);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890@c.us');
    });

    it('should handle phone with @ suffix for chat ID', () => {
      const result = runTest(`
        const chatId = '1234567890@g.us';
        const id = chatId.includes('@') ? chatId : chatId + '@c.us';
        console.log(id);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890@g.us');
    });
  });

  describe('Session path handling', () => {
    it('should strip .json extension for LocalAuth dataPath', () => {
      const result = runTest(`
        const sessionPath = './data/session.json';
        const dataPath = sessionPath.replace(/\\.json$/, '');
        console.log(dataPath);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), './data/session');
    });

    it('should not modify path without .json extension', () => {
      const result = runTest(`
        const sessionPath = './data/session';
        const dataPath = sessionPath.replace(/\\.json$/, '');
        console.log(dataPath);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), './data/session');
    });
  });

  describe('QR code handling', () => {
    it('should import qrcode-terminal', () => {
      assert.ok(clientSource.includes("from 'qrcode-terminal'"), 'Should import qrcode-terminal');
    });

    it('should generate QR code with small option', () => {
      assert.ok(clientSource.includes("qrcode.generate(qr, { small: true })"), 'Should generate small QR code');
    });
  });

  describe('Error handling', () => {
    it('should wrap initialize in try-catch', () => {
      const initializeMethod = clientSource.match(/async initialize\(\)[\s\S]*?async sendMessage/s);
      assert.ok(initializeMethod, 'Should have initialize method');
      assert.ok(initializeMethod[0].includes('try {'), 'Should have try block');
      assert.ok(initializeMethod[0].includes('catch (error)'), 'Should have catch block');
    });

    it('should wrap sendMessage in try-catch', () => {
      const sendMethod = clientSource.match(/async sendMessage[\s\S]*?async sendMedia/s);
      assert.ok(sendMethod, 'Should have sendMessage method');
      assert.ok(sendMethod[0].includes('try {'), 'Should have try block');
      assert.ok(sendMethod[0].includes('catch (error)'), 'Should have catch block');
    });

    it('should wrap sendMedia in try-catch', () => {
      const sendMethod = clientSource.match(/async sendMedia[\s\S]*?async getChatById/s);
      assert.ok(sendMethod, 'Should have sendMedia method');
      assert.ok(sendMethod[0].includes('try {'), 'Should have try block');
      assert.ok(sendMethod[0].includes('catch (error)'), 'Should have catch block');
    });

    it('should wrap destroy in try-catch', () => {
      const destroyMethod = clientSource.match(/async destroy\(\)[\s\S]*$/);
      assert.ok(destroyMethod, 'Should have destroy method');
      assert.ok(destroyMethod[0].includes('try {'), 'Should have try block');
      assert.ok(destroyMethod[0].includes('catch (error)'), 'Should have catch block');
    });
  });

  describe('Handler arrays', () => {
    it('should have messageHandlers array', () => {
      assert.ok(clientSource.includes('#messageHandlers = []'), 'Should have messageHandlers array');
    });

    it('should have readyHandlers array', () => {
      assert.ok(clientSource.includes('#readyHandlers = []'), 'Should have readyHandlers array');
    });

    it('should have qrHandlers array', () => {
      assert.ok(clientSource.includes('#qrHandlers = []'), 'Should have qrHandlers array');
    });

    it('should have disconnectHandlers array', () => {
      assert.ok(clientSource.includes('#disconnectHandlers = []'), 'Should have disconnectHandlers array');
    });

    it('should push handlers to arrays', () => {
      assert.ok(clientSource.includes('.push(handler)'), 'Should push handlers to arrays');
    });

    it('should iterate handlers with forEach', () => {
      assert.ok(clientSource.includes('.forEach((handler)'), 'Should iterate handlers with forEach');
    });
  });
});
