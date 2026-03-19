const express = require('express');
const router = express.Router();
const whatsappClient = require('../whatsapp/client');

// WhatsApp webhook verification (for Meta/Facebook)
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  
  // In production, verify token matches your configured token
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'restaurant_ai_verify_token';
  
  if (mode === 'subscribe' && token === verifyToken) {
    console.log('Webhook vérifié avec succès');
    res.status(200).send(challenge);
  } else {
    console.log('Échec vérification webhook');
    res.status(403).send('Forbidden');
  }
});

// Receive WhatsApp messages
router.post('/', async (req, res) => {
  try {
    // Meta sends messages as JSON
    const { entry } = req.body;
    
    if (entry && entry[0] && entry[0].changes) {
      const changes = entry[0].changes;
      
      for (const change of changes) {
        if (change.value && change.value.messages) {
          const messages = change.value.messages;
          
          for (const message of messages) {
            // Process message through whatsapp client
            // The actual processing is handled by whatsapp-web.js events
            console.log('Message reçu:', message);
          }
        }
      }
    }
    
    // Always respond quickly to Meta
    res.status(200).send('OK');
  } catch (error) {
    console.error('Erreur webhook:', error);
    res.status(500).send('Error');
  }
});

// Get WhatsApp status
router.get('/status', (req, res) => {
  const status = whatsappClient.getStatus();
  res.json(status);
});

// Get WhatsApp QR code as image
router.get('/qr', async (req, res) => {
  try {
    const qrDataUrl = await whatsappClient.getQR();
    if (!qrDataUrl) {
      return res.status(404).json({ error: 'QR code non disponible. Le client WhatsApp doit être en cours d\'initialisation.' });
    }
    res.json({ qr: qrDataUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get WhatsApp QR code as PNG file
router.get('/qr.png', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const qrImagePath = path.join(__dirname, '../../whatsapp-qr.png');
    
    if (fs.existsSync(qrImagePath)) {
      res.sendFile(qrImagePath);
    } else {
      const qrDataUrl = await whatsappClient.getQR();
      if (!qrDataUrl) {
        return res.status(404).json({ error: 'QR code non disponible' });
      }
      // Convert data URL to image
      const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': Buffer.byteLength(base64Data, 'base64')
      });
      res.end(Buffer.from(base64Data, 'base64'));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
