import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../utils/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MEMORY_DIR = join(__dirname, '../../data/memory');

function ensureMemoryDir() {
  if (!existsSync(MEMORY_DIR)) {
    mkdirSync(MEMORY_DIR, { recursive: true });
  }
}

function getMemoryFilePath(phone) {
  return join(MEMORY_DIR, `${phone}.json`);
}

export class Memory {
  constructor(ttlMs = 30 * 60 * 1000) {
    this.ttlMs = ttlMs;
    this.cache = new Map();
  }

  async get(phone) {
    const cached = this.cache.get(phone);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }

    const filePath = getMemoryFilePath(phone);
    if (!existsSync(filePath)) {
      return null;
    }

    try {
      const raw = readFileSync(filePath, 'utf-8');
      const data = JSON.parse(raw);

      if (Date.now() - data.timestamp > this.ttlMs) {
        this.cache.delete(phone);
        return null;
      }

      this.cache.set(phone, {
        data,
        expiresAt: Date.now() + this.ttlMs,
      });

      return data;
    } catch (err) {
      return null;
    }
  }

  async set(phone, data) {
    ensureMemoryDir();

    const fullData = {
      ...data,
      timestamp: Date.now(),
    };

    this.cache.set(phone, {
      data: fullData,
      expiresAt: Date.now() + this.ttlMs,
    });

    const filePath = getMemoryFilePath(phone);
    writeFileSync(filePath, JSON.stringify(fullData, null, 2));
  }

  async update(phone, updates) {
    const existing = await this.get(phone) || {};
    const updated = { ...existing, ...updates, timestamp: Date.now() };
    await this.set(phone, updated);
    return updated;
  }

  async clear(phone) {
    this.cache.delete(phone);
    const filePath = getMemoryFilePath(phone);
    if (existsSync(filePath)) {
      const { unlinkSync } = await import('fs');
      unlinkSync(filePath);
    }
  }
}

export const memory = new Memory();

export async function getMemory(phone) {
  return memory.get(phone);
}

export async function setMemory(phone, data) {
  return memory.set(phone, data);
}

export async function updateMemory(phone, updates) {
  return memory.update(phone, updates);
}

export async function clearMemory(phone) {
  return memory.clear(phone);
}