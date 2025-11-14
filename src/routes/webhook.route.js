import express from 'express';
const router = express.Router();

// Verifikasi webhook WhatsApp (GET)
router.get('/whatsapp', (req, res) => {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode && token && mode === 'subscribe' && token === verifyToken) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Handler webhook event WhatsApp (POST)
router.post('/whatsapp', (req, res) => {
  // Proses event dari WhatsApp di req.body
  console.log('WhatsApp Webhook Event:', req.body);
  res.sendStatus(200);
});

export default router;
