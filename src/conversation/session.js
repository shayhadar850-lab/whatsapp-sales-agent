import { SALES_STATES } from '../ai/prompts.js';

const MAX_HISTORY = 20;

export class Session {
  constructor(phone) {
    this.phone = phone;
    this.state = SALES_STATES.IDLE;
    this.language = 'HE';
    this.customerId = null;
    this.customerName = null;
    this.currentProduct = null;
    this.cart = [];
    this.history = [];
    this.metadata = {};
    this.createdAt = Date.now();
    this.updatedAt = Date.now();
  }

  updateState(newState) {
    const validStates = Object.values(SALES_STATES);
    if (!validStates.includes(newState)) {
      throw new Error(`Invalid state: ${newState}`);
    }
    this.state = newState;
    this.updatedAt = Date.now();
  }

  addToHistory(role, content, intent = null) {
    this.history.push({
      role,
      content,
      intent,
      timestamp: Date.now(),
    });

    if (this.history.length > MAX_HISTORY) {
      this.history = this.history.slice(-MAX_HISTORY);
    }

    this.updatedAt = Date.now();
  }

  setCustomer(customer) {
    this.customerId = customer.id;
    this.customerName = customer.name;
    this.language = customer.language || 'HE';
    this.updatedAt = Date.now();
  }

  addToCart(product, quantity = 1) {
    const existing = this.cart.find(item => item.id === product.id);
    if (existing) {
      existing.quantity += quantity;
    } else {
      this.cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity,
      });
    }
    this.updatedAt = Date.now();
  }

  removeFromCart(productId) {
    this.cart = this.cart.filter(item => item.id !== productId);
    this.updatedAt = Date.now();
  }

  clearCart() {
    this.cart = [];
    this.updatedAt = Date.now();
  }

  getCartTotal() {
    return this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }

  getRecentHistory(count = 5) {
    return this.history.slice(-count);
  }

  toJSON() {
    return {
      phone: this.phone,
      state: this.state,
      language: this.language,
      customerId: this.customerId,
      customerName: this.customerName,
      currentProduct: this.currentProduct,
      cart: this.cart,
      history: this.history,
      metadata: this.metadata,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(data) {
    const session = new Session(data.phone);
    session.state = data.state || SALES_STATES.IDLE;
    session.language = data.language || 'HE';
    session.customerId = data.customerId || null;
    session.customerName = data.customerName || null;
    session.currentProduct = data.currentProduct || null;
    session.cart = data.cart || [];
    session.history = data.history || [];
    session.metadata = data.metadata || {};
    session.createdAt = data.createdAt || Date.now();
    session.updatedAt = data.updatedAt || Date.now();
    return session;
  }
}

export function createSession(phone) {
  return new Session(phone);
}

export function serializeSession(session) {
  return JSON.stringify(session.toJSON());
}

export function deserializeSession(phone, json) {
  try {
    const data = JSON.parse(json);
    return Session.fromJSON(data);
  } catch (err) {
    return new Session(phone);
  }
}