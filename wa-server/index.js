const express = require('express');
const cors = require('cors');
const wppconnect = require('@wppconnect-team/wppconnect');

const app = express();
app.use(cors());
app.use(express.json());

let waClient = null;

function formatWhatsAppId(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  }
  return `${digits}@c.us`;
}

wppconnect
  .create({
    session: 'bps-session',
    headless: true,
  })
  .then((client) => {
    waClient = client;
    console.log('✅ Bot WhatsApp Aktif!');
  })
  .catch((error) => console.error('Gagal menjalankan bot:', error));

app.post('/send-notif', async (req, res) => {
  const { phone, message } = req.body || {};

  if (!waClient) {
    return res.status(503).json({ status: 'error', message: 'Bot belum siap' });
  }

  const chatId = formatWhatsAppId(phone);
  if (!chatId || !message || !String(message).trim()) {
    return res.status(400).json({ status: 'error', message: 'Nomor HP atau pesan tidak valid' });
  }

  try {
    await waClient.sendText(chatId, String(message).trim());
    return res.json({ status: 'success', message: 'Terkirim!' });
  } catch (err) {
    console.error('Gagal kirim WA:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

app.listen(3001, () => console.log('Server API Bot jalan di port 3001'));