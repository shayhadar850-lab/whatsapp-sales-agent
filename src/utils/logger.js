import { mkdirSync, appendFileSync, existsSync } from 'fs';
import { dirname } from 'path';
import { config } from './config.js';

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

const LEVEL_COLORS = {
  debug: COLORS.cyan,
  info: COLORS.green,
  warn: COLORS.yellow,
  error: COLORS.red,
};

const LEVEL_PRIORITY = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function getTimestamp() {
  return new Date().toISOString();
}

function colorize(text, color) {
  return `${color}${text}${COLORS.reset}`;
}

function formatMessage(level, ...args) {
  const timestamp = colorize(`[${getTimestamp()}]`, COLORS.dim);
  const levelStr = colorize(`[${level.toUpperCase()}]`, LEVEL_COLORS[level]);
  const msg = args
    .map((arg) => (typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg))
    .join(' ');
  return `${timestamp} ${levelStr} ${msg}`;
}

function ensureLogFile(logFile) {
  if (!logFile) return;
  const dir = dirname(logFile);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

class Logger {
  #level;

  constructor(options = {}) {
    this.#level = options.level ?? config.logging.level ?? 'info';
    this.logFile = options.file ?? config.logging.file;
    if (this.logFile) ensureLogFile(this.logFile);
  }

  get level() {
    return this.#level;
  }

  setLevel(level) {
    this.#level = level;
  }

  #shouldLog(level) {
    return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[this.#level];
  }

  #writeToFile(message) {
    if (!this.logFile) return;
    try {
      appendFileSync(this.logFile, message + '\n');
    } catch (err) {
      console.error(`Failed to write to log file: ${err.message}`);
    }
  }

  debug(...args) {
    if (!this.#shouldLog('debug')) return;
    const msg = formatMessage('debug', ...args);
    console.log(msg);
    this.#writeToFile(msg);
  }

  info(...args) {
    if (!this.#shouldLog('info')) return;
    const msg = formatMessage('info', ...args);
    console.log(msg);
    this.#writeToFile(msg);
  }

  warn(...args) {
    if (!this.#shouldLog('warn')) return;
    const msg = formatMessage('warn', ...args);
    console.warn(msg);
    this.#writeToFile(msg);
  }

  error(...args) {
    if (!this.#shouldLog('error')) return;
    const msg = formatMessage('error', ...args);
    console.error(msg);
    this.#writeToFile(msg);
  }
}

export const logger = new Logger();

export function createLogger(options) {
  return new Logger(options);
}
