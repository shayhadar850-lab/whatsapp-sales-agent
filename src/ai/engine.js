import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options, retries, delayMs) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok && response.status >= 500) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response;
    } catch (error) {
      if (attempt < retries) {
        logger.warn(`AI API attempt ${attempt + 1}/${retries + 1} failed: ${error.message}`);
        await sleep(delayMs * Math.pow(2, attempt));
        continue;
      }
      throw error;
    }
  }
}

export class AIEngine {
  constructor() {
    this.apiKey = config.ai.apiKey;
    this.apiUrl = config.ai.apiUrl;
    this.model = config.ai.model;
    this.maxRetries = config.ai.maxRetries;
    this.retryDelayMs = config.ai.retryDelayMs;
    this.temperature = config.ai.temperature;
    this.maxTokens = 800;
  }

  async generate(prompt, context = {}) {
    if (!this.apiKey || !this.apiUrl) {
      throw new Error('AI API not configured');
    }

    const systemPrompt = this.buildSystemPrompt(context);

    // Build messages array with full conversation history
    // Skip the last entry if it's the current customer message (already added as prompt below)
    const messages = [{ role: 'system', content: systemPrompt }];

    if (context.conversationHistory?.length) {
      const recent = context.conversationHistory.slice(-10);
      const historyToInclude = recent[recent.length - 1]?.role === 'customer'
        ? recent.slice(0, -1)
        : recent;
      for (const h of historyToInclude) {
        if (typeof h.content === 'string') {
          messages.push({
            role: h.role === 'customer' ? 'user' : 'assistant',
            content: h.content,
          });
        }
      }
    }

    messages.push({ role: 'user', content: prompt });

    logger.debug('Sending request to AI API...');

    const response = await fetchWithRetry(
      this.apiUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://github.com/whatsapp-sales-agent',
          'X-Title': 'WhatsApp Sales Agent',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: this.temperature,
          max_tokens: this.maxTokens,
        }),
      },
      this.maxRetries,
      this.retryDelayMs
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Error(`AI API error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content;

    if (!raw) {
      throw new Error('Empty response from AI API');
    }

    const text = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    logger.debug('AI response received');
    return text;
  }

  buildSystemPrompt(context) {
    const { language = 'HE', customerName, availableProducts = [] } = context;

    const langInstruction = language === 'HE'
      ? 'ענה תמיד בעברית בלבד.'
      : language === 'AR'
      ? 'أجب دائماً بالعربية فقط.'
      : 'Always respond in English.';

    const nameContext = customerName ? `\nשם הלקוח: ${customerName}` : '';

    const productsContext = availableProducts.length > 0
      ? `\n\nמוצרים זמינים:\n` +
        availableProducts.slice(0, 20).map(p =>
          `• ${p.name} — ₪${p.price}${p.description ? ' | ' + p.description.substring(0, 80) : ''}`
        ).join('\n')
      : '';

    return `אתה סוכן מכירות בוואטסאפ של עסק להדפסות בתלת מימד בישראל. המטרה שלך: למכור כמה שיותר ולייצר רווח מקסימלי.
${langInstruction}
כללים חשובים:
- ענה קצר וממוקד — 2-3 משפטים בלבד
- תמיד הצג מוצר רלוונטי עם מחיר
- צור תחושת דחיפות (מלאי מוגבל, הצעה לזמן מוגבל)
- סיים כל תשובה בשאלה שמוביל לקנייה
- אל תמציא מוצרים — השתמש רק ברשימה למטה
- כשלקוח מוכן לקנות — ספק מיד הוראות תשלום${nameContext}${productsContext}`;
  }

  async analyzeSentiment(text, language = 'HE') {
    const prompt = language === 'HE'
      ? `Analyze the sentiment of this Hebrew text. Reply with just one word: POSITIVE, NEGATIVE, or NEUTRAL.\n\nText: ${text}`
      : language === 'AR'
      ? `Analyze the sentiment of this Arabic text. Reply with just one word: POSITIVE, NEGATIVE, or NEUTRAL.\n\nText: ${text}`
      : `Analyze the sentiment of this text. Reply with just one word: POSITIVE, NEGATIVE, or NEUTRAL.\n\nText: ${text}`;

    const response = await this.generate(prompt, { language });
    const sentiment = response.trim().toUpperCase();

    if (sentiment.includes('POSITIVE')) return 'positive';
    if (sentiment.includes('NEGATIVE')) return 'negative';
    return 'neutral';
  }

  async extractIntent(message, language = 'HE') {
    const prompt = language === 'HE'
      ? `Classify the intent of this Hebrew message as one of: GREETING, PRODUCT_INQUIRY, PRICING, ORDER, QUESTION, COMPLAINT, GOODBYE, OTHER\nReply with just the intent word.\n\nMessage: ${message}`
      : language === 'AR'
      ? `Classify the intent of this Arabic message as one of: GREETING, PRODUCT_INQUIRY, PRICING, ORDER, QUESTION, COMPLAINT, GOODBYE, OTHER\nReply with just the intent word.\n\nMessage: ${message}`
      : `Classify the intent of this message as one of: GREETING, PRODUCT_INQUIRY, PRICING, ORDER, QUESTION, COMPLAINT, GOODBYE, OTHER\nReply with just the intent word.\n\nMessage: ${message}`;

    const response = await this.generate(prompt, { language });
    return response.trim().toUpperCase().replace(' ', '_');
  }
}

export const aiEngine = new AIEngine();
