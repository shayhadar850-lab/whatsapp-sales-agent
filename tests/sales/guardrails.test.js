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
    timeout: 30000,
  });
  return {
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
    status: result.status,
  };
}

describe('Guardrails', () => {
  describe('check', () => {
    it('should allow normal messages', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.check('Hello, I want to buy something');
        console.log(r.allowed ? 'allowed' : 'blocked');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'allowed');
    });

    it('should block messages with blocked words', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.check('This is spam');
        console.log(r.allowed ? 'allowed' : 'blocked');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'blocked');
    });

    it('should block overly long messages', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.check('A'.repeat(3000));
        console.log(r.allowed ? 'allowed' : 'blocked');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'blocked');
    });

    it('should block null messages', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.check(null);
        console.log(r.allowed ? 'allowed' : 'blocked');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'blocked');
    });
  });

  describe('sanitizeInput', () => {
    it('should trim and clean input', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.sanitizeInput('  <hello>  ');
        console.log(r);
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'hello');
    });

    it('should return empty string for non-string input', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.sanitizeInput(123);
        console.log(r === '' ? 'empty' : 'not-empty');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'empty');
    });

    it('should truncate to max length', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.sanitizeInput('A'.repeat(3000));
        console.log(r.length <= 2000 ? 'truncated' : 'not-truncated');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'truncated');
    });
  });

  describe('checkPriceDiscount', () => {
    it('should allow reasonable discount', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPriceDiscount(100, 80);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'valid');
    });

    it('should reject excessive discount', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPriceDiscount(100, 40);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });

    it('should allow same price', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPriceDiscount(100, 100);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'valid');
    });
  });

  describe('checkPaymentAmount', () => {
    it('should allow reasonable amount', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPaymentAmount(500);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'valid');
    });

    it('should reject negative amount', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPaymentAmount(-100);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });

    it('should reject excessive amount', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        const r = guardrails.checkPaymentAmount(200000);
        console.log(r.valid ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });
  });

  describe('Module exports', () => {
    it('should export guardrails singleton', () => {
      const result = runTest(`
        import { guardrails } from './src/sales/guardrails.js';
        console.log(typeof guardrails.check === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export checkMessage function', () => {
      const result = runTest(`
        import { checkMessage } from './src/sales/guardrails.js';
        console.log(typeof checkMessage === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export validatePrice function', () => {
      const result = runTest(`
        import { validatePrice } from './src/sales/guardrails.js';
        console.log(typeof validatePrice === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });

    it('should export validateDiscount function', () => {
      const result = runTest(`
        import { validateDiscount } from './src/sales/guardrails.js';
        console.log(typeof validateDiscount === 'function' ? 'ok' : 'fail');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'ok');
    });
  });
});
