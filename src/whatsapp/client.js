import WhatsAppWeb from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import { handleMessage, shouldIgnoreMessage } from './message-handler.js';
import { loadSession, isSessionValid, clearSession } from './session-manager.js';

const { Client, LocalAuth, MessageMedia } = WhatsAppWeb;

class WhatsAppClient {
  #client;
  #messageHandlers = [];
  #readyHandlers = [];
  #qrHandlers = [];
  #disconnectHandlers = [];
  #isReconnecting = false;

  constructor(options = {}) {
    this.sessionPath = options.sessionPath || config.whatsapp.sessionPath;
    this.puppeteerOptions = options.puppeteer || config.whatsapp.puppeteer;

    this.#client = new Client({
      authStrategy: new LocalAuth({
        dataPath: this.sessionPath.replace(/\.json$/, ''),
      }),
      puppeteer: {
        headless: true,
        ...this.puppeteerOptions,
      },
    });

    this.#setupEventListeners();
  }

  #setupEventListeners() {
    this.#client.on('ready', () => {
      logger.info('WhatsApp client is ready!');
      this.#isReconnecting = false;
      this.#readyHandlers.forEach((handler) => handler());
    });

    this.#client.on('qr', (qr) => {
      logger.info('QR code received, please scan it');
      qrcode.generate(qr, { small: true });
      this.#qrHandlers.forEach((handler) => handler(qr));
    });

    this.#client.on('authenticated', () => {
      logger.info('WhatsApp client authenticated');
    });

    this.#client.on('auth_failure', (msg) => {
      logger.error('Authentication failed:', msg);
    });

    this.#client.on('disconnected', (reason) => {
      logger.warn('WhatsApp client disconnected:', reason);
      this.#disconnectHandlers.forEach((handler) => handler(reason));
      this.#handleReconnect(reason);
    });

    this.#client.on('message', (msg) => {
      if (shouldIgnoreMessage(msg)) {
        return;
      }

      const parsed = handleMessage(msg);
      parsed.originalMsg = msg;
      this.#messageHandlers.forEach((handler) => handler(parsed));
    });
  }

  #handleReconnect(reason) {
    if (reason === 'NAVIGATION') {
      return;
    }

    if (!this.#isReconnecting) {
      this.#isReconnecting = true;
      logger.info('Attempting to reconnect...');

      setTimeout(() => {
        this.initialize().catch((err) => {
          logger.error('Reconnection failed:', err.message);
        });
      }, 5000);
    }
  }

  async initialize() {
    try {
      logger.info('Initializing WhatsApp client...');

      const existingSession = loadSession(this.sessionPath);
      if (existingSession) {
        if (isSessionValid(existingSession)) {
          logger.info('Valid session metadata found, LocalAuth will restore auth');
        } else {
          logger.info('Session metadata expired, clearing (LocalAuth handles actual auth)');
          clearSession(this.sessionPath);
        }
      }

      await this.#client.initialize();
      logger.info('WhatsApp client initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize WhatsApp client:', error.message);
      throw error;
    }
  }

  async sendMessage(to, message) {
    try {
      const chatId = to.includes('@') ? to : `${to}@c.us`;
      try {
        const chat = await this.#client.getChatById(chatId);
        const result = await chat.sendMessage(message);
        logger.debug(`Message sent to ${chatId}`);
        return result;
      } catch {
        const result = await this.#client.sendMessage(chatId, message);
        logger.debug(`Message sent to ${chatId} (fallback)`);
        return result;
      }
    } catch (error) {
      logger.error(`Failed to send message to ${to}: ${error.message}`);
      throw error;
    }
  }

  async sendImageFromUrl(to, imageUrl, caption = '') {
    const chatId = to.includes('@c.us') ? to : `${to}@c.us`;
    const media = await MessageMedia.fromUrl(imageUrl, { unsafeMime: true });
    try {
      const chat = await this.#client.getChatById(chatId);
      const result = await chat.sendMessage(media, { caption });
      logger.debug(`Image sent to ${chatId}`);
      return result;
    } catch (err) {
      logger.warn(`chat.sendMessage failed (${err.message}), trying client.sendMessage`);
      const result = await this.#client.sendMessage(chatId, media, { caption });
      logger.debug(`Image sent to ${chatId} (fallback)`);
      return result;
    }
  }

  async sendImageReply(originalMsg, imageUrl, caption = '') {
    const media = await MessageMedia.fromUrl(imageUrl, { unsafeMime: true });
    try {
      const result = await originalMsg.reply(media, undefined, { caption });
      logger.debug('Image sent via reply');
      return result;
    } catch (err) {
      logger.warn(`reply(media) failed (${err.message}), trying sendImageFromUrl`);
      return this.sendImageFromUrl(originalMsg.from, imageUrl, caption);
    }
  }

  async sendMedia(to, media, options = {}) {
    try {
      const chatId = to.includes('@c.us') ? to : `${to}@c.us`;
      const result = await this.#client.sendMessage(chatId, media, options);
      logger.debug(`Media sent to ${chatId}`);
      return result;
    } catch (error) {
      logger.error(`Failed to send media to ${to}: ${error.message}`);
      throw error;
    }
  }

  async getChatById(chatId) {
    try {
      const id = chatId.includes('@') ? chatId : `${chatId}@c.us`;
      const chat = await this.#client.getChatById(id);
      return chat;
    } catch (error) {
      logger.error(`Failed to get chat ${chatId}: ${error.message}`);
      throw error;
    }
  }

  async markAsSeen(chatId) {
    try {
      const id = chatId.includes('@') ? chatId : `${chatId}@c.us`;
      const chat = await this.#client.getChatById(id);
      await chat.sendSeen();
    } catch (error) {
      logger.error(`Failed to mark chat as seen: ${error.message}`);
    }
  }

  onMessage(handler) {
    this.#messageHandlers.push(handler);
  }

  onReady(handler) {
    this.#readyHandlers.push(handler);
  }

  onQR(handler) {
    this.#qrHandlers.push(handler);
  }

  onDisconnect(handler) {
    this.#disconnectHandlers.push(handler);
  }

  getClient() {
    return this.#client;
  }

  async destroy() {
    try {
      await this.#client.destroy();
      logger.info('WhatsApp client destroyed');
    } catch (error) {
      logger.error('Failed to destroy WhatsApp client:', error.message);
    }
  }
}

export { WhatsAppClient };
