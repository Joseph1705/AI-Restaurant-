const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const { Table, Restaurant, Session, Order } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const sessionService = require('../services/sessionService');

// Get all tables
router.get('/', authenticate, async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    const tables = await Table.findAll({
      where: { restaurantId },
      include: [
        { 
          model: Session, 
          as: 'sessions',
          where: { status: 'active' },
          required: false
        }
      ],
      order: [['number', 'ASC']]
    });
    
    res.json(tables);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single table
router.get('/:id', authenticate, async (req, res) => {
  try {
    const table = await Table.findByPk(req.params.id, {
      include: [
        { model: Restaurant, as: 'restaurant' },
        { 
          model: Session, 
          as: 'sessions',
          where: { status: 'active' },
          required: false
        }
      ]
    });
    
    if (!table) {
      return res.status(404).json({ error: 'Table non trouvée' });
    }
    
    res.json(table);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create table
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const restaurantId = req.user.restaurantId;
    
    // Generate QR code URL
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const message = `Bonjour! Je suis prêt à commander à la table ${req.body.number}.`;
    const qrUrl = `https://wa.me/${process.env.WHATSAPP_NUMBER || ''}?text=${encodeURIComponent(message)}`;
    
    // Generate QR code as data URL
    const qrCodeDataUrl = await QRCode.toDataURL(qrUrl);
    
    const table = await Table.create({
      ...req.body,
      restaurantId,
      qrCode: qrCodeDataUrl
    });
    
    res.status(201).json(table);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update table
router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const table = await Table.findByPk(req.params.id);
    
    if (!table) {
      return res.status(404).json({ error: 'Table non trouvée' });
    }
    
    await table.update(req.body);
    res.json(table);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete table
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const table = await Table.findByPk(req.params.id);
    
    if (!table) {
      return res.status(404).json({ error: 'Table non trouvée' });
    }
    
    await table.destroy();
    res.json({ message: 'Table supprimée' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get QR code for table
router.get('/:id/qr', async (req, res) => {
  try {
    const table = await Table.findByPk(req.params.id);
    
    if (!table) {
      return res.status(404).json({ error: 'Table non trouvée' });
    }
    
    // Debug: log the WhatsApp number
    console.log('WhatsApp Number:', process.env.WHATSAPP_NUMBER);
    
    // Generate fresh QR code
    const whatsappNumber = process.env.WHATSAPP_NUMBER || '';
    const message = `Bonjour! Je suis prêt à commander à la table ${table.number}.`;
    
    // Format: https://wa.me/NUMBER?text=MESSAGE
    const qrUrl = whatsappNumber 
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    
    console.log('QR URL:', qrUrl);
    
    const qrCodeDataUrl = await QRCode.toDataURL(qrUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#1E3A5F',
        light: '#FFFFFF'
      }
    });
    
    res.json({
      tableId: table.id,
      tableNumber: table.number,
      qrCode: qrCodeDataUrl,
      whatsappUrl: qrUrl
    });
  } catch (error) {
    console.error('QR Generation Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get active sessions for table
router.get('/:id/sessions', authenticate, async (req, res) => {
  try {
    const sessions = await Session.findAll({
      where: { 
        tableId: req.params.id,
        status: 'active'
      },
      include: [
        { model: require('../models').Customer, as: 'customer' }
      ]
    });
    
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
