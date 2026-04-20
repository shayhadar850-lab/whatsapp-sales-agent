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

describe('AI Prompts', () => {
  describe('INTENTS', () => {
    it('should define all intent constants', () => {
      const result = runTest(`
        import { INTENTS } from './src/ai/prompts.js';
        console.log(Object.keys(INTENTS).sort().join(','));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'COMPLAINT,GOODBYE,GREETING,ORDER,OTHER,PRICING,PRODUCT_INQUIRY,QUESTION');
    });
  });

  describe('SALES_STATES', () => {
    it('should define all sales state constants', () => {
      const result = runTest(`
        import { SALES_STATES } from './src/ai/prompts.js';
        console.log(Object.keys(SALES_STATES).sort().join(','));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'BROWSING,CHECKOUT,IDLE,INQUIRING,NEGOTIATING,PAYMENT');
    });
  });

  describe('buildSalesPrompt', () => {
    it('should build prompt with Hebrew language', () => {
      const result = runTest(`
        import { buildSalesPrompt } from './src/ai/prompts.js';
        const prompt = buildSalesPrompt({ language: 'HE', customerName: 'John', intent: 'greeting' });
        console.log(prompt.includes('בעברית') ? 'hebrew' : 'not-hebrew');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'hebrew');
    });

    it('should build prompt with English language', () => {
      const result = runTest(`
        import { buildSalesPrompt } from './src/ai/prompts.js';
        const prompt = buildSalesPrompt({ language: 'EN', customerName: 'John', intent: 'greeting' });
        console.log(prompt.includes('English') ? 'english' : 'not-english');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'english');
    });

    it('should include product list in prompt', () => {
      const result = runTest(`
        import { buildSalesPrompt } from './src/ai/prompts.js';
        const prompt = buildSalesPrompt({
          language: 'EN',
          availableProducts: [{ name: 'Test Product', price: 100, stock: 5 }],
        });
        console.log(prompt.includes('Test Product') ? 'has-product' : 'no-product');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'has-product');
    });

    it('should include conversation history in prompt', () => {
      const result = runTest(`
        import { buildSalesPrompt } from './src/ai/prompts.js';
        const prompt = buildSalesPrompt({
          language: 'EN',
          conversationHistory: [{ role: 'customer', content: 'Hello' }],
        });
        console.log(prompt.includes('Hello') ? 'has-history' : 'no-history');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'has-history');
    });
  });

  describe('buildCheckoutPrompt', () => {
    it('should build Hebrew checkout prompt', () => {
      const result = runTest(`
        import { buildCheckoutPrompt } from './src/ai/prompts.js';
        const prompt = buildCheckoutPrompt({
          language: 'HE',
          customerName: 'John',
          product: { name: 'Test', price: 100 },
          quantity: 1,
          finalPrice: 100,
        });
        console.log(prompt.includes('לקוח') ? 'hebrew' : 'not-hebrew');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'hebrew');
    });

    it('should build English checkout prompt', () => {
      const result = runTest(`
        import { buildCheckoutPrompt } from './src/ai/prompts.js';
        const prompt = buildCheckoutPrompt({
          language: 'EN',
          customerName: 'John',
          product: { name: 'Test', price: 100 },
          quantity: 1,
          finalPrice: 100,
        });
        console.log(prompt.includes('Customer') ? 'english' : 'not-english');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'english');
    });
  });

  describe('buildUpsellPrompt', () => {
    it('should build Hebrew upsell prompt', () => {
      const result = runTest(`
        import { buildUpsellPrompt } from './src/ai/prompts.js';
        const prompt = buildUpsellPrompt({
          language: 'HE',
          currentProduct: { name: 'Test', price: 100 },
          relatedProducts: [{ name: 'Related', price: 50 }],
        });
        console.log(prompt.includes('מוצר') ? 'hebrew' : 'not-hebrew');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'hebrew');
    });

    it('should build English upsell prompt', () => {
      const result = runTest(`
        import { buildUpsellPrompt } from './src/ai/prompts.js';
        const prompt = buildUpsellPrompt({
          language: 'EN',
          currentProduct: { name: 'Test', price: 100 },
          relatedProducts: [{ name: 'Related', price: 50 }],
        });
        console.log(prompt.includes('product') ? 'english' : 'not-english');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'english');
    });
  });
});
