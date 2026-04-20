import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'fs';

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

function runTestWithPath(script, sessionPath, extraEnv = {}) {
  const env = { ...process.env, ...baseEnv, ...extraEnv, TEST_SESSION_PATH: sessionPath };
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

describe('Session Manager', () => {
  const testSessionPath = join(projectRoot, 'data', 'test-session.json');

  beforeEach(() => {
    if (existsSync(testSessionPath)) {
      rmSync(testSessionPath);
    }
  });

  afterEach(() => {
    if (existsSync(testSessionPath)) {
      rmSync(testSessionPath);
    }
  });

  describe('saveSession', () => {
    it('should save session data to file', () => {
      const saveTestPath = join(projectRoot, 'data', 'test-session-save-' + Date.now() + '.json');
      mkdirSync(join(projectRoot, 'data'), { recursive: true });
      const result = runTestWithPath(`
        import { saveSession, loadSession } from './src/whatsapp/session-manager.js';
        const data = { auth: 'test-auth-data', timestamp: Date.now() };
        saveSession(process.env.TEST_SESSION_PATH, data);
        console.log('saved');
      `, saveTestPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.ok(existsSync(saveTestPath), 'Session file should exist');
      const saved = JSON.parse(readFileSync(saveTestPath, 'utf-8'));
      assert.strictEqual(saved.auth, 'test-auth-data');
      if (existsSync(saveTestPath)) rmSync(saveTestPath, { force: true });
    });

    it('should create directory if it does not exist', () => {
      const dirName = 'test-nested-dir-' + Date.now();
      const deepPath = join(projectRoot, 'data', dirName, 'session.json');
      const cleanupPath = join(projectRoot, 'data', dirName);
      const result = runTestWithPath(`
        import { saveSession } from './src/whatsapp/session-manager.js';
        saveSession(process.env.TEST_SESSION_PATH, { auth: 'test' });
        console.log('saved');
      `, deepPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.ok(existsSync(deepPath), `Session file should exist at ${deepPath}`);
      if (existsSync(cleanupPath)) {
        rmSync(cleanupPath, { recursive: true, force: true });
      }
    });

    it('should overwrite existing session', () => {
      const overwritePath = join(projectRoot, 'data', 'test-session-overwrite-' + Date.now() + '.json');
      mkdirSync(join(projectRoot, 'data'), { recursive: true });
      writeFileSync(overwritePath, JSON.stringify({ auth: 'old', timestamp: Date.now() }));

      const result = runTestWithPath(`
        import { saveSession, loadSession } from './src/whatsapp/session-manager.js';
        saveSession(process.env.TEST_SESSION_PATH, { auth: 'new' });
        const data = loadSession(process.env.TEST_SESSION_PATH);
        console.log(JSON.stringify(data));
      `, overwritePath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const saved = JSON.parse(result.stdout.trim());
      assert.strictEqual(saved.auth, 'new');
      if (existsSync(overwritePath)) rmSync(overwritePath, { force: true });
    });
  });

  describe('loadSession', () => {
    it('should load session data from file', () => {
      const loadTestPath = join(projectRoot, 'data', 'test-session-load-' + Date.now() + '.json');
      const sessionData = { auth: 'loaded-auth', timestamp: Date.now() };
      mkdirSync(join(projectRoot, 'data'), { recursive: true });
      writeFileSync(loadTestPath, JSON.stringify(sessionData));

      const result = runTestWithPath(`
        import { loadSession } from './src/whatsapp/session-manager.js';
        const data = loadSession(process.env.TEST_SESSION_PATH);
        console.log(JSON.stringify(data));
      `, loadTestPath, { LOG_LEVEL: 'error' });
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      const loaded = JSON.parse(result.stdout.trim());
      assert.strictEqual(loaded.auth, 'loaded-auth');

      if (existsSync(loadTestPath)) rmSync(loadTestPath, { force: true });
    });

    it('should return null when session file does not exist', () => {
      const nonExistentPath = join(projectRoot, 'data', 'non-existent-session.json');
      const result = runTestWithPath(`
        import { loadSession } from './src/whatsapp/session-manager.js';
        const data = loadSession(process.env.TEST_SESSION_PATH);
        console.log(data === null ? 'null' : 'not-null');
      `, nonExistentPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'null');
    });

    it('should return null when session file is corrupted', () => {
      mkdirSync(join(projectRoot, 'data'), { recursive: true });
      writeFileSync(testSessionPath, 'not valid json{{{');

      const result = runTestWithPath(`
        import { loadSession } from './src/whatsapp/session-manager.js';
        const data = loadSession(process.env.TEST_SESSION_PATH);
        console.log(data === null ? 'null' : 'not-null');
      `, testSessionPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'null');

      if (existsSync(testSessionPath)) rmSync(testSessionPath);
    });
  });

  describe('isSessionValid', () => {
    it('should return true for recent session (within 24 hours)', () => {
      const result = runTest(`
        import { isSessionValid } from './src/whatsapp/session-manager.js';
        const session = { timestamp: Date.now() - 1000 * 60 * 60 };
        console.log(isSessionValid(session) ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'valid');
    });

    it('should return false for expired session (older than 24 hours)', () => {
      const result = runTest(`
        import { isSessionValid } from './src/whatsapp/session-manager.js';
        const session = { timestamp: Date.now() - 1000 * 60 * 60 * 25 };
        console.log(isSessionValid(session) ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });

    it('should return false for session without timestamp', () => {
      const result = runTest(`
        import { isSessionValid } from './src/whatsapp/session-manager.js';
        const session = { auth: 'data' };
        console.log(isSessionValid(session) ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });

    it('should return false for null session', () => {
      const result = runTest(`
        import { isSessionValid } from './src/whatsapp/session-manager.js';
        console.log(isSessionValid(null) ? 'valid' : 'invalid');
      `);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'invalid');
    });
  });

  describe('clearSession', () => {
    it('should delete session file', () => {
      const clearTestPath = join(projectRoot, 'data', 'test-session-clear-' + Date.now() + '.json');
      mkdirSync(join(projectRoot, 'data'), { recursive: true });
      writeFileSync(clearTestPath, JSON.stringify({ auth: 'test' }));

      const result = runTestWithPath(`
        import { clearSession } from './src/whatsapp/session-manager.js';
        clearSession(process.env.TEST_SESSION_PATH);
        console.log('cleared');
      `, clearTestPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.ok(!existsSync(clearTestPath), 'Session file should be deleted');
    });

    it('should not throw when file does not exist', () => {
      const nonExistentPath = join(projectRoot, 'data', 'non-existent-session-' + Date.now() + '.json');
      const result = runTestWithPath(`
        import { clearSession } from './src/whatsapp/session-manager.js';
        clearSession(process.env.TEST_SESSION_PATH);
        console.log('cleared');
      `, nonExistentPath);
      assert.strictEqual(result.status, 0, `Process failed: ${result.stderr}`);
      assert.strictEqual(result.stdout.trim(), 'cleared');
    });
  });
});
