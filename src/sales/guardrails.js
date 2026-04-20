import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';

const BLOCKED_WORDS = [
  'spam',
  'scam',
  'fraud',
  'hack',
  'phishing',
];

const MAX_MESSAGE_LENGTH = 2000;

export class Guardrails {
  constructor() {
    this.blockedWords = BLOCKED_WORDS;
    this.maxMessageLength = MAX_MESSAGE_LENGTH;
    this.minDiscountPercent = config.business.minDiscountPercent;
  }

  check(message) {
    if (!message || typeof message !== 'string') {
      return { allowed: false, reason: 'Invalid message format' };
    }

    if (message.length > this.maxMessageLength) {
      return { allowed: false, reason: `Message too long (max ${this.maxMessageLength} chars)` };
    }

    const lowerMessage = message.toLowerCase();
    for (const word of this.blockedWords) {
      if (lowerMessage.includes(word)) {
        logger.warn(`Blocked word detected: ${word}`);
        return { allowed: false, reason: 'Message contains blocked content' };
      }
    }

    return { allowed: true };
  }

  checkPriceDiscount(originalPrice, discountedPrice) {
    if (discountedPrice >= originalPrice) {
      return { valid: true };
    }

    const discountPercent = ((originalPrice - discountedPrice) / originalPrice) * 100;

    if (discountPercent > 50) {
      logger.warn(`Suspiciously high discount: ${discountPercent}%`);
      return {
        valid: false,
        reason: 'Discount exceeds maximum allowed (50%)',
      };
    }

    return { valid: true, discountPercent };
  }

  checkPaymentAmount(amount) {
    if (amount <= 0) {
      return { valid: false, reason: 'Amount must be positive' };
    }

    if (amount > 100000) {
      return { valid: false, reason: 'Amount exceeds maximum allowed (₪100,000)' };
    }

    return { valid: true };
  }

  sanitizeInput(input) {
    if (typeof input !== 'string') {
      return '';
    }

    return input
      .trim()
      .replace(/[<>]/g, '')
      .slice(0, this.maxMessageLength);
  }
}

export const guardrails = new Guardrails();

export function checkMessage(message) {
  return guardrails.check(message);
}

export function validatePrice(price) {
  if (typeof price !== 'number' || isNaN(price)) {
    return { valid: false, reason: 'Invalid price' };
  }

  if (price < 0) {
    return { valid: false, reason: 'Price cannot be negative' };
  }

  return { valid: true };
}

export function validateDiscount(originalPrice, discountedPrice) {
  return guardrails.checkPriceDiscount(originalPrice, discountedPrice);
}