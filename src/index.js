import { config } from './utils/config.js';
import { logger } from './utils/logger.js';
import { WhatsAppClient } from './whatsapp/client.js';
import { conversationManager, initialize as initConversationManager } from './conversation/manager.js';

let whatsappClient = null;

async function main() {
  try {
    logger.info('WhatsApp Sales Agent starting...');
    logger.debug('Config loaded');

    await initConversationManager();
    logger.info('Conversation manager initialized');

    whatsappClient = new WhatsAppClient();

    whatsappClient.onReady(async () => {
      logger.info('WhatsApp client is ready!');
    });

    whatsappClient.onMessage(async (parsedMessage) => {
      try {
        const { from, body, type, originalMsg } = parsedMessage;

        logger.info(`Message from ${from}: ${body.substring(0, 50)}...`);

        if (type !== 'text' || !body.trim()) {
          logger.debug(`Ignoring non-text message type: ${type}`);
          return;
        }

        const response = await conversationManager.handle(from, body);

        if (response?.type === 'image') {
          logger.info(`Sending image to ${from}: ${response.url}`);
          try {
            await whatsappClient.sendImageReply(originalMsg, response.url, response.caption);
          } catch (err) {
            logger.warn(`Image send failed, falling back to link: ${err.message}`);
            await originalMsg.reply(`${response.caption}\n${response.url}`);
          }
        } else if (response) {
          logger.info(`Sending response to ${from}: ${String(response).substring(0, 100)}`);
          await originalMsg.reply(response);
        }
      } catch (err) {
        logger.error('Error handling message:', err.message);
      }
    });

    whatsappClient.onDisconnect((reason) => {
      logger.warn('WhatsApp disconnected:', reason);
    });

    whatsappClient.onQR((qr) => {
      logger.info('QR Code received - scan with WhatsApp app');
    });

    await whatsappClient.initialize();
    logger.info('WhatsApp Sales Agent is running');

    process.on('SIGINT', async () => {
      logger.info('Shutting down...');
      if (whatsappClient) {
        await whatsappClient.destroy();
      }
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('Shutting down...');
      if (whatsappClient) {
        await whatsappClient.destroy();
      }
      process.exit(0);
    });

  } catch (error) {
    logger.error('Failed to start agent:', error.message);
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error('Unhandled error:', err.message);
  process.exit(1);
});