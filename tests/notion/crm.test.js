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

describe('CRM Service', () => {
  it('should export findCustomerByPhone function', () => {
    const result = runTest(`
      import { findCustomerByPhone } from './src/notion/crm.js';
      console.log(typeof findCustomerByPhone === 'function' ? 'has findCustomerByPhone' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has findCustomerByPhone');
  });

  it('should export createCustomer function', () => {
    const result = runTest(`
      import { createCustomer } from './src/notion/crm.js';
      console.log(typeof createCustomer === 'function' ? 'has createCustomer' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has createCustomer');
  });

  it('should export updateCustomer function', () => {
    const result = runTest(`
      import { updateCustomer } from './src/notion/crm.js';
      console.log(typeof updateCustomer === 'function' ? 'has updateCustomer' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has updateCustomer');
  });

  it('should export addInteraction function', () => {
    const result = runTest(`
      import { addInteraction } from './src/notion/crm.js';
      console.log(typeof addInteraction === 'function' ? 'has addInteraction' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has addInteraction');
  });

  it('should export updateDealStage function', () => {
    const result = runTest(`
      import { updateDealStage } from './src/notion/crm.js';
      console.log(typeof updateDealStage === 'function' ? 'has updateDealStage' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has updateDealStage');
  });

  it('should export getCustomerHistory function', () => {
    const result = runTest(`
      import { getCustomerHistory } from './src/notion/crm.js';
      console.log(typeof getCustomerHistory === 'function' ? 'has getCustomerHistory' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'has getCustomerHistory');
  });

  it('should export crmService singleton', () => {
    const result = runTest(`
      import { crmService } from './src/notion/crm.js';
      console.log(crmService ? 'exists' : 'missing');
    `);
    assert.strictEqual(result.stdout.trim(), 'exists');
  });

  it('should normalize phone numbers by stripping non-digits', () => {
    const result = runTest(`
      import { normalizePhone } from './src/notion/crm.js';
      console.log(normalizePhone('+972-50-123-4567'));
    `);
    assert.strictEqual(result.stdout.trim(), '972501234567');
  });

  it('should normalize phone numbers with spaces', () => {
    const result = runTest(`
      import { normalizePhone } from './src/notion/crm.js';
      console.log(normalizePhone('+972 50 123 4567'));
    `);
    assert.strictEqual(result.stdout.trim(), '972501234567');
  });

  it('should normalize phone numbers with parentheses', () => {
    const result = runTest(`
      import { normalizePhone } from './src/notion/crm.js';
      console.log(normalizePhone('(972) 50-123-4567'));
    `);
    assert.strictEqual(result.stdout.trim(), '972501234567');
  });

  it('should validate deal stages', () => {
    const result = runTest(`
      import { DEAL_STAGES } from './src/notion/crm.js';
      console.log(JSON.stringify(DEAL_STAGES));
    `);
    const stages = JSON.parse(result.stdout.trim());
    assert.ok(stages.includes('lead'));
    assert.ok(stages.includes('interested'));
    assert.ok(stages.includes('negotiating'));
    assert.ok(stages.includes('closed'));
    assert.ok(stages.includes('follow-up'));
  });

  it('should throw error for invalid deal stage', () => {
    const result = runTest(`
      import { validateDealStage } from './src/notion/crm.js';
      try {
        validateDealStage('invalid-stage');
        console.log('no error');
      } catch (e) {
        console.log('error:' + e.message);
      }
    `);
    assert.ok(result.stdout.includes('error:'));
  });

  it('should accept valid deal stages', () => {
    const result = runTest(`
      import { validateDealStage } from './src/notion/crm.js';
      try {
        validateDealStage('lead');
        validateDealStage('interested');
        validateDealStage('negotiating');
        validateDealStage('closed');
        validateDealStage('follow-up');
        console.log('all valid');
      } catch (e) {
        console.log('error:' + e.message);
      }
    `);
    assert.strictEqual(result.stdout.trim(), 'all valid');
  });

  it('should parse CRM customer page correctly', () => {
    const result = runTest(`
      import { parseCustomer } from './src/notion/crm.js';
      const mockPage = {
        id: 'customer-1',
        properties: {
          Name: { title: [{ plain_text: 'John Doe' }] },
          Phone: { phone_number: '+972501234567' },
          Language: { select: { name: 'HE' } },
          Status: { select: { name: 'lead' } },
          'Total Spent': { number: 500 },
          'Last Contact': { date: { start: '2024-01-01' } },
          Notes: { rich_text: [{ plain_text: 'Test note' }] },
          Interactions: { relation: [{ id: 'interaction-1' }] },
        }
      };
      const customer = parseCustomer(mockPage);
      console.log(JSON.stringify(customer));
    `);
    const customer = JSON.parse(result.stdout.trim());
    assert.strictEqual(customer.id, 'customer-1');
    assert.strictEqual(customer.name, 'John Doe');
    assert.strictEqual(customer.phone, '+972501234567');
    assert.strictEqual(customer.language, 'HE');
    assert.strictEqual(customer.status, 'lead');
    assert.strictEqual(customer.totalSpent, 500);
    assert.strictEqual(customer.notes, 'Test note');
  });

  it('should parse interaction page correctly', () => {
    const result = runTest(`
      import { parseInteraction } from './src/notion/crm.js';
      const mockPage = {
        id: 'interaction-1',
        properties: {
          Name: { title: [{ plain_text: 'Customer Inquiry' }] },
          Type: { select: { name: 'message' } },
          Date: { date: { start: '2024-01-01T10:00:00.000Z' } },
          Notes: { rich_text: [{ plain_text: 'Customer asked about products' }] },
          Customer: { relation: [{ id: 'customer-1' }] },
        }
      };
      const interaction = parseInteraction(mockPage);
      console.log(JSON.stringify(interaction));
    `);
    const interaction = JSON.parse(result.stdout.trim());
    assert.strictEqual(interaction.id, 'interaction-1');
    assert.strictEqual(interaction.customerId, 'customer-1');
    assert.strictEqual(interaction.type, 'message');
  });
});
