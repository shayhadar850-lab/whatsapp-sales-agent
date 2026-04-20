import { logger } from '../utils/logger.js';

function extractPhoneNumber(from) {
  return from.split('@')[0];
}

function mapMessageType(type) {
  const typeMap = {
    chat: 'text',
    image: 'image',
    video: 'video',
    audio: 'audio',
    document: 'document',
    sticker: 'sticker',
    location: 'location',
    vcard: 'vcard',
    ptt: 'audio',
  };
  return typeMap[type] || type;
}

function handleMessage(message) {
  const parsed = {
    from: extractPhoneNumber(message.from),
    body: message.body || '',
    type: mapMessageType(message.type),
    timestamp: message.timestamp,
    isGroupMsg: message.isGroupMsg || false,
    fromMe: message.fromMe || false,
  };

  if (message.hasMedia !== undefined) {
    parsed.hasMedia = message.hasMedia;
  }

  if (message.isSticker !== undefined) {
    parsed.isSticker = message.isSticker;
  }

  if (message.latitude !== undefined) {
    parsed.latitude = message.latitude;
    parsed.longitude = message.longitude;
  }

  if (message.vcards) {
    parsed.vcards = message.vcards;
  }

  if (message.author) {
    parsed.author = extractPhoneNumber(message.author);
  }

  logger.debug(`Message parsed: from=${parsed.from}, type=${parsed.type}, isGroup=${parsed.isGroupMsg}`);

  return parsed;
}

const ALLOWED_NUMBERS = ['972587974098', '243499010146517'];

function shouldIgnoreMessage(message) {
  if (!message || !message.from) {
    return true;
  }

  if (message.fromMe) {
    return true;
  }

  if (message.from === 'status@broadcast') {
    return true;
  }

  if (message.type === 'control' || message.type === 'revoked') {
    return true;
  }

  if (!message.from.includes('@')) {
    return true;
  }

  const phone = message.from.split('@')[0];
  if (!ALLOWED_NUMBERS.includes(phone)) {
    logger.debug(`Ignoring message from unauthorized number: ${phone}`);
    return true;
  }

  return false;
}

export { handleMessage, shouldIgnoreMessage };
