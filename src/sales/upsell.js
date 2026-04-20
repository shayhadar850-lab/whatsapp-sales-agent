import { logger } from '../utils/logger.js';
import { getRelatedProducts } from '../notion/products.js';

export class UpsellEngine {
  constructor() {
    this.minUpsellPrice = 10;
    this.maxUpsellPriceMultiplier = 3;
  }

  async getSuggestions(currentProductId, allProducts = []) {
    if (!currentProductId || allProducts.length === 0) {
      return [];
    }

    const currentProduct = allProducts.find(p => p.id === currentProductId);
    if (!currentProduct) {
      logger.warn(`Product not found: ${currentProductId}`);
      return [];
    }

    const suggestions = [];

    for (const relatedId of currentProduct.relatedProducts || []) {
      const related = allProducts.find(p => p.id === relatedId);
      if (related && related.stock > 0) {
        if (related.price <= currentProduct.price * this.maxUpsellPriceMultiplier) {
          suggestions.push({
            product: related,
            type: 'related',
            reason: this.getUpsellReason(related, currentProduct),
          });
        }
      }
    }

    const complementary = allProducts.filter(p => {
      if (p.id === currentProductId) return false;
      if (p.stock <= 0) return false;
      if (p.price < this.minUpsellPrice) return false;
      if (p.price > currentProduct.price * this.maxUpsellPriceMultiplier) return false;

      return this.isComplementary(p, currentProduct);
    });

    for (const product of complementary.slice(0, 2)) {
      suggestions.push({
        product,
        type: 'complementary',
        reason: this.getComplementaryReason(product),
      });
    }

    return suggestions.slice(0, 3);
  }

  getUpsellReason(product, currentProduct) {
    const reasons = [
      `משלים את ${currentProduct.name}`,
      `מתאים לפרויקטים דומים`,
      `${product.name} פופולרי עם המוצר הזה`,
    ];
    return reasons[Math.floor(Math.random() * reasons.length)];
  }

  getComplementaryReason(product) {
    return `${product.name} - מוצר נלווה`;
  }

  isComplementary(product, currentProduct) {
    const categories = ['accessories', 'materials', 'tools'];
    const productCats = (product.tags || []).map(t => t.toLowerCase());
    const currentCats = (currentProduct.tags || []).map(t => t.toLowerCase());

    return productCats.some(cat => currentCats.includes(cat)) ||
           product.category === currentProduct.category;
  }

  formatSuggestionMessage(suggestion) {
    const { product, reason } = suggestion;
    return `${product.name} - ₪${product.price}\n${reason}`;
  }
}

export const upsellEngine = new UpsellEngine();

export async function getUpsellSuggestions(currentProductId, allProducts) {
  return upsellEngine.getSuggestions(currentProductId, allProducts);
}

export function formatUpsellMessage(suggestions) {
  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  const formatted = suggestions.map((s, i) => {
    return `${i + 1}. ${s.product.name} - ₪${s.product.price}\n   ${s.reason}`;
  }).join('\n\n');

  return `🎁 האם תרצה להוסיף?\n\n${formatted}`;
}