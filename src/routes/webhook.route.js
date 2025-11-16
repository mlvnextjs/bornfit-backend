import express from 'express';
import axios from 'axios';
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
  // Contoh: Kirim pesan ke nomor WhatsApp jika ada event message
  try {
    console.log("Processing WhatsApp webhook event...");
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const messages = value?.messages;
    const statuses = value?.statuses;
    if (statuses && statuses.length > 0) {
      // Handle incoming message
      console.log("Sending reply to WhatsApp message...");
      const from = statuses[0].recipient_id; // nomor pengirim
      // Kirim pesan balasan ke nomor pengirim
      const url = 'https://graph.facebook.com/v24.0/' + process.env.WHATSAPP_PHONE_NUMBER_ID + '/messages';
      const token = process.env.WHATSAPP_ACCESS_TOKEN;
      const data = {
        messaging_product: 'whatsapp',
        to: from,
        type: 'text',
        text: { body: 'Thank you, your message has been received.' }
      };
      console.log("Sending WhatsApp message to:", from);
      axios.post(url, data, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      .then(response => {
        console.log('WhatsApp message sent:', response.data);
      })
      .catch(error => {
        console.error('Failed to send WhatsApp message:', error.response?.data || error.message);
      });
    } 
  } catch (err) {
    console.error('Error processing webhook:', err);
  }
  res.sendStatus(200);
});

export default router;
