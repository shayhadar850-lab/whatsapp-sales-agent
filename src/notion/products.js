import { getNotionClient } from './client.js';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import { Cache } from '../utils/cache.js';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CACHE_FILE = join(__dirname, '../../data/cache/products.json');

function ensureCacheDir() {
  const dir = dirname(CACHE_FILE);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function saveCacheToFile(data) {
  try {
    ensureCacheDir();
    writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data }, null, 2));
    logger.debug('Products cache saved to file');
  } catch (err) {
    logger.warn('Failed to save products cache to file:', err.message);
  }
}

function loadCacheFromFile() {
  try {
    if (existsSync(CACHE_FILE)) {
      const raw = readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const age = Date.now() - parsed.timestamp;
      if (age < config.notion.cacheTTL) {
        logger.debug('Loaded products cache from file');
        return parsed.data;
      }
      logger.debug('Products cache expired');
    }
  } catch (err) {
    logger.warn('Failed to load products cache from file:', err.message);
  }
  return null;
}

function parseProduct(page) {
  const props = page.properties;
  return {
    id: page.id,
    name: props['Model Name']?.title?.[0]?.plain_text || '',
    description: props['???? ????']?.rich_text?.[0]?.plain_text || '',
    price: props.Price?.number ?? 0,
    minPrice: 0,
    images: props['Marketing Assets']?.files?.map((f) => f.file?.url || f.external?.url) || [],
    category: props.Category?.select?.name || '',
    stock: 0,
    relatedProducts: [],
    tags: [],
    headlines: props.Headlines?.rich_text?.[0]?.plain_text || '',
    socialCopy: props['Social Copy (IG/TikTok)']?.rich_text?.[0]?.plain_text || '',
    sourceLink: props['Source Link']?.url || '',
    workflowStage: props['Workflow Stage']?.status?.name || '',
    approvedForPosting: props['Approved for Posting']?.checkbox || false,
  };
}

class ProductsService {
  #cache;
  #notion;

  constructor() {
    this.#notion = getNotionClient();
    this.#cache = new Cache(config.notion.cacheTTL);
  }

  async #loadProducts() {
    const cached = this.#cache.get('all_products');
    if (cached) return cached;

    const fileCache = loadCacheFromFile();
    if (fileCache) {
      this.#cache.set('all_products', fileCache);
      return fileCache;
    }

    logger.info('Fetching products from Notion...');
    const pages = await this.#notion.queryDatabase(config.notion.productsDbId, {
      sorts: [{ property: 'Model Name', direction: 'ascending' }],
    });

    const products = pages.map(parseProduct);
    this.#cache.set('all_products', products);
    saveCacheToFile(products);
    logger.info(`Loaded ${products.length} products from Notion`);
    return products;
  }

  async getAllProducts() {
    return await this.#loadProducts();
  }

  async getProductByName(name) {
    const products = await this.#loadProducts();
    const lower = name.toLowerCase();
    return products.find((p) => p.name.toLowerCase().includes(lower)) || null;
  }

  async getProductByCategory(category) {
    const products = await this.#loadProducts();
    const lower = category.toLowerCase();
    return products.filter((p) => p.category.toLowerCase() === lower);
  }

  async getRelatedProducts(productId) {
    const products = await this.#loadProducts();
    const product = products.find((p) => p.id === productId);
    if (!product || product.relatedProducts.length === 0) return [];

    return products.filter((p) => product.relatedProducts.includes(p.id));
  }

  invalidateCache() {
    this.#cache.invalidate('all_products');
    logger.debug('Products cache invalidated');
  }
}

export const productsService = new ProductsService();

export async function getAllProducts() {
  return productsService.getAllProducts();
}

export async function getProductByName(name) {
  return productsService.getProductByName(name);
}

export async function getProductByCategory(category) {
  return productsService.getProductByCategory(category);
}

export async function getRelatedProducts(productId) {
  return productsService.getRelatedProducts(productId);
}
