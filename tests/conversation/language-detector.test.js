import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, rmSync, mkdirSync } from 'fs';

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

describe('Language Detector', () => {
  describe('detectLanguage', () => {
    it('should detect Hebrew text', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('שלום, מה שלומך?'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'HE');
    });

    it('should detect English text', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('Hello, how are you?'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'EN');
    });

    it('should detect Arabic text', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('مرحبا، كيف حالك؟'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'AR');
    });

    it('should return EN for empty text', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage(''));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'EN');
    });

    it('should return EN for null text', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage(null));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'EN');
    });

    it('should return EN for whitespace only', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('   '));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'EN');
    });

    it('should prefer Hebrew when Hebrew characters are present', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('Hello שלום'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'HE');
    });

    it('should prefer Arabic when Arabic characters are present', () => {
      const result = runTest(`
        import { detectLanguage } from './src/ai/language-detector.js';
        console.log(detectLanguage('Hello مرحبا'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'AR');
    });
  });

  describe('isRTL', () => {
    it('should return true for Arabic', () => {
      const result = runTest(`
        import { isRTL } from './src/ai/language-detector.js';
        console.log(isRTL('AR'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'true');
    });

    it('should return false for Hebrew', () => {
      const result = runTest(`
        import { isRTL } from './src/ai/language-detector.js';
        console.log(isRTL('HE'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'false');
    });

    it('should return false for English', () => {
      const result = runTest(`
        import { isRTL } from './src/ai/language-detector.js';
        console.log(isRTL('EN'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'false');
    });
  });

  describe('getLanguageName', () => {
    it('should return Hebrew for HE', () => {
      const result = runTest(`
        import { getLanguageName } from './src/ai/language-detector.js';
        console.log(getLanguageName('HE'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'Hebrew');
    });

    it('should return Arabic for AR', () => {
      const result = runTest(`
        import { getLanguageName } from './src/ai/language-detector.js';
        console.log(getLanguageName('AR'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'Arabic');
    });

    it('should return English for EN', () => {
      const result = runTest(`
        import { getLanguageName } from './src/ai/language-detector.js';
        console.log(getLanguageName('EN'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'English');
    });

    it('should return English for unknown language', () => {
      const result = runTest(`
        import { getLanguageName } from './src/ai/language-detector.js';
        console.log(getLanguageName('XX'));
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'English');
    });
  });
});
