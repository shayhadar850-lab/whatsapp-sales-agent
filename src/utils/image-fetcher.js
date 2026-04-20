import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { logger } from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CACHE_FILE = join(__dirname, '../../data/cache/product-images.json');

let imageCache = null;

function loadCache() {
  if (imageCache) return imageCache;
  try {
    if (existsSync(CACHE_FILE)) {
      imageCache = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
    } else {
      imageCache = {};
    }
  } catch {
    imageCache = {};
  }
  return imageCache;
}

function saveCache() {
  try {
    const dir = dirname(CACHE_FILE);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify(imageCache, null, 2));
  } catch (err) {
    logger.warn('Failed to save image cache:', err.message);
  }
}

function extractMakerWorldId(url) {
  // https://makerworld.com/en/models/1662375-cable-organizer → 1662375
  const match = url.match(/\/models\/(\d+)/);
  return match ? match[1] : null;
}

async function fetchFromMakerWorldAPI(modelId) {
  const apiUrl = `https://makerworld.com/api/v1/design-service/design/${modelId}`;
  const response = await fetch(apiUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    logger.warn(`MakerWorld API failed: ${response.status}`);
    return null;
  }

  const data = await response.json();
  return data.coverUrl || data.coverPortrait || null;
}

export async function fetchProductImage(sourceUrl) {
  if (!sourceUrl) return null;

  const cache = loadCache();
  if (cache[sourceUrl]) return cache[sourceUrl];

  try {
    logger.debug(`Fetching image for: ${sourceUrl}`);

    // MakerWorld URLs — use their API
    if (sourceUrl.includes('makerworld.com')) {
      const modelId = extractMakerWorldId(sourceUrl);
      if (modelId) {
        const imageUrl = await fetchFromMakerWorldAPI(modelId);
        if (imageUrl) {
          cache[sourceUrl] = imageUrl;
          saveCache();
          logger.info(`Cached MakerWorld image: ${imageUrl}`);
          return imageUrl;
        }
      }
    }

    // Generic fallback — try to scrape og:image
    const response = await fetch(sourceUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) return null;

    const html = await response.text();
    const match = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
    if (!match) return null;

    const imageUrl = match[1];
    cache[sourceUrl] = imageUrl;
    saveCache();
    logger.info(`Cached og:image: ${imageUrl}`);
    return imageUrl;
  } catch (err) {
    logger.warn(`Error fetching image for ${sourceUrl}: ${err.message}`);
    return null;
  }
}
