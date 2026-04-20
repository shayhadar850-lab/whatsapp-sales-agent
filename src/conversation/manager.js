import { logger } from '../utils/logger.js';
import { aiEngine } from '../ai/engine.js';
import { detectLanguage } from '../ai/language-detector.js';
import { buildSalesPrompt, buildCheckoutPrompt, SALES_STATES, INTENTS } from '../ai/prompts.js';
import { Session, createSession } from './session.js';
import { getMemory, setMemory, updateMemory } from './memory.js';
import { findCustomerByPhone, createCustomer, updateCustomer, addInteraction } from '../notion/crm.js';
import { getAllProducts, getProductByName } from '../notion/products.js';
import { paymentService } from '../sales/payment.js';
import { upsellEngine } from '../sales/upsell.js';
import { guardrails } from '../sales/guardrails.js';
import { fetchProductImage } from '../utils/image-fetcher.js';

class ConversationManager {
  constructor() {
    this.sessions = new Map();
    this.products = [];
  }

  async initialize() {
    try {
      this.products = await getAllProducts();
      logger.info(`Loaded ${this.products.length} products`);
    } catch (err) {
      logger.error('Failed to load products:', err.message);
    }
  }

  async getOrCreateSession(phone) {
    if (!this.sessions.has(phone)) {
      const loaded = await this.loadSession(phone);
      if (!loaded) {
        this.sessions.set(phone, createSession(phone));
      }
    }
    return this.sessions.get(phone);
  }

  async handle(phone, message) {
    try {
      const checkResult = guardrails.check(message);
      if (!checkResult.allowed) {
        logger.warn(`Message blocked for ${phone}: ${checkResult.reason}`);
        return null;
      }

      const sanitized = guardrails.sanitizeInput(message);
      const session = await this.getOrCreateSession(phone);

      let customer = await findCustomerByPhone(phone);
      if (!customer) {
        customer = await createCustomer({ name: 'Unknown', phone, language: 'HE' });
        logger.info(`Created new customer: ${customer.id}`);
      }

      session.setCustomer(customer);

      const language = detectLanguage(sanitized);
      session.language = language;

      const intent = this.detectIntentLocally(sanitized);
      session.addToHistory('customer', sanitized, intent);

      logger.debug(`Handling message from ${phone}: intent=${intent}, state=${session.state}`);

      let response = await this.processIntent(intent, sanitized, session);

      if (response) {
        const historyText = response?.type === 'image'
          ? `[תמונה] ${response.caption || ''}`
          : response;
        session.addToHistory('agent', historyText);
        await this.saveSession(session);

        if (customer) {
          addInteraction(customer.id, {
            type: 'message',
            content: sanitized,
            outcome: response,
          }).catch(e => logger.debug('addInteraction skipped:', e.message));
        }
      }

      return response;
    } catch (err) {
      logger.error(`Error handling message from ${phone}:`, err.message);
      const lang = this.sessions.get(phone)?.language || 'HE';
      return this.getErrorMessage(lang);
    }
  }

  async processIntent(intent, message, session) {
    const language = session.language;
    const context = {
      language,
      customerName: session.customerName,
      conversationHistory: session.history,
      availableProducts: this.products,
      currentProduct: session.currentProduct,
    };

    if (intent === 'IMAGE') {
      return this.handleImageRequest(session);
    }

    switch (intent) {
      case 'GREETING':
        return await this.handleGreeting(session);

      case 'PRODUCT_INQUIRY':
        return await this.handleProductInquiry(message, session);

      case 'PRICING':
        return await this.handlePricing(message, session);

      case 'ORDER':
        return await this.handleOrder(message, session);

      case 'QUESTION':
        return await this.handleQuestion(message, session);

      case 'GOODBYE':
        return await this.handleGoodbye(session);

      default:
        return await this.generateAIResponse(message, session);
    }
  }

  async handleImageRequest(session) {
    const product = session.currentProduct;
    if (!product) {
      return 'על איזה מוצר תרצה לראות תמונות?';
    }

    const caption = `${product.name} — ₪${product.price}`;

    // 1. תמונות ישירות מ-Notion (אם קיימות)
    if (product.images?.length > 0) {
      return { type: 'image', url: product.images[0], caption, phone: session.phone };
    }

    // 2. תמונה מה-sourceLink (og:image scraping)
    if (product.sourceLink) {
      const imageUrl = await fetchProductImage(product.sourceLink);
      if (imageUrl) {
        return { type: 'image', url: imageUrl, caption, phone: session.phone };
      }
      return `הנה קישור ל-${product.name}:\n${product.sourceLink}`;
    }

    return `אין לי תמונות זמינות כרגע ל-${product.name}. תרצה לדעת עוד פרטים?`;
  }

  detectIntentLocally(message) {
    const m = message.toLowerCase();
    if (/שלום|היי|בוקר|ערב|hey|hi\b/.test(m)) return 'GREETING';
    if (/תמונה|תמונות|תצלום|photo|image|pic/.test(m)) return 'IMAGE';
    if (/מחיר|עולה|כמה|price|cost/.test(m)) return 'PRICING';
    if (/רוצה לקנות|להזמין|order|buy/.test(m)) return 'ORDER';
    if (/להתראות|ביי|goodbye|bye/.test(m)) return 'GOODBYE';
    if (/מה יש|מוצרים|catalog|products|רשימה/.test(m)) return 'PRODUCT_INQUIRY';
    return 'OTHER';
  }

