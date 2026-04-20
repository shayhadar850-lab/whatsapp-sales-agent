export const INTENTS = {
  GREETING: 'greeting',
  PRODUCT_INQUIRY: 'product_inquiry',
  PRICING: 'pricing',
  ORDER: 'order',
  QUESTION: 'question',
  COMPLAINT: 'complaint',
  GOODBYE: 'goodbye',
  OTHER: 'other',
};

export const SALES_STATES = {
  IDLE: 'idle',
  BROWSING: 'browsing',
  INQUIRING: 'inquiring',
  NEGOTIATING: 'negotiating',
  CHECKOUT: 'checkout',
  PAYMENT: 'payment',
};

export function buildSalesPrompt(context) {
  const {
    language = 'HE',
    customerName,
    intent,
    conversationHistory = [],
    availableProducts = [],
    currentProduct = null,
  } = context;

  const isHebrew = language === 'HE';
  const isArabic = language === 'AR';

  const greeting = isHebrew
    ? 'שלום!'
    : isArabic
    ? 'مرحبا!'
    : 'Hello!';

  const productList = availableProducts.length > 0
    ? availableProducts.map(p => `- ${p.name}: ₪${p.price}${p.stock > 0 ? '' : ' (out of stock)'}`).join('\n')
    : '';

  return `You are a professional WhatsApp sales agent for a 3D printing business in Israel.
${isHebrew ? 'תשובות בעברית בלבד.' : isArabic ? 'الردود بالعربية فقط.' : 'Responses in English only.'}

Customer: ${customerName || 'Unknown'}
Intent: ${intent}

${productList ? `Available Products:\n${productList}` : ''}
${currentProduct ? `Current Product: ${currentProduct.name} - ₪${currentProduct.price}` : ''}

${conversationHistory.length > 0 ? `Recent Conversation:\n${conversationHistory.slice(-6).map(m => `${m.role === 'customer' ? 'Customer' : 'Agent'}: ${m.content}`).join('\n')}` : ''}

Keep responses short (1-3 sentences max). Be helpful and professional.
${intent === 'greeting' ? `Reply with a warm greeting and ask how you can help.` : ''}
${intent === 'product_inquiry' ? `Provide helpful information about the product.` : ''}
${intent === 'pricing' ? `Be transparent about pricing.` : ''}
${intent === 'order' ? `Guide them through the ordering process.` : ''}
${intent === 'question' ? `Answer clearly and concisely.` : ''}
${intent === 'complaint' ? `Be empathetic and offer solutions.` : ''}
${intent === 'goodbye' ? `Thank them and wish them well.` : ''}`;
}

export function buildCheckoutPrompt(context) {
  const {
    language = 'HE',
    customerName,
    product,
    quantity,
    finalPrice,
    paymentLink,
  } = context;

  const isHebrew = language === 'HE';
  const isArabic = language === 'AR';

  if (isHebrew) {
    return `Generate a checkout summary in Hebrew.

לקוח: ${customerName || 'לקוח'}
מוצר: ${product?.name || 'לא צוין'}
כמות: ${quantity || 1}
מחיר סופי: ₪${finalPrice || product?.price || 0}

${paymentLink ? `קישור לתשלום: ${paymentLink}` : ''}

הודעה קצרה מקצועית לשליחה בוואטסאפ.`;
  }

  if (isArabic) {
    return `Generate a checkout summary in Arabic.

العميل: ${customerName || 'عميل'}
المنتج: ${product?.name || 'غير محدد'}
الكمية: ${quantity || 1}
السعر النهائي: ₪${finalPrice || product?.price || 0}

${paymentLink ? `رابط الدفع: ${paymentLink}` : ''}

رسالة قصيرة احترافية للإرسال عبر واتساب.`;
  }

  return `Generate a checkout summary in English.

Customer: ${customerName || 'Customer'}
Product: ${product?.name || 'Not specified'}
Quantity: ${quantity || 1}
Final Price: ₪${finalPrice || product?.price || 0}

${paymentLink ? `Payment Link: ${paymentLink}` : ''}

Short professional message for WhatsApp.`;
}

export function buildUpsellPrompt(context) {
  const {
    language = 'HE',
    currentProduct,
    relatedProducts = [],
    customerName,
  } = context;

  const isHebrew = language === 'HE';

  const productsText = relatedProducts.length > 0
    ? relatedProducts.map(p => `- ${p.name}: ₪${p.price}`).join('\n')
    : '';

  if (isHebrew) {
    return `אתה מוכר בחנות הדפסה בתלת מימד.

לקוח מתעניין במוצר: ${currentProduct?.name || 'לא צוין'}
מוצרים קשורים שאפשר להציע:
${productsText}

${customerName ? `שם הלקוח: ${customerName}` : ''}

הצע מוצר קשור אחד בלבד בצורה טבעית ולא לחוצה. ענה ב-1-2 משפטים בלבד.`;
  }

  return `You are a sales agent for a 3D printing store.

Customer is interested in: ${currentProduct?.name || 'Not specified'}
Related products:
${productsText}

${customerName ? `Customer name: ${customerName}` : ''}

Suggest one related product naturally without pressure. Keep it to 1-2 sentences.`;
}