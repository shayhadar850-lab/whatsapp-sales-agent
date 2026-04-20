import { Client } from '@notionhq/client';
import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';

const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(fn, retries = MAX_RETRIES, delayMs = INITIAL_DELAY_MS) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (error.code === 429) {
        const retryAfter = error.headers?.['retry-after']
          ? parseInt(error.headers['retry-after'], 10) * 1000
          : delayMs * Math.pow(2, attempt);
        logger.warn(`Rate limited by Notion, retrying in ${retryAfter}ms (attempt ${attempt + 1}/${retries + 1})`);
        await sleep(retryAfter);
        continue;
      }

      if (attempt < retries) {
        logger.warn(`Notion API error (attempt ${attempt + 1}/${retries + 1}):`, error.message);
        await sleep(delayMs * Math.pow(2, attempt));
        continue;
      }

      logger.error('Notion API failed after retries:', error.message);
      throw error;
    }
  }
}

class NotionClient {
  #client;

  constructor() {
    if (!config.notion.apiKey) {
      throw new Error('NOTION_API_KEY is not configured');
    }
    this.#client = new Client({ auth: config.notion.apiKey });
  }

  get client() {
    return this.#client;
  }

  async queryDatabase(databaseId, query = {}, pageSize = 100) {
    return withRetry(async () => {
      const results = [];
      let cursor = undefined;

      do {
        const params = {
          database_id: databaseId,
          ...query,
          page_size: pageSize,
        };
        if (cursor !== undefined) {
          params.start_cursor = cursor;
        }

        const response = await this.#client.databases.query(params);

        results.push(...response.results);
        cursor = response.next_cursor;
      } while (cursor);

      return results;
    });
  }

  async createPage(databaseId, properties) {
    return withRetry(async () => {
      return await this.#client.pages.create({
        parent: { database_id: databaseId },
        properties,
      });
    });
  }

  async updatePage(pageId, properties) {
    return withRetry(async () => {
      return await this.#client.pages.update({
        page_id: pageId,
        properties,
      });
    });
  }

  async retrievePage(pageId) {
    return withRetry(async () => {
      return await this.#client.pages.retrieve({ page_id: pageId });
    });
  }

  async search(query = {}) {
    return withRetry(async () => {
      return await this.#client.search(query);
    });
  }
}

let instance = null;

export function getNotionClient() {
  if (!instance) {
    instance = new NotionClient();
  }
  return instance;
}

export { withRetry };
