import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';

export class PaymentService {
  constructor() {
    this.bitPaymentLink = config.business.bitPaymentLink;
    this.payboxPaymentLink = config.business.payboxPaymentLink;
  }

  async generateBitLink(amount, orderId) {
    if (!this.bitPaymentLink) {
      logger.warn('Bit payment link not configured');
      return null;
    }

    const amountNum = Number(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      throw new Error('Invalid amount');
    }

    const link = this.bitPaymentLink
      .replace('{amount}', amountNum.toFixed(2))
      .replace('{order_id}', orderId || 'order');

    logger.debug(`Generated Bit payment link: ${link}`);
    return link;
  }

  async generatePayboxLink(amount, orderId) {
    if (!this.payboxPaymentLink) {
      logger.warn('Paybox payment link not configured');
      return null;
    }

    const amountNum = Number(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      throw new Error('Invalid amount');
    }

    const link = this.payboxPaymentLink
      .replace('{amount}', amountNum.toFixed(2))
      .replace('{order_id}', orderId || 'order');

    logger.debug(`Generated Paybox payment link: ${link}`);
    return link;
  }

  async generatePaymentLinks(amount, orderId) {
    const [bit, paybox] = await Promise.all([
      this.generateBitLink(amount, orderId),
      this.generatePayboxLink(amount, orderId),
    ]);

    return { bit, paybox };
  }

  formatPrice(amount) {
    const num = Number(amount);
    if (isNaN(num)) return '₪0';
    return `₪${num.toFixed(2)}`;
  }

  formatPaymentMessage(amount, links) {
    const formattedAmount = this.formatPrice(amount);
    let message = `💳 מחיר לתשלום: ${formattedAmount}\n\n`;

    if (links.bit) {
      message += `🔵 תשלום ב-Bit: ${links.bit}\n`;
    }

    if (links.paybox) {
      message += `🟣 תשלום ב-Paybox: ${links.paybox}\n`;
    }

    message += '\nלאחר התשלום שלח קבלה ונתחיל בייצור 📦';

    return message;
  }
}

export const paymentService = new PaymentService();

export async function generateBitLink(amount, orderId) {
  return paymentService.generateBitLink(amount, orderId);
}

export async function generatePayboxLink(amount, orderId) {
  return paymentService.generatePayboxLink(amount, orderId);
}

export async function generatePaymentLinks(amount, orderId) {
  return paymentService.generatePaymentLinks(amount, orderId);
}