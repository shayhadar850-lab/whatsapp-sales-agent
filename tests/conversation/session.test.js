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

describe('Session', () => {
  describe('Session class', () => {
    it('should create a session with phone number', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        console.log(s.phone);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });

    it('should initialize with default state', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        console.log(s.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'idle');
    });

    it('should initialize with default language HE', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        console.log(s.language);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'HE');
    });

    it('should initialize with empty history', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        console.log(s.history.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '0');
    });

    it('should initialize with empty cart', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        console.log(s.cart.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '0');
    });
  });

  describe('updateState', () => {
    it('should update state to valid state', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.updateState('browsing');
        console.log(s.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'browsing');
    });

    it('should throw error for invalid state', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        try {
          s.updateState('invalid_state');
          console.log('no-error');
        } catch (e) {
          console.log('error');
        }
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'error');
    });

    it('should update timestamp on state change', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        const oldTime = s.updatedAt;
        await new Promise(r => setTimeout(r, 10));
        s.updateState('browsing');
        console.log(s.updatedAt > oldTime ? 'updated' : 'not-updated');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'updated');
    });
  });

  describe('addToHistory', () => {
    it('should add message to history', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToHistory('customer', 'Hello');
        console.log(s.history.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1');
    });

    it('should store message with role, content, and timestamp', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToHistory('customer', 'Hello', 'greeting');
        console.log(JSON.stringify(s.history[0]));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const entry = JSON.parse(result.stdout.trim());
      assert.strictEqual(entry.role, 'customer');
      assert.strictEqual(entry.content, 'Hello');
      assert.strictEqual(entry.intent, 'greeting');
    });

    it('should limit history to MAX_HISTORY', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        for (let i = 0; i < 25; i++) {
          s.addToHistory('customer', 'msg ' + i);
        }
        console.log(s.history.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '20');
    });
  });

  describe('setCustomer', () => {
    it('should set customer data', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.setCustomer({ id: 'cust-1', name: 'John', language: 'EN' });
        console.log(s.customerId + '|' + s.customerName + '|' + s.language);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'cust-1|John|EN');
    });
  });

  describe('Cart operations', () => {
    it('should add product to cart', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 }, 2);
        console.log(JSON.stringify(s.cart[0]));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const item = JSON.parse(result.stdout.trim());
      assert.strictEqual(item.id, 'p1');
      assert.strictEqual(item.quantity, 2);
    });

    it('should increase quantity for existing product', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 }, 2);
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 }, 3);
        console.log(s.cart[0].quantity);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '5');
    });

    it('should remove product from cart', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 });
        s.removeFromCart('p1');
        console.log(s.cart.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '0');
    });

    it('should clear cart', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 });
        s.addToCart({ id: 'p2', name: 'Product 2', price: 200 });
        s.clearCart();
        console.log(s.cart.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '0');
    });

    it('should calculate cart total', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 }, 2);
        s.addToCart({ id: 'p2', name: 'Product 2', price: 50 }, 1);
        console.log(s.getCartTotal());
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '250');
    });
  });

  describe('getRecentHistory', () => {
    it('should return last N messages', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        for (let i = 0; i < 10; i++) {
          s.addToHistory('customer', 'msg ' + i);
        }
        const recent = s.getRecentHistory(3);
        console.log(recent.length + '|' + recent[0].content);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '3|msg 7');
    });
  });

  describe('Serialization', () => {
    it('should serialize session to JSON', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 });
        const json = s.toJSON();
        console.log(json.phone);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });

    it('should deserialize session from JSON', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.updateState('browsing');
        s.addToCart({ id: 'p1', name: 'Product 1', price: 100 });
        const json = s.toJSON();
        const restored = Session.fromJSON(json);
        console.log(restored.phone + '|' + restored.state + '|' + restored.cart.length);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890|browsing|1');
    });

    it('should handle deserialize with empty data', () => {
      const result = runTest(`
        import { Session } from './src/conversation/session.js';
        const s = new Session('1234567890');
        const restored = Session.fromJSON({ phone: '9999999999' });
        console.log(restored.phone + '|' + restored.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '9999999999|idle');
    });
  });

  describe('Helper functions', () => {
    it('should create session via createSession', () => {
      const result = runTest(`
        import { createSession } from './src/conversation/session.js';
        const s = createSession('1234567890');
        console.log(s.phone);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });

    it('should serialize via serializeSession', () => {
      const result = runTest(`
        import { Session, serializeSession } from './src/conversation/session.js';
        const s = new Session('1234567890');
        const json = serializeSession(s);
        const parsed = JSON.parse(json);
        console.log(parsed.phone);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });

    it('should deserialize via deserializeSession', () => {
      const result = runTest(`
        import { Session, serializeSession, deserializeSession } from './src/conversation/session.js';
        const s = new Session('1234567890');
        s.updateState('browsing');
        const json = serializeSession(s);
        const restored = deserializeSession('1234567890', json);
        console.log(restored.state);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'browsing');
    });

    it('should create new session on invalid JSON', () => {
      const result = runTest(`
        import { deserializeSession } from './src/conversation/session.js';
        const s = deserializeSession('1234567890', 'invalid json');
        console.log(s.phone);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), '1234567890');
    });
  });
});
