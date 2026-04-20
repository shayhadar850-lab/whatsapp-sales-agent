import WhatsAppWeb from 'whatsapp-web.js';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Client, LocalAuth } = WhatsAppWeb;
const __dirname = dirname(fileURLToPath(import.meta.url));

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: './data/session' }),
  puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] },
});

client.on('qr', async (qr) => {
  const imgPath = join(__dirname, 'qr-code.png');
  await QRCode.toFile(imgPath, qr, { width: 400 });
  console.log('QR CODE SAVED TO: ' + imgPath);
  console.log('Open qr-code.png and scan with WhatsApp!');
});

client.on('authenticated', () => {
  console.log('AUTHENTICATED! You can close this.');
  process.exit(0);
});

client.on('auth_failure', () => {
  console.log('Auth failed');
  process.exit(1);
});

client.initialize();