  async handleGreeting(session) {
    const greeting = session.language === 'HE'
      ? 'שלום! 👋 אני העוזר שלך להדפסות בתלת מימד. איך אוכל לעזור לך היום?'
      : session.language === 'AR'
      ? 'مرحبا! 👋 أنا مساعدك للطباعة ثلاثية الأبعاد. كيف يمكنني مساعدتك اليوم؟'
      : 'Hello! 👋 I\'m your 3D printing assistant. How can I help you today?';

    session.updateState(SALES_STATES.BROWSING);
    return greeting;
  }

  async handleProductInquiry(message, session) {
    const productName = this.extractProductName(message);
    let product = await getProductByName(productName);

    if (!product && productName) {
      const allProducts = await getAllProducts();
      product = allProducts.find(p =>
        p.name.toLowerCase().includes(productName.toLowerCase()) ||
        p.tags.some(t => t.toLowerCase().includes(productName.toLowerCase()))
      );
    }

    if (product) {
      session.currentProduct = product;
      session.updateState(SALES_STATES.INQUIRING);

      const desc = product.description || '';
      const info = session.language === 'HE'
        ? `${product.name}\n💰 מחיר: ₪${product.price}\n📦 ${product.stock > 0 ? `במלאי: ${product.stock}` : 'אזל במלאי'}\n\n${desc}`
        : `${product.name}\n💰 Price: ₪${product.price}\n📦 ${product.stock > 0 ? `In stock: ${product.stock}` : 'Out of stock'}\n\n${desc}`;

      return info;
    }

    return await this.generateAIResponse(message, session);
  }

  async handlePricing(message, session) {
    return await this.generateAIResponse(message, session);
  }

  async handleOrder(message, session) {
    if (!session.currentProduct) {
      return session.language === 'HE'
        ? 'רגע, באיזה מוצר אתה מעוניין?'
        : 'Wait, which product are you interested in?';
    }

    session.updateState(SALES_STATES.CHECKOUT);
    return await this.generateCheckout(session);
  }

  async handleQuestion(message, session) {
    return await this.generateAIResponse(message, session);
  }

  async handleGoodbye(session) {
    const goodbye = session.language === 'HE'
      ? 'תודה שפנית! אם יש עוד שאלות, אני כאן 😊'
      : session.language === 'AR'
      ? 'شكرا لتواصلك! إذا كان لديك أسئلة أخرى، أنا هنا 😊'
      : 'Thank you for reaching out! If you have more questions, I\'m here 😊';

    session.updateState(SALES_STATES.IDLE);
    session.clearCart();
    return goodbye;
  }

  async generateAIResponse(message, session) {
    const context = {
      language: session.language,
      customerName: session.customerName,
      conversationHistory: session.history,
      availableProducts: this.products,
      currentProduct: session.currentProduct,
    };

    const response = await aiEngine.generate(message, context);

    // אם ה-AI הזכיר מוצר בתשובה — קח את ההתאמה עם הכי הרבה מילות מפתח
    if (response) {
      const scored = this.products
        .filter(p => p.name && p.name.length >= 3)
        .map(p => {
          const keywords = p.name
            .split(/[\s\-—,:\u2013\u2014]+/)
            .filter(w => w.length > 3);
          const matches = keywords.filter(kw => response.includes(kw)).length;
          const fullHit = response.includes(p.name);
          return { product: p, score: matches, fullHit };
        })
        .filter(s => s.fullHit || s.score >= 2);

      if (scored.length > 0) {
        scored.sort((a, b) => (b.fullHit - a.fullHit) || (b.score - a.score));
        const best = scored[0].product;
        if (best.id !== session.currentProduct?.id) {
          session.currentProduct = best;
        }
      }
    }

    return response;
  }

  async generateCheckout(session) {
    const { currentProduct, language, customerName } = session;
    if (!currentProduct) return null;

    const amount = currentProduct.price;
    const orderId = `ORD-${Date.now()}`;

    const links = await paymentService.generatePaymentLinks(amount, orderId);

    const context = {
      language,
      customerName,
      product: currentProduct,
      quantity: 1,
      finalPrice: amount,
      paymentLink: links.bit || links.paybox,
    };

    const message = paymentService.formatPrice(amount) + '\n';

    if (links.bit) {
      return `${message}\n🔵 תשלום ב-Bit: ${links.bit}`;
    }

    return message;
  }

  extractProductName(message) {
    const patterns = [
      /(?:מוצר|מדפיס|הדפסה|printing|print|product)[\s:]+(.+?)(?:\s|$|\?|!)/i,
      /(?:רוצה|רוצה|want|interested)[\s:]+(.+?)(?:\s|$|\?|!)/i,
      /(?:מחפש|search|looking for)[\s:]+(.+?)(?:\s|$|\?|!)/i,
    ];

    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match) return match[1].trim();
    }

    return message.trim();
  }

  async saveSession(session) {
    try {
      const data = session.toJSON();
      await setMemory(session.phone, data);
    } catch (err) {
      logger.error('Failed to save session:', err.message);
    }
  }

  async loadSession(phone) {
    try {
      const data = await getMemory(phone);
      if (data) {
        const session = Session.fromJSON(data);
        this.sessions.set(phone, session);
        return session;
      }
    } catch (err) {
      logger.error('Failed to load session:', err.message);
    }
    return null;
  }

  getErrorMessage(language) {
    return language === 'HE'
      ? 'מצטער, משהו השתבש. נסה שוב.'
      : language === 'AR'
      ? 'عذرا، حدث خطأ ما. حاول مرة أخرى.'
      : 'Sorry, something went wrong. Please try again.';
  }
}

export const conversationManager = new ConversationManager();

export async function handleMessage(phone, message) {
  return conversationManager.handle(phone, message);
}

export async function initialize() {
  return conversationManager.initialize();
}