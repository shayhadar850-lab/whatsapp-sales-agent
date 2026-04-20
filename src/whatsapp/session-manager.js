import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'fs';
import { dirname } from 'path';
import { logger } from '../utils/logger.js';

const SESSION_EXPIRY_HOURS = 24;

function saveSession(sessionPath, data) {
  try {
    const dir = dirname(sessionPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    const sessionData = {
      ...data,
      timestamp: Date.now(),
    };

    writeFileSync(sessionPath, JSON.stringify(sessionData, null, 2));
    logger.debug(`Session saved to ${sessionPath}`);
  } catch (error) {
    logger.error(`Failed to save session: ${error.message}`);
    throw error;
  }
}

function loadSession(sessionPath) {
  try {
    if (!existsSync(sessionPath)) {
      logger.debug(`Session file not found: ${sessionPath}`);
      return null;
    }

    const raw = readFileSync(sessionPath, 'utf-8');
    const data = JSON.parse(raw);
    logger.debug(`Session loaded from ${sessionPath}`);
    return data;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }
    logger.error(`Failed to load session: ${error.message}`);
    return null;
  }
}

function isSessionValid(session) {
  if (!session || !session.timestamp) {
    return false;
  }

  const age = Date.now() - session.timestamp;
  const maxAge = SESSION_EXPIRY_HOURS * 60 * 60 * 1000;

  return age < maxAge;
}

function clearSession(sessionPath) {
  try {
    if (existsSync(sessionPath)) {
      unlinkSync(sessionPath);
      logger.debug(`Session cleared: ${sessionPath}`);
    }
  } catch (error) {
    logger.error(`Failed to clear session: ${error.message}`);
  }
}

export { saveSession, loadSession, isSessionValid, clearSession };
